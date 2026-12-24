/** @file 核对烟花在不同时刻的表现与资源复用，避免多人点火时反复创建场景对象。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createFireworks } from '../src/activities/fireworks.js'

test('same fireworks seed and elapsed time give late arrivals the same spectacle', () => {
  const a = new Scene(),
    b = new Scene()
  const first = createFireworks(a),
    late = createFireworks(b)
  const args = { seed: 59094, count: 7 }
  first.start(args)
  first.tick(3.75)
  late.start({ ...args, elapsed: 3.75 })
  assert.equal(first.remaining(), late.remaining())
  const left = a.children[0],
    right = b.children[0]
  for (const name of ['position', 'light', 'motion', 'timing']) {
    const d = left.geometry.attributes[name].array
    assert.ok(d.every((x) => Number.isFinite(x)))
    assert.deepEqual(d, right.geometry.attributes[name].array)
  }
  assert.equal(left.material.uniforms.clockTime.value, right.material.uniforms.clockTime.value)
  first.tick(20)
  late.start({ ...args, elapsed: 20 })
  assert.equal(first.remaining(), 0)
  assert.equal(late.remaining(), 0)
  assert.equal(a.children.length + b.children.length, 0)
})

test('one or two sparklers alone do not launch aerial shells', () => {
  const scene = new Scene(),
    show = createFireworks(scene)
  for (const count of [1, 2]) {
    assert.equal(show.start({ seed: 712, count }), undefined)
    assert.equal(show.remaining(), 0)
    assert.equal(scene.children.length, 0)
  }
})

test('same-seed upgrades keep the clock, transform and all visible particles in place', () => {
  const scene = new Scene(),
    show = createFireworks(scene)
  const cloud = show.start({ seed: 4901, count: 3 })
  const geometry = cloud.geometry
  cloud.position.set(16, 23, 6)
  const baseline = geometry.drawRange.count
  const before = Object.values(geometry.attributes).map((a) => a.array.slice(0, baseline * a.itemSize))
  show.tick(1.9)
  const upgraded = show.start({ seed: 4901, count: 5, elapsed: 2.3 })
  assert.equal(upgraded, cloud)
  assert.equal(upgraded.geometry, geometry)
  assert.deepEqual(upgraded.position.toArray(), [16, 23, 6])
  const expanded = upgraded.geometry.drawRange.count
  assert.ok(expanded > baseline)
  Object.values(upgraded.geometry.attributes).forEach((a, i) => {
    assert.deepEqual(a.array.subarray(0, baseline * a.itemSize), before[i])
  })
  show.start({ seed: 4901, count: 4, elapsed: 2.1 })
  assert.equal(cloud.material.uniforms.clockTime.value, 2.3)
  assert.equal(cloud.geometry.drawRange.count, expanded)
  const late = createFireworks(new Scene()).start({ seed: 4901, count: 5, elapsed: 2.3 })
  assert.equal(late.geometry.drawRange.count, expanded)
})

test('every additional participant adds more sparks within a one-draw budget', () => {
  const scene = new Scene(),
    show = createFireworks(scene)
  let previous = 0
  for (let count = 3; count <= 32; count++) {
    show.start({ seed: 8583, count })
    assert.equal(scene.children.length, 1)
    const cloud = scene.children[0],
      n = cloud.geometry.drawRange.count
    assert.ok(n > previous && n <= 16000)
    assert.ok(show.remaining() > 8 && show.remaining() < 10)
    previous = n
  }
  let freed = 0
  const end = scene.children[0]
  end.geometry.addEventListener('dispose', () => freed++)
  end.material.addEventListener('dispose', () => freed++)
  show.tick(show.remaining())
  assert.equal(scene.children.length, 0)
  assert.equal(freed, 2)
})

test('reduced motion retains the performance timing with fewer sparks', () => {
  const a = new Scene(),
    b = new Scene()
  const full = createFireworks(a),
    quiet = createFireworks(b, true)
  const args = { seed: 325, count: 16 }
  full.start(args)
  quiet.start(args)
  const particles = (scene) => scene.children[0].geometry.drawRange.count
  assert.ok(particles(b) > 0 && particles(b) < particles(a) / 2)
  assert.equal(full.remaining(), quiet.remaining())
  assert.equal(b.children[0].material.uniforms.quiet.value, 1)
})
