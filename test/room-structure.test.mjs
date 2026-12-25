/** @file 不依赖浏览器核对脚下可行走的折角、头顶屋脊与实际绘制的几何体。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { planFor, spanAt, sections } from '../src/room/room-plan.js'
import { structure } from '../src/room/room-structure.js'
import { release } from '../src/room/room3d.js'

test('all six shells follow the actual walking boundary, including both pitched and flat roofs', () => {
  const ray = new T.Raycaster()
  const point = new T.Vector3()
  const hit = (mesh, x, y, z, dy) => {
    ray.set(point.set(x, y, z), new T.Vector3(0, dy, 0))
    return ray.intersectObject(mesh, false)[0]?.point.y
  }
  for (let i = 0; i < 6; i++) {
    const plan = planFor(i)
    const maps = Object.fromEntries(
      ['side', 'ceiling', 'floor', 'back', 'front'].map((name) => [name, new T.Texture()])
    )
    const { group, walls, floor } = structure(plan, i, maps)
    group.updateMatrixWorld(true)
    assert.equal(walls.length, 5)
    const roof = walls.find((w) => w.name === 'ceiling').mesh
    const cuts = sections(plan)
    for (let j = 1; j < cuts.length; j++) {
      const z = (cuts[j - 1] + cuts[j]) / 2
      for (const sign of [-1, 1]) {
        const limit = spanAt(plan, sign, z)
        for (const x of [sign * 0.001, (sign * plan.width) / 4, sign * (limit - 0.02)]) {
          assert.equal(hit(floor, x, 1, z, -1), 0)
          const expected = plan.height + plan.ridge * Math.max(0, 1 - (2 * Math.abs(x)) / plan.width)
          assert.ok(Math.abs(hit(roof, x, 1, z, 1) - expected) < 1e-5)
        }
        assert.equal(hit(floor, sign * (limit + 0.02), 1, z, -1), undefined)
      }
    }
    release(group)
  }
})
