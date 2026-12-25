/** @file 在无浏览器环境下检查摆件的体积、支撑面、遮挡、碰撞和视角输入。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeOrnaments, palettes } from '../src/room/lumi-objects.js'
import { rooms, wallItems } from '../src/room/room-layout.js'
import { buildCards } from '../src/room/room-cards.js'
import { SPACE, roomPaths, hidesPerson } from '../src/room/room-space.js'
import { modelGeometry } from '../src/room/models/kit.js'
import { roomWheel } from '../src/room/room3d.js'
import { dragPitch } from '../src/world/camera.js'

test('all non-textile catalogue pieces have volume and valid meshes in every colour', () => {
  for (const { id } of makeOrnaments()) {
    if (id === 'rug') continue
    for (let tone = 0; tone < palettes.length; tone++) {
      const g = modelGeometry(id, tone)
      assert.ok(g, id)
      const size = g.boundingBox.getSize(new T.Vector3())
      assert.ok(size.x > 0.05 && size.y > 0.05 && size.z > 0.05, id)
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), id)
      assert.ok(
        g.index.array.every((i) => i < g.attributes.position.count),
        id
      )
      assert.ok(g.index.count / 3 <= 6500, id)
    }
  }
  for (const id of ['rug', 'photo', 'sticker', 'card']) assert.equal(modelGeometry(id), null)
})

test('all six suites are walkable and furniture supports objects at the correct height', async () => {
  const support = { table: 0.52, bench: 0.26, chair: 0.43, books: 0.97, sled: 0.28 }
  for (const { objects } of rooms) {
    const pieces = objects.map((p) => ({ ...p, hung: wallItems.has(p.id) }))
    const saved = structuredClone(pieces)
    const { group, spots } = await buildCards(pieces)
    assert.deepEqual(pieces, saved)
    assert.equal(spots.length, pieces.length)
    assert.equal(group.children.filter((o) => o.isMesh && !o.isInstancedMesh).length, pieces.length)
    const paths = roomPaths(spots)
    assert.ok(paths.open(...paths.start))
    for (const s of spots) {
      assert.ok(Math.abs(s.x) + s.half <= SPACE.width / 2, s.id)
      assert.ok(Math.abs(s.z) + s.depth <= SPACE.depth / 2, s.id)
      assert.ok(s.bottom >= 0 && s.y + s.rise <= SPACE.height, s.id)
      if (s.kind === 'floor') {
        assert.equal(s.bottom, 0)
        assert.ok(!paths.open(s.x, s.z + s.depth * 0.9), s.id)
      }
      if (s.kind === 'top') {
        const host = spots[s.host]
        if (s.id === 'stocking') assert.ok(s.z > host.z + host.depth * 0.8)
        else assert.ok(Math.abs(s.bottom - support[host.id] * host.vertical) < 0.001, s.id)
      }
    }
  }
})

test('one mesh per figurine, repeated colours share geometry and picking works from the side', async () => {
  const { group, pick, fade } = await buildCards(
    [20, 50, 80].map((x, i) => ({ id: 'gift', tone: i === 2 ? 2 : 0, x, y: 65, w: 18 }))
  )
  const [a, b, c] = group.children
  assert.equal(a.geometry, b.geometry)
  assert.notEqual(a.material, b.material)
  assert.notDeepEqual(a.geometry.attributes.color.array, c.geometry.attributes.color.array)
  group.updateMatrixWorld(true)
  const s = a.userData.spot,
    cam = { x: s.x - 1.5, y: s.y, z: s.z },
    person = { x: s.x + 1, z: s.z }
  const ray = new T.Raycaster(new T.Vector3(cam.x, cam.y, cam.z), new T.Vector3(1, 0, 0))
  assert.equal(pick(ray), s)
  assert.ok(hidesPerson(s, cam, person))
  fade(1, 1, cam, person)
  assert.ok(a.material.opacity < 0.5)
  assert.equal(b.material.opacity, 1)
  assert.notEqual(pick(ray), s)
  fade(1, 1, cam, null)
  assert.equal(a.material.opacity, 1)
})

test('indoor wheel and trackpad respect drag direction and bound a single turn', () => {
  const pixels = (deltaY, deltaMode = 0, deltaX = 0) => roomWheel({ deltaY, deltaMode, deltaX }, 720)
  assert.equal(pixels(3, 1), pixels(48))
  assert.equal(pixels(1, 2), pixels(100))
  assert.equal(pixels(3, 0, 12), 0)
  assert.equal(pixels(0), 0)
  assert.ok(dragPitch(0, pixels(-50), false) > 0)
  assert.ok(dragPitch(0, pixels(50), false) < 0)
  assert.ok(dragPitch(1.12, pixels(1), false) < 1.12)
})
