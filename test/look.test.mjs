/** @file 验证衣柜的外观白名单、本地记忆、角色绘制和实时上报，并兼容不认识外观字段的旧服务端。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { fitting } from '../src/room/fitting.js'
import { coats, dressed, hats, isLook, scarves } from '../src/shared/look.js'
import { visitors } from '../src/world/visitors.js'
import { createSparklers } from '../src/activities/sparklers.js'
import { live } from '../src/live.js'

const lake = { coat: 'lake', scarf: 'cream', hat: 'santa' }
const outfits = Object.keys(hats).map((hat, i) => ({
  coat: Object.keys(coats)[i + 4],
  scarf: Object.keys(scarves)[i],
  hat,
}))

test('only complete outfits made of listed values are accepted', () => {
  for (const look of [lake, ...outfits]) assert.equal(isLook(look), true)
  for (const look of [
    null,
    undefined,
    'lake',
    [],
    ['lake', 'cream', 'santa'],
    {},
    { coat: 'lake', scarf: 'cream' },
    { ...lake, extra: 1 },
    { ...lake, coat: '#ff0000' },
    { ...lake, coat: 'toString' },
    { ...lake, coat: '__proto__' },
    { ...lake, scarf: ['cream'] },
    { ...lake, scarf: 0 },
    { ...lake, hat: 'constructor' },
    { ...lake, hat: null },
  ])
    assert.equal(isLook(look), false, JSON.stringify(look))
})

test('players without a choice keep the colours they had before the wardrobe', () => {
  const before = [0xcf3134, 0x188877, 0xf49a24, 0x3d70b6, 0xae4570, 0x89ae40]
  for (let n = 0; n < 256; n++) {
    const look = dressed('abc' + n.toString(16).padStart(2, '0'))
    assert.equal(coats[look.coat][1], before[n % 6])
    assert.equal(scarves[look.scarf][1], n % 3 === 2 ? 0xa42623 : 0xffc34c)
    assert.equal(look.hat, 'pompom')
    assert.ok(isLook(look))
  }
  assert.deepEqual(dressed('00', lake), lake)
  // 将来的新编号传到旧页面时，只有不认识的部分使用默认值。
  assert.deepEqual(dressed('00', { ...lake, hat: 'crown' }), { ...lake, hat: 'pompom' })
  assert.ok(isLook(dressed('')))
})

const load = (name) => import('../src/world/closet.js?' + name)

// localStorage 在部分 Node 版本里只有 getter，测试结束后恢复原属性描述符。
function browser(t, values) {
  for (const [key, value] of Object.entries(values)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else delete globalThis[key]
    })
  }
}

test('the outfit is empty at first, remembered once chosen, and never holds unknown values', async (t) => {
  const saved = new Map()
  browser(t, {
    localStorage: {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => saved.set(k, String(v)),
    },
  })
  const first = await load('fresh')
  assert.equal(first.ownLook(), null)
  assert.equal(first.wear({ ...lake, coat: 'gold' }), false)
  assert.equal(first.ownLook(), null)
  assert.equal(saved.size, 0)
  assert.equal(first.wear(lake), true)
  assert.equal(first.temporaryLook(), false)
  assert.deepEqual(first.ownLook(), lake)
  assert.deepEqual((await load('again')).ownLook(), lake)
  const [key] = saved.keys()
  for (const broken of ['{', 'null', '"lake"', JSON.stringify({ ...lake, hat: 'crown' })]) {
    saved.set(key, broken)
    assert.equal((await load(encodeURIComponent(broken))).ownLook(), null, broken)
  }
})

test('a browser without storage can still change clothes', async (t) => {
  const refuse = () => {
    throw new Error('blocked')
  }
  browser(t, { localStorage: { getItem: refuse, setItem: refuse } })
  const closet = await load('blocked')
  assert.equal(closet.ownLook(), null)
  assert.equal(closet.wear(lake), false)
  assert.deepEqual(closet.ownLook(), lake)
  assert.equal(closet.temporaryLook(), true)
  localStorage.setItem = () => {}
  assert.equal(closet.wear(lake), true)
  assert.equal(closet.temporaryLook(), false)
})

/**
 * 列出一位角色用到的零件颜色。
 * @param {T.Scene} scene 只画了一位角色的场景。
 * @returns {Set<number>} 所有实例的颜色。
 */
