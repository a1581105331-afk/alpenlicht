/** @file 在临时服务上验证 HTTP 接口、匿名身份、入住事务和持久化行为。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'
import { createVillage } from '../server.mjs'
import { suggestedLanguages } from '../server/language.mjs'

const pixel = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAdQ5v5Xtf+BiOh/AAA='
const home = {
  theme: 2,
  lit: true,
  objects: [
    { id: 'card', x: 10, y: 20, w: 27, text: '窗边见 🌲' },
    { id: 'photo', x: 60, y: 25, w: 20, text: '', src: pixel },
  ],
}
async function village(t, options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'alpen-test-')),
    distDir = join(root, 'dist')
  mkdirSync(join(distDir, 'assets'), { recursive: true })
  writeFileSync(join(distDir, 'index.html'), 'Alpenlicht')
  writeFileSync(join(distDir, 'assets', 'main.js'), 'hello')
  writeFileSync(join(distDir, 'assets', 'main.js.gz'), gzipSync('hello'))
  writeFileSync(join(distDir, 'assets', 'cabin-example.mp3'), 'mock')
  writeFileSync(join(distDir, 'assets', 'camera-test.grid'), gzipSync('grid'))
  let clock = Date.now(),
    server,
    url
  async function start() {
    server = createVillage({
      dataDir: join(root, 'data'),
      distDir,
      now: () => clock,
      publicOrigin: '',
      trustProxy: false,
      ...options,
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    url = 'http://127.0.0.1:' + server.address().port
  }
  async function stop() {
    server.closeStreams()
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  await start()
  t.after(async () => {
    await stop()
    rmSync(root, { recursive: true, force: true })
  })
  function user(initial = '') {
    let cookie = initial
    async function request(method, path, data, status = 200, extra = {}) {
      const headers = { 'Content-Type': 'application/json', Origin: url, ...extra }
      if (cookie) headers.Cookie = cookie
      const response = await fetch(url + '/api/' + path, {
        method,
        headers,
        body: typeof data === 'string' ? data : JSON.stringify(data),
      })
      const set = response.headers.get('set-cookie')
      if (set) {
        assert.match(set, /HttpOnly; SameSite=Strict/)
        cookie = set.split(';')[0]
      }
      if (response.status === 204) {
        assert.equal(status, 204, method + ' ' + path)
        assert.equal(await response.text(), '')
        return
      }
      const body = await response.json()
      assert.equal(response.status, status, JSON.stringify({ method, path, status, error: body.error }))
      return body
    }
    return {
      request,
      state: () => request('GET', 'state'),
      cookie: () => cookie,
      hasKey: (status) => request('GET', 'key', undefined, status),
      newKey: (status) => request('POST', 'key', {}, status),
      recover: (key, status) => request('POST', 'recover', { key }, status),
      join: (town, move = false, status) => request('POST', 'join', { town, move }, status),
      publish: (body = home, status) => request('PUT', 'room', body, status),
      room: (path, status) => request('GET', path, undefined, status),
      remove: (path = 'room', status) => request('DELETE', path, undefined, status),
      post: (path, text, status) => request('POST', path + '/notes', { text }, status),
    }
  }
  const dbPath = join(root, 'data', 'village.sqlite')
  return {
    user,
    url,
    dbPath,
    advance: (ms) => {
      clock += ms
    },
    restart: async (fn) => {
      await stop()
      fn?.(dbPath)
      await start()
    },
  }
}

test('existing homes can back up; recovery rotates the guest cookie and survives moves and restarts', async (t) => {
  const { user, restart, dbPath } = await village(t)
  const original = user(),
    phone = user(),
    tablet = user()
  await original.join(0)
  const saved = await original.publish()
  // 使用尚未创建找回钥匙相关表的旧数据库，验证启动时的兼容迁移。
  await restart((path) => {
    const db = new DatabaseSync(path)
    try {
      db.exec('DROP TABLE home_sessions; DROP TABLE home_keys;')
    } finally {
      db.close()
    }
  })
  assert.deepEqual(await original.state(), saved)
  assert.deepEqual(await original.hasKey(), { hasKey: false })
  const backup = await original.newKey()
  assert.deepEqual(Object.keys(backup), ['key'])
  assert.match(backup.key, /^[a-f0-9]{32}$/)
  assert.deepEqual(await original.hasKey(), { hasKey: true })
  assert.equal((await phone.state()).me, null)
  const guestCookie = phone.cookie()
  const recovered = await phone.recover(backup.key.toUpperCase())
  assert.notEqual(phone.cookie(), guestCookie)
  assert.notEqual(phone.cookie(), original.cookie())
  assert.equal((await user(guestCookie).state()).me, null)
  assert.deepEqual(recovered, { towns: saved.towns, me: { home: 0, room: saved.me.room, lit: true } })
  assert.deepEqual(await phone.state(), saved)
  assert.deepEqual(await tablet.recover(backup.key), recovered)
  const db = new DatabaseSync(dbPath, { readOnly: true })
  try {
    const row = db.prepare('SELECT key_hash FROM home_keys').get()
    assert.match(row.key_hash, /^[a-f0-9]{64}$/)
    assert.ok(!row.key_hash.includes(backup.key))
    const sessions = db.prepare('SELECT session_hash FROM home_sessions').all()
    assert.equal(sessions.length, 2)
    for (const { session_hash } of sessions) assert.match(session_hash, /^[a-f0-9]{64}$/)
  } finally {
    db.close()
  }
  const moved = await tablet.join(2, true)
  await restart()
  for (const person of [original, phone, tablet]) assert.deepEqual(await person.state(), moved)
  assert.deepEqual((await user().recover(backup.key)).me, { home: 2, room: moved.me.room, lit: true })
  const changed = await phone.publish({ ...home, theme: 1 })
  assert.deepEqual(await original.state(), changed)
})

test('key rotation blocks the previous key; no recovery can replace an existing home', async (t) => {
  const { user, restart, dbPath } = await village(t)
  const owner = user(),
    other = user(),
    phone = user()
  await owner.hasKey(404)
  await owner.newKey(404)
  await owner.join(0)
  await owner.publish()
  const { key } = await owner.newKey()
  const original = await other.join(1)
  const cookie = other.cookie()
  assert.equal((await other.recover(key, 409)).error, 'already_housed')
  assert.equal(other.cookie(), cookie)
  assert.deepEqual((await other.state()).me, original.me)
  assert.deepEqual(await other.hasKey(), { hasKey: false })
  await phone.recover(key)
  await phone.recover(key, 409)
  const next = await phone.newKey()
  assert.notEqual(next.key, key)
  await restart()
  assert.equal((await user().recover(key, 403)).error, 'invalid_key')
  assert.deepEqual(await owner.hasKey(), { hasKey: true })
  const tablet = user()
  await tablet.recover(next.key)
  assert.deepEqual(await tablet.state(), await owner.state())
  await phone.remove()
  await user().recover(next.key, 403)
  for (const client of [owner, phone, tablet]) assert.equal((await client.state()).me, null)
  assert.deepEqual((await other.state()).me, original.me)
  const db = new DatabaseSync(dbPath, { readOnly: true })
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM home_sessions').get().n, 0)
    assert.equal(db.prepare('SELECT count(*) AS n FROM home_keys').get().n, 0)
  } finally {
    db.close()
  }
  await owner.join(0)
  assert.equal((await phone.state()).me, null)
  assert.deepEqual(await owner.hasKey(), { hasKey: false })
})

test('only the 12 most recent recovered sessions remain attached, and expiry revokes all', async (t) => {
  const { user, advance } = await village(t)
  const primary = user()
  const initial = await primary.join(2)
  const { key } = await primary.newKey()
  const devices = Array.from({ length: 13 }, () => user())
  for (const device of devices) await device.recover(key)
  assert.equal((await devices[0].state()).me, null)
  for (const device of [primary, ...devices.slice(1)]) assert.deepEqual(await device.state(), initial)
  advance(30 * 60_000 + 1)
  await user().recover(key, 403)
  for (const device of [primary, ...devices]) assert.equal((await device.state()).me, null)
  await primary.join(1)
  assert.equal((await devices[12].state()).me, null)
})

test('backup and recovery validate input, origin and rate limits', async (t) => {
  const { user } = await village(t)
  const resident = user(),
    guest = user()
  await resident.join(0)
  await resident.request('POST', 'key', { owner: 'x' }, 400)
  const { key } = await resident.newKey()
  await resident.request('POST', 'key', {}, 403, { Origin: 'https://other.invalid' })
  await guest.request('POST', 'recover', { key }, 403, { Origin: 'https://other.invalid' })
  await guest.request('POST', 'recover', { key, owner: 'x' }, 400)
  for (const bad of [null, 123, 'a'.repeat(31), 'x'.repeat(32), key + ' ']) {
    assert.equal((await guest.recover(bad, 400)).error, 'invalid_key')
  }
  await guest.recover(key, 429)
  assert.equal((await guest.state()).me, null)
  await user().recover(key)
  for (let i = 0; i < 3; i++) await resident.newKey()
  await resident.newKey(429)
})

test('parallel allocation stops at 24 without collisions; rejected move preserves the original home', async (t) => {
  const { user } = await village(t)
  const a = user()
  const old = await a.join(1)
  const users = Array.from({ length: 24 }, user)
  const rooms = await Promise.all(users.map((u) => u.join(0)))
  assert.deepEqual(
    rooms.map((s) => s.me.room).sort((a, b) => a - b),
    Array.from({ length: 24 }, (_, i) => i)
  )
  assert.equal((await user().join(0, false, 409)).error, 'full')
  assert.equal((await a.join(0, false, 409)).error, 'move_required')
  assert.equal((await a.join(0, true, 409)).error, 'full')
  assert.deepEqual((await a.state()).me, old.me)
  const [s1, s2] = await Promise.all([a.join(1), a.join(1)])
  assert.deepEqual(s1.me, s2.me)
  await users[3].remove()
  const moved = await a.join(0, true)
  assert.equal(moved.me.room, rooms[3].me.room)
  assert.deepEqual(moved.towns[1].busy, [])
})

test('house selection rejects invalid values and never accepts an explicit apartment number', async (t) => {
  const { user } = await village(t)
  const guest = user(),
    before = await guest.state()
  for (const house of [-1, 6, 0.5, '0', false, null, [], {}]) {
    await guest.request('POST', 'join', { town: 0, house }, 400)
  }
  await guest.request('POST', 'join', { town: 0, house: 0, room: 2 }, 400)
  await guest.request('POST', 'join', { town: 0, house: 0, move: 1 }, 400)
  assert.deepEqual(await guest.state(), before)
})

test('parallel reservations fill exactly the four apartments in each selected house', async (t) => {
  const { user } = await village(t)
  for (let house = 0; house < 6; house++) {
    const payload = { town: 1, house, move: false }
    const guests = Array.from({ length: 4 }, () => user())
    const assigned = await Promise.all(guests.map((u) => u.request('POST', 'join?brief=1', payload)))
    const rooms = assigned.map((state) => state.me.room).sort((a, b) => a - b)
    assert.deepEqual(
      rooms,
      [0, 1, 2, 3].map((i) => 4 * house + i)
    )
    const extra = user()
    assert.equal((await extra.request('POST', 'join', payload, 409)).error, 'house_full')
    assert.equal((await extra.state()).me, null)
    // 入住成功后的重复请求应返回原房间，即使此时楼内已经没有空位。
    const retry = await guests[0].request('POST', 'join?brief=1', payload)
    assert.deepEqual(retry.me, assigned[0].me)
    assert.equal(retry.towns[1].busy.length, 4 * (house + 1))
    assert.deepEqual(retry.towns[1].lit, [])
  }
})

test('a confirmed same-town move keeps the interior and visitor notes, even across restart', async (t) => {
  const { user, restart } = await village(t)
  const owner = user(),
    visitor = user()
  const first = await owner.request('POST', 'join', { town: 2, house: 5 })
  const oldPath = 'room/2/' + first.me.room
  await owner.publish()
  await visitor.post(oldPath, '下次来看雪')
  const original = await visitor.room(oldPath)
  const target = { town: 2, house: 0 }
  assert.equal((await owner.request('POST', 'join', target, 409)).error, 'move_required')
  const neighbors = Array.from({ length: 4 }, () => user())
  const reservations = await Promise.all(neighbors.map((u) => u.request('POST', 'join', target)))
  const before = await owner.state()
  const move = { ...target, move: true }
  assert.equal((await owner.request('POST', 'join', move, 409)).error, 'house_full')
  await owner.request('POST', 'join', { ...move, house: 6 }, 400)
  assert.deepEqual(await owner.state(), before)
  assert.deepEqual(await visitor.room(oldPath), original)
  const room = reservations[1].me.room
  await neighbors[1].remove()
  const moved = await owner.request('POST', 'join?brief=1', move)
  assert.deepEqual(moved.me, { home: 2, room, lit: true })
  assert.deepEqual(moved.towns[2], { busy: [0, 1, 2, 3], lit: [room] })
  await visitor.room(oldPath, 404)
  await restart()
  assert.deepEqual((await owner.state()).me, { home: 2, room, ...home })
  assert.deepEqual(await visitor.room('room/2/' + room), original)
  // 不同镇可以有相同的楼号，判断搬家时必须同时比较镇编号。
  const next = await owner.request('POST', 'join', { ...move, town: 1 })
  assert.equal(next.me.home, 1)
  assert.equal(Math.floor(next.me.room / 4), 0)
  assert.deepEqual(next.me.objects, home.objects)
  assert.deepEqual(next.towns[2].lit, [])
  assert.deepEqual(await visitor.room('room/1/' + next.me.room), original)
})

test('brief join, save and state omit interiors without losing room data on move', async (t) => {
  const { user } = await village(t)
  const a = user()
  const empty = await a.request('GET', 'state?brief=1')
  assert.equal(empty.me, null)
  assert.deepEqual(empty, await a.state())
  const joined = await a.request('POST', 'join?brief=1', { town: 1 })
  const room = joined.me.room
  assert.deepEqual(joined.me, { home: 1, room, lit: false })
  assert.deepEqual(joined.towns[1], { busy: [room], lit: [] })
  const saved = await a.request('PUT', 'room?brief=1', home)
  assert.deepEqual(saved.me, { home: 1, room, lit: true })
  assert.deepEqual(saved.towns[1], { busy: [room], lit: [room] })
  assert.deepEqual(await a.request('GET', 'state?x=2&brief=1'), saved)
  const full = await a.state()
  assert.deepEqual(full.me, { home: 1, room, ...home })
  assert.deepEqual(await a.request('GET', 'state?brief=10'), full)
  assert.deepEqual(await a.request('GET', 'state?other=brief=1'), full)
  const moved = await a.request('POST', 'join?brief=1', { town: 2, move: true })
  assert.deepEqual(moved.me, { home: 2, room: moved.me.room, lit: true })
  assert.deepEqual(moved.towns[1], { busy: [], lit: [] })
  assert.deepEqual((await a.room('room/2/' + moved.me.room + '?brief=1')).objects, home.objects)
  assert.deepEqual((await a.state()).me, { home: 2, room: moved.me.room, ...home })
})

test('themes 3–5 preserve new decorations, rotations and flips for visitors and recovered homes', async (t) => {
  const { user, restart } = await village(t)
  const owner = user(),
    guest = user(),
    phone = user()
  const { room } = (await owner.join(1)).me
  const ids = (
    'mixer tray jar teapot pie pudding telescope moon lantern globe fairy cloud ' +
    'skis skates sled mittens snowflake scarf fern poinsettia hanging table bench watering'
  ).split(' ')
  const objects = ids.map((id, i) => ({
    id,
    x: (i % 6) * 15 + 10,
    y: Math.floor(i / 6) * 20 + 10,
    w: 13,
    text: '',
    rot: [-180, -37, 0, 68, 180][i % 5],
    flip: i % 2 === 0,
    tone: i % 5,
  }))
  objects.push(
    home.objects[0],
    { ...home.objects[1], rot: 90, flip: true },
    { ...home.objects[1], id: 'sticker', rot: -90, flip: false }
  )
  for (const theme of [3, 4, 5]) {
    const saved = await owner.publish({ theme, objects, lit: true })
    assert.deepEqual(saved.me, { home: 1, room, lit: true, theme, objects })
    assert.deepEqual(await guest.room('room/1/' + room), { theme, objects, notes: [] })
  }
  const { key } = await owner.newKey()
  await restart()
  await phone.recover(key)
  const expected = { home: 1, room, lit: true, theme: 5, objects }
  assert.deepEqual((await owner.state()).me, expected)
  assert.deepEqual((await phone.state()).me, expected)
})

test('old themes and decorations without transforms keep their original shape', async (t) => {
  const { user, restart } = await village(t)
  const owner = user(),
    guest = user()
  const { room } = (await owner.join(0)).me
  const objects = [...home.objects, { id: 'tree', x: 40, y: 65, w: 31, text: '' }]
  for (const theme of [0, 1, 2]) {
    const saved = await owner.publish({ theme, objects, lit: true })
    assert.deepEqual(saved.me, { home: 0, room, theme, objects, lit: true })
  }
  await restart()
  assert.deepEqual(await guest.room('room/0/' + room), { theme: 2, objects, notes: [] })
  assert.deepEqual((await owner.publish({ theme: 2, objects, lit: true })).me.objects, objects)
})

test('invalid themes and transforms cannot change an already published room', async (t) => {
  const { user } = await village(t)
  const owner = user()
  await owner.join(2)
  const item = { id: 'skis', x: 45, y: 60, w: 30, text: '', rot: 45, flip: true }
  const design = { theme: 4, objects: [item], lit: true }
  const saved = await owner.publish(design)
  for (const theme of [-1, 6, 3.5, '4']) await owner.publish({ ...design, theme }, 400)
  for (const patch of [
    { rot: -181 },
    { rot: 181 },
    { rot: 0.5 },
    { rot: '90' },
    { rot: null },
    { flip: 1 },
    { flip: 'false' },
    { flip: null },
    { id: 'unknown' },
  ]) {
    await owner.publish({ ...design, objects: [{ ...item, ...patch }] }, 400)
  }
  assert.deepEqual(await owner.state(), saved)
})

test('private reservation, publishing, guest notes, move, restart and complete deletion', async (t) => {
  const { user, advance, restart } = await village(t)
  const resident = user(),
    neighbor = user()
  const empty = await resident.state()
  assert.equal(empty.me, null)
  assert.equal(empty.towns.length, 3)
  assert.deepEqual(empty.towns[0].busy, [])
  const first = await resident.join(0),
    path = 'room/0/' + first.me.room
  assert.deepEqual(await resident.room(path), { theme: 0, objects: null, notes: [] })
  await neighbor.room(path, 404)
  await neighbor.post(path, 'no', 404)
  await neighbor.publish(home, 404)
  const saved = await resident.publish()
  assert.equal(saved.me.lit, true)
  assert.deepEqual(saved.towns[0].lit, [first.me.room])
  assert.deepEqual((await neighbor.room(path)).objects, home.objects)
  await neighbor.post(path, '欢迎回家')
  await neighbor.post(path, '第二条')
  await neighbor.remove(path + '/notes/0', 403)
  assert.deepEqual(await resident.remove(path + '/notes/0'), { notes: ['第二条'] })
  await resident.remove(path + '/notes/1', 404)
  const second = await resident.join(2, true)
  const next = 'room/2/' + second.me.room
  assert.deepEqual(second.me.objects, home.objects)
  await neighbor.room(path, 404)
  advance(31 * 60_000)
  await restart()
  assert.deepEqual((await resident.state()).me, second.me)
  assert.deepEqual((await neighbor.room(next)).notes, ['第二条'])
  await neighbor.remove()
  assert.deepEqual((await resident.room(next)).notes, [])
  await resident.remove()
  await neighbor.room(next, 404)
  assert.deepEqual(await resident.state(), empty)
})

test('unlit reservations expire after 30 minutes and cannot overwrite a new occupant', async (t) => {
  const { user, advance } = await village(t)
  const a = user()
  const initial = await a.join(2)
  advance(29 * 60_000)
  assert.equal((await a.join(2)).me.room, initial.me.room)
  advance(60_000 + 1)
  assert.equal((await a.state()).me, null)
  await a.publish(home, 404)
  assert.deepEqual((await a.state()).towns[2].busy, [])
})

test('rejects cross-site requests, malformed bodies, illegal objects, forged images, excessive notes', async (t) => {
  const { user } = await village(t)
  const a = user()
  await a.request('POST', 'join', { town: 0 }, 403, { Origin: 'https://other.invalid' })
  await a.request('POST', 'join', { town: 0 }, 403, { 'Sec-Fetch-Site': 'cross-site' })
  await a.request('POST', 'join', { town: 0 }, 415, { 'Content-Type': 'text/plain' })
  await a.request('POST', 'join', '{', 400)
  for (const town of [-1, 3, 0.5, '0', null]) await a.join(town, false, 400)
  const me = (await a.join(0)).me,
    path = 'room/0/' + me.room
  await a.request('DELETE', 'room', undefined, 403, { Origin: 'null' })
  const big = Buffer.from(pixel.split(',')[1], 'base64')
  big.writeUInt16LE(512, 21)
  const wrong = 'data:image/webp;base64,' + big.toString('base64')
  const bad = [
    { id: 'constructor' },
    { id: 'photo', src: 'data:image/svg+xml;base64,QQ==' },
    { id: 'photo', src: 'data:image/webp;base64,QQ==' },
    { id: 'photo', src: wrong },
    { id: 'tree', src: pixel },
    { x: -1 },
    { w: 59 },
    { text: '星'.repeat(37) },
    { owner: 'other' },
  ]
  for (const p of bad) await a.publish({ ...home, objects: [{ ...home.objects[0], ...p }] }, 400)
  await a.publish({ ...home, objects: Array(36).fill(home.objects[0]) }, 400)
  await a.publish({ ...home, objects: Array(4).fill(home.objects[1]) }, 400)
  await a.publish(' '.repeat(520 * 1024 + 1), 413)
  assert.equal((await a.state()).me.lit, false)
  await a.publish()
  await a.post(path, '      ', 400)
  await a.post(path, '好'.repeat(43), 400)
  for (let i = 0; i < 4; i++) await a.post(path, '留言')
  await a.post(path, '太快', 429)
})

test('SSE sends occupancy only, never names, images or notes', { timeout: 5000 }, async (t) => {
  const { url, user } = await village(t)
  const stream = await fetch(url + '/api/events')
  assert.match(stream.headers.get('content-type'), /text\/event-stream/)
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  async function event() {
    while (!rest.includes('\n\n')) rest += (await reader.read()).value
    const split = rest.indexOf('\n\n'),
      message = rest.slice(0, split)
    rest = rest.slice(split + 2)
    assert.match(message, /^data: /)
    return JSON.parse(message.slice(6))
  }
  const resident = user()
  try {
    assert.deepEqual(await event(), { towns: (await resident.state()).towns })
    for (const update of [() => resident.join(1), () => resident.publish(), () => resident.remove()]) {
      const { towns } = await update()
      assert.deepEqual(await event(), { towns })
    }
  } finally {
    await reader.cancel()
  }
})

test('HTTPS behind a trusted proxy uses host-only cookies and rejects an unrelated origin', async (t) => {
  const origin = 'https://village.test'
  const { url } = await village(t, { trustProxy: true, publicOrigin: origin })
  const headers = {
    'x-forwarded-proto': 'https',
    'x-forwarded-for': '127.0.0.7',
    origin,
    'content-type': 'application/json',
  }
  const response = await fetch(url + '/api/state', { headers })
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /^__Host-alpen=.{43};.*; Path=\/; HttpOnly; SameSite=Strict; Secure$/)
  assert.equal((await response.json()).me, null)
  headers.cookie = cookie.split(';')[0]
  const saved = await fetch(url + '/api/join', { method: 'POST', headers, body: '{"town":1}' })
  assert.equal((await saved.json()).me.home, 1)
  const erase = await fetch(url + '/api/room', {
    method: 'DELETE',
    headers: { ...headers, origin: 'https://sibling.test' },
  })
  assert.equal(erase.status, 403)
  await erase.text()
  assert.equal((await (await fetch(url + '/api/state', { headers })).json()).me.home, 1)
})

test('removes WebP colour profiles but preserves a valid image and alpha channel', async (t) => {
  const { user } = await village(t)
  const a = user()
  await a.join(2)
  const encoded = [
    'UklGRkYAAABXRUJQVlA4WAoAAAAgAAAABwAABwAASUNDUAQAAAB0ZXN0VlA4IBwAAAAwAQCdASoIAAgAAMAUJaQAA3AA/v5aBzC+IAAA',
    'UklGRmAAAABXRUJQVlA4WAoAAAAwAAAABwAABwAASUNDUAQAAAB0ZXN0QUxQSBEAAAABDzD/ERECIIgU/6EeIvofAgBWUDggHAAAADABAJ0BKggACAAAwBQlpAADcAD+/loHO+AYAAA=',
  ]
  const photos = encoded.map((src) => ({ ...home.objects[1], src: 'data:image/webp;base64,' + src }))
  const { me } = await a.publish({ ...home, objects: photos })
  for (const [i, photo] of me.objects.entries()) {
    const bytes = Buffer.from(photo.src.split(',')[1], 'base64')
    assert.equal(bytes.length - 8, bytes.readUInt32LE(4))
    assert.equal(bytes.includes('ICCP'), false)
    assert.equal(bytes.includes('ALPH'), i === 1)
    assert.ok(bytes.includes('VP8 '))
  }
  assert.deepEqual((await a.publish({ ...home, objects: me.objects })).me, me)
})

test('on-demand WebP fallback produces a transparent sticker that can be saved and visited', async (t) => {
  const { build } = await import('esbuild')
  const dir = mkdtempSync(join(tmpdir(), 'alpen-codec-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const outfile = join(dir, 'encode.mjs')
  await build({
    entryPoints: [join(import.meta.dirname, '..', 'src', 'room', 'encode.js')],
    outfile,
    bundle: true,
    format: 'esm',
    loader: { '.wasm': 'binary' },
  })
  const { encode } = await import(pathToFileURL(outfile))
  const data = new Uint8ClampedArray(16 * 16 * 4).fill(195)
  data[3] = 0
  const src = await encode({ data, width: 16, height: 16 }, 0.79)
  assert.match(src, /^data:image\/webp;base64,/)
  const { user } = await village(t)
  const a = user(),
    first = await a.join(0)
  await a.publish({ ...home, objects: [{ ...home.objects[1], id: 'sticker', src }] })
  const view = await user().room('room/0/' + first.me.room)
  assert.equal(view.objects[0].src, src)
})

test('serves build only, negotiates precompressed JS and honors validators', async (t) => {
  const { url } = await village(t)
  const page = await fetch(url)
  assert.equal(await page.text(), 'Alpenlicht')
  assert.equal(page.headers.get('cache-control'), 'no-cache')
  const uri = url + '/assets/main.js'
  const js = await fetch(uri, { headers: { 'accept-encoding': 'gzip' } })
  assert.equal(js.headers.get('content-encoding'), 'gzip')
  assert.match(js.headers.get('cache-control'), /immutable/)
  assert.equal(await js.text(), 'hello')
  assert.equal((await fetch(uri, { headers: { 'if-none-match': js.headers.get('etag') } })).status, 304)
  const plain = await fetch(uri, { headers: { 'accept-encoding': 'gzip;q=0' } })
  assert.equal(plain.headers.get('content-encoding'), null)
  assert.equal(await plain.text(), 'hello')
  const music = await fetch(url + '/assets/cabin-example.mp3')
  assert.equal(music.headers.get('content-type'), 'audio/mpeg')
  assert.match(music.headers.get('cache-control'), /immutable/)
  assert.equal(await music.text(), 'mock')
  const grid = await fetch(url + '/assets/camera-test.grid')
  assert.equal(grid.headers.get('content-type'), 'application/octet-stream')
  assert.equal(grid.headers.get('content-encoding'), null)
  assert.match(grid.headers.get('cache-control'), /immutable/)
  assert.deepEqual(Buffer.from(await grid.arrayBuffer()), gzipSync('grid'))
  for (const name of ['server.mjs', 'data/village.sqlite', 'assets/main.js.gz', '%2e%2e%2fserver.mjs']) {
    assert.equal((await fetch(url + '/' + name)).status, 404)
  }
})

test('pigment indices are validated and only affect catalog items', async (t) => {
  const { user } = await village(t)
  const owner = user()
  await owner.join(2)
  const item = { id: 'skis', x: 45, y: 60, w: 30, text: '', tone: 4 }
  const design = { theme: 4, objects: [item], lit: true }
  const saved = await owner.publish(design)
  for (const patch of [
    { tone: -1 },
    { tone: 5 },
    { tone: 1.5 },
    { tone: '2' },
    { tone: null },
    { id: 'photo' },
    { id: 'card' },
    { id: 'sticker' },
  ]) {
    await owner.publish({ ...design, objects: [{ ...item, ...patch }] }, 400)
  }
  assert.deepEqual(await owner.state(), saved)
})

// 只从本地随包索引查找，覆盖网段端点、压缩写法及双栈服务器返回的映射地址。
test('language suggestions use inclusive IP ranges and never guess for unknown addresses', () => {
  for (const [languages, addresses] of [
    [['zh-Hans'], ['1.0.1.0', '1.0.1.255', '::ffff:1.0.1.1', '2001:250::1']],
    [['en'], ['8.8.8.8', '::FFFF:808:808', '2001:4860:4860::8888']],
    [['de'], ['217.0.0.1', '2001:638::1']],
    [['fr'], ['90.0.0.10', '2a01:cb00::2', '2A01:CB00:0:0:0:0:0:2']],
    [['it'], ['2.32.0.1', '2001:760::1']],
    [
      ['de', 'fr', 'it'],
      ['195.186.1.111', '2a02:1200::1'],
    ],
    [
      [],
      [
        '',
        'no address',
        '8.8.8.8:80',
        '0.0.0.0',
        '127.0.0.1',
        '192.168.0.1',
        '::1',
        '::ffff:10.0.0.1',
        'fe80::1%eth0',
        '2001:db8::1',
        'ffff::1',
      ],
    ],
  ])
    for (const ip of addresses) assert.deepEqual(suggestedLanguages(ip), languages, ip)
})

test('language hints honor only the trusted last hop and create no visitor session', async (t) => {
  const direct = await village(t)
  const proxy = await village(t, { trustProxy: true })
  async function hint(host, forwarded, languages) {
    const response = await fetch(host.url + '/api/language', { headers: { 'X-Forwarded-For': forwarded } })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('set-cookie'), null)
    assert.match(response.headers.get('cache-control'), /no-store/)
    assert.deepEqual(await response.json(), { languages })
  }
  await hint(direct, '217.0.0.1', [])
  await hint(proxy, '90.0.0.10, 217.0.0.1', ['de'])
  await hint(proxy, '1.0.1.1, 2a02:1200::1', ['de', 'fr', 'it'])
  await hint(proxy, '8.8.8.8, unknown', [])
  await hint(proxy, '8.8.8.8, ::ffff:10.0.0.1', [])
  const guest = proxy.user()
  assert.equal(
    (await guest.request('GET', 'language', undefined, 403, { Origin: 'https://other.test' })).error,
    'origin'
  )
  assert.equal(guest.cookie(), '')
})

// 用实际 SSE 连接核验消息顺序。不能跳过历史或实时聊天事件，否则会掩盖跨镇串消息。
async function chatPeer(t, host, town) {
  const stream = await fetch(host.url + '/api/people?town=' + town, { signal: t.signal })
  assert.equal(stream.status, 200)
  assert.equal(stream.headers.get('set-cookie'), null)
  assert.match(stream.headers.get('content-type'), /^text\/event-stream/)
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  async function receive(kind = 'chat') {
    while (true) {
      while (!buffer.includes('\n\n')) {
        const { value, done } = await reader.read()
        assert.ok(!done, 'stream ended while waiting for ' + kind)
        buffer += value
      }
      const stop = buffer.indexOf('\n\n')
      const entry = buffer.slice(0, stop)
      buffer = buffer.slice(stop + 2)
      if (!entry.startsWith('event: ')) continue
      const [event, payload] = entry.split('\n')
      const type = event.slice(7)
      if ((type === 'people' || type === 'snow') && type !== kind) continue
      assert.equal(type, kind)
      return JSON.parse(payload.slice(6))
    }
  }
  const { id, token } = await receive('hello')
  const guest = host.user()
  const send = async (text, status = 204, extra = {}) => {
    const result = await guest.request('POST', 'people/chat', { token, text, ...extra }, status)
    assert.equal(guest.cookie(), '')
    return result?.error
  }
  return {
    id,
    token,
    send,
    receive,
    close: () => reader.cancel(),
    away: () => guest.request('POST', 'people', { token, action: 'away' }, 204),
    walk: () => guest.request('POST', 'people', { token, action: 'walk', x: 5, z: -1, yaw: 0 }, 204),
  }
}

const chatTimeout = { timeout: 8000 }
test('chat reaches the sender and indoor neighbors only in the same town', chatTimeout, async (t) => {
  const host = await village(t)
  const a = await chatPeer(t, host, 0),
    b = await chatPeer(t, host, 0),
    c = await chatPeer(t, host, 1)
  await a.walk()
  await b.walk()
  await b.away()
  await a.send('  Salut!\t 你好\n ⛄  ')
  const line = await a.receive()
  assert.ok(Number.isSafeInteger(line.at))
  assert.deepEqual(line, { from: a.id, at: line.at, text: 'Salut! 你好 ⛄' })
  assert.deepEqual(await b.receive(), line)
  // 以各自镇内的下一条消息作屏障，断言没有多余事件，不依赖等待超时。
  await c.send('Grüezi')
  assert.equal((await c.receive()).from, c.id)
  await b.send('Ciao')
  assert.deepEqual(await a.receive(), { from: b.id, at: line.at, text: 'Ciao' })
  const newGuest = await chatPeer(t, host, 1)
  assert.deepEqual(await newGuest.receive('chatHistory'), [{ from: c.id, at: line.at, text: 'Grüezi' }])
})

test(
  'chat permits only broadcast text, validates Unicode and enforces sender cooldown',
  chatTimeout,
  async (t) => {
    const host = await village(t)
    const a = await chatPeer(t, host, 1),
      b = await chatPeer(t, host, 1)
    for (const extra of [{ to: b.id }, { from: b.id }, { town: 2 }, { name: 'Bob' }, { private: true }])
      assert.equal(await a.send('Hello', 400, extra), 'invalid')
    for (const input of [
      null,
      undefined,
      5,
      [],
      {},
      '',
      '  \t\n',
      '\u200b',
      '\u0001test',
      'A\u202eB',
      '\u2066hidden',
      '\ud800',
      '界'.repeat(121),
      '🎁'.repeat(121),
    ])
      assert.equal(await a.send(input, 400), 'invalid')
    assert.equal(await a.send('a'.repeat(1601), 413), 'too_large')
    assert.equal(await a.send('Hello', 403, { token: b.id }), 'offline')
    const guest = host.user()
    await guest.request('GET', 'people/chat', undefined, 404)
    await guest.request('POST', 'people/chat', { token: a.token, text: 'offsite' }, 403, {
      Origin: 'https://other.test',
    })
    assert.equal(guest.cookie(), '')
    const text = '🎄'.repeat(120)
    await a.send(text)
    assert.equal((await b.receive()).text, text)
    host.advance(1999)
    assert.equal(await a.send('early', 429), 'chat_wait')
    host.advance(1)
    await a.send('<b>plain text</b>')
    assert.equal((await b.receive()).text, '<b>plain text</b>')
  }
)

test(
  'chat history is capped, expires after five minutes and is cleared when a town empties',
  chatTimeout,
  async (t) => {
    const host = await village(t)
    const a = await chatPeer(t, host, 2)
    const sent = []
    for (let i = 0; i < 13; i++) {
      if (i) host.advance(2000)
      await a.send('n' + i)
      sent.push(await a.receive())
    }
    const b = await chatPeer(t, host, 2)
    assert.deepEqual(await b.receive('chatHistory'), sent.slice(1))
    // 保留一个室内连接，推进至第二条消息恰好过期，第三条仍应保留。
    await a.away()
    for (let i = 0; i < 11; i++) {
      host.advance(25000)
      await a.away()
    }
    host.advance(3000)
    const c = await chatPeer(t, host, 2)
    assert.deepEqual(await c.receive('chatHistory'), sent.slice(2))
    assert.equal(await b.send('expired', 403), 'offline')
    // 新消息本应继续保留，只有镇内最后一人离场才会提前清空。
    await c.send('recent')
    assert.equal((await c.receive()).text, 'recent')
    host.advance(30000)
    assert.equal(await a.send('expired', 403), 'offline')
    assert.equal(await c.send('expired', 403), 'offline')
    const fresh = await chatPeer(t, host, 2)
    await fresh.send('First')
    assert.equal((await fresh.receive()).text, 'First')
  }
)

test('chat tokens are revoked when their event stream disconnects', chatTimeout, async (t) => {
  const host = await village(t)
  const a = await chatPeer(t, host, 0)
  await a.walk()
  const b = await chatPeer(t, host, 0)
  assert.equal((await b.receive('people')).up[0][0], a.id)
  await a.close()
  // 用服务端离场事件同步，避免依赖操作系统关闭套接字的时序。
  let gone
  do {
    gone = (await b.receive('people')).gone
  } while (!gone.includes(a.id))
  assert.equal(await a.send('disconnected', 403), 'offline')
  await b.send('still here')
  assert.equal((await b.receive()).from, b.id)
})

test('the IP chat quota applies across towns without blocking movement', chatTimeout, async (t) => {
  const host = await village(t)
  const peers = await Promise.all([0, 1, 2].map((town) => chatPeer(t, host, town)))
  for (let i = 0; i < 30; i++) {
    if (i % 10 === 0) await Promise.all(peers.map((person) => person.away()))
    await Promise.all(peers.map((person) => person.send('test ' + i)))
    host.advance(2000)
  }
  assert.equal(await peers[1].send('over quota', 429), 'too_fast')
  await peers[1].walk()
})
