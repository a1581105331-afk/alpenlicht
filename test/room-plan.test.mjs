/** @file 验证六栋小屋的可走轮廓、屋顶遮挡，以及换装后的实体碰撞和坐姿。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { interiors, rooms, wallItems } from '../src/room/room-layout.js'
import { planFor, sections, spanAt } from '../src/room/room-plan.js'
import { blockedWalls, roomPaths } from '../src/room/room-space.js'
import { buildCards } from '../src/room/room-cards.js'
import { seatFor } from '../src/room/room-use.js'

const plans = interiors.map((_, i) => planFor(i))
const sides = [
  [-1, 'left'],
  [1, 'right'],
]
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b)

// 从门口逐段走到目标。检查拐角之间的移动，避免路径端点可达但途中穿过墙角或桌腿。
function walk(paths, target) {
  let at = paths.start
  assert.ok(paths.open(...at))
  for (const next of paths.route(at, target)) {
    const dx = next[0] - at[0],
      dz = next[1] - at[1],
      steps = Math.ceil(Math.hypot(dx, dz) * 32)
    for (let i = 1; i <= steps; i++) {
      assert.ok(paths.open(at[0] + (dx * i) / steps, at[1] + (dz * i) / steps))
    }
    at = next
  }
  assert.deepEqual(at, target)
}

test('six distinct halls share their window outlines with walking and camera clipping', () => {
  assert.equal(new Set(plans.map((p) => [p.width, p.depth, p.left, p.right].join())).size, 6)
  assert.deepEqual(planFor(-1), plans[0])
  for (const plan of plans) {
    const X = plan.width / 2,
      Z = plan.depth / 2,
      h = plan.bay / 2,
      bend = h + plan.slope,
      paths = roomPaths([], plan)
    assert.ok(0 < h && h < bend && bend < Z)
    assert.deepEqual(sections(plan), [-Z, -bend, -h, h, bend, Z])
    for (const [sign, side] of sides) {
      const extra = plan[side]
      for (const end of [-1, 1]) {
        walk(paths, [sign * (X - 0.5), end * (Z - 0.5)])
        assert.ok(!paths.open(0, end * Z))
        for (const [z, width] of [
          [0, X + extra],
          [h, X + extra],
          [h + plan.slope / 2, X + extra / 2],
          [bend, X],
        ]) {
          close(spanAt(plan, sign, end * z), width)
          const camera = (x) => blockedWalls({ x: sign * x, y: 1.7, z: end * z }, plan)
          assert.equal(camera(width - 0.3)[side], false)
          assert.equal(camera(width)[side], true)
          assert.ok(!paths.open(sign * width, end * z))
        }
      }
      assert.equal(paths.open(sign * X, 0), extra > 0)
      if (extra) {
        const x = sign * (X + extra - 0.5)
        walk(paths, [x, 0])
        assert.ok(!paths.open(x, bend))
      }
    }
  }
})

test('camera clears the ridge, both roof pitches and the flat window ceilings independently', () => {
  for (const plan of plans) {
    for (const [sign, side] of sides) {
      for (const [offset, rise] of [
        [0, plan.ridge],
        [plan.width / 4, plan.ridge / 2],
        [plan.width / 2 + plan[side] / 2, 0],
      ]) {
        const covered = (y) => blockedWalls({ x: sign * offset, y, z: 0 }, plan).ceiling
        assert.ok(!covered(plan.height + rise - 0.2))
        assert.ok(covered(plan.height + rise))
      }
    }
  }
})

test('larger rooms spread furniture apart while keeping toys on the same part of the tabletop', async () => {
  const pieces = [
    { id: 'table', x: 25, y: 67, w: 28 },
    { id: 'cocoa', x: 28, y: 59, w: 8 },
    { id: 'cat', x: 75, y: 85, w: 12 },
  ]
  let offset
  for (const plan of plans) {
    const {
      spots: [table, mug, cat],
    } = await buildCards(pieces, plan)
    close(cat.x - table.x, plan.width / 2)
    assert.equal(mug.host, table.index)
    offset ??= mug.x - table.x
    assert.ok(offset > 0)
    close(mug.x - table.x, offset)
  }
})

test('a table across the centre aisle forces a detour to the back of every hall', async () => {
  for (const plan of plans) {
    const { spots } = await buildCards([{ id: 'table', x: 50, y: 76, w: 26 }], plan)
    const paths = roomPaths(spots, plan)
    const { x, z, half, depth } = spots[0]
    assert.ok(!paths.open(x + half, z + depth))
    assert.deepEqual(paths.route(paths.start, [x, z]), [])
    walk(paths, paths.near(x, z))
    walk(paths, [0, -plan.depth / 2 + 0.6])
  }
})

// 直接从坐骨位置上方投射向下的射线，验证真实座板受力点，避免重复使用 seatFor 的高度常数。
function checkSeat(mesh, paths) {
  const spot = mesh.userData.spot,
    seat = seatFor(spot)
  if (!['chair', 'bench', 'sled'].includes(spot.id)) return assert.equal(seat, null)
  assert.equal(seat.spot, spot)
  assert.ok(seat.scale >= 0.65 && seat.scale <= 1)
  const { x, y, z, yaw, front } = seat
  const ray = new T.Raycaster(new T.Vector3(x, y + 0.1, z), new T.Vector3(0, -1, 0))
  const [hit] = ray.intersectObject(mesh, false)
  assert.ok(hit, spot.id)
  close(hit.point.y, y)
  const dx = front[0] - x,
    dz = front[1] - z,
    length = Math.hypot(dx, dz)
  close(dx / length, -Math.sin(yaw))
  close(dz / length, -Math.cos(yaw))
  assert.ok(!paths.open(x, z))
  walk(paths, front)
}

for (const { name, objects } of rooms) {
  test(name + ' keeps its dimensions, entry aisle and window access in every building', async () => {
    const pieces = objects.map((p) => ({ ...p, hung: wallItems.has(p.id) }))
    const saved = structuredClone(pieces)
    let original
    for (const plan of plans) {
      const { spots, group } = await buildCards(pieces, plan)
      assert.deepEqual(pieces, saved)
      assert.equal(spots.length, pieces.length)
      const sizes = spots.map((s) => [s.id, s.kind, s.host, s.half, s.rise, s.depth])
      original ??= sizes
      assert.deepEqual(sizes, original)
      const paths = roomPaths(spots, plan)
      close(paths.start[1], plan.depth / 2 - 0.55)
      group.updateMatrixWorld()
      for (const mesh of group.children) {
        const spot = mesh.userData.spot
        if (!spot) continue
        assert.ok(Math.abs(spot.x) + spot.half <= plan.width / 2)
        assert.ok(Math.abs(spot.z) + spot.depth <= plan.depth / 2)
        if (spot.kind === 'floor') assert.ok(!paths.open(spot.x, spot.z))
        if (spot.kind === 'wall') assert.ok(spot.z - spot.depth < -plan.depth / 2 + 0.1)
        checkSeat(mesh, paths)
      }
      for (const [sign, side] of sides) {
        walk(paths, [sign * (plan.width / 2 - 0.5), paths.start[1]])
        if (plan[side]) walk(paths, [sign * (plan.width / 2 + plan[side] - 0.5), 0])
      }
    }
  })
}

test('mirroring and rotating seats preserves their support and reachable standing point', async () => {
  const plan = planFor(3)
  for (const id of ['chair', 'bench', 'sled']) {
    for (const rot of [-90, 35, 147]) {
      const { spots, group } = await buildCards([{ id, x: 50, y: 70, w: 22, rot, flip: true }], plan)
      group.updateMatrixWorld()
      checkSeat(group.children[0], roomPaths(spots, plan))
    }
  }
})
