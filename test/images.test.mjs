/** @file 检查照片按内容去重、跨房间引用和删除时的回收行为。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { imageStore } from '../server/images.mjs'

const prefix = 'data:image/webp;base64,'
const a = prefix + 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQ5v5Xtf+BiOh/AAA='
const b = prefix + 'UklGRigAAABXRUJQVlA4IBwAAAAwAQCdASoIAAgAAMAUJaQAA3AA/v5aBzC+IAAA'
const photo = (src) => ({ id: 'photo', x: 20, y: 30, w: 20, text: '', src })
const card = { id: 'card', x: 50, y: 40, w: 30, text: '雪花 🎄 {"src":1}' }

function fixture(t, file = ':memory:') {
  const db = new DatabaseSync(file)
  t.after(() => db.close())
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE homes(owner TEXT PRIMARY KEY,town INTEGER,room INTEGER,expires INTEGER);
    CREATE TABLE interiors(owner TEXT PRIMARY KEY REFERENCES homes(owner) ON DELETE CASCADE,
      theme INTEGER NOT NULL,objects TEXT NOT NULL);
    CREATE TABLE notes(author TEXT);
    INSERT INTO homes VALUES('amy',0,0,NULL), ('ben',0,1,NULL), ('cam',0,2,7);`)
  const row = (owner) =>
    db.prepare('SELECT CAST(objects AS BLOB) AS bytes FROM interiors WHERE owner=?').get(owner)?.bytes
  const put = db.prepare('INSERT OR REPLACE INTO interiors VALUES(?,0,?)')
  const count = (name) => db.prepare('SELECT count(*) AS n FROM ' + name).get().n
  const totals = () => [count('images'), count('image_refs')]
  function open() {
    const { pack, unpack } = imageStore(db)
    function save(owner, items) {
      db.exec('BEGIN IMMEDIATE')
      try {
        put.run(owner, pack(owner, items))
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    }
    const visit = (owner) => JSON.parse(unpack(owner, row(owner)))
    return { save, visit, unpack }
  }
  return { db, open, totals, row, put }
}

test('WebP BLOB is shared across frames, stickers and households, with owner-scoped reads', (t) => {
  const { db, open, row, totals } = fixture(t)
  const { save, visit, unpack } = open()
  const items = [photo(a), card, { ...photo(a), id: 'sticker' }]
  save('amy', items)
  save('ben', [photo(a)])
  assert.deepEqual(totals(), [1, 2])
  const bytes = Buffer.from(a.slice(prefix.length), 'base64')
  const stored = db.prepare('SELECT digest,webp FROM images').get()
  assert.deepEqual(Buffer.from(stored.webp), bytes)
  assert.deepEqual(Buffer.from(stored.digest), createHash('sha256').update(bytes).digest())
  assert.ok(row('amy').byteLength < Buffer.byteLength(JSON.stringify(items)))
  assert.ok(!Buffer.from(row('amy')).includes(prefix))
  assert.deepEqual(visit('amy'), items)
  assert.deepEqual(visit('ben'), [photo(a)])
  assert.throws(() => unpack('cam', row('amy')), /Missing room image/)
  const changed = () => db.prepare('SELECT total_changes() AS n').get().n
  const n = changed()
  save('amy', [card, photo(a)])
  assert.equal(changed() - n, 1, 'redecorating only rewrites the interior')
})

test('replacement, expiry and checkout only collect the last reference', (t) => {
  const { db, open, totals } = fixture(t)
  const { save, visit } = open()
  save('amy', [photo(a)])
  save('ben', [photo(a)])
  save('cam', [photo(b)])
  save('amy', [photo(b)])
  assert.deepEqual(totals(), [2, 3])
  db.prepare('DELETE FROM homes WHERE expires<=?').run(7)
  assert.deepEqual(totals(), [2, 2])
  assert.deepEqual(visit('amy'), [photo(b)])
  save('ben', [photo(b)])
  assert.deepEqual(totals(), [1, 2])
  db.exec("DELETE FROM homes WHERE owner='ben'")
  assert.deepEqual(totals(), [1, 1])
  save('amy', [card])
  assert.deepEqual(totals(), [0, 0])
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
})

test('failed room save rolls back both additions and cleanup', (t) => {
  const { db, open, totals } = fixture(t)
  const { save, visit } = open()
  save('amy', [photo(a)])
  db.exec("CREATE TRIGGER fail_save BEFORE INSERT ON interiors BEGIN SELECT RAISE(ABORT,'stop'); END")
  assert.throws(() => save('amy', [photo(b)]), /stop/)
  assert.deepEqual(visit('amy'), [photo(a)])
  assert.deepEqual(totals(), [1, 1])
})

test('legacy migration is idempotent, inline rows still read, plain bytes pass through', (t) => {
  const { db, open, put, row, totals } = fixture(t)
  const legacy = [photo(a), card, photo(b)]
  put.run('amy', JSON.stringify(legacy))
  put.run('ben', JSON.stringify([photo(a)]))
  const old = row('amy')
  const { visit, unpack, save } = open()
  assert.deepEqual(totals(), [2, 3])
  assert.deepEqual(visit('amy'), legacy)
  assert.deepEqual(JSON.parse(unpack('amy', old)), legacy)
  assert.equal(unpack('cam', row('cam')), undefined)
  assert.equal(unpack('cam', null), null)
  save('cam', [card])
  const plain = row('cam')
  const raw = unpack('cam', plain)
  assert.ok(Buffer.isBuffer(raw))
  assert.equal(raw.buffer, plain.buffer)
  assert.deepEqual(JSON.parse(raw), [card])
  const n = db.prepare('SELECT total_changes() AS n')
  const before = n.get().n
  assert.deepEqual(open().visit('amy'), legacy)
  assert.equal(n.get().n, before)
})

test('admin release on a separate connection also runs the image cleanup trigger', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'alpen-images-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { open, totals } = fixture(t, join(dir, 'village.sqlite'))
  const { save, visit } = open()
  save('amy', [photo(a), photo(b)])
  save('ben', [photo(a)])
  function release(...args) {
    const cli = join(import.meta.dirname, '..', 'manage.mjs')
    const result = spawnSync(process.execPath, [cli, 'release', '0', '0', ...args], {
      env: { ...process.env, DATA_DIR: dir },
      encoding: 'utf8',
      timeout: 6000,
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  const code = release().match(/--confirm ([a-f0-9]{12})/)[1]
  assert.deepEqual(totals(), [2, 3])
  release('--confirm', code)
  assert.deepEqual(totals(), [1, 1])
  assert.deepEqual(visit('ben'), [photo(a)])
})
