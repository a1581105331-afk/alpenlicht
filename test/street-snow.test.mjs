/** @file 验证街头堆雪、命中与减速的客户端状态和画面同步。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { flightHeight } from '../src/shared/snow-flight.js'
import { chaseCamera } from '../src/world/camera.js'
import { snowPlay } from '../src/activities/snowplay.js'

function setup(t, nowMs) {
  const nodes = new Map()
  const prev = globalThis.document
  globalThis.document = {
    getElementById(id) {
      if (!nodes.has(id))
        nodes.set(id, {
          style: {
            setProperty(key, value) {
              this[key] = value
            },
          },
          classList: {
            toggle(name, active) {
              this[name] = active
            },
          },
        })
      return nodes.get(id)
    },
  }
  t.after(() => {
    globalThis.document = prev
  })
  const scene = new T.Scene(),
    heightAt = () => 0.4,
    world = { scene, heightAt }
  const nav = { open: () => true, clear: () => true }
  const calls = [],
    left = { x: 9, z: 3, action: 'idle', id: 'abcd' }
  const p = { x: 9, z: 6, yaw: 0, action: 'idle' }
  const faces = [],
    cam = new T.PerspectiveCamera(70, 1, 0.1, 80)
  cam.position.set(p.x, 2, p.z)
  cam.updateMatrixWorld()
  const game = snowPlay({
    world,
    nav,
    nowMs,
    people: { remote: new Map([[left.id, left]]) },
    send: async (data) => {
      calls.push(data)
      return { balls: 2 }
    },
    pose: () => p,
    notify: () => {},
    reduce: false,
    faceSnow: (m) => faces.push(m.id),
  })
  game.reset('ab12')
  return { game, calls, nodes, scene, cam, nav, faces, p }
}

test('build on ordinary ground, find space near a wall and preserve walking controls', async (t) => {
  const { game, calls, nav, p } = setup(t)
  nav.open = (x, z) => z >= p.z - 0.1
  assert.equal(game.key({ code: 'KeyW' }), false)
  await game.act('build')
  const q = calls[0]
  assert.equal(q.kind, 'build')
  assert.ok(
    q.distance > 0 && nav.open(p.x - Math.sin(q.yaw) * q.distance, p.z - Math.cos(q.yaw) * q.distance)
  )
  game.reset('ab12')
  nav.open = () => false
  await game.act('build')
  assert.equal(calls[1].distance, 0)
  p.action = 'ski'
  await game.act('pack')
  assert.equal(calls.length, 2)
})
test('a direct hit slows only the local target and reconnect clears movement effects', (t) => {
  const { game, nodes, cam } = setup(t)
  const hit = { kind: 'hit', player: 'abcd', from: 'cd01', slow: 2600, x: 9, z: 6 }
  game.receive(hit)
  assert.equal(game.speed(), 1)
  game.receive({ ...hit, player: 'ab12' })
  assert.equal(game.speed(), 0.45)
  game.tick(1, cam, true)
  assert.equal(nodes.get('frost').hidden, false)
  game.reset('new')
  assert.equal(game.speed(), 1)
  assert.equal(nodes.get('frost').hidden, true)
})
test('snowmen switch geometry after each hit, then disappear from the street', (t) => {
  const { game, scene, cam, faces } = setup(t)
  const man = { id: '7788', x: 9, z: 3.5, hp: 3, yaw: Math.PI }
  const bodies = scene.children.filter((o) => o.name.startsWith('Village snowman')).slice(0, 3)
  game.receive({ kind: 'build', man, from: 'ab12' })
  assert.deepEqual(faces, [man.id])
  for (const hp of [3, 2, 1, 0]) {
    if (hp !== 3) game.receive({ kind: 'hit', man: man.id, hp, from: 'ab12', x: 9, z: 3.5 })
    game.tick(3, cam, true)
    assert.deepEqual(
      bodies.map((o) => o.count),
      [1, 2, 3].map((i) => Number(i === hp))
    )
  }
})

test('B builds only one layer after two seconds and can continue a nearby base', async (t) => {
  let now = 0
  const { game, calls, nodes, scene, cam } = setup(t, () => now)
  const man = { id: 'a2d17e407331', x: 9, z: 3.2, stage: 1, hp: 3, yaw: Math.PI }
  const parts = scene.children.filter((o) => o.name.startsWith('Village snowman'))
  for (const stage of [1, 2, 3]) {
    await game.act('build')
    if (stage !== 1) assert.deepEqual(calls.at(-1), { kind: 'build', man: man.id })
    now += 1999
    game.tick(1, cam, true)
    assert.equal(nodes.get('snowWork').hidden, false)
    assert.equal(calls.length, 2 * stage - 1)
    assert.equal(calls.at(-1).kind, 'build')
    await game.act('build')
    now++
    game.tick(1, cam, true)
    await Promise.resolve()
    assert.equal(calls.length, 2 * stage)
    assert.equal(calls.at(-1).kind, 'finish')
    game.receive({ kind: 'build', man: { ...man, stage, big: stage > 1 }, from: 'ab12' })
    game.tick(1, cam, true)
    assert.equal(parts[stage === 1 ? 7 : stage === 2 ? 8 : 2].count, 1)
    assert.equal(parts[9].count, stage === 3 ? 1 : 0)
    assert.equal(nodes.get('snowWork').hidden, true)
  }
})
test('a manual shot uses exact yaw and pitch and does not snap to a nearby player', async (t) => {
  const { game, calls, cam, nodes } = setup(t)
  game.tick(2, cam, true, { pitch: 0, keys: true })
  assert.equal(nodes.get('snowSight').hidden, false)
  assert.match(nodes.get('snowRange').textContent, /2.4 米/)
  assert.deepEqual(calls, [])
  await game.act('throw', { yaw: 0.17, pitch: -0.32 })
  assert.ok(Math.abs(calls[0].yaw - 0.17) < 1e-8)
  assert.equal(calls[0].pitch, -0.32)
  game.tick(2, cam, true)
  assert.equal(nodes.get('snowSight').hidden, true)
  assert.equal(game.markedPlayer(), 'abcd')
  game.tick(3, cam, true, { pitch: 0, keys: true })
  assert.equal(game.markedPlayer(), null)
})

test('over-shoulder reticle projects a close hit instead of claiming the screen center', (t) => {
  const { game, cam, p, nodes } = setup(t)
  const pose = chaseCamera().frame({
    ...p,
    y: 0.4,
    lift: 0,
    third: true,
    aiming: true,
    dt: Infinity,
    free: () => true,
  })
  cam.position.set(pose.x, pose.y, pose.z)
  cam.aspect = 390 / 844
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  const control = { pitch: 0, keys: true }
  game.tick(1, cam, true, control, p)
  const sight = nodes.get('snowSight')
  const dist = 3 - 0.57
  const hit = new T.Vector3(p.x, 0.4 + flightHeight(dist, 0), p.z - dist).project(cam)
  assert.equal(sight.classList.shoulder, true)
  assert.equal(sight.classList.locked, true)
  assert.ok(hit.x < -0.2)
  assert.ok(Math.abs(parseFloat(sight.style['--impact-x']) - (50 + hit.x * 50)) < 1e-5)
  assert.ok(Math.abs(parseFloat(sight.style['--impact-y']) - (50 - hit.y * 50)) < 1e-5)
  game.tick(2, cam, true, control)
  assert.equal(sight.classList.shoulder, false)
})

test('snowman collision heights follow partial builds, damage, removal and reconnects', (t) => {
  const { game } = setup(t)
  const man = { id: '123', x: 8, z: 3, hp: 3, stage: 1, yaw: 0 }
  game.receive({ kind: 'sync', list: [man] })
  const first = game.shapes()
  assert.equal(game.shapes(), first)
  assert.equal(first[0].top, 0.4 + 0.95)
  game.receive({ kind: 'build', man: { ...man, big: true, stage: 3 } })
  const large = game.shapes()[0]
  assert.ok(large.top > 3)
  game.receive({ kind: 'hit', man: man.id, hp: 1, x: 8, z: 3 })
  assert.ok(game.shapes()[0].top < large.top)
  game.receive({ kind: 'melt', id: man.id })
  assert.deepEqual(game.shapes(), [])
  game.receive({ kind: 'sync', list: [man] })
  assert.equal(game.shapes().length, 1)
  game.reset('789')
  assert.deepEqual(game.shapes(), [])
})
