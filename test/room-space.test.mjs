/** @file 验证 3D 小屋与平面布置使用同一份存档：摆放位置、立牌轮廓、可走范围和变透明的墙。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeOrnaments } from '../src/room/lumi-objects.js'
import { buildCards } from '../src/room/room-cards.js'
import { rooms, themes, wallItems } from '../src/room/room-layout.js'
import { drawShell } from '../src/room/room-shell.js'
import { walkRoom } from '../src/room/room3d.js'
import { BODY, chaseCamera } from '../src/world/camera.js'
import {
  SPACE,
  arrange,
  blockedWalls,
  depthOf,
  hidesPerson,
  outline,
  roomPaths,
  standing,
  wallOpacity,
} from '../src/room/room-space.js'

const X = SPACE.width / 2,
  Z = SPACE.depth / 2
// 与 room.js 相同的判断：墙饰、照片、贴纸和贺卡挂在墙上。
const hang = (list) => list.map((p) => ({ ...p, hung: wallItems.has(p.id) }))
const finite = (o) =>
  Object.values(o).every((v) => typeof v !== 'number' || (Number.isFinite(v) && Math.abs(v) < 100))

test('wall pieces hang on the back wall and keep their column and height', () => {
  const [low, high, left] = arrange(
    hang([
      { id: 'star', x: 70, y: 30, w: 12 },
      { id: 'bell', x: 70, y: 15, w: 12 },
      { id: 'wreath', x: 20, y: 30, w: 12 },
    ])
  )
  for (const s of [low, high, left]) {
    assert.equal(s.kind, 'wall')
    assert.ok(s.z > -Z && s.z < -Z + 0.2)
  }
  assert.ok(high.y > low.y)
  assert.ok(Math.abs(low.x - 0.2 * SPACE.width) < 1e-9)
  assert.ok(Math.abs(left.x + 0.3 * SPACE.width) < 1e-9)
})

test('floor pieces keep their column, and a lower picture position is closer to the door', () => {
  for (let y = 0; y < 100; y++) assert.ok(depthOf(y + 1) >= depthOf(y))
  assert.ok(depthOf(0) > -Z && depthOf(100) < Z)
  const [far, near] = arrange(
    hang([
      { id: 'tree', x: 30, y: 58, w: 20 },
      { id: 'cat', x: 75, y: 84, w: 12 },
    ])
  )
  assert.equal(far.kind, 'floor')
  assert.ok(near.z > far.z + 1)
  assert.ok(Math.abs(near.x - 0.25 * SPACE.width) < 1e-9)
  assert.equal(near.y, near.rise)
})

test('small things drawn on furniture stay on that furniture', () => {
  const pieces = hang([
    { id: 'table', x: 50, y: 74, w: 30 },
    { id: 'cocoa', x: 52, y: 67, w: 8 },
    { id: 'cat', x: 12, y: 84, w: 12 },
  ])
  const [table, mug, cat] = arrange(pieces)
  assert.equal(mug.kind, 'top')
  assert.equal(mug.host, 0)
  assert.ok(mug.z > table.z && mug.z < table.z + 0.1)
  assert.ok(mug.y > table.y && Math.abs(mug.x - table.x) < table.half)
  assert.equal(cat.kind, 'floor')
})

// 不需要 WebGL。模拟一张不能解码的图和一张能画出但不能读取像素的图。
function mockImages(t) {
  const previous = [globalThis.document, globalThis.Image]
  t.after(() => {
    ;[globalThis.document, globalThis.Image] = previous
  })
  globalThis.Image = class {
    set src(url) {
      this.tainted = url.includes('tainted')
      if (url.includes('broken')) this.onerror()
      else this.onload()
    }
  }
  globalThis.document = {
    createElement: () => ({
      getContext() {
        return this
      },
      drawImage(image) {
        this.tainted = image.tainted
      },
      getImageData(x, y, w, h) {
        if (this.tainted) throw new Error('无法读取像素')
        return { data: new Uint8Array(w * h * 4).fill(255) }
      },
    }),
  }
}

test('unreadable pictures never block walking and other pieces keep their original indices', async (t) => {
  mockImages(t)
  const pieces = ['broken', 'tainted', 'ok'].map((art, i) => ({
    id: 'photo',
    art,
    x: 20 + 30 * i,
    y: 72,
    w: 12,
  }))
  const { spots } = await buildCards(pieces)
  assert.deepEqual(
    spots.map((s) => s.index),
    [2]
  )
  const paths = roomPaths(spots)
  for (const s of arrange(pieces)) assert.equal(paths.open(s.x, s.z), s.index !== 2)
})

test('leaving during image loading never initializes the renderer', async (t) => {
  mockImages(t)
  const stage = { isConnected: true, querySelector: () => assert.fail('room was already removed') }
  const opening = walkRoom({ stage, theme: 0, building: 0, pieces: [] })
  stage.isConnected = false
  const dispose = await opening
  dispose()
})

test('every furnished room fits inside the walls and can be walked from the door', () => {
  const known = new Set(makeOrnaments().map((o) => o.id))
  for (const { objects } of rooms) {
    const pieces = hang(objects),
      snapshot = structuredClone(pieces),
      spots = arrange(pieces)
    assert.deepEqual(pieces, snapshot)
    assert.equal(spots.length, pieces.length)
    for (const s of spots) {
      assert.ok(known.has(pieces[s.index].id))
      assert.ok(finite(s))
      assert.ok(Math.abs(s.x) <= X && Math.abs(s.z) <= Z)
      if (s.kind === 'wall') assert.ok(s.y + s.rise <= SPACE.height && s.y - s.rise >= 0)
    }
    const { open, near, route, start } = roomPaths(spots)
    assert.ok(open(...start))
    assert.ok(start[1] > 1.5, 'must start by the door')
    for (const s of spots.filter((o) => o.kind === 'floor')) {
      const to = near(s.x, s.z + 1.3)
      assert.ok(open(...to))
      let at = start
      for (const next of route(start, to)) {
        for (let t = 0; t <= 1; t += 0.05)
          assert.ok(open(at[0] + (next[0] - at[0]) * t, at[1] + (next[1] - at[1]) * t))
        at = next
      }
      assert.ok(Math.hypot(at[0] - to[0], at[1] - to[1]) < 0.02, 'must arrive')
    }
  }
})

test('extreme, crowded and empty saves still leave somewhere to stand', () => {
  const crowd = Array.from({ length: 35 }, (_, i) => ({ id: 'tree', x: (i * 37) % 101, y: 60, w: 60 }))
  const odd = [
    { id: 'cat', x: 500, y: -20, w: 900 },
    { id: 'rug', x: 0, y: 100, w: 60, rot: 165 },
    { id: 'photo', x: 100, y: 0, w: 60, rot: 45, src: 'local' },
  ]
  for (const list of [[], crowd, odd]) {
    const spots = arrange(hang(list))
    for (const s of spots) assert.ok(finite(s) && Math.abs(s.x) <= X && Math.abs(s.z) <= Z)
    const { open, start } = roomPaths(spots)
    assert.ok(open(...start))
    assert.ok(Math.abs(start[0]) < X && Math.abs(start[1]) < Z)
    for (const [x, z] of [
      [X, 0],
      [-X - SPACE.left, 0],
      [0, Z],
      [0, -Z],
    ])
      assert.ok(!open(x, z), 'walls must stop walking')
  }
})

// 10 × 10 的贴图，只有中间 4 列、上方 6 行画了东西，下方留白。
const mask = { alpha: new Uint8Array(100), w: 10, h: 10 }
for (let j = 1; j < 7; j++) for (let i = 3; i < 7; i++) mask.alpha[j * 10 + i] = 255

test('a standee rests its painted part on the floor, also when turned or mirrored', () => {
  const spot = { width: 1, height: 1, half: 0.5, rise: 0.5, angle: 0, flip: false }
  const upright = standing(mask, spot)
  assert.ok(Math.abs(upright.y - 0.2) < 1e-9, 'the blank margin must not lift it')
  assert.ok(upright.from >= -0.2 && upright.to <= 0.2)
  const turned = standing(mask, { ...spot, angle: Math.PI / 2 })
  assert.ok(Math.abs(turned.y - 0.2) < 1e-9)
  const mirrored = standing(mask, { ...spot, flip: true })
  assert.ok(Math.abs(mirrored.y - upright.y) < 1e-9)
  const blank = standing({ alpha: new Uint8Array(100), w: 10, h: 10 }, spot)
  assert.equal(blank.y, spot.rise)
})

test('the outline follows the painted edge as closed loops', () => {
  const lines = outline(mask)
  const ends = new Map()
  for (const [a, b, c, d] of lines)
    for (const key of [a + ',' + b, c + ',' + d]) ends.set(key, (ends.get(key) || 0) + 1)
  assert.ok(lines.length > 12)
  for (const n of ends.values()) assert.equal(n, 2)
  for (const line of lines) for (const n of line) assert.ok(n > 0.05 && n < 0.75)
  assert.deepEqual(outline({ alpha: new Uint8Array(4), w: 2, h: 2 }), [])
})

test('only surfaces between the camera and the room turn transparent', () => {
  const none = { back: false, front: false, left: false, right: false, ceiling: false }
  assert.deepEqual(blockedWalls({ x: 0, y: 1.7, z: 0 }), none)
  assert.deepEqual(blockedWalls({ x: 0, y: 1.7, z: Z + 2 }), { ...none, front: true })
  assert.deepEqual(blockedWalls({ x: -X - SPACE.left - 1, y: 3.4, z: 0 }), {
    ...none,
    left: true,
    ceiling: true,
  })
})

test('switching views at the door never shows a solid wall, even before the avatar appears', () => {
  const [x, z] = roomPaths([]).start
  const camera = chaseCamera()
  const pose = { x, z, y: 0, yaw: 0, lift: -0.06, far: 3.2, free: () => true, aiming: false, dt: 1 / 60 }
  let opacity = 1,
    crossedBeforeAvatar = false
  for (const third of [true, false]) {
    for (let i = 0; i < 90; i++) {
      const shot = camera.frame({ ...pose, third })
      opacity = wallOpacity(opacity, blockedWalls(shot).front, 1 - Math.exp(-10 * pose.dt))
      if (shot.z >= Z) {
        if (third && shot.reach < BODY) crossedBeforeAvatar = true
        assert.ok(opacity < 0.1)
      }
    }
  }
  assert.ok(crossedBeforeAvatar)
  assert.equal(opacity, 1)
})

test('a standee fades only while it covers the figure', () => {
  const [tree] = arrange(hang([{ id: 'tree', x: 50, y: 70, w: 26 }]))
  const cam = { x: tree.x, y: 2.4, z: tree.z + 2 }
  assert.ok(hidesPerson(tree, cam, { x: tree.x, z: tree.z - 1 }))
  assert.ok(!hidesPerson(tree, cam, { x: tree.x, z: tree.z + 1 }), 'the figure stands in front')
  assert.ok(!hidesPerson(tree, { ...cam, x: 3.4 }, { x: 3.4, z: tree.z - 1 }), 'it stands aside')
})

test('all walls and floors are self-contained SVG documents in the theme colours', () => {
  const floors = new Set()
  for (let building = 0; building < 6; building++)
    for (let theme = 0; theme < themes.length; theme++) {
      const shell = drawShell(theme, building)
      assert.deepEqual(Object.keys(shell).sort(), ['back', 'ceiling', 'floor', 'front', 'side', 'sky'])
      for (const [name, svg] of Object.entries(shell)) {
        assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, name)
        assert.doesNotMatch(svg.replace('http://www.w3.org/2000/svg', ''), /undefined|NaN|Infinity|https?:/)
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
        assert.equal(new Set(ids).size, ids.length)
        for (const [, id] of svg.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) assert.ok(ids.includes(id), id)
      }
      if (!building) floors.add(shell.floor)
    }
  assert.equal(floors.size, themes.length)
})
