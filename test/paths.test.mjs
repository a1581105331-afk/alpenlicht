/** @file 验证路网连通性与障碍物绕行。用空画布隔离像素绘制，只检查几何结果。 */
import { guides } from '../src/activities/guides.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/world/world.js'
import { districts } from '../src/world/districts.js'
import { outings } from '../src/world/terrain.js'
import { doorAt, navigatorFor } from '../src/world/paths.js'
const noop = () => {}
const ctx = new Proxy(
  {
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: [] }),
  },
  { get: (o, k) => o[k] ?? noop }
)
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
for (let t = 0; t < 3; t++)
  test('All doors, entrance and plaza connected, village ' + t, () => {
    const w = makeWorld(t, () => false),
      nav = navigatorFor(w.colliders)
    const { houses: layout, entry, square, spot } = districts[t]
    const stops = [
      entry.slice(0, 2),
      square,
      spot,
      ...outings.map((p) => p.at),
      ...guides.map((g) => g.at),
      ...Array.from({ length: 6 }, (_, i) => doorAt(i, t)),
    ]
    if (t === 1) {
      for (const x of [-49, -30, -14, 0, 14, 30, 49])
        assert.ok(nav.clear([x, 6.6], [x, 13.6]), 'bridge blocked')
      for (const x of [-9, 6]) assert.ok(!nav.open(x, 10), 'water must not be walkable')
    }
    if (t === 2)
      for (let j = 0; j <= 720; j++) {
        const u = (j / 360) * Math.PI
        assert.ok(nav.open(2.2 * Math.sin(2 * u), 11.7 + 4 * Math.cos(u)), 'obstruction on ice at ' + j)
      }
    for (const [i, [x, z, a]] of layout.entries()) {
      assert.ok(
        nav.clear(doorAt(i, t), [x + Math.sin(a) * 9.5, z + Math.cos(a) * 9.5]),
        'blocked lighting viewpoint ' + i
      )
    }
    for (const p of stops) assert.ok(nav.open(...p), 'blocked entrance ' + p)
    for (const p of stops)
      for (const q of stops) {
        if (p === q) continue
        const route = nav.route(p, q)
        assert.ok(route.length, 'no path ' + p + ' to ' + q)
        assert.deepEqual(route.at(-1), q)
        let cur = p
        for (const next of route) {
          assert.ok(nav.clear(cur, next), 'obstructed path ' + cur + ' to ' + next)
          cur = next
        }
      }
    assert.deepEqual(nav.route(stops[0], [0, 0]), [])
    w.update([1, 4])
    assert.equal(w.pickables().length, 7)
    assert.ok(w.scene.userData.forest.trees > 900)
    assert.ok(w.scene.userData.forest.draws <= 31)
    let trees = 0,
      disposed = 0
    w.scene.traverse((o) => {
      if (!o.geometry) return
      for (const p of o.geometry.attributes.position.array)
        if (!Number.isFinite(p)) assert.fail('nonfinite vertex')
      if (o.name.startsWith('Snow spruce ')) {
        assert.ok(o.isInstancedMesh)
        trees += o.count
        o.geometry.computeBoundingBox()
        const { min, max } = o.geometry.boundingBox
        assert.ok(max.x - min.x > 0.24 && max.z - min.z > 0.24 && max.y - min.y > 0.94)
        assert.ok(o.geometry.attributes.color && o.geometry.attributes.normal)
        o.addEventListener('dispose', () => disposed++)
      }
    })
    assert.equal(trees, w.scene.userData.forest.trees)
    w.dispose()
    assert.equal(disposed, w.scene.userData.forest.draws)
  })
