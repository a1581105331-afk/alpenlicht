/** @file 在隔离的本机服务中模拟 24 个会话。可传入不超过 48 KiB、最长边 512 像素的测试 WebP。 */
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { createVillage } from '../server.mjs'

const N = 24
const numbers = Array.from({ length: N }, (_, i) => i)
const MB = 1024 * 1024
const mb = (n) => +(n / MB).toFixed(1)
const seconds = (ms) => +(ms / 1000).toFixed(2)

async function host() {
  const temp = mkdtempSync(join(tmpdir(), 'alpen-load-'))
  let distDir = join(import.meta.dirname, '..', 'dist')
  const built = existsSync(join(distDir, 'index.html')) && existsSync(join(distDir, 'assets'))
  if (!built) {
    distDir = join(temp, 'static')
    mkdirSync(join(distDir, 'assets'), { recursive: true })
    const js = '/*' + randomBytes(144 * 1024).toString('base64') + '*/' + ' '.repeat(320 * 1024)
    writeFileSync(join(distDir, 'assets/sample.js'), js)
    writeFileSync(join(distDir, 'assets/sample.js.gz'), gzipSync(js))
  }
  const folder = join(distDir, 'assets')
  const asset = readdirSync(folder)
    .filter((s) => s.endsWith('.js'))
    .sort((a, b) => statSync(join(folder, b)).size - statSync(join(folder, a)).size)[0]
  assert.ok(asset, 'Missing JS asset; run npm run build')
  const server = createVillage({ dataDir: join(temp, 'data'), distDir, publicOrigin: '', trustProxy: false })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const rss = () => process.memoryUsage.rss()
  const idle = mb(rss())
  const cpu = process.cpuUsage()
  process.send({ port: server.address().port, asset, built })
  process.once('disconnect', () => {
    server.closeStreams()
    server.close(() => rmSync(temp, { force: true, recursive: true }))
    server.closeAllConnections()
  })
  process.once('message', () => {
    const { user, system } = process.cpuUsage(cpu)
    process.send({
      idleRSS_MiB: idle,
      finalRSS_MiB: mb(rss()),
      peakRSS_MiB: mb(process.resourceUsage().maxRSS * 1024),
      cpu_s: seconds((user + system) / 1000),
    })
  })
}

async function measure() {
  const image = process.argv[2] ? readFileSync(process.argv[2]) : null
  assert.ok(!image || image.length <= 48 * 1024, 'Provide a static WebP up to 48 KiB')
  const objects = numbers.map((i) => ({ x: i * 3, y: 50, w: 14, id: 'gift', text: '' }))
  if (image)
    for (const i of [1, 2, 3]) {
      objects[i].id = 'photo'
      objects[i].src = 'data:image/webp;base64,' + image.toString('base64')
    }
  const child = fork(import.meta.filename, [], { env: { ...process.env, ALPEN_LOAD_CHILD: '1' } })
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), 30_000)
  const eventReaders = []
  try {
    const [{ port, asset, built }] = await once(child, 'message')
    const origin = 'http://127.0.0.1:' + port
    const jar = []
    const report = { N, asset: built ? asset : 'synthetic JS', webpBytesPerHome: (image?.length || 0) * 3 }
    const started = performance.now()
    const api = async (id, path, method = 'GET', obj) => {
      const headers = { origin, 'content-type': 'application/json' }
      if (jar[id]) headers.cookie = jar[id]
      const query = ['state', 'join', 'room'].includes(path) ? '?brief=1' : ''
      const response = await fetch(origin + '/api/' + path + query, {
        method,
        headers,
        body: JSON.stringify(obj),
        signal: controller.signal,
      })
      const set = response.headers.get('set-cookie')
      if (set) jar[id] = set.split(';')[0]
      if (!response.ok)
        throw Error(method + ' ' + path + ' ' + response.status + ' ' + (await response.text()).slice(0, 160))
      if (path === 'events') {
        const reader = response.body.getReader()
        eventReaders.push(reader)
        await reader.read()
        return
      }
      const raw = await response.arrayBuffer()
      if (path === 'state') report.maxStateBytes = Math.max(report.maxStateBytes || 0, raw.byteLength)
      return JSON.parse(new TextDecoder().decode(raw))
    }
    async function round(label, task, parallel = N, repetitions = 1) {
      const samples = []
      const out = []
      const ids = Array.from({ length: repetitions }, () => numbers).flat()
      while (ids.length) {
        await Promise.all(
          ids.splice(0, parallel).map(async (i) => {
            const start = performance.now()
            out[i] = await task(i)
            samples.push(performance.now() - start)
          })
        )
      }
      samples.sort((a, b) => a - b)
      const p = (v) => +samples[Math.ceil(v * samples.length) - 1].toFixed(1)
      report[label] = { requests: samples.length, concurrency: parallel, p50_ms: p(0.5), p95_ms: p(0.95) }
      return out
    }
    await round(
      'static',
      async () => {
        const r = await fetch(origin + '/assets/' + asset, {
          headers: { 'accept-encoding': 'gzip' },
          signal: controller.signal,
        })
        assert.equal(r.status, 200)
        report.transferBytes = Number(r.headers.get('content-length'))
        report.encoding = r.headers.get('content-encoding') || 'none'
        assert.ok((await r.arrayBuffer()).byteLength)
      },
      6
    )
    await Promise.all(numbers.map((i) => api(i, 'state')))
    assert.equal(new Set(jar).size, N)
    await round('events', (i) => api(i, 'events'))
    const joined = await round('join', (i) => api(i, 'join', 'POST', { town: 0 }))
    const rooms = joined.map((s) => s.me.room)
    assert.equal(new Set(rooms).size, N)
    await round(
      'publish',
      async (i) => {
        const state = await api(i, 'room', 'PUT', { theme: i % 3, lit: true, objects })
        assert.equal(state.me.room, rooms[i])
      },
      6
    )
    await round(
      'state',
      async (i) => {
        const state = await api(i, 'state')
        assert.equal(state.me.room, rooms[i])
        assert.equal(state.towns[0].lit.length, N)
      },
      24,
      2
    )
    await round(
      'visit',
      async (i) => {
        const room = await api(i, 'room/0/' + rooms[(i + 1) % N])
        assert.equal(room.theme, ((i + 1) % N) % 3)
        assert.equal(room.objects.length, N)
      },
      8,
      2
    )
    report.total_s = seconds(performance.now() - started)
    child.send('report')
    const [resources] = await once(child, 'message')
    console.log(JSON.stringify({ ...report, ...resources }, null, 2))
  } finally {
    clearTimeout(deadline)
    controller.abort()
    for (const reader of eventReaders) reader.cancel().catch(() => {})
    if (child.connected) child.disconnect()
    await once(child, 'exit')
  }
}
if (process.send && process.env.ALPEN_LOAD_CHILD === '1') await host()
else await measure()
