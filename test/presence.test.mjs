/** @file 用可控时钟与独立的 SSE 连接验证玩家移动、赠礼、雪人、烟花和离场同步。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cpSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createVillage } from '../server.mjs'
import { clearLength, flightHeight, flightLimit, intercept } from '../src/shared/snow-flight.js'
import { testRun } from './run-line.mjs'

async function village(t, proxy = false, bounds) {
  const root = mkdtempSync(join(tmpdir(), 'alpen-people-'))
  if (bounds) {
    mkdirSync(join(root, 'none'))
    writeFileSync(join(root, 'none', 'street-bounds.dat'), JSON.stringify(bounds))
  }
  let time = Date.now(),
    server,
    base,
    headers
  async function start(dataDir) {
    server = createVillage({
      dataDir,
      distDir: join(root, 'none'),
      now: () => time,
      trustProxy: proxy,
      publicOrigin: '',
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
    headers = proxy
      ? {
          Origin: base.replace('http:', 'https:'),
          'X-Forwarded-For': '192.0.2.34',
          'X-Forwarded-Proto': 'https',
        }
      : { Origin: base }
  }
  async function stop() {
    if (!server?.listening) return
    const closed = once(server, 'close')
    server.closeStreams()
    server.close()
    server.closeAllConnections()
    await closed
  }
  async function restore() {
    await stop()
    cpSync(join(root, 'data'), join(root, 'copy'), { recursive: true })
    await start(join(root, 'copy'))
  }
  t.after(async () => {
    await stop()
    rmSync(root, { recursive: true, force: true })
  })
  await start(join(root, 'data'))
  async function request(
    route,
    body,
    status = 204,
    extra = {},
    method = body === undefined ? 'GET' : 'POST'
  ) {
    const response = await fetch(base + '/api/' + route, {
      method,
      headers: { ...headers, 'Content-Type': 'application/json', ...extra },
      body: JSON.stringify(body),
    })
    if (Array.isArray(status)) assert.ok(status.includes(response.status), route + ' ' + response.status)
    else assert.equal(response.status, status, route)
    if (route.startsWith('people')) assert.equal(response.headers.get('set-cookie'), null)
    if (response.status === 204) {
      assert.equal(await response.text(), '')
      return
    }
    const data = await response.json()
    if (response.status >= 400) assert.equal(typeof data.message, 'string')
    return data
  }
  async function connect(town, extra = {}) {
    const url = base + '/api/people?town=' + town
    const r = await fetch(url, { headers: { ...headers, ...extra } })
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('set-cookie'), null)
    assert.match(r.headers.get('content-type'), /^text\/event-stream/)
    assert.equal(r.headers.get('x-accel-buffering'), 'no')
    assert.match(r.headers.get('cache-control'), /no-transform/)
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    async function event(type) {
      while (true) {
        while (!buffer.includes('\n\n')) {
          const { value, done } = await reader.read()
          assert.ok(!done, 'Stream ended before ' + type)
          buffer += value
        }
        const i = buffer.indexOf('\n\n'),
          line = buffer.slice(0, i)
        buffer = buffer.slice(i + 2)
        if (line.startsWith(':')) continue
        const [head, data] = line.split('\n')
        const kind = data ? head.slice(7) : 'message'
        if (kind === type) return JSON.parse((data || head).slice(6))
      }
    }
    const occupancy = await event('message')
    assert.deepEqual(Object.keys(occupancy), ['towns'])
    const { id, token } = await event('hello')
    assert.match(id, /^[a-f0-9]{12}$/)
    assert.match(token, /^[\w-]{22}$/)
    const initial = await event('people')
    const snapshot = await event('snow')
    assert.equal(snapshot.kind, 'sync')
    assert.ok(Array.isArray(snapshot.list))
    return {
      id,
      token,
      event,
      initial,
      snowmen: snapshot.list,
      close: () => reader.cancel(),
      snow: (data, status = 200) => request('people/snow', { token, ...data }, status),
      move: (data, status) => request('people', { token, ...data }, status),
      gift: (to, gift, status) => request('people/gift', { token, to, gift }, status),
    }
  }
  return {
    request,
    connect,
    restore,
    advance: (ms) => {
      time += ms
    },
  }
}

const idle = { x: 0, z: 0, yaw: 0, action: 'idle' }
const away = { action: 'away' }
const empty = { up: [], gone: [] }
const timeout = { timeout: 6500 }
const downhill = { x: 4.5, z: -885, yaw: 2.1, action: 'ski', alt: 6.1, spin: 5.04 }
const pose = {
  flip: -3.14159,
  lean: 0.6,
  grab: 1,
  air: 5.1524,
  skiPitch: -0.34,
  tumble: 0,
  charge: 0.5,
  isGap: 1,
}

test(
  'same browser tabs see anonymous movement and departures, with the shared occupancy feed',
  timeout,
  async (t) => {
    const { connect, request, advance } = await village(t, true)
    const same = { Cookie: '__Host-alpen=' + 'a'.repeat(43) }
    const a = await connect(0, same),
      b = await connect(0, same)
    assert.notEqual(a.id, b.id)
    assert.notEqual(a.token, b.token)
    assert.deepEqual(a.initial, empty)
    await a.move(idle)
    const standing = { up: [[a.id, 0, 0, 0, 'idle', 0, 0]], gone: [] }
    assert.deepEqual(await b.event('people'), standing)
    assert.deepEqual((await connect(0)).initial, standing)
    assert.deepEqual((await connect(1)).initial, empty)
    await a.move({ x: 120, z: -120, yaw: 1.23456, action: 'ski', alt: 2.75, spin: 3.14 })
    assert.deepEqual(await b.event('people'), { up: [[a.id, 120, -120, 1.235, 'ski', 2.75, 3.14]], gone: [] })
    await a.move(away)
    assert.deepEqual(await b.event('people'), { up: [], gone: [a.id] })
    advance(1000)
    await a.move({ ...idle, action: 'walk' })
    assert.deepEqual(await b.event('people'), { up: [[a.id, 0, 0, 0, 'walk', 0, 0]], gone: [] })
    const home = await request('join', { town: 2 }, 200, same)
    assert.deepEqual(await b.event('message'), { towns: home.towns })
    await a.close()
    assert.deepEqual(await b.event('people'), { up: [], gone: [a.id] })
    await a.move(idle, 403)
    const fresh = await connect(1, same)
    assert.notEqual(fresh.token, a.token)
    assert.deepEqual(fresh.initial, empty)
  }
)

test(
  'downhill poses reach only this slope and can return to the original short format',
  timeout,
  async (t) => {
    const { connect } = await village(t)
    const rider = await connect(2),
      watcher = await connect(2)
    const base = [rider.id, 4.5, -885, 2.1, 'ski', 6.1, 5.04]
    const airborne = { up: [[...base, -3.142, 0.6, 1, 5.152, -0.34, 0, 0.5, 1]], gone: [] }
    await rider.move({ ...downhill, ...pose })
    assert.deepEqual(await watcher.event('people'), airborne)
    assert.deepEqual((await connect(2)).initial, airborne)
    assert.deepEqual((await connect(1)).initial, empty)
    await rider.move({ ...downhill, ...pose, grab: 0, isGap: 0 })
    assert.deepEqual(await watcher.event('people'), {
      up: [[...base, -3.142, 0.6, 0, 5.152, -0.34, 0, 0.5, 0]],
      gone: [],
    })
    await rider.move(downhill)
    assert.deepEqual(await watcher.event('people'), { up: [base], gone: [] })
  }
)

test('only skiers may enter the upper course and all eight trick fields are bounded', timeout, async (t) => {
  const { connect, advance } = await village(t)
  const rider = await connect(0)
  await rider.move({ ...idle, z: -120.001 }, 400)
  await rider.move({ ...idle, action: 'walk', z: -600 }, 400)
  await rider.move({ ...idle, action: 'walk', ...pose }, 400)
  advance(500)
  for (const patch of [
    { z: -885.01 },
    { z: 121 },
    { flip: 101 },
    { lean: -1.01 },
    { grab: 2 },
    { air: 36 },
    { skiPitch: 5 },
    { tumble: 1.1 },
    { charge: 2 },
    { grab: -0.1 },
    { charge: -0.1 },
    { tumble: -0.1 },
    { air: -1 },
    { isGap: 0.5 },
    { isGap: 2 },
    { air: '1' },
    { isGap: undefined },
    { flip: undefined },
  ]) {
    await rider.move({ ...downhill, ...pose, ...patch }, 400)
    advance(200)
  }
  assert.deepEqual((await connect(0)).initial, empty)
  await rider.move({ ...idle, action: 'walk', z: -120 })
  const neighbor = await connect(0)
  assert.deepEqual(neighbor.initial.up, [[rider.id, 0, -120, 0, 'walk', 0, 0]])
  // 被拒绝的位置上报不能改变赠礼距离的判定依据。
  await neighbor.move(idle)
  await rider.move({ ...downhill, x: 0, z: 0, ...pose, air: -1 }, 400)
  await rider.gift(neighbor.id, 2, 409)
})

const berry = { coat: 'berry', scarf: 'ice', hat: 'bear' }

test(
  'an outfit reaches the same town with the first pose, a change, a return and a late join',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0),
      b = await connect(0),
      far = await connect(1)
    const standing = [a.id, 0, 0, 0, 'idle', 0, 0]
    const worn = [a.id, 'berry', 'ice', 'bear']
    // 在屋里先换好衣服，同镇旅人要等他上街才收到。
    await a.move({ ...away, look: berry })
    await a.move(idle)
    assert.deepEqual(await b.event('people'), { up: [standing], gone: [], looks: [worn] })
    assert.deepEqual((await connect(0)).initial, { up: [standing], gone: [], looks: [worn] })
    assert.deepEqual((await connect(1)).initial, empty)
    await a.move({ ...idle, x: 1 })
    assert.deepEqual(await b.event('people'), { up: [[a.id, 1, 0, 0, 'idle', 0, 0]], gone: [] })
    advance(1000)
    // 站着不动也能换装，姿态照常随这次上报更新。
    await a.move({ ...idle, x: 1, look: { ...berry, hat: 'santa' } })
    const change = await b.event('people')
    assert.deepEqual(change.looks, [[a.id, 'berry', 'ice', 'santa']])
    assert.deepEqual(change.gone, [])
    await a.move(away)
    assert.deepEqual(await b.event('people'), { up: [], gone: [a.id] })
    await a.move(idle)
    assert.deepEqual(await b.event('people'), {
      up: [standing],
      gone: [],
      looks: [[a.id, 'berry', 'ice', 'santa']],
    })
    await far.move(idle)
    const next = await far.event('people')
    assert.deepEqual(next, { up: [[far.id, 0, 0, 0, 'idle', 0, 0]], gone: [] })
  }
)

test('players without an outfit keep the original message format', timeout, async (t) => {
  const { connect } = await village(t)
  const old = await connect(0),
    b = await connect(0)
  await old.move({ ...downhill, ...pose })
  assert.deepEqual(Object.keys(await b.event('people')), ['up', 'gone'])
  assert.deepEqual(Object.keys((await connect(0)).initial), ['up', 'gone'])
  await b.move({ ...idle, look: berry })
  const mixed = await old.event('people')
  // 旧页面只读取 up 和 gone，它们的内容与次序都没有变化。
  const { up, gone, looks } = mixed.looks ? mixed : await old.event('people')
  assert.ok(up.some((row) => row.length === 7 && row[0] === b.id))
  assert.deepEqual(gone, [])
  assert.deepEqual(looks, [[b.id, 'berry', 'ice', 'bear']])
})

test(
  'outfits outside the whitelist are refused without moving or dressing the player',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0)
    await a.move({ ...idle, look: berry })
    for (const look of [
      null,
      'berry',
      ['berry', 'ice', 'bear'],
      {},
      { coat: 'berry', scarf: 'ice' },
      { ...berry, extra: 1 },
      { ...berry, coat: '#cf3134' },
      { ...berry, coat: 0xcf3134 },
      { ...berry, coat: 'toString' },
      { ...berry, scarf: '<b>' },
      { ...berry, scarf: 'berry' },
      { ...berry, hat: ['bear'] },
      { ...berry, hat: 'crown' },
    ]) {
      advance(200)
      await a.move({ ...idle, x: 3, look }, 400)
    }
    assert.deepEqual((await connect(0)).initial, {
      up: [[a.id, 0, 0, 0, 'idle', 0, 0]],
      gone: [],
      looks: [[a.id, 'berry', 'ice', 'bear']],
    })
    // 姿态无效时，附带的有效外观也不会生效。
    advance(200)
    await a.move({ ...idle, x: 999, look: { ...berry, hat: 'santa' } }, 400)
    assert.equal((await connect(0)).initial.looks[0][3], 'bear')
  }
)

test('the longest skiing report still fits the request limit with an outfit', timeout, async (t) => {
  const { connect } = await village(t)
  const a = await connect(0)
  await a.move({
    x: -119.999,
    z: -884.999,
    yaw: -99.999,
    action: 'ski',
    alt: 29.999,
    spin: -99.999,
    flip: -99.999,
    lean: -0.999,
    grab: 0.999,
    air: 34.999,
    skiPitch: -1.499,
    tumble: 0.999,
    charge: 0.999,
    isGap: 1,
    look: { coat: 'tangerine', scarf: 'pumpkin', hat: 'trapper' },
  })
  assert.equal((await connect(0)).initial.looks[0][1], 'tangerine')
})

test('gifts are private, same-town, within five metres, and throttled', timeout, async (t) => {
  const { connect, advance } = await village(t)
  const a = await connect(2),
    b = await connect(2),
    c = await connect(2),
    other = await connect(1)
  await a.move(idle)
  await c.move(idle)
  await other.move(idle)
  await a.gift(a.id, 2, 400)
  await a.gift(other.id, 2, 404)
  await a.gift(b.id, 2, 404)
  await b.move({ ...idle, x: 3, z: 4.01 })
  await a.gift(b.id, 2, 409)
  await b.move({ ...idle, x: 3, z: 4 })
  await a.gift(b.id, '0', 400)
  await a.gift(b.id, 3, 400)
  await a.gift(b.id, 0, 400)
  for (let i = 0; i < 8; i++) {
    await a.gift(b.id, 2)
    assert.deepEqual(await b.event('gift'), { from: a.id, gift: 2 })
    await a.gift(b.id, 2, 429)
    advance(3000)
  }
  await a.gift(b.id, 2, 429)
  await b.gift(c.id, 2)
  // 此前的私下赠礼不应出现在旁观者的事件流里。
  assert.deepEqual(await c.event('gift'), { from: b.id, gift: 2 })
  await b.move(away)
  await a.gift(b.id, 2, 404)
  await b.gift(a.id, 2, 404)
})

test(
  'stale connections and stale tokens are evicted even when a tab never posted a position',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(1),
      b = await connect(1),
      silent = await connect(1)
    await a.move(idle)
    await b.event('people')
    advance(20_000)
    await b.move(away)
    advance(10_001)
    assert.deepEqual(await b.event('people'), { up: [], gone: [a.id] })
    await a.move(idle, 403)
    await silent.move(idle, 403)
    await b.move(idle)
    assert.deepEqual((await connect(1)).initial.up, [[b.id, 0, 0, 0, 'idle', 0, 0]])
  }
)

test(
  'invalid origins, positions, extra data, oversized bodies and position floods are rejected',
  timeout,
  async (t) => {
    const { connect, request, advance } = await village(t)
    for (const path of ['people', 'people?town=', 'people?town=3', 'people?town=0&town=1']) {
      await request(path, undefined, 400)
    }
    await request('people?town=0', undefined, 403, { Origin: 'https://elsewhere.test' })
    const a = await connect(0)
    await request('people', { ...idle, token: a.token }, 403, { 'Sec-Fetch-Site': 'cross-site' })
    await request('people', { ...idle, token: a.id }, 403)
    await request('people', { token: a.token, text: 'a'.repeat(513) }, 413)
    await request('people', idle, 415, { 'Content-Type': 'text/plain' })
    for (const patch of [
      { x: 121 },
      { z: -121 },
      { yaw: '1' },
      { action: 'run' },
      { alt: -1 },
      { spin: null },
      { user: 1 },
      { town: 1 },
    ]) {
      await a.move({ ...idle, ...patch }, 400)
      advance(250)
    }
    await a.move(idle)
    await a.move(idle)
    await a.move(idle)
    await a.move(idle, 429)
    advance(200)
    await a.move(idle)
  }
)

test('each town has its own 32-player ceiling, including pending streams', timeout, async (t) => {
  const { connect, request, advance } = await village(t)
  const tabs = await Promise.all(Array.from({ length: 32 }, () => connect(0)))
  assert.equal(new Set(tabs.map((a) => a.id)).size, 32)
  await request('people?town=0', undefined, 503)
  await connect(1)
  advance(30_001)
  await connect(0)
})

const browser = (n) => ({ Cookie: 'alpen=' + String(n).padStart(43, '0') })
const ginger = { gift: 0, color: 4, pattern: 2, mark: '雪' }
const candy = { gift: 1, color: 0, pattern: 3, mark: 'M' }
const home = { theme: 1, objects: [], lit: true }

test(
  'baking requires a lit home, validates designs and limits inventory even with simultaneous requests',
  timeout,
  async (t) => {
    const { request } = await village(t)
    const jar = browser(1)
    const bake = (data, status = 200) => request('treats', data, status, jar)
    assert.deepEqual(await bake(), { treats: [] })
    await bake(ginger, 403)
    await request('join', { town: 1 }, 200, jar)
    await bake(ginger, 403)
    await request('room', home, 200, jar, 'PUT')
    for (const bad of [
      { mark: '🍭' },
      { mark: '12' },
      { mark: '<' },
      { pattern: 4 },
      { color: 5 },
      { gift: 2 },
      { id: 1 },
    ]) {
      await bake({ ...ginger, ...bad }, 400)
    }
    const results = await Promise.all(
      Array.from({ length: 13 }, (_, i) => bake({ ...candy, mark: i % 2 ? '' : '5' }, [200, 409]))
    )
    assert.equal(results.filter((r) => r.error === 'basket_full').length, 1)
    const { treats } = await bake()
    assert.equal(treats.length, 12)
    assert.equal(new Set(treats.map((item) => item.id)).size, 12)
  }
)

test(
  'custom gifts travel once and only from the right inventory; moving preserves it and leaving clears it',
  timeout,
  async (t) => {
    const { request, connect, advance } = await village(t)
    const jar = browser(1),
      stranger = browser(2)
    const basket = () => request('treats', undefined, 200, jar)
    await request('join', { town: 0 }, 200, jar)
    await request('room', home, 200, jar, 'PUT')
    await request('treats', ginger, 200, jar)
    const saved = await request('treats', candy, 200, jar)
    const [cookie, stick] = saved.treats
    assert.ok(Number.isSafeInteger(cookie.id))
    assert.deepEqual(cookie, { id: cookie.id, ...ginger })
    await request('join', { town: 1, move: true }, 200, jar)
    assert.deepEqual(await basket(), saved)
    assert.deepEqual(await request('treats', undefined, 200, stranger), { treats: [] })
    const a = await connect(1, jar),
      b = await connect(1, stranger)
    await a.move(idle)
    await b.move({ ...idle, z: 10 })
    const send = (item, status = 204, headers = jar) =>
      request('people/gift', { token: a.token, to: b.id, gift: item.gift, treatId: item.id }, status, headers)
    await send(cookie, 409)
    await b.move(idle)
    await send(cookie, 404, stranger)
    await send({ ...cookie, gift: 1 }, 404)
    assert.deepEqual(await basket(), saved)
    await send(cookie)
    assert.deepEqual(await b.event('gift'), { from: a.id, gift: 0, treat: ginger })
    await send(stick, 429)
    assert.deepEqual(await basket(), { treats: [stick] })
    advance(3100)
    await send(cookie, 404)
    await send(stick)
    assert.deepEqual(await b.event('gift'), { from: a.id, gift: 1, treat: candy })
    const refill = await request('treats', ginger, 200, jar)
    assert.notEqual(refill.treats[0].id, cookie.id)
    await request('room', undefined, 200, jar, 'DELETE')
    assert.deepEqual(await basket(), { treats: [] })
  }
)

test(
  'only replayed runs score, in distinct towns, and ties keep the earlier entry ahead',
  timeout,
  async (t) => {
    const { request } = await village(t)
    const a = browser(1),
      b = browser(2),
      normal = testRun(0, 1),
      flips = testRun(0, 3)
    assert.ok(normal.state.qualified && flips.state.qualified)
    assert.ok(flips.state.score > normal.state.score)
    const get = (jar, town = 0) => request('scores?town=' + town, undefined, 200, jar)
    const submit = (jar, race) => request('scores', race.body, 200, jar)
    const first = await submit(a, normal)
    assert.equal(first.best, true)
    assert.equal(first.result.score, normal.state.score)
    assert.deepEqual(first.me, { rank: 1, ...first.result })
    const second = await submit(b, normal)
    assert.equal(second.me.rank, 2)
    assert.notEqual(first.me.name, second.me.name)
    assert.equal((await submit(a, normal)).best, false)
    assert.equal((await get(a)).me.rank, 1)
    assert.deepEqual(await get(a, 1), { scores: [], me: null })
    const better = await submit(b, flips)
    assert.equal(better.best, true)
    const { score, trick, gates, elapsed } = flips.state
    assert.ok(trick > 0)
    assert.deepEqual(better.result, {
      name: second.me.name,
      score,
      trick,
      gates,
      ms: Math.round(elapsed * 1000),
    })
    assert.deepEqual(better.scores, [better.result, first.result])
    assert.equal((await submit(b, normal)).best, false)
    assert.deepEqual((await get(b)).me, { rank: 1, ...better.result })
    assert.equal((await get(a)).me.rank, 2)
    assert.deepEqual(await get(browser(3)), { scores: better.scores, me: null })
  }
)

test(
  'the scoreboard retains at most 100 results per slope and publicly shows ten',
  { timeout: 20_000 },
  async (t) => {
    const { request } = await village(t)
    const { body } = testRun(2, 1)
    for (let i = 1; i <= 100; i++) {
      const data = await request('scores', body, 200, browser(i))
      assert.equal(data.me.rank, i)
      assert.equal(data.scores.length, Math.min(i, 10))
    }
    const last = await request('scores', body, 200, browser(101))
    assert.equal(last.me, null)
    assert.equal(last.best, false)
    assert.equal((await request('scores', testRun(2, 3).body, 200, browser(101))).me.rank, 1)
    assert.equal((await request('scores?town=2', undefined, 200, browser(100))).me, null)
  }
)

test(
  'passing enough gates without landing a trick does not qualify, even at the finish',
  timeout,
  async (t) => {
    const { request } = await village(t)
    const { state, body } = testRun(1, 0)
    assert.ok(state.finished && state.gates >= state.quota)
    assert.equal(state.trick, 0)
    assert.equal(state.qualified, false)
    const jar = browser(1)
    assert.equal((await request('scores', body, 400, jar)).error, 'unfinished')
    assert.equal((await request('scores', { town: 1, inputs: [[0, 0, 180]] }, 400, jar)).error, 'unfinished')
    assert.deepEqual(await request('scores?town=1', undefined, 200, jar), { scores: [], me: null })
    assert.equal((await request('scores', testRun(1, 1).body, 200, jar)).me.rank, 1)
  }
)

test('forged results and malformed compressed runs are rejected before ranking', timeout, async (t) => {
  const { request } = await village(t)
  await request('scores?town=3', undefined, 400)
  const { body } = testRun(0, 1)
  for (const patch of [
    { score: 1e7 },
    { elapsed: 1 },
    { town: 3 },
    { inputs: [] },
    { inputs: [[0, 0]] },
    { inputs: [[101, 0, 1]] },
    { inputs: [[1.3, 1, 1]] },
    { inputs: [[0, 64, 1]] },
  ]) {
    assert.equal((await request('scores', { ...body, ...patch }, 400, browser(1))).error, 'invalid')
  }
  await request('scores', body, 429, browser(1))
  for (const inputs of [
    [[0, -1, 1]],
    [[0, 1.5, 1]],
    [[0, 0, 0]],
    [[0, 0, 1.5]],
    [[0, 0, '20']],
    [
      [0, 0, 180],
      [0, 0, 8821],
    ],
    Array(9001).fill([0, 0, 1]),
    [...body.inputs, [0, 0, 1]],
  ]) {
    assert.equal((await request('scores', { town: 0, inputs }, 400, browser(2))).error, 'invalid')
  }
  const padded = structuredClone(body)
  padded.inputs.at(-1)[2]++
  assert.equal((await request('scores', padded, 400, browser(3))).error, 'invalid')
  const malformed = { town: 0, inputs: [[0, 0, { toString: null }]] }
  assert.equal((await request('scores', malformed, 400, browser(3))).error, 'invalid')
  assert.deepEqual(await request('scores?town=0', undefined, 200, browser(1)), { scores: [], me: null })
})

test(
  'a cold backup restores inventory and rankings without player positions or access tokens',
  timeout,
  async (t) => {
    const { request, connect, restore } = await village(t)
    const jar = browser(1)
    await request('join', { town: 0 }, 200, jar)
    await request('room', home, 200, jar, 'PUT')
    const basket = await request('treats', candy, 200, jar)
    const { scores, me } = await request('scores', testRun(0, 3).body, 200, jar)
    const a = await connect(0, jar)
    await a.move(idle)
    await restore()
    assert.deepEqual(await request('treats', undefined, 200, jar), basket)
    assert.deepEqual(await request('scores?town=0', undefined, 200, jar), { scores, me })
    assert.deepEqual((await connect(0, jar)).initial, empty)
    await a.move(idle, 403)
  }
)

const toss = { kind: 'throw', yaw: 0 },
  stack = { kind: 'build', yaw: 0, distance: 3 },
  pack = { kind: 'pack' }
const continueSnow = (man) => ({ kind: 'build', man: man.id })
const finish = { kind: 'finish' }
async function buildStep(player, advance, data = stack, balls = 3) {
  assert.deepEqual(await player.snow(data), { balls, wait: 2000 })
  advance(2000)
  assert.deepEqual(await player.snow(finish), { balls })
}

// 推进模拟时钟后以事件流确认命中，避免依赖真实计时器的调度顺序。
async function impact(actor, advance, balls, ms = 1000, throwData = toss) {
  assert.deepEqual(await actor.snow(throwData), { balls })
  const shot = await actor.event('snow')
  assert.equal(shot.kind, 'throw')
  assert.equal(shot.from, actor.id)
  assert.match(shot.id, /^[a-f0-9]{10}$/)
  advance(ms)
  const hit = await actor.event('snow')
  assert.equal(hit.kind, 'hit')
  assert.equal(hit.id, shot.id)
  assert.equal(hit.from, actor.id)
  return { shot, hit }
}

test('snowball inventory, refill limits and cooldowns belong to a single connection', timeout, async (t) => {
  const { connect, advance } = await village(t)
  const a = await connect(0),
    b = await connect(0)
  await a.move({ ...idle, x: 8, z: 7 })
  await b.move({ ...idle, x: 17, z: 6 })
  for (const remaining of [2, 1, 0]) {
    assert.deepEqual(await a.snow(toss), { balls: remaining })
    assert.equal((await a.snow(toss, 429)).error, 'snow_wait')
    assert.equal((await a.snow(pack, 429)).error, 'snow_wait')
    advance(365)
  }
  assert.equal((await a.snow(toss, 409)).error, 'empty')
  assert.deepEqual(await a.snow(pack), { balls: 3 })
  advance(379)
  assert.equal((await a.snow(toss, 429)).error, 'snow_wait')
  advance(1)
  assert.deepEqual(await a.snow(pack), { balls: 6 })
  advance(380)
  assert.deepEqual(await a.snow(pack), { balls: 6 })
  assert.deepEqual(await b.snow(toss), { balls: 2 })
  advance(380)
  assert.deepEqual(await a.snow(toss), { balls: 5 })
  advance(30_001)
  assert.equal((await a.snow(pack, 403)).error, 'offline')
})

test(
  'building and three hits synchronize the snowman and its damage to late joiners in one town',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const owner = await connect(1),
      watcher = await connect(1),
      other = await connect(2)
    await owner.move({ ...idle, x: 3.5, z: 26 })
    assert.deepEqual(owner.snowmen, [])
    assert.deepEqual(await owner.snow(stack), { balls: 3, wait: 2000 })
    advance(1999)
    assert.equal((await owner.snow(stack, 429)).error, 'snow_wait')
    assert.equal((await owner.snow(finish, 429)).error, 'snow_wait')
    assert.deepEqual((await connect(1)).snowmen, [])
    advance(1)
    assert.deepEqual(await owner.snow(finish), { balls: 3 })
    const built = await owner.event('snow'),
      { man } = built
    assert.equal(built.kind, 'build')
    assert.equal(built.from, owner.id)
    assert.match(man.id, /^[a-f0-9]{12}$/)
    assert.deepEqual(man, {
      id: man.id,
      x: 3.5,
      z: 23,
      yaw: 3.142,
      stage: 1,
      big: false,
      hp: 3,
      until: man.until,
    })
    assert.deepEqual(await watcher.event('snow'), built)
    assert.equal((await owner.snow(finish, 409)).error, 'snow_start')
    assert.deepEqual((await connect(1)).snowmen, [man])
    assert.deepEqual((await connect(0)).snowmen, [])
    for (const stage of [2, 3]) {
      assert.deepEqual(await owner.snow(continueSnow(man)), { balls: 3, wait: 2000 })
      advance(1999)
      assert.equal((await owner.snow(finish, 429)).error, 'snow_wait')
      assert.deepEqual((await connect(1)).snowmen, [man])
      advance(1)
      assert.deepEqual(await owner.snow(finish), { balls: 3 })
      man.stage = stage
      const update = { kind: 'build', from: owner.id, man }
      assert.deepEqual(await owner.event('snow'), update)
      assert.deepEqual(await watcher.event('snow'), update)
      assert.deepEqual((await connect(1)).snowmen, [man])
    }
    for (const hp of [2, 1, 0]) {
      const { shot, hit } = await impact(owner, advance, hp, 400)
      assert.deepEqual(await watcher.event('snow'), shot)
      assert.deepEqual(hit, { kind: 'hit', id: shot.id, from: owner.id, x: 3.5, z: 23.62, man: man.id, hp })
      assert.deepEqual(await watcher.event('snow'), hit)
      assert.deepEqual((await connect(1)).snowmen, hp ? [{ ...man, hp }] : [])
    }
    assert.equal((await owner.snow(continueSnow(man), 404)).error, 'snow_gone')
    // 以本镇完成堆雪为同步点，确认另一镇没有收到这次事件。
    await other.move({ ...idle, x: 3.5, z: 26 })
    await buildStep(other, advance)
    const next = await other.event('snow')
    assert.equal(next.kind, 'build')
    assert.equal(next.from, other.id)
    assert.notEqual(next.man.id, man.id)
  }
)

test(
  'a second builder immediately makes a giant, preserving earlier damage and original expiry',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const creator = await connect(0),
      helper = await connect(0),
      another = await connect(0)
    await creator.move(idle)
    await helper.move({ ...idle, x: 4.8, z: -3 })
    await another.move({ ...idle, x: 2, z: -3 })
    await buildStep(creator, advance)
    const start = await creator.event('snow'),
      { man } = start
    assert.deepEqual(await helper.event('snow'), start)
    const { hit, shot } = await impact(creator, advance, 2, 400)
    assert.equal(hit.hp, 2)
    assert.deepEqual(await helper.event('snow'), shot)
    assert.deepEqual(await helper.event('snow'), hit)
    const step = continueSnow(man)
    assert.deepEqual(await another.snow(step), { balls: 3, wait: 2000 })
    await buildStep(helper, advance, step)
    assert.equal((await another.snow(finish, 409)).error, 'snow_changed')
    assert.equal((await another.snow(finish, 409)).error, 'snow_start')
    const giant = { ...man, stage: 2, big: true, hp: 2 }
    const second = { kind: 'build', from: helper.id, man: giant }
    assert.deepEqual(await helper.event('snow'), second)
    assert.deepEqual(await creator.event('snow'), second)
    assert.deepEqual((await connect(0)).snowmen, [giant])
    await buildStep(creator, advance, step, 2)
    const done = { ...giant, stage: 3 }
    const third = { kind: 'build', from: creator.id, man: done }
    assert.deepEqual(await creator.event('snow'), third)
    assert.deepEqual(await helper.event('snow'), third)
    assert.equal((await another.snow(step, 409)).error, 'snow_done')
    assert.deepEqual((await connect(0)).snowmen, [done])
    const finalHit = await impact(creator, advance, 1, 400)
    assert.equal(finalHit.hit.hp, 1)
    assert.equal(finalHit.hit.z, -2.008)
  }
)

test(
  'building rejects spoofed, distant, expired and cross-town targets without consuming the cooldown',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const creator = await connect(0),
      other = await connect(1),
      near = await connect(0)
    await creator.move(idle)
    await other.move(idle)
    await near.move({ ...idle, x: 4.801, z: -3 })
    await buildStep(creator, advance)
    const { man } = await creator.event('snow'),
      step = continueSnow(man)
    for (const patch of [
      { man: 'abc' },
      { man: null },
      { man: [man.id] },
      { man: 1 },
      { yaw: 0 },
      { distance: 0 },
      { kind: 'throw', yaw: 0 },
      { kind: 'pack' },
      { hp: 3 },
      { stage: 2 },
      { big: true },
      { pitch: 0.2 },
    ]) {
      assert.equal((await near.snow({ ...step, ...patch }, 400)).error, 'invalid')
    }
    assert.equal((await near.snow({ ...step, man: 'aaaaaaaaaaaa' }, 404)).error, 'snow_gone')
    assert.equal((await other.snow(step, 404)).error, 'snow_gone')
    assert.equal((await near.snow(step, 409)).error, 'too_far')
    await near.move(idle)
    await buildStep(near, advance, step)
    advance(897_999)
    const last = await connect(0)
    assert.deepEqual(last.snowmen, [{ ...man, big: true, stage: 2 }])
    await last.move(idle)
    assert.deepEqual(await last.snow(step), { balls: 3, wait: 2000 })
    advance(2000)
    assert.equal((await last.snow(finish, 404)).error, 'snow_gone')
    assert.equal((await last.snow(step, 404)).error, 'snow_gone')
    assert.deepEqual(await last.event('snow'), { kind: 'melt', id: man.id })
    await buildStep(last, advance, { ...stack, distance: 0 })
    const base = await last.event('snow')
    assert.equal(base.man.x, 0)
    assert.equal(base.man.z, 0)
    assert.equal(base.man.stage, 1)
  }
)

test(
  'a throw hits the nearest present walker and broadcasts the slow duration only in that town',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0),
      b = await connect(0),
      c = await connect(0),
      elsewhere = await connect(1)
    await a.move({ ...idle, x: 6, z: 25 })
    await b.move({ ...idle, x: 6, z: 15 })
    await c.move({ ...idle, x: 6, z: 20, action: 'walk' })
    await elsewhere.move({ ...idle, x: 6, z: 23 })
    const { shot, hit } = await impact(a, advance, 2, 600)
    assert.deepEqual(shot, {
      kind: 'throw',
      id: shot.id,
      from: a.id,
      x: 6,
      z: 25,
      dx: 0,
      dz: -1,
      speed: 19,
      limit: 18,
    })
    assert.deepEqual(hit, { kind: 'hit', id: shot.id, from: a.id, x: 6, z: 20.57, player: c.id, slow: 2600 })
    for (const p of [b, c]) {
      assert.deepEqual(await p.event('snow'), shot)
      assert.deepEqual(await p.event('snow'), hit)
    }
    await c.move(away)
    await b.move({ ...idle, x: 6, z: 6 })
    const miss = await impact(a, advance, 1)
    assert.deepEqual(miss.hit, { kind: 'hit', id: miss.shot.id, from: a.id, x: 6, z: 7 })
    const local = await impact(elsewhere, advance, 2)
    assert.deepEqual(local.hit, { kind: 'hit', id: local.shot.id, from: elsewhere.id, x: 6, z: 5 })
  }
)

test(
  'snow activity requires an on-foot pose and valid inputs, including when changing towns',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0)
    for (const action of [pack, stack, toss]) assert.equal((await a.snow(action, 409)).error, 'outside')
    await a.move(downhill)
    assert.equal((await a.snow(stack, 409)).error, 'outside')
    await a.move(away)
    assert.equal((await a.snow(toss, 409)).error, 'outside')
    await a.move({ ...idle, x: 2, z: 23 })
    for (const body of [
      { kind: 'hit' },
      { ...stack, distance: 3.41 },
      { ...stack, distance: -0.01 },
      { ...stack, distance: null },
      { ...toss, yaw: 8 },
      { ...toss, yaw: '1' },
      { ...toss, player: a.id },
      { ...stack, hp: 5 },
      { ...pack, balls: 17 },
      { ...toss, town: 1 },
      { ...toss, pitch: null },
      { ...toss, pitch: '0' },
      { ...toss, pitch: -1.081 },
      { ...toss, pitch: 1.121 },
      { ...stack, pitch: 0 },
      { ...pack, pitch: 0 },
      { ...finish, yaw: 0 },
      { ...finish, distance: 1 },
      { ...finish, pitch: 0 },
    ]) {
      assert.equal((await a.snow(body, 400)).error, 'invalid')
    }
    await buildStep(a, advance)
    const { man } = await a.event('snow')
    advance(30_001)
    const next = await connect(1)
    assert.deepEqual(next.snowmen, [])
    assert.equal((await a.snow(pack, 403)).error, 'offline')
    assert.deepEqual((await connect(0)).snowmen, [man])
  }
)

test('street walls stop projectiles and keep snowmen in front of a facade', timeout, async (t) => {
  const wall = [4, 20, 1, 2, 0, 1]
  const { connect, advance } = await village(t, false, [[wall], [], []])
  const a = await connect(0),
    b = await connect(0)
  await a.move({ ...idle, x: 4, z: 24 })
  await b.move({ ...idle, x: 4, z: 17 })
  const { shot, hit } = await impact(a, advance, 2)
  assert.equal(shot.limit, 3)
  assert.deepEqual(hit, { kind: 'hit', id: shot.id, from: a.id, x: 4, z: 21 })
  await buildStep(a, advance, { ...stack, distance: 3.4 }, 2)
  const { man } = await a.event('snow')
  assert.equal(man.z, 21.38)
})

test(
  'only the newest 48 snowmen survive and melting reaches spectators after their maker leaves',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(2),
      created = []
    for (let k = 0; k < 49; k++) {
      await a.move({ ...idle, x: (k % 7) * 4 - 12, z: Math.floor(k / 7) * 4 + 9 })
      await buildStep(a, advance)
      if (k === 48) assert.deepEqual(await a.event('snow'), { kind: 'melt', id: created[0].id })
      const next = await a.event('snow')
      assert.equal(next.kind, 'build')
      created.push(next.man)
    }
    assert.deepEqual((await connect(2)).snowmen, created.slice(1))
    advance(880_000)
    const spectator = await connect(2)
    assert.equal(spectator.snowmen.at(-1).id, created.at(-1).id)
    advance(20_000)
    for (const item of spectator.snowmen)
      assert.deepEqual(await spectator.event('snow'), { kind: 'melt', id: item.id })
    assert.deepEqual((await connect(2)).snowmen, [])
  }
)

test('aimed shots share pitch and respect walls, ground, and player height', timeout, async (t) => {
  const walls = [[0, -13, 3, 1, 1, 0]]
  const { connect, advance } = await village(t, false, [walls, [], []])
  const a = await connect(0),
    b = await connect(0)
  await a.move(idle)
  await b.move({ ...idle, z: -8 })
  for (const [index, pitch] of [-0.5, 0.48, 0].entries()) {
    const { shot, hit } = await impact(a, advance, 2 - index, 1000, { ...toss, pitch })
    assert.equal(shot.pitch, pitch)
    assert.deepEqual(await b.event('snow'), shot)
    assert.deepEqual(await b.event('snow'), hit)
    const limit = clearLength(walls, 0, 0, 0, -1, flightLimit(pitch))
    assert.ok(Math.abs(shot.limit - limit) < 0.001)
    if (pitch === 0) {
      assert.equal(hit.player, b.id)
      assert.equal(hit.slow, 2600)
      assert.equal(hit.z, -7.43)
    } else {
      assert.equal(hit.player, undefined)
      assert.equal(hit.z, -shot.limit)
      if (pitch < 0) {
        assert.ok(shot.limit > 3 && shot.limit < 5)
        assert.ok(flightHeight(limit, pitch) < 1e-6)
      } else {
        assert.equal(shot.limit, 12)
        assert.ok(flightHeight(8, pitch) > 2.5)
      }
    }
  }
})

test('a manual throw at a snowman on the right matches the predicted impact', timeout, async (t) => {
  const { connect, advance } = await village(t)
  const a = await connect(0)
  await a.move(idle)
  const yaw = -Math.PI / 2
  await buildStep(a, advance, { ...stack, yaw })
  const { man } = await a.event('snow')
  for (const stage of [2, 3]) {
    await buildStep(a, advance, continueSnow(man))
    man.stage = stage
    assert.deepEqual((await a.event('snow')).man, man)
  }
  for (const hp of [3, 2, 1]) {
    const pitch = Math.atan2(0.3 * hp - 1.68, man.x)
    const d = intercept(0, 0, 1, 0, { ...man, hp }, true, 0, flightLimit(pitch), pitch)
    assert.ok(d > 2 && d < 3)
    const { hit } = await impact(a, advance, hp - 1, 500, { ...toss, yaw, pitch })
    assert.equal(hit.man, man.id)
    assert.equal(hit.hp, hp - 1)
    assert.equal(hit.x, d)
  }
})

test('manual aiming handles the near plane and produces the same prediction at any tick rate', () => {
  const target = { x: 0, z: -0.1, hp: 1 }
  assert.equal(intercept(0, 0, 0, -1, target, true, 0, 18, 0), 0)
  assert.equal(intercept(0, 0, 0, 1, target, true, 0, 18, 0), Infinity)
  for (const pitch of [-1.08, -0.5, -0.08, 0, 0.01, 0.1, 1.12]) {
    const limit = flightLimit(pitch)
    for (const hp of [1, 2, 3])
      for (let z = -1; z >= -18; z--) {
        const man = { x: 0, z, hp }
        const full = intercept(0, 0, 0, -1, man, true, 0, limit, pitch)
        if (pitch === 0) assert.ok(Number.isFinite(full))
        let step = Infinity
        for (let at = 0; at < limit && step === Infinity; at += 0.76)
          step = intercept(0, 0, 0, -1, man, true, at, Math.min(limit, at + 0.76), pitch)
        assert.equal(step, full)
      }
  }
})

test('partial snowmen require lower aim and cooperative snowmen are wider', () => {
  const target = { x: 0, z: -4, hp: 3, stage: 1 }
  const at = (o, pitch) => intercept(0, 0, 0, -1, o, true, 0, flightLimit(pitch), pitch)
  assert.equal(at(target, 0), Infinity)
  assert.ok(Number.isFinite(at(target, -0.32)))
  assert.equal(at({ ...target, stage: 2 }, 0), Infinity)
  assert.ok(Number.isFinite(at({ ...target, stage: 2 }, -0.19)))
  const offset = { ...target, x: 0.85, stage: 3 }
  assert.equal(at(offset, 0), Infinity)
  assert.ok(Number.isFinite(at({ ...offset, big: true }, 0)))
})

test(
  'abandoned, replaced, replayed or out-of-reach construction cannot create a snowman',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0),
      b = await connect(0)
    await a.move(idle)
    await b.move(idle)
    const reject = async (player, reason = 'snow_start') =>
      assert.equal((await player.snow(finish, 409)).error, reason)
    await reject(a)
    await a.snow(stack)
    advance(2000)
    await reject(b)
    advance(8000)
    await reject(a)
    await a.snow(stack)
    advance(2000)
    await a.move(away)
    await a.move(idle)
    await reject(a)
    await a.snow(stack)
    advance(2000)
    await a.move({ ...idle, x: 1.001 })
    await reject(a, 'too_far')
    await a.move(idle)
    await reject(a)
    await a.snow(stack)
    advance(2000)
    const replacement = { ...stack, distance: 2 }
    await a.snow(replacement)
    advance(1999)
    assert.equal((await a.snow(finish, 429)).error, 'snow_wait')
    assert.deepEqual((await connect(0)).snowmen, [])
    await a.move({ ...idle, x: 1 })
    advance(1)
    await a.snow(finish)
    const { man } = await a.event('snow')
    assert.deepEqual([man.x, man.z, man.stage], [0, -2, 1])
    await reject(a)
    await b.move({ ...idle, x: 4.8, z: -2 })
    await b.snow(continueSnow(man))
    advance(2000)
    await b.move({ ...idle, x: 4.9, z: -2 })
    await reject(b, 'too_far')
    assert.deepEqual((await connect(0)).snowmen, [man])
  }
)

test(
  'only lit sparklers count across a town, with independent timers and a shared growing show',
  timeout,
  async (t) => {
    const { request, connect, advance } = await village(t)
    const a = await connect(0),
      b = await connect(0),
      c = await connect(0),
      d = await connect(0),
      other = await connect(1)
    const light = (p, status = 204, extra) =>
      request('people/fireworks', { token: p.token, ...extra }, status)
    assert.equal((await light(a, 409)).error, 'outside')
    await a.move({ ...idle, x: -46, z: 32 })
    await b.move({ ...idle, x: 41, z: -34, action: 'walk' })
    await c.move({ ...idle, x: -42, z: -77 })
    await d.move(idle)
    await other.move(idle)
    assert.equal((await light(a, 400, { count: 32 })).error, 'invalid')
    await light(a)
    const first = { holders: [[a.id, 12000]], show: null }
    assert.deepEqual(await a.event('fireworks'), first)
    assert.deepEqual(await b.event('fireworks'), first)
    assert.equal((await light(a, 429)).error, 'show_wait')
    await light(other)
    assert.deepEqual(await other.event('fireworks'), { holders: [[other.id, 12000]], show: null })
    advance(1500)
    await light(b)
    const second = {
      holders: [
        [a.id, 10500],
        [b.id, 12000],
      ],
      show: null,
    }
    assert.deepEqual(await a.event('fireworks'), second)
    assert.deepEqual(await b.event('fireworks'), second)
    advance(1500)
    const guest = await connect(0)
    assert.deepEqual(await guest.event('fireworks'), {
      holders: [
        [a.id, 9000],
        [b.id, 10500],
      ],
      show: null,
    })
    await light(c)
    const third = await a.event('fireworks')
    assert.ok(Number.isSafeInteger(third.show.seed))
    const seed = third.show.seed
    assert.deepEqual(third, {
      holders: [
        [a.id, 9000],
        [b.id, 10500],
        [c.id, 12000],
      ],
      show: { seed, count: 3, elapsed: 0 },
    })
    assert.deepEqual(await guest.event('fireworks'), third)
    advance(2400)
    await light(d)
    const upgrade = {
      holders: [
        [a.id, 6600],
        [b.id, 8100],
        [c.id, 9600],
        [d.id, 12000],
      ],
      show: { seed, count: 4, elapsed: 2.4 },
    }
    assert.deepEqual(await a.event('fireworks'), upgrade)
    assert.deepEqual(await guest.event('fireworks'), upgrade)
    await b.move(away)
    await c.move(downhill)
    advance(1000)
    const late = await connect(0)
    assert.deepEqual(await late.event('fireworks'), {
      holders: [
        [a.id, 5600],
        [d.id, 11000],
      ],
      show: { seed, count: 4, elapsed: 3.4 },
    })
    advance(5599)
    assert.equal((await light(a, 429)).error, 'show_wait')
    advance(1)
    await light(a)
    assert.deepEqual(await a.event('fireworks'), {
      holders: [
        [a.id, 12000],
        [d.id, 5400],
      ],
      show: { seed, count: 4, elapsed: 9 },
    })
    advance(600)
    await guest.move(idle)
    await light(guest)
    const next = await a.event('fireworks')
    assert.ok(Number.isSafeInteger(next.show.seed))
    assert.deepEqual(next, {
      holders: [
        [a.id, 11400],
        [d.id, 4800],
        [guest.id, 12000],
      ],
      show: { seed: next.show.seed, count: 3, elapsed: 0 },
    })
  }
)

test('away, skiing and expired sparklers cannot launch a sky display', timeout, async (t) => {
  const { request, connect, advance } = await village(t)
  const a = await connect(0),
    b = await connect(0),
    c = await connect(0),
    d = await connect(0)
  const light = (p, status = 204) => request('people/fireworks', { token: p.token }, status)
  for (const p of [a, b, c, d]) await p.move(idle)
  await light(a)
  await light(b)
  await a.move(away)
  await b.move(downhill)
  assert.equal((await light(a, 409)).error, 'outside')
  assert.equal((await light(b, 409)).error, 'outside')
  await light(c)
  const guest = await connect(0)
  assert.deepEqual(await guest.event('fireworks'), { holders: [[c.id, 12000]], show: null })
  advance(12000)
  await light(d)
  assert.deepEqual(await guest.event('fireworks'), { holders: [[d.id, 12000]], show: null })
  await c.move(idle)
  await light(c)
  assert.deepEqual(await guest.event('fireworks'), {
    holders: [
      [c.id, 12000],
      [d.id, 12000],
    ],
    show: null,
  })
})

test(
  'the sky display finishes even if every sparkler holder leaves, and joins never retrigger it',
  timeout,
  async (t) => {
    const { request, connect, advance } = await village(t)
    const party = [await connect(0), await connect(0), await connect(0)]
    for (const p of party) {
      await p.move(idle)
      await request('people/fireworks', { token: p.token })
    }
    advance(9599)
    const last = await connect(0)
    const { show } = await last.event('fireworks')
    assert.equal(show.elapsed, 9.599)
    advance(1)
    const spectator = await connect(0)
    assert.deepEqual(await spectator.event('fireworks'), {
      holders: party.map((p) => [p.id, 2400]),
      show: null,
    })
    await spectator.move(idle)
    await request('people/fireworks', { token: spectator.token })
    const launch = await spectator.event('fireworks')
    assert.equal(launch.show.count, 4)
    for (const p of [...party, spectator]) await p.move(away)
    advance(3000)
    const late = await connect(0)
    assert.deepEqual(await late.event('fireworks'), { holders: [], show: { ...launch.show, elapsed: 3 } })
  }
)

test(
  'parallel rolling and simultaneous finishing count as cooperation without skipping a layer',
  timeout,
  async (t) => {
    const { connect, advance } = await village(t)
    const a = await connect(0),
      b = await connect(0)
    await a.move(idle)
    await b.move({ ...idle, x: 0.25 })
    await a.snow(stack)
    await b.snow(stack)
    advance(2000)
    await a.snow(finish)
    await b.snow(finish)
    const merged = (await connect(0)).snowmen
    assert.equal(merged.length, 1)
    assert.ok(merged[0].big)
    assert.equal(merged[0].stage, 1)
    await buildStep(a, advance, { ...stack, yaw: Math.PI })
    const second = (await connect(0)).snowmen[1],
      again = continueSnow(second)
    await buildStep(a, advance, again)
    await a.snow(again)
    advance(500)
    await b.snow(again)
    advance(1500)
    await a.snow(finish)
    assert.equal((await connect(0)).snowmen[1].big, false)
    advance(500)
    await b.snow(finish)
    const final = (await connect(0)).snowmen[1]
    assert.equal(final.stage, 3)
    assert.ok(final.big)
  }
)
