/** @file 检验观景台和街道的俯仰方向，防止屏幕坐标变换让上下操作再次颠倒，并检验跟随镜头的远近变化。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { chaseCamera, dragPitch } from '../src/world/camera.js'
import { districts } from '../src/world/districts.js'

test('dragging up raises the view at every overlook and street entrance', () => {
  for (const { view, entry } of districts) {
    for (const [pitch, overview] of [
      [view[4], true],
      [entry[3], false],
    ]) {
      assert.ok(dragPitch(pitch, -45, overview) > pitch)
      assert.ok(dragPitch(pitch, 45, overview) < pitch)
      assert.equal(dragPitch(pitch, 0, overview), pitch)
    }
  }
})

test('the overview and street keep their own pitch limits', () => {
  assert.equal(dragPitch(0, -1000, true), 0.28)
  assert.equal(dragPitch(0, 1000, true), -0.61)
  assert.equal(dragPitch(0, -1000, false), 1.12)
  assert.equal(dragPitch(0, 1000, false), -1.08)
})

// 站在原点、面朝北，身后是南边，所以镜头的 z 越大表示退得越远。
const stand = {
  x: 0,
  y: 5,
  z: 0,
  yaw: 0,
  lift: 0.14,
  third: true,
  aiming: false,
  free: () => true,
  dt: 1 / 60,
}
const settled = (changes) => ({ ...chaseCamera().frame({ ...stand, dt: Infinity, ...changes }) })

test('first person keeps the original eye position and pitch', () => {
  const pose = settled({ third: false, lift: -0.4 })
  assert.deepEqual(pose, { x: 0, y: 5 + 1.68, z: 0, pitch: -0.4, reach: 0 })
})

test('third person stands behind and above, whichever way the figure faces', () => {
  for (const yaw of [0, 1, 2.5, -2]) {
    const pose = settled({ yaw })
    const behind = pose.x * Math.sin(yaw) + pose.z * Math.cos(yaw),
      aside = pose.x * Math.cos(yaw) - pose.z * Math.sin(yaw)
    assert.ok(behind > 4 && behind < 4.4)
    assert.ok(Math.abs(aside) < 1e-9)
    assert.ok(pose.y > 5 + 2.06, 'above the hat')
  }
  // 抬头看烟花时镜头也不会落到角色脚边。
  assert.ok(settled({ lift: 1.12 }).y > 5 + 2.06)
})

test('aiming moves the camera closer and over the right shoulder', () => {
  const walking = settled({}),
    aiming = settled({ aiming: true })
  assert.ok(aiming.reach < walking.reach)
  assert.ok(aiming.x > 0.4, 'the figure must not cover the target')
  assert.ok(Math.abs(aiming.pitch - stand.lift) < 1e-9, 'the crosshair keeps the throwing pitch')
})

test('an obstacle pulls the camera in at once and lets it out slowly', () => {
  const chase = chaseCamera(),
    wall = (x, y, z) => z < 2
  chase.frame({ ...stand, dt: Infinity })
  const near = chase.frame({ ...stand, free: wall })
  assert.ok(near.z < 2 && near.reach > 1, 'must stop in front of the wall in the same frame')
  const held = near.reach
  for (let i = 0; i < 18; i++) assert.equal(chase.frame(stand).reach, held)
  let last = held
  for (let i = 0; i < 180; i++) {
    const { reach } = chase.frame(stand)
    assert.ok(reach >= last && reach - last < 0.25, 'must not jump back')
    last = reach
  }
  assert.ok(Math.abs(last - 4.2) < 0.02)
})

test('switching views is continuous and ends exactly in first person', () => {
  const chase = chaseCamera()
  let last = chase.frame({ ...stand, dt: Infinity }).reach
  for (let i = 0; i < 90; i++) {
    const { reach } = chase.frame({ ...stand, third: false })
    assert.ok(reach <= last && last - reach < 1)
    last = reach
  }
  assert.deepEqual(
    { ...chase.frame({ ...stand, third: false }) },
    { x: 0, y: 6.68, z: 0, pitch: 0.14, reach: 0 }
  )
})

test('a figure with no room behind falls back to first person', () => {
  assert.equal(settled({ free: () => false }).reach, 0)
})

test('turning while switching to first person still stops the camera at the wall', () => {
  const chase = chaseCamera()
  const free = (x) => x < 1
  chase.frame({ ...stand, free, dt: Infinity })
  const pose = chase.frame({ ...stand, third: false, yaw: Math.PI / 2, free })
  assert.ok(pose.x > 0 && pose.x < 1, 'the return trip must stay on the near side')
})

test('the shoulder camera checks its current distance while closing in on a snowball target', () => {
  const chase = chaseCamera()
  chase.frame({ ...stand, dt: Infinity })
  // 目标距离已经小于 4.1 米，但这一帧仍在向目标收近。
  const free = (x, y, z) => z < 4.1
  const pose = chase.frame({ ...stand, aiming: true, free })
  assert.ok(pose.z > 3.8 && pose.z < 4.1)
})

test('a thin beam between the four edge samples blocks the camera center', () => {
  const free = (x, y, z) => Math.hypot(x, y - 7.386, z - 3.094) > 0.08
  const pose = settled({ free })
  assert.ok(pose.z > 2.8 && pose.z < 3.02)
})

test('the exact end of an eased move is checked between regular samples', () => {
  const first = chaseCamera().frame(stand)
  const free = (x, y, z) => Math.hypot(x - first.x, y - first.y, z - first.z) > 0.01
  const pose = chaseCamera().frame({ ...stand, free })
  assert.ok(pose.reach < first.reach && free(pose.x, pose.y, pose.z))
})

test('leaving third person or teleporting clears the previous obstacle delay', () => {
  for (const reset of [{ third: false }, { dt: Infinity, free: () => false }]) {
    const chase = chaseCamera()
    chase.frame({ ...stand, dt: Infinity })
    assert.equal(chase.frame({ ...stand, free: () => false }).reach, 0)
    assert.equal(chase.frame({ ...stand, ...reset }).reach, 0)
    assert.ok(chase.frame(stand).reach > 0)
  }
})

test('indoors the camera follows from a shorter distance', () => {
  const indoors = settled({ far: 3.2 })
  assert.ok(Math.abs(indoors.reach - 3.2) < 0.01)
  assert.ok(indoors.reach < settled({}).reach)
})
