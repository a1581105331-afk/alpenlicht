/** @file 检验三个小镇的地图投影、地标位置、拖动与缩放边界。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { W, H, project, unproject, masks } from '../src/atlas/atlas-art.js'
import { destinations, travelers, measure } from '../src/atlas/atlas-points.js'
import { panAndZoom } from '../src/atlas/atlas-controls.js'
import { districts } from '../src/world/districts.js'
import { districtBounds, outings } from '../src/world/terrain.js'
import { guides } from '../src/activities/guides.js'
import { doorAt } from '../src/world/paths.js'

const names = ['松针小屋', '鹿角旅店', '石泉木屋', '雪绒花舍', '林间旅舍', '雪橇小屋']
const inside = ([x, y]) => assert.ok(x >= 0 && x <= W && y >= 0 && y <= H, `off sheet: ${x}, ${y}`)
function near([x, y], [a, b]) {
  assert.ok(Math.hypot(x - a, y - b) < 1e-8, `[${x},${y}] should match [${a},${b}]`)
}

test('atlas round-trips the walkable area, including the seam at the mountain path', () => {
  let last = -Infinity
  for (const z of [-112, -106, -80, -41, -40.001, -40, -39.999, -14, 0, 36, 59]) {
    const y = project([0, z])[1]
    assert.ok(y > last)
    last = y
    for (const x of [-56, -11.65, -10, 0, 10, 11.65, 56]) {
      if (!districtBounds(x, z)) continue
      const p = project([x, z])
      inside(p)
      near(unproject(p), [x, z])
    }
  }
  assert.ok(project([-10, 0])[0] < project([10, 0])[0])
  assert.deepEqual(project([0, -900]), project([0, -112]))
})

test('each lit room maps to exactly one front window of its assigned chalet', () => {
  const rooms = Array.from({ length: 24 }, (_, i) => i)
  for (const id of rooms) {
    const bits = [0, 0, 0, 0, 0, 0]
    bits[Math.floor(id / 4)] = 2 ** (id % 4)
    assert.deepEqual(masks([id]), bits)
  }
  assert.deepEqual(masks(rooms), [15, 15, 15, 15, 15, 15])
  assert.deepEqual(masks([]), [0, 0, 0, 0, 0, 0])
})

for (const [t, d] of districts.entries())
  test('atlas matches town ' + t + ' streets, guides, doors and current occupancy', () => {
    const lit = [0, 3, 5, 8, 9, 10, 11, 19, 21, 22, 23]
    const [spots, lodges, snow] = destinations(t, names, { home: t, room: 19 }, lit)
    assert.deepEqual(
      spots.map((p) => p.id),
      ['plaza', 'explore', ...outings.map((_, i) => 'route:' + i)]
    )
    assert.deepEqual(
      spots.map((p) => p.at),
      [d.square, d.spot, ...outings.map((p) => p.at)]
    )
    assert.equal(spots[1].verb, d.activity)
    assert.equal(lodges.length, 6)
    assert.deepEqual(
      lodges.map((p) => p.name),
      names
    )
    assert.deepEqual(
      lodges.map((p) => p.badge),
      ['2/4', '1/4', '4/4', '0/4', '我家', '3/4']
    )
    for (const [i, p] of lodges.entries()) {
      assert.equal(p.id, 'door:' + i)
      assert.deepEqual(p.pin, d.houses[i].slice(0, 2))
      assert.deepEqual(p.at, doorAt(i, t))
      const count = masks(lit)[i].toString(2).split('1').length - 1
      assert.ok(p.note.includes(count + '/4'))
    }
    const away = destinations(t, names, { home: (t + 1) % 3, room: 19 }, lit)[1]
    assert.ok(away.every((p) => !p.own))
    assert.equal(away[4].badge, '1/4')
    assert.ok(destinations(t, names, null, [])[1].every((p) => !p.own && p.badge === '0/4'))
    assert.equal(snow.length, guides.length)
    for (const [i, p] of snow.entries()) {
      const { x, z, at, name } = guides[i]
      assert.equal(p.id, 'guideTo:' + i)
      assert.equal(p.name, name)
      assert.deepEqual(p.pin, [x, z])
      assert.deepEqual(p.at, at)
    }
    for (const p of [...spots, ...lodges, ...snow]) {
      assert.ok(districtBounds(...p.at))
      inside(project(p.pin || p.at))
      if (p.label) inside(p.label)
      near(unproject(project(p.at)), p.at)
    }
  })

test('traveler pins distinguish gifts, meeting points and spectator access', () => {
  const [close, far, skier] = travelers(
    [
      { id: 'ab01', action: 'idle', distance: 5, x: 3, z: 4 },
      { id: 'ab02', action: 'walk', distance: 5.01, x: 3, z: 4.1 },
      { id: 'ab03', action: 'ski', distance: 732, x: 18, z: -732 },
    ],
    (p) => ({ at: [p.x + 1, p.z] })
  )
  assert.equal(close.cmd, 'gift:ab01')
  assert.equal(far.cmd, 'meet:ab02')
  assert.deepEqual(far.pin, [3, 4.1])
  assert.deepEqual(far.at, [4, 4.1])
  assert.equal(skier.cmd, 'meet:ab03')
  assert.deepEqual(skier.pin, [0, -112])
  assert.deepEqual(skier.at, outings[4].at)
  assert.equal(
    measure(
      [0, 0],
      [
        [3, 4],
        [3, 0],
      ]
    ),
    9
  )
  assert.equal(measure([3, 4], []), 0)
})

test('pinching and panning do not select a street, taps use unscaled map coordinates', () => {
  const handlers = {},
    taps = []
  const box = {
    addEventListener: (type, fn) => {
      handlers[type] = fn
    },
    classList: { toggle() {} },
    getBoundingClientRect: () => ({ left: 40, top: 80, width: 500, height: 420 }),
    setPointerCapture() {},
    hasPointerCapture: () => true,
  }
  const plane = { style: { setProperty() {} } }
  const fire = (type, id, u, v) =>
    handlers[type]({
      type,
      button: 0,
      target: { closest: () => null },
      pointerId: id,
      clientX: 40 + u * 500,
      clientY: 80 + v * 420,
    })
  const tap = (u, v) => {
    fire('pointerdown', 1, u, v)
    fire('pointerup', 1, u, v)
  }
  const focus = panAndZoom(box, plane, [0.5, 0.5], (p) => taps.push(p))
  fire('pointerdown', 1, 0.3, 0.5)
  fire('pointerdown', 2, 0.7, 0.5)
  fire('pointermove', 2, 0.9, 0.5)
  fire('pointerup', 2, 0.9, 0.5)
  fire('pointermove', 1, 0.2, 0.5)
  fire('pointerup', 1, 0.2, 0.5)
  assert.equal(taps.length, 0)
  focus([0.45, 0.55])
  tap(0.5, 0.5)
  near(taps[0], [0.45, 0.55])
  handlers.keydown({ key: '0', preventDefault() {} })
  tap(0.2, 0.35)
  near(taps[1], [0.2, 0.35])
})