function colours(scene) {
  const found = new Set(),
    c = new T.Color()
  for (const mesh of scene.children)
    if (mesh.isInstancedMesh && mesh.instanceColor)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, c)
        found.add(c.getHex())
      }
  return found
}

// 保留真实人物和相机，只替换浏览器的帧队列、尺寸通知与显卡。
function preview(t) {
  const canvas = Object.assign(new EventTarget(), { clientWidth: 240, clientHeight: 320 })
  const reduce = new EventTarget(),
    queue = new Map(),
    frames = []
  let seq = 0,
    resize,
    outfit = lake
  browser(t, {
    window: new EventTarget(),
    document: new EventTarget(),
    matchMedia: () => reduce,
    requestAnimationFrame(fn) {
      queue.set(++seq, fn)
      return seq
    },
    cancelAnimationFrame: (id) => queue.delete(id),
    ResizeObserver: class {
      constructor(fn) {
        resize = fn
      }
      observe() {}
      disconnect() {
        resize = null
      }
    },
  })
  const renderer = {
    setPixelRatio() {},
    setSize() {},
    render(scene, cam) {
      frames.push({ colours: colours(scene), aspect: cam.aspect })
    },
    dispose: t.mock.fn(),
    forceContextLoss: t.mock.fn(),
  }
  const onBreak = t.mock.fn()
  const mirror = fitting({ canvas, id: '01', look: () => outfit, renderer, onBreak })
  t.after(mirror.stop)
  function step() {
    assert.equal(queue.size, 1, 'one frame scheduled')
    const [[id, callback]] = queue
    queue.delete(id)
    callback(id * 16)
  }
  return {
    mirror,
    canvas,
    queue,
    frames,
    renderer,
    onBreak,
    reduce,
    step,
    get resize() {
      return resize
    },
    change(look) {
      outfit = look
      mirror.refresh()
    },
  }
}

test('standing preview only redraws on changes, including controls and canvas size', (t) => {
  const stage = preview(t)
  const { canvas, queue, frames, step } = stage
  step()
  assert.equal(queue.size, 0)
  assert.ok(frames[0].colours.has(coats.lake[1]))
  stage.change({ ...lake, coat: 'snow' })
  stage.change({ ...lake, coat: 'berry' })
  step()
  assert.ok(frames[1].colours.has(coats.berry[1]))
  canvas.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowRight' }))
  step()
  canvas.clientWidth = 0
  stage.resize()
  step()
  assert.equal(queue.size, 0)
  assert.equal(frames.length, 3)
  canvas.clientWidth = 320
  stage.resize()
  window.dispatchEvent(new Event('resize'))
  step()
  assert.equal(frames.at(-1).aspect, 1)
  assert.equal(queue.size, 0)
})

test('only animated poses continue rendering, respecting visibility and reduced motion', (t) => {
  const { mirror, reduce, step, queue } = preview(t)
  mirror.pose('walk')
  step()
  step()
  reduce.matches = true
  reduce.dispatchEvent(new Event('change'))
  step()
  assert.equal(queue.size, 0)
  mirror.pose('ski')
  step()
  assert.equal(queue.size, 0)
  reduce.matches = false
  reduce.dispatchEvent(new Event('change'))
  step()
  document.hidden = true
  step()
  assert.equal(queue.size, 0)
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  step()
  step()
  mirror.pose('idle')
  step()
  assert.equal(queue.size, 0)
})

