/** @file 验证手持呲呲花、同镇玩家和减少动态效果模式下的渲染行为。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createSparklers } from '../src/activities/sparklers.js'
import { visitors } from '../src/world/visitors.js'

function fixture(reduce = false) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1.63, 0.065, 670)
  cam.position.set(2, 1.68, 1)
  const people = visitors(scene, () => 0),
    sparks = createSparklers(scene, reduce)
  const wires = scene.getObjectByName('Sparkler wires'),
    embers = scene.getObjectByName('Sparkler embers')
  function point(i, tip) {
    const m = new T.Matrix4()
    wires.getMatrixAt(i, m)
    return new T.Vector3(0, tip ? 1 : 0, 0).applyMatrix4(m).applyMatrix4(wires.matrix)
  }
  return { scene, cam, people, sparks, wires, embers, point }
}

test('sparkler stays in the right half of the view when looking up, on portrait and landscape screens', () => {
  const { cam, sparks, wires, embers, point } = fixture()
  cam.rotation.set(0.72, 0.93, 0, 'YXZ')
  for (const aspect of [0.45, 1, 1.78, 2.4]) {
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    sparks.tick(2.5, cam, true, [])
    const tip = point(0, true).project(cam),
      base = point(0, false).project(cam)
    assert.ok(tip.x > 0.24 && tip.x < 0.43 && Math.abs(tip.y) < 0.17)
    assert.ok(base.x > tip.x && base.y > -0.5 && base.y < tip.y)
    assert.equal(wires.count, 1)
    assert.ok(embers.geometry.drawRange.count > 600)
  }
  sparks.tick(3, cam, false, [])
  assert.equal(wires.visible, false)
  assert.equal(embers.visible, false)
})

test('sparkler follows a moving mitten and one batch holds a full street of glowing wires', () => {
  const { cam, people, sparks, wires, embers, point } = fixture()
  people.receive({
    up: Array.from({ length: 31 }, (_, i) => [i.toString(16), i % 6, Math.floor(i / 6) - 8, i * 0.3, 'walk']),
  })
  const all = [...people.remote.values()]
  for (const time of [1.2, 1.3, 2]) {
    people.draw(0.03, time, cam, null, all)
    sparks.tick(time, cam, true, all)
    assert.equal(wires.count, 32)
    all.forEach((p, i) => assert.ok(point(i + 1, false).distanceTo(p.sparkHand) < 1e-5))
    const geo = embers.geometry
    assert.ok(geo.drawRange.count < geo.index.count)
    assert.ok(geo.attributes.position.array.every(Number.isFinite))
  }
  people.draw(0.03, 2.1, cam, null, [])
  sparks.tick(2.1, cam, false, [])
  assert.equal(wires.count, 0)
  assert.equal(all[0].sparkVisible, false)
})

test('reduced motion keeps the ember and glints still', () => {
  const { cam, sparks, embers } = fixture(true)
  sparks.tick(1, cam, true, [])
  const vertices = embers.geometry.attributes.position.array.slice()
  sparks.tick(12.7, cam, true, [])
  assert.deepEqual(embers.geometry.attributes.position.array, vertices)
})
