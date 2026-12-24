/** @file 用临时数据库验证离线房间管理命令的输入检查和数据清理。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createVillage } from '../server.mjs'

const cli = join(import.meta.dirname, '..', 'manage.mjs')
const owner = 'hidden-owner-identity'
function run(dataDir, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    timeout: 6000,
    env: { ...process.env, DATA_DIR: dataDir, NODE_NO_WARNINGS: '1' },
  })
  assert.ifError(result.error)
  assert.doesNotMatch(result.stdout + result.stderr, /hidden-|data:image|guest-identity/)
  return result
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'alpen manage #测试-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'alpen manage #测试-'))
  const server = createVillage({ dataDir: dir, distDir: join(dir, 'none') })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const db = new DatabaseSync(join(dir, 'village.sqlite'))
  t.after(async () => {
    db.close()
    const closed = once(server, 'close')
    server.close()
    await closed
    rmSync(dir, { recursive: true, force: true })
  })
  db.exec('PRAGMA foreign_keys=ON')
  const add = db.prepare('INSERT INTO homes(owner,town,room,expires) VALUES(?,?,?,?)')
  add.run(owner, 0, 0, null)
  add.run('guest-identity', 1, 0, null)
  add.run('hidden-building', 2, 5, Date.now() + 600000)
  const inside = db.prepare('INSERT INTO interiors VALUES(?,?,?)')
  inside.run(owner, 0, '[{"src":"data:image/webp;base64,hidden-photo"}]')
  inside.run('guest-identity', 1, '[{"text":"hidden-other"}]')
  const note = db.prepare('INSERT INTO notes(host,author,body) VALUES(?,?,?)')
  note.run(owner, 'guest-identity', 'hidden-incoming')
  note.run('guest-identity', owner, 'hidden-outgoing')
  note.run('guest-identity', 'someone', 'hidden-survivor')
  const count = (table) => db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n
  const counts = () => ['homes', 'interiors', 'notes'].map(count)
  const execute = (...args) => run(dir, ...args)
  function preview() {
    const { status, stdout } = execute('release', '0', '0')
    assert.equal(status, 0)
    assert.match(stdout, /仅预览.*雪峰镇 · 松针小屋 · 201 室/)
    const code = stdout.match(/release 0 0 --confirm ([a-f0-9]{12})/)?.[1]
    assert.ok(code)
    return code
  }
  return { db, counts, execute, preview }
}

test('missing directory, file and invalid arguments cannot create a database', (t) => {
  const dir = temp(t)
  assert.equal(run('', 'list').status, 1)
  assert.equal(run(join(dir, 'absent'), 'list').status, 1)
  assert.equal(existsSync(join(dir, 'absent')), false)
  assert.equal(run(dir, 'list').status, 1)
  assert.equal(run(dir, 'release', '0', '0', '--confirm', '000000000000').status, 1)
  assert.deepEqual(readdirSync(dir), [])
})

test('list shows only addresses and occupancy; preview and invalid confirmations cannot delete', async (t) => {
  const { execute, counts, preview } = await fixture(t)
  const { stdout, status } = execute('list')
  assert.equal(status, 0)
  assert.equal(stdout.trim().split('\n').length, 73)
  assert.match(stdout, /0\t0\t雪峰镇 · 松针小屋 · 201 室\t已点亮/)
  assert.match(stdout, /2\t5\t松岭镇 · 鹿角旅店 · 202 室\t布置中/)
  assert.match(stdout, /1\t23\t霞谷镇 · 雪橇小屋 · 102 室\t空房/)
  assert.doesNotMatch(stdout, /--confirm/)
  const code = preview()
  for (const args of [
    ['0', '0', '--confirm'],
    ['0', '0', '--force', code],
    ['1', '0', '--confirm', code],
    ['0', '0', '--confirm', 'bad'],
    ['3', '0'],
    ['0', '24'],
    ['0', '-1'],
    ['0', '0x0'],
    ['0', '1'],
  ]) {
    assert.equal(execute('release', ...args).status, 1)
  }
  assert.deepEqual(counts(), [3, 2, 3])
})

test('confirmed release deletes only this household and both directions of its notes, with the server running', async (t) => {
  const { execute, db, preview, counts } = await fixture(t)
  const bake = db.prepare('INSERT INTO treats(owner,gift,color,pattern,mark) VALUES(?,0,1,2,?)')
  bake.run(owner, '雪')
  bake.run('guest-identity', '鹿')
  db.exec(
    "INSERT INTO ski_downhill_v2(town,racer,score,trick,gates,ms) VALUES(0,'hidden-skier',590,1,2,13000)"
  )
  const code = preview()
  const args = ['release', '0', '0', '--confirm', code]
  const { stdout, status, stderr } = execute(...args)
  assert.equal(status, 0, stderr)
  assert.match(stdout, /已退房/)
  assert.deepEqual(counts(), [2, 1, 1])
  assert.equal(db.prepare('SELECT owner FROM interiors').get().owner, 'guest-identity')
  assert.equal(db.prepare('SELECT body FROM notes').get().body, 'hidden-survivor')
  assert.deepEqual(
    db
      .prepare('SELECT mark FROM treats')
      .all()
      .map((item) => item.mark),
    ['鹿']
  )
  assert.equal(db.prepare('SELECT score FROM ski_downhill_v2').get().score, 590)
  assert.equal(execute(...args).status, 1)
  assert.deepEqual(counts(), [2, 1, 1])
})

test('a stale preview cannot release a new occupant at the same address', async (t) => {
  const { execute, db, preview } = await fixture(t)
  const code = preview()
  db.prepare('DELETE FROM homes WHERE owner=?').run(owner)
  db.prepare('INSERT INTO homes(rowid,owner,town,room,expires) VALUES(1,?,0,0,NULL)').run(
    'hidden-replacement'
  )
  assert.notEqual(preview(), code)
  const result = execute('release', '0', '0', '--confirm', code)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /占用已变化/)
  assert.equal(
    db.prepare('SELECT owner FROM homes WHERE town=0 AND room=0').get().owner,
    'hidden-replacement'
  )
})

test('a failed release leaves the room, photos and outgoing messages unchanged', async (t) => {
  const { execute, db, preview, counts } = await fixture(t)
  const code = preview()
  db.exec("CREATE TRIGGER stop_delete BEFORE DELETE ON homes BEGIN SELECT RAISE(ABORT,'hidden-error'); END")
  assert.equal(execute('release', '0', '0', '--confirm', code).status, 1)
  assert.deepEqual(counts(), [3, 2, 3])
})
