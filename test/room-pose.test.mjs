/** @file 用角色合批后的实际变换验证坐姿、阅读和起身，不依赖浏览器或显卡。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { visitors } from '../src/world/visitors.js'
import { coats, hats, scarves } from '../src/shared/look.js'

const seat = {
  id: 'ff',
  x: 1.2,
  y: 0.58,
  z: -1.5,
  yaw: 0,
  action: 'sit',
  look: { coat: 'lilac', scarf: 'ice', hat: 'bear' },
}

// 椭球经变换后在 Y 轴的投影半径等于矩阵第二行前三个分量的模。
function studio() {
  const scene = new T.Scene()
  const people = visitors(scene, () => 0, [])
  const camera = new T.PerspectiveCamera()
  return (values) => {
    const self = { ...seat, ...values }
    people.draw(1 / 60, 1, camera, self)
    const parts = []
    for (const mesh of scene.children) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count)
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new T.Matrix4(),
          tint = new T.Color()
        mesh.getMatrixAt(i, matrix)
        mesh.getColorAt(i, tint)
        const m = matrix.elements
        assert.ok(m.every(Number.isFinite))
        const [x, y, z] = m.slice(12, 15)
        const bottom = mesh.geometry.type === 'SphereGeometry' ? y - Math.hypot(m[1], m[5], m[9]) : undefined
        parts.push({ color: tint.getHex(), x, y, z, bottom, m })
      }
    }
    return parts
  }
}

test('the seated figure rests on the cushion and faces the seat direction at every size', () => {
  const draw = studio()
  for (const seatScale of [0.65, 0.83, 1])
    for (const yaw of [0, Math.PI / 2, Math.PI, -0.73]) {
      const parts = draw({ seatScale, yaw })
      assert.ok(!parts.some((p) => p.color === 0x455063), 'no walking shadow at floor level')
      assert.ok(
        parts.some(
          (p) =>
            p.bottom !== undefined &&
            Math.abs(p.bottom - seat.y) < 1e-5 &&
            Math.hypot(p.x - seat.x, p.z - seat.z) < 1e-5
        ),
        'hips touch the cushion'
      )
      const eyes = parts.filter((p) => p.color === 0x19283e && p.bottom !== undefined)
      assert.equal(eyes.length, 2)
      for (const p of eyes) {
        const ahead = -Math.sin(yaw) * (p.x - seat.x) - Math.cos(yaw) * (p.z - seat.z)
        assert.ok(ahead > 0.31 * seatScale && ahead < 0.36 * seatScale)
        assert.ok(Math.abs((p.y - seat.y) / seatScale - 0.95) < 0.01)
      }
    }
})

test('boots extend forwards instead of clipping through the floor on a low stool', () => {
  const draw = studio()
  const soles = (y) => draw({ y }).filter((p) => p.color === 0x0c1627)
  const high = soles(0.58)
  const low = soles(0.14)
  assert.equal(low.length, 2)
  assert.equal(high.length, 2)
  low.forEach((foot, i) => {
    assert.ok(foot.bottom >= 0 && foot.bottom < 0.01)
    assert.ok(foot.z < high[i].z - 0.1)
    assert.ok(high[i].bottom > 0.2)
  })
})

test('reading lowers the gaze and moves both gloves to the book, preserving the chosen outfit', () => {
  const draw = studio()
  for (const hat of Object.keys(hats)) {
    const look = { ...seat.look, hat }
    const relaxed = draw({ look }),
      reading = draw({ look, reading: true })
    const eye = (parts) => parts.find((p) => p.color === 0x19283e && p.bottom !== undefined)
    assert.ok(eye(reading).y < eye(relaxed).y - 0.06)
    for (const color of [coats[look.coat][1], scarves[look.scarf][1]])
      assert.ok(reading.some((p) => p.color === color))
    assert.ok(!relaxed.some((p) => p.color === 0x942935))
    const covers = reading.filter((p) => p.color === 0x942935 && Math.abs(p.x - seat.x) > 0.1)
    assert.equal(covers.length, 2)
    for (const cover of covers) {
      assert.ok(
        reading.some(
          (p) => p.color === 0x483132 && Math.hypot(p.x - cover.x, p.y - cover.y, p.z - cover.z) < 0.16
        )
      )
    }
  }
})

test('standing up restores the original scale, pose and shadow without changing the next skier', () => {
  const draw = studio()
  for (const action of ['idle', 'walk', 'ski']) {
    const normal = draw({ action })
    draw({ reading: true, seatScale: 0.65, yaw: Math.PI })
    assert.deepEqual(draw({ action }), normal)
  }
})