for (const event of ['close', 'webglcontextlost', 'draw error']) {
  test('preview releases resources exactly once on ' + event, (t) => {
    const stage = preview(t)
    const { canvas, mirror, renderer, queue, onBreak } = stage
    if (event === 'draw error') {
      renderer.render = () => {
        throw new Error('no GPU')
      }
      stage.step()
    } else if (event === 'close') mirror.stop()
    else canvas.dispatchEvent(new Event(event))
    assert.equal(stage.resize, null)
    assert.equal(queue.size, 0)
    mirror.stop()
    mirror.refresh()
    window.dispatchEvent(new Event('resize'))
    canvas.dispatchEvent(new Event('webglcontextlost'))
    assert.equal(queue.size, 0)
    assert.equal(onBreak.mock.callCount(), event === 'close' ? 0 : 1)
    assert.equal(renderer.dispose.mock.callCount(), 1)
    assert.equal(renderer.forceContextLoss.mock.callCount(), 1)
  })
}

test('walking, skiing and other players all wear the same outfit', () => {
  const cam = new T.PerspectiveCamera()
  cam.position.set(0, 2, 5)
  for (const look of outfits) {
    for (const action of ['idle', 'walk', 'ski']) {
      const scene = new T.Scene(),
        people = visitors(scene, () => 0, [])
      people.draw(0.1, 1, cam, { id: '01', x: 0, z: 0, yaw: 0, action, look })
      const mine = colours(scene)
      assert.ok(mine.has(coats[look.coat][1]), look.hat + ' ' + action)
      assert.ok(mine.has(scarves[look.scarf][1]), look.hat + ' ' + action)
      assert.ok(!mine.has(coats.pine[1]), 'the default coat must not show')

      const street = new T.Scene(),
        others = visitors(street, () => 0, [])
      others.receive({
        up: [['01', 0, 0, 0, action, 0, 0]],
        looks: [['01', look.coat, look.scarf, look.hat]],
      })
      others.draw(0.1, 1, cam, null)
      assert.deepEqual(colours(street), mine, look.hat + ' ' + action)
    }
  }
})

test('an outfit survives movement and jumps, changes in place, and leaves with its owner', () => {
  const people = visitors(new T.Scene(), () => 0, [])
  const at = (x, extra = {}) => people.receive({ up: [['0a', x, 0, 0, 'walk', 0, 0]], ...extra })
  const worn = () => people.remote.get('0a').look
  at(0)
  assert.equal(worn(), undefined)
  at(0.2, { looks: [['0a', 'lake', 'cream', 'santa']] })
  assert.deepEqual(worn(), lake)
  at(0.4)
  at(40)
  assert.deepEqual(worn(), lake)
  people.receive({ up: [], gone: [], looks: [['0a', 'snow', 'cream', 'santa']] })
  assert.equal(worn().coat, 'snow')
  people.receive({ up: [], gone: ['0a'] })
  people.receive({ up: [], gone: [], looks: [['0a', 'snow', 'cream', 'santa']] })
  assert.equal(people.remote.size, 0)
  at(0)
  assert.equal(worn(), undefined)
})

test('a full street of the most detailed outfits fits into the drawing pools', () => {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera()
  for (const look of outfits)
    for (const action of ['walk', 'ski']) {
      const people = visitors(scene, () => 0),
        ids = Array.from({ length: 31 }, (_, i) => i.toString(16).padStart(2, '0'))
      people.receive({
        up: ids.map((id, i) => [id, (i % 6) - 3, -Math.floor(i / 6), 0, action, 0, 0]),
        looks: ids.map((id) => [id, look.coat, look.scarf, look.hat]),
      })
      people.draw(0.1, 1, cam, { id: 'ff', x: 0, z: 1, yaw: 0, action, look })
      for (const mesh of scene.children)
        if (mesh.isInstancedMesh)
          assert.ok(mesh.count < mesh.instanceMatrix.count, look.hat + ' ' + action + ' ' + mesh.count)
      scene.clear()
    }
})

