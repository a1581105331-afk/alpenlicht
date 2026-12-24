/** @file 核对摆件的尺寸边界、搭配模板和自定义内容的保留规则。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeOrnaments, palettes } from '../src/room/lumi-objects.js'
import { rooms, themes, sample, welcome, furnish, footprint, limit } from '../src/room/room-layout.js'

test('the six furnished scenes use only catalog items and leave space for personal items', () => {
  const catalog = makeOrnaments()
  const ids = new Set(catalog.map((o) => o.id))
  assert.equal(ids.size, catalog.length)
  assert.equal(rooms.length, themes.length)
  for (const [i, r] of rooms.entries()) {
    assert.equal(r.theme, i)
    assert.ok(r.objects.length <= 32)
    for (const p of r.objects) assert.ok(ids.has(p.id), p.id)
    for (const earlier of rooms) assert.deepEqual(furnish(r, earlier.objects), r.objects)
    for (let k = 0; k < 4; k++) assert.deepEqual(furnish(r, sample(k)), r.objects)
  }
})

test('a preset preserves uploaded pictures, notes, and edited pieces above the furniture', () => {
  const original = sample()
  const framed = { ...original[0], src: 'local-photo' }
  const moved = { ...original[1], x: 27 }
  const manual = { ...original[2], custom: true }
  const personal = [
    framed,
    moved,
    manual,
    { id: 'card', text: '你好！' },
    { id: 'sticker', src: 'local-sticker' },
  ]
  const before = [...personal, ...original.slice(3)]
  const snapshot = structuredClone(before)
  const first = furnish(rooms[3], before)
  assert.deepEqual(first.slice(rooms[3].objects.length), personal)
  const second = furnish(rooms[5], first)
  assert.deepEqual(second.slice(rooms[5].objects.length), personal)
  assert.deepEqual(before, snapshot)
  assert.equal(furnish(rooms[5], Array(30).fill(personal[3])), null)
})

test('rotated pieces stay inside the stage without permanently shrinking', () => {
  for (const id of ['tree', 'card', 'sticker', 'photo']) {
    for (let rot = -180; rot <= 180; rot++) {
      for (const edge of [0, 100]) {
        const p = limit({ id, x: edge, y: edge, w: 58, rot })
        const { half, v } = footprint(p)
        assert.equal(p.w, 58)
        assert.ok(p.x - half >= -1e-6 && p.x + half <= 100 + 1e-6)
        assert.ok(p.y - v >= -1e-6 && p.y + v <= 100 + 1e-6)
      }
    }
  }
})

test('all 48 ornaments have five distinct finishes, protected through preset changes', () => {
  const versions = palettes.map((_, i) => makeOrnaments(i))
  assert.equal(versions.length, 5)
  assert.equal(versions[0].length, 48)
  for (const [index, item] of versions[0].entries()) {
    assert.equal(new Set(versions.map((v) => v[index].art)).size, 5, item.id)
    for (const v of versions) assert.doesNotMatch(v[index].art, /undefined|NaN/)
  }
  const recolored = { ...rooms[4].objects[0], tone: 1 }
  assert.deepEqual(furnish(rooms[2], [recolored]).at(-1), recolored)
})

test('each town has six repeatable welcome scenes, editing one never alters the template', () => {
  for (let t = 0; t < 3; t++) {
    const seen = new Set()
    for (let i = 0; i < 24; i++) {
      const a = welcome(t, i),
        b = welcome(t, i)
      seen.add(a.theme)
      assert.deepEqual(a, b)
      a.objects[0].x += 3
      assert.deepEqual(b, welcome(t, i))
      assert.deepEqual(furnish(rooms[2], b.objects), rooms[2].objects)
    }
    assert.equal(seen.size, 6)
  }
})
