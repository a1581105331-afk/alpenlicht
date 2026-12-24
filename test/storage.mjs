/** @file 在一次性数据库中测量不同图片、重复图片及退房回收后的磁盘占用。 */
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, statSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { createVillage } from '../server.mjs'

const assets = join(import.meta.dirname, '../dist/assets')
const codec = readdirSync(assets).find((file) => /^encode-.*\.js$/.test(file))
assert.ok(codec, 'Run npm run build first')
const { encode } = await import(pathToFileURL(join(assets, codec)))
let seed = 915
async function sample() {
  const width = 290,
    data = new Uint8ClampedArray(width * width * 4)
  for (let j = 0; j < data.length; j += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[j] = data[j + 1] = data[j + 2] = seed >>> 24
    data[j + 3] = 255
  }
  const uri = await encode({ data, width, height: width }, 0.74)
  assert.ok(uri && Buffer.from(uri.slice(23), 'base64').length <= 48 * 1024)
  return { id: 'photo', x: 33, y: 33, w: 20, src: uri }
}
const dir = mkdtempSync(join(tmpdir(), 'alpen-storage-'))
const server = createVillage({ dataDir: dir, publicOrigin: '', trustProxy: true })
const db = new DatabaseSync(join(dir, 'village.sqlite'), { readOnly: true })
function report(stage, expected) {
  const { amount, bytes } = db
    .prepare('SELECT count(*) AS amount, coalesce(sum(length(webp)),0) AS bytes FROM images')
    .get()
  assert.equal(amount, expected)
  let total = 0
  const sizes = {}
  for (const file of readdirSync(dir)) {
    sizes[file] = statSync(join(dir, file)).size
    total += sizes[file]
  }
  console.log(stage, {
    distinctImages: amount,
    imageBytes: bytes,
    ...sizes,
    totalMiB: +(total / 1048576).toFixed(3),
  })
}
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const users = Array.from({ length: 72 }, (_, i) => {
    let cookie = ''
    return async (method, body) => {
      const headers = {
        'content-type': 'application/json',
        'x-forwarded-for': '127.0.0.' + (i + 1),
        cookie,
        origin,
      }
      const route = method === 'POST' ? 'join' : 'room'
      const res = await fetch(origin + '/api/' + route + '?brief=1', {
        method,
        body: JSON.stringify(body),
        headers,
      })
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
      const result = await res.json()
      assert.equal(res.status, 200, result.message)
    }
  })
  report('empty', 0)
  const same = await sample()
  for (const [i, user] of users.entries()) {
    await user('POST', { town: Math.floor(i / 24) })
    await user('PUT', { theme: 1, lit: true, objects: [same, same, same] })
  }
  report('72 homes, same picture in 216 slots', 1)
  for (const user of users) {
    const objects = [await sample(), await sample(), await sample()]
    await user('PUT', { theme: 0, lit: true, objects })
  }
  report('72 homes, 216 different pictures', 216)
  for (const user of users) await user('DELETE')
  report('after all checkouts', 0)
} finally {
  db.close()
  const closed = once(server, 'close')
  server.close()
  server.closeAllConnections()
  await closed
  rmSync(dir, { recursive: true, force: true })
}
