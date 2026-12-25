/** @file 三镇索道、徒步和手动取景的衔接。直接用几何射线检查车内视野，无需浏览器。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { districts } from '../src/world/districts.js'
import { EYE, composed, footing, postcard, summitRoute, stationDrop } from '../src/activities/summit-route.js'
import { createCar } from '../src/activities/summit-car.js'
import { cableAt, createLine } from '../src/activities/summit-line.js'

const routes = districts.map((_, town) => summitRoute(town))
const xyz = (p) => [p.x, p.y, p.z]
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`)

test('the cable sags between towers and meets all three trailheads at floor level', () => {
  assert.deepEqual(xyz(cableAt(0)), [72, 21, -19])
  assert.deepEqual(xyz(cableAt(1)), [72, 39, 83])
  assert.deepEqual(cableAt(-1), cableAt(0))
  assert.deepEqual(cableAt(2), cableAt(1))
  for (const route of routes) assert.deepEqual(xyz(cableAt(1)), xyz(route.at(0)))
  const supports = [0, 0.34, 0.69, 1]
  for (let i = 1; i < supports.length; i++) {
    const a = cableAt(supports[i - 1])
    const b = cableAt(supports[i])
    const mid = cableAt((supports[i - 1] + supports[i]) / 2)
    close(b.y, [21, 26, 32.6, 39][i])
    close(mid.x, (a.x + b.x) / 2)
    close(mid.z, (a.z + b.z) / 2)
    assert.ok(mid.y > a.y && mid.y < (a.y + b.y) / 2)
  }
})

test('the return car shares the cabin mesh and passes on a separate cable', () => {
  const car = createCar(0)
  const { group, update } = createLine(0, car)
  const other = group.children.find((child) => child.isGroup && child !== car)
  assert.equal(other.children[0].geometry, car.children[0].geometry)
  const pos = new T.Vector3()
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
    assert.equal(update(progress), car)
    group.updateMatrixWorld(true)
    for (const [body, p] of [
      [car, cableAt(progress)],
      [other, cableAt(1 - progress, true)],
    ])
      body
        .getWorldPosition(pos)
        .toArray()
        .forEach((a, i) => close(a, xyz(p)[i]))
  }
})

test('each trail follows its own four photo stops and measures the bends in metres', () => {
  const names = [
    ['采尔马特暮色', '戈尔内格拉特齿轨列车', '马特洪峰倒影', '小镇原景'],
    ['劳特布龙嫩瀑布', '小夏戴克山口', '少女峰夕照', '小镇原景'],
    ['圣莫里茨湖', '贝尔尼纳铁路', '恩加丁湖群', '小镇原景'],
  ]
  for (const [town, route] of routes.entries()) {
    const { samples, stops, at, length } = route
    assert.deepEqual(
      stops.map((p) => p.name),
      names[town]
    )
    assert.equal(Math.round(length), [173, 183, 183][town])
    assert.ok(stops[0].d > 26 && stops[0].d < 27)
    assert.deepEqual(xyz(stops[0]), [46, 39, 83])
    assert.equal(stops.at(-1).d, length)
    assert.deepEqual(at(-2), at(0))
    assert.deepEqual(at(length + 2), at(length))
    for (const [i, stop] of stops.entries()) {
      if (i) assert.ok(stop.d > stops[i - 1].d)
      assert.deepEqual(xyz(at(stop.d)), xyz(stop))
    }
    let metres = 0
    for (let j = 1; j < samples.length; j++) {
      const a = samples[j - 1],
        b = samples[j]
      const span = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
      assert.ok(span > 0 && span < 2)
      metres += span
      close(b.d, metres)
      const mid = at((a.d + b.d) / 2)
      for (const axis of ['x', 'y', 'z']) close(mid[axis], (a[axis] + b[axis]) / 2)
    }
    close(metres, length)
  }
})

test('the last stop reproduces all six opening camera values without mutating the district', () => {
  for (const [town, route] of routes.entries()) {
    const { view } = districts[town]
    const last = route.stops.at(-1)
    const final = postcard(town, route, route.stops.length - 1)
    assert.notEqual(final, view)
    assert.deepEqual(final, view)
    assert.deepEqual(xyz(route.at(route.length)), [view[0], view[1] - EYE, view[2]])
    assert.deepEqual([last.yaw, last.pitch, last.fov], view.slice(3))
  }
})

test('sidestepping stays perpendicular to the path and stops inside both rails', () => {
  for (const route of routes) {
    for (const { d } of route.samples) {
      const center = route.at(d)
      const a = route.at(d - 0.85),
        b = route.at(d + 0.85)
      const drop = stationDrop(d) * Math.min(1, d / 1.4)
      assert.deepEqual(xyz(footing(route, d, 0)), [center.x, center.y - drop, center.z])
      for (const offset of [-6, -0.3, 0.45, 6]) {
        const p = footing(route, d, offset)
        assert.ok(Number.isFinite(p.yaw) && Number.isFinite(p.facing))
        assert.equal(p.y, center.y - drop)
        const dx = p.x - center.x,
          dz = p.z - center.z
        close(dx * (b.x - a.x) + dz * (b.z - a.z), 0)
        const signed = (dz * (b.x - a.x) - dx * (b.z - a.z)) / Math.hypot(b.x - a.x, b.z - a.z)
        close(signed, Math.sign(offset) * Math.min(1.12, Math.abs(offset)))
      }
    }
  }
})

test('manual framing wraps yaw and checks eye position, pitch and field of view independently', () => {
  for (const [town, route] of routes.entries()) {
    for (const [i, stop] of route.stops.entries()) {
      const view = postcard(town, route, i)
      assert.ok(composed(stop, view))
      const [x, y, z, yaw, pitch, fov] = view
      for (const s of [-1, 1]) {
        const turn = yaw + s * 2 * Math.PI
        assert.ok(composed(stop, [x + 1.49, y, z, turn + s * 0.059, pitch + s * 0.054, fov + s * 3]))
        assert.ok(!composed(stop, [x + 1.1, y, z + 1.1, yaw, pitch, fov]))
        assert.ok(!composed(stop, [x, y + s * 1.51, z, yaw, pitch, fov]))
        assert.ok(!composed(stop, [x, y, z, turn + s * 0.061, pitch, fov]))
        assert.ok(!composed(stop, [x, y, z, yaw, pitch + s * 0.056, fov]))
        assert.ok(!composed(stop, [x, y, z, yaw, pitch, fov + s * 3.01]))
      }
    }
  }
})

test('each town has a distinct single-mesh cabin with an open panoramic window', () => {
  const liveries = new Set()
  const eye = new T.Vector3(0, 1.5, 0)
  const ray = new T.Raycaster()
  for (const town of routes.keys()) {
    const car = createCar(town)
    assert.ok(car.isGroup)
    assert.equal(car.children.length, 1)
    const mesh = car.children[0]
    assert.ok(mesh.isMesh && !Array.isArray(mesh.material))
    car.updateMatrixWorld(true)
    ray.set(eye, new T.Vector3(0, -1, 0))
    close(ray.intersectObject(car)[0].point.y, 0)
    // 从乘客眼高覆盖窗户中央三米，不能有竖撑或遮住远景的玻璃面片。
    for (let x = -1.5; x <= 1.5; x += 0.25) {
      for (const y of [0.83, 1.5, 2.15]) {
        ray.set(eye, new T.Vector3(x, y, -1.34).sub(eye).normalize())
        assert.equal(ray.intersectObject(car).length, 0)
      }
    }
    ray.set(new T.Vector3(-3, 4.2, 0), new T.Vector3(1, 0, 0))
    assert.equal(ray.intersectObject(car).length, 0)
    ray.set(new T.Vector3(1, 0.2, -3), new T.Vector3(0, 0, 1))
    const panel = ray.intersectObject(car)[0]
    liveries.add(new T.Color().fromBufferAttribute(mesh.geometry.attributes.color, panel.face.a).getHex())
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  assert.equal(liveries.size, 3)
})