test('the first-person sleeve follows the chosen coat and stays green without one', () => {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1.6, 0.065, 670),
    sparks = createSparklers(scene, false)
  let hand
  scene.traverse((o) => {
    if (o.geometry?.userData.sleeve) hand = o
  })
  const paint = hand.geometry.attributes.color,
    sleeve = hand.geometry.userData.sleeve.length
  const green = paint.array.slice()
  sparks.tick(1, cam, true, [])
  assert.deepEqual(paint.array, green)
  sparks.tick(1.1, cam, true, [], coats.berry[1])
  const red = paint.array.slice()
  assert.ok(red[0] > red[1] * 2)
  assert.deepEqual(red.slice(sleeve * 3), green.slice(sleeve * 3), 'the mitten itself keeps its colour')
  sparks.tick(1.2, cam, true, [])
  assert.deepEqual(paint.array, green)
})

/**
 * 用假的事件流和请求函数运行页面连接。
 * @param {import('node:test').TestContext} t 当前测试。
 * @param {Function} api 替代的请求函数。
 * @returns {{state: Object, sent: Object[], step: Function, hello: Function}} 可改动的外观和姿态，以及推进时间的函数。
 */
function client(t, api = async () => {}) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1e6 })
  const saved = [globalThis.window, globalThis.EventSource, globalThis.document]
  let stream
  globalThis.document = { hidden: false }
  globalThis.window = globalThis
  globalThis.addEventListener ??= () => {}
  globalThis.EventSource = class {
    listeners = {}
    constructor() {
      stream = this
    }
    addEventListener(type, fn) {
      this.listeners[type] = fn
    }
    close() {}
  }
  const state = { look: null, pose: { action: 'idle', x: 0, z: 0, yaw: 0 } },
    sent = []
  const engine = {
    pose: () => state.pose,
    friends: () => [],
    resetPeople() {},
    setIdentity() {},
    receivePeople() {},
  }
  const link = live({
    api: async (route, method, body) => {
      sent.push(body)
      return api(body)
    },
    engine: () => engine,
    town: () => 0,
    isOutside: () => true,
    occupancy() {},
    online() {},
    receive() {},
    look: () => state.look,
  })
  t.after(() => ([globalThis.window, globalThis.EventSource, globalThis.document] = saved))
  link.connect()
  return {
    state,
    sent,
    async step(ms = 200) {
      t.mock.timers.tick(ms)
      for (let i = 0; i < 6; i++) await Promise.resolve()
    },
    hello(token) {
      stream.listeners.hello({ data: JSON.stringify({ id: 'ab', token }) })
    },
  }
}

test('the page sends an outfit once per connection and again only after a change', async (t) => {
  const page = client(t)
  page.hello('one')
  await page.step()
  assert.equal(page.sent.length, 1)
  assert.ok(!('look' in page.sent[0]), 'nothing chosen, nothing sent')
  page.state.look = lake
  await page.step()
  assert.deepEqual(page.sent[1], { token: 'one', ...page.state.pose, look: lake })
  await page.step()
  assert.equal(page.sent.length, 2)
  page.state.pose = { ...page.state.pose, x: 1 }
  await page.step()
  assert.ok(!('look' in page.sent[2]))
  page.state.look = { ...lake, hat: 'bear' }
  await page.step()
  assert.equal(page.sent[3].look.hat, 'bear')
})

test('an older server that refuses the new field still receives every movement', async (t) => {
  const accepted = []
  const page = client(t, async (body) => {
    if ('look' in body) throw Object.assign(new Error('格式'), { code: 'invalid' })
    accepted.push(body)
  })
  page.state.look = lake
  page.hello('one')
  await page.step()
  assert.equal(accepted.length, 0)
  await page.step()
  page.state.pose = { ...page.state.pose, x: 2 }
  await page.step()
  assert.deepEqual(
    accepted.map((o) => o.x),
    [0, 2]
  )
  assert.equal(page.sent.filter((o) => 'look' in o).length, 1)
})
