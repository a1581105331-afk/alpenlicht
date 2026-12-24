/** @file 检验观景台和街道的俯仰方向，防止屏幕坐标变换让上下操作再次颠倒。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { dragPitch } from '../src/world/camera.js'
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
