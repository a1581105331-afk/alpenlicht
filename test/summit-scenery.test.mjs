/** @file 确认每个机位都在三维世界中取景，镜头全程连续且手势可以接管。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { summitCamera, turn, approach } from '../src/activities/summit-camera.js'
import { createSpurs } from '../src/activities/summit-spurs.js'
import { createOberland } from '../src/activities/summit-oberland.js'
import { createEngadin } from '../src/activities/summit-engadin.js'
import { summitRoute } from '../src/activities/summit-route.js'
import { createRailway } from '../src/activities/summit-railway.js'
import { createLake } from '../src/activities/summit-lake.js'
import { createTarn } from '../src/activities/summit-tarn.js'
import { createVillage } from '../src/activities/summit-village.js'
import { createChurch } from '../src/activities/summit-church.js'

test('arriving at a stop has no alternate film, timer, or second scene', () => {
  const code = readFileSync(new URL('../src/activities/summit.js', import.meta.url), 'utf8')
  assert.doesNotMatch(
    code,
    /new (?:T\.)?(?:Scene|Image|WebGLRenderer)\(|setTimeout|TextureLoader|SCENERY_JSON|PHOTOGRAPHS/
  )
  assert.match(code, /canvas\.toDataURL\('image\/jpeg'/)
  const files = readdirSync(new URL('../dist/assets/', import.meta.url))
  const retired = /^(bernina|gornergrat|jungfrau|moritz|muragl|scheidegg|spiegel|staubbach|zermatt)-.*\.webp$/
  assert.deepEqual(
    files.filter((f) => retired.test(f)),
    []
  )
})
test('turns follow the shortest path across north, end on the exact target and can be interrupted', () => {
  const camera = summitCamera()
  const a = Math.PI - 0.14,
    b = -Math.PI + 0.37
  camera.sample(0.01, a, 0.09, 55)
  camera.begin(1)
  let last = a
  for (let i = 0; i < 20; i++) {
    const [yaw, pitch, fov] = camera.sample(0.05, b, -0.06, 31)
    const delta = turn(last, yaw)
    assert.ok(delta >= -1e-10 && delta < 0.04)
    assert.ok(fov >= 31 && fov <= 55 && pitch >= -0.06 && pitch <= 0.09)
    last = yaw
  }
  assert.equal(camera.active, false)
  assert.equal(last, b)
  camera.begin(1)
  const midway = camera.sample(0.25, 1, 0, 40)
  assert.deepEqual(camera.stop(), midway)
  assert.equal(camera.active, false)
  assert.deepEqual(camera.sample(0.05, ...midway), midway)
})
test('expedited ascent is monotone from the current position and ends at the footbridge', () => {
  for (const p of [0, 0.02, 0.3, 0.81, 0.99, 1]) {
    let last = approach(p, 0)
    assert.equal(last, p)
    for (let i = 1; i <= 90; i++) {
      const next = approach(p, i * 0.05)
      assert.ok(next >= last && next <= 1 && next - last < 0.025)
      last = next
    }
    assert.equal(last, 1)
  }
})
test('Engadin lakes keep the color of the snow, ice and fir branches in moonlight', () => {
  const lakes = createEngadin(summitRoute(2).stops[2])
  const grove = lakes.children.find((o) => o.isInstancedMesh)
  assert.ok(grove?.count > 0)
  for (const part of lakes.children) {
    assert.ok(part.material.vertexColors)
    const colors = part.geometry.getAttribute('color')
    assert.equal(colors.count, part.geometry.getAttribute('position').count)
    assert.ok(colors.array.every(Number.isFinite))
  }
})
test('scenic landmarks have finite, batched 3D geometry and each line has a moving train', () => {
  const [a, b, c] = [0, 1, 2].map((i) => summitRoute(i).stops)
  const groups = [
    createVillage(a[0]),
    createTarn(a[2]),
    createChurch(b[0]),
    createLake(c[0]),
    createEngadin(c[2]),
    createOberland(b),
    ...[0, 1, 2].map(createSpurs),
  ]
  for (const [town, stops] of [
    [0, a],
    [2, c],
  ]) {
    const ride = createRailway(town, stops)
    ride.update(0)
    const car = ride.group.children.find((o) => o.visible && o.position.length() > 0)
    assert.ok(car)
    const start = car.position.clone()
    ride.update(0.1)
    assert.ok(car.position.distanceTo(start) > 0.5)
    groups.push(ride.group)
  }
  for (const group of groups) {
    let draws = 0
    group.traverse((o) => {
      if (!o.geometry) return
      draws++
      o.geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(o.geometry.boundingSphere.radius) && o.geometry.boundingSphere.radius > 0)
    })
    assert.ok(draws > 0 && draws < 10)
  }
})
