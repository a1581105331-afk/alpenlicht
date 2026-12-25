/** @file 验证雪球教学只出现一次，换镇、刷新和存储受限时都不干扰实时反馈。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

function browser(t, localStorage) {
  const nodes = {}
  const document = {
    getElementById(id) {
      return (nodes[id] ??= { classList: { toggle() {} }, style: { setProperty() {} } })
    },
  }
  for (const [key, value] of Object.entries({ document, localStorage })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else delete globalThis[key]
    })
  }
  return nodes
}

// 同一页面内换镇复用模块，刷新时用新的模块实例验证持久化。
async function town(page) {
  const { snowPlay } = await import('../src/activities/snowplay.js?' + page)
  const cam = new T.PerspectiveCamera(70, 1, 0.1, 80)
  const game = snowPlay({
    world: { scene: new T.Scene(), heightAt: () => 0 },
    people: { remote: new Map() },
    pose: () => ({ x: 0, z: 0, yaw: 0 }),
    reduce: true,
  })
  game.reset('ab12')
  return {
    game,
    frame: (control) => game.tick(1, cam, true, control),
    hit: (data = {}) => game.receive({ kind: 'hit', from: 'ab12', x: 0, z: -8, ...data }),
  }
}

test('aim help lasts for the first hold only and a miss never replaces later hit feedback', async (t) => {
  const saved = new Map()
  const ui = browser(t, {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  })
  const { frame, hit, game } = await town('first')
  hit({ from: 'cd34' })
  frame()
  assert.equal(saved.size, 0)
  const aim = { pitch: 0, keys: true }
  frame(aim)
  assert.equal(ui.snowHint.hidden, false)
  assert.match(ui.snowHint.textContent, /Esc/)
  frame({ ...aim, pitch: -0.2 })
  assert.equal(ui.snowHint.hidden, false)
  frame()
  frame(aim)
  assert.equal(ui.snowHint.hidden, true)
  assert.equal(ui.snowSight.hidden, false)
  assert.match(ui.snowRange.textContent, /米/)
  hit()
  frame()
  assert.match(ui.snowStatus.textContent, /没打中/)
  for (const hp of [2, 1]) {
    hit({ man: 'snowman', hp })
    hit()
    frame()
    assert.ok(ui.snowStatus.textContent.includes(hp + ' 格'))
  }
  game.end()
  const reloaded = await town('reloaded')
  reloaded.hit()
  reloaded.frame({ pitch: 0, keys: false })
  assert.equal(ui.snowHint.hidden, true)
  assert.equal(ui.snowStatus.hidden, true)
})

test('touch help and miss reminders stay dismissed across towns when storage is blocked', async (t) => {
  const ui = browser(t, {
    getItem() {
      throw new Error('Storage unavailable')
    },
  })
  const first = await town('blocked')
  const aim = { pitch: 0, keys: false }
  first.hit()
  first.frame(aim)
  assert.match(ui.snowStatus.textContent, /没打中/)
  assert.match(ui.snowHint.textContent, /拖动瞄准/)
  first.game.end()
  const next = await town('blocked')
  next.hit()
  next.frame(aim)
  assert.equal(ui.snowHint.hidden, true)
  assert.equal(ui.snowStatus.hidden, true)
})
