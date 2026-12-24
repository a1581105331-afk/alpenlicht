/** @file 验证楼栋与房间内饰的映射，以及墙面绘制所需的输入。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { drawWall } from '../src/room/lumi-wall.js'
import { buildingOf, welcome, furnish, rooms, themes } from '../src/room/room-layout.js'

test('all four apartments in a building share its recommended, editable suite', () => {
  for (let t = 0; t < 3; t++)
    for (let id = 0; id < 24; id++) {
      const building = Math.floor(id / 4)
      assert.equal(buildingOf(id), building)
      const theme = [0, 1, 2, 5, 3, 4][building]
      const setup = welcome(t, id)
      assert.equal(setup.theme, theme)
      assert.deepEqual(setup.objects, rooms[theme].objects)
      assert.notEqual(setup.objects[0], rooms[theme].objects[0])
    }
})

test('all six finishes render for every building with self-contained SVG references', () => {
  const views = new Set()
  for (let building = 0; building < 6; building++)
    for (let theme = 0; theme < themes.length; theme++) {
      const svg = drawWall(theme, building)
      assert.doesNotMatch(svg, /undefined|NaN|Infinity|https?:/)
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
      const names = new Set(ids)
      assert.equal(names.size, ids.length)
      for (const [, id] of svg.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) assert.ok(names.has(id), id)
      views.add(svg.replaceAll('luw' + building + theme, 'room'))
    }
  assert.equal(views.size, 36)
})

test('older factory positions are replaceable while moves and personal additions survive', () => {
  const original = { id: 'wreath', x: 50, y: 26, w: 18 }
  const changed = [
    { ...original, x: 46 },
    { ...original, tone: 3 },
    { ...original, custom: true },
    { id: 'card', text: '新家好！' },
  ]
  for (const template of rooms) {
    assert.deepEqual(furnish(template, [original, ...changed]), [...template.objects, ...changed])
  }
})
