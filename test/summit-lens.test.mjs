/** @file 机位回归。确认实景画幅、出处、导出版权信息和步道地标。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { filmGate } from '../src/activities/summit-lens.js'
import { places, creditedJPEG, attribution } from '../src/activities/summit-places.js'
import { summitRoute } from '../src/activities/summit-route.js'
import { createRailway } from '../src/activities/summit-railway.js'
import { createLake } from '../src/activities/summit-lake.js'
import { createTarn } from '../src/activities/summit-tarn.js'
import { createVillage } from '../src/activities/summit-village.js'
import { createChurch } from '../src/activities/summit-church.js'
const read = (path) => readFileSync(new URL('../' + path, import.meta.url))
const original = (p) => read('src/assets/views/' + p.file + '.webp')
function ratio(p) {
  const buffer = original(p)
  assert.equal(buffer.toString('ascii', 12, 16), 'VP8 ')
  return (buffer.readUInt16LE(26) & 0x3fff) / (buffer.readUInt16LE(28) & 0x3fff)
}

test('nine separately licensed photographs are fingerprinted and loaded outside the landing page', () => {
  const credits = read('dist/PHOTOGRAPHS.txt').toString()
  const home = read('dist/index.html').toString()
  const main = read('dist/' + home.match(/src="\/(assets\/main-[^"]+\.js)"/)[1]).toString()
  const chunk = read('dist/assets/' + main.match(/summit-[A-Z0-9]+\.js/)[0]).toString()
  const photos = places.flat()
  assert.equal(photos.length, 9)
  assert.equal(new Set(photos.map((p) => p.url)).size, 9)
  for (const p of photos) {
    const bytes = original(p)
    const url =
      '/assets/' + p.file + '-' + createHash('sha256').update(bytes).digest('hex').slice(0, 12) + '.webp'
    assert.equal(bytes.compare(read('dist' + url)), 0)
    assert.ok(!main.includes(url) && !home.includes(url) && chunk.includes(url))
    assert.ok(credits.includes(url) && credits.includes(attribution(p)))
    assert.ok(bytes.length < 900 * 1024)
  }
})
test('viewfinder keeps the landmark pair in the gate on phones and wide screens', () => {
  // 按实拍素材标记山尖和屋顶、火车、瀑布或倒影。坐标相对于整张原片。
  const marks = [
    [
      [0.47, 0.07],
      [0.58, 0.555],
    ],
    [
      [0.405, 0.17],
      [0.78, 0.817],
    ],
    [
      [0.34, 0.38],
      [0.344, 0.832],
    ],
    [
      [0.334, 0.68],
      [0.78, 0.429],
    ],
    [
      [0.447, 0.067],
      [0.645, 0.626],
    ],
    [
      [0.457, 0.226],
      [0.675, 0.409],
    ],
    [
      [0.307, 0.472],
      [0.77, 0.461],
    ],
    [
      [0.553, 0.335],
      [0.178, 0.643],
      [0.806, 0.621],
    ],
    [
      [0.492, 0.643],
      [0.731, 0.856],
    ],
  ]
  places.flat().forEach((p, i) => {
    for (const aspect of [320 / 568, 390 / 844, 4 / 3, 16 / 9, 844 / 390, 32 / 9]) {
      const r = ratio(p)
      for (const full of [true, false]) {
        const g = filmGate(p, r, aspect, full)
        assert.ok(g.width > 0 && g.height > 0 && g.width <= 1 && g.height <= 1)
        assert.ok(Math.abs((g.width * aspect) / g.height - (r * g.w) / g.h) < 1e-7)
        if (full) assert.deepEqual([g.w, g.h], [1, 1])
        for (const [x, y] of marks[i])
          assert.ok(Math.abs(x - g.x) <= g.w / 2 && Math.abs(y - g.y) <= g.h / 2, p.file + ' ' + aspect)
      }
    }
  })
})
test('JPEG comments retain photographer, source, license and derivative notice without changing the scan', () => {
  const prefix = 'data:image/jpeg;base64,',
    body = Buffer.from('ffd8ffe00012f2ffD9', 'hex'),
    uri = prefix + body.toString('base64')
  assert.equal(creditedJPEG(uri, null), uri)
  for (const p of places.flat()) {
    const b = Buffer.from(creditedJPEG(uri, p).slice(prefix.length), 'base64')
    assert.equal(b.readUInt32BE(0), 0xffd8fffe)
    const end = 4 + b.readUInt16BE(4)
    assert.equal(b.toString('utf8', 6, end), attribution(p))
    assert.deepEqual(b.subarray(end), body.subarray(2))
  }
})
test('five landmarks have finite, batched 3D geometry and each line has a moving train', () => {
  const [a, b, c] = [0, 1, 2].map((i) => summitRoute(i).stops)
  const groups = [createVillage(a[0]), createTarn(a[2]), createChurch(b[0]), createLake(c[0])]
  for (const [town, stops] of [
    [0, a],
    [2, c],
  ]) {
    const ride = createRailway(town, stops)
    ride.update(0)
    const car = ride.group.children.find((o) => o.visible && o.position.length() > 0)
    assert.ok(car)
    const start = car.position.clone()
    ride.update(0.1)
    assert.ok(car.position.distanceTo(start) > 0.5)
    groups.push(ride.group)
  }
  for (const group of groups) {
    let draws = 0
    group.traverse((o) => {
      if (!o.geometry) return
      draws++
      o.geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(o.geometry.boundingSphere.radius) && o.geometry.boundingSphere.radius > 0)
    })
    assert.ok(draws > 0 && draws < 10)
  }
})
