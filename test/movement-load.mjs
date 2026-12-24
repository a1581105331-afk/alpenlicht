/** @file 通过独立的本机子进程测量多人移动时的延迟、资源占用和数据库变化。 */
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdtempSync, rmSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
const addr = '127.0.0.1',
  dataDir = mkdtempSync('/tmp/alpen-move-')
const check = createServer().listen(0, addr)
await once(check, 'listening')
const port = check.address().port
await new Promise((ok) => check.close(ok))
if (port === 8787) throw Error('Not a temporary port')
const origin = 'http://' + addr + ':' + port
const child = spawn(process.execPath, ['server.mjs'], {
  cwd: process.cwd(),
  stdio: ['ignore', 'pipe', 'inherit'],
  env: { PATH: process.env.PATH, HOST: addr, PORT: String(port), DATA_DIR: dataDir, TRUST_PROXY: '0' },
})
const ctrl = new AbortController()
const times = [],
  latencies = [],
  echo = [],
  rSample = [],
  tokens = [],
  ids = [],
  errors = [],
  sent = new Map(),
  received = []
let bytes = 0,
  events = 0,
  poses = 0,
  sse = 0,
  posts = 0,
  stopping = false,
  timer
const sample = () => {
  const [kb, time] = execFileSync('/bin/ps', ['-o', 'rss=,time=', '-p', String(child.pid)], {
    encoding: 'utf8',
  })
    .trim()
    .split(/\s+/)
  rSample.push(Number(kb) / 1024)
  times.push(time.split(':').reduce((s, v) => 60 * s + Number(v), 0))
}
const stats = (arr) => {
  const a = arr.sort((a, b) => a - b),
    mean = a.reduce((s, x) => s + x, 0) / a.length
  return {
    n: a.length,
    min: a[0],
    mean,
    p50: a[Math.floor(a.length * 0.5)],
    p95: a[Math.floor(a.length * 0.95)],
    p99: a[Math.floor(a.length * 0.99)],
    max: a.at(-1),
  }
}
const db = () => Object.fromEntries(readdirSync(dataDir).map((k) => [k, statSync(join(dataDir, k)).size]))
async function watch(i) {
  try {
    const r = await fetch(origin + '/api/people?town=0', { headers: { Origin: origin }, signal: ctrl.signal })
    if (!r.ok) throw Error('SSE ' + r.status)
    sse++
    received[i] = new Set()
    let buffer = ''
    for await (const chunk of r.body) {
      bytes += chunk.length
      buffer += Buffer.from(chunk).toString('utf8')
      let n
      while ((n = buffer.indexOf('\n\n')) >= 0) {
        const [header, payload] = buffer.slice(0, n).split('\n')
        buffer = buffer.slice(n + 2)
        if (!payload) continue
        const data = JSON.parse(payload.slice(6))
        if (header === 'event: hello') {
          tokens[i] = data.token
          ids[i] = data.id
        }
        if (header === 'event: people' && data.up.length) {
          events++
          poses += data.up.length
          for (const [id, x, z] of data.up) {
            if (id !== ids[i]) received[i].add(id)
            if (i === 0) {
              const sentTime = sent.get([id, x, z].join())
              if (sentTime !== undefined) echo.push(performance.now() - sentTime)
            }
          }
        }
      }
    }
    if (!stopping) errors.push('SSE lost')
  } catch (e) {
    if (!stopping) errors.push(e.message)
  }
}
const watchers = []
async function move(i, step) {
  const yaw = +(i * 0.2618 + step * 0.042).toFixed(3),
    x = +(Math.cos(yaw) * 13).toFixed(3),
    z = +(Math.sin(yaw) * 13).toFixed(3)
  const t = performance.now()
  sent.set([ids[i], x, z].join(), t)
  try {
    const r = await fetch(origin + '/api/people', {
      method: 'POST',
      headers: { Origin: origin, 'content-type': 'application/json' },
      body: JSON.stringify({ token: tokens[i], x, z, yaw, action: 'walk' }),
      signal: AbortSignal.timeout(3000),
    })
    await r.arrayBuffer()
    if (r.status !== 204) errors.push(r.status)
    else posts++
    latencies.push(performance.now() - t)
  } catch (e) {
    errors.push(e.message)
  }
}
try {
  await once(child.stdout, 'data')
  console.log({ node: process.version, origin, dbBefore: db() })
  const clients = Array.from({ length: 24 }, (_, i) => i)
  watchers.push(...clients.map(watch))
  for (let n = 0; n < 150 && tokens.filter(Boolean).length < 24; n++) await wait(30)
  if (tokens.filter(Boolean).length < 24) throw Error('Streams did not open ' + errors.join())
  const start = performance.now()
  sample()
  timer = setInterval(sample, 200)
  for (let j = 0; j < 60; j++) {
    await Promise.all(clients.map((i) => move(i, j)))
    await wait(Math.max(0, start + 200 * (j + 1) - performance.now()))
  }
  clearInterval(timer)
  sample()
  const seconds = (performance.now() - start) / 1000
  await wait(260)
  const cpu = times.at(-1) - times[0]
  console.log(
    JSON.stringify(
      {
        seconds,
        sse,
        posts,
        errors: errors.length,
        example: errors.slice(0, 3),
        events,
        poses,
        othersSeenMin: Math.min(...received.map((set) => set.size)),
        bytes,
        KiBps: bytes / seconds / 1024,
        cpu_s: cpu,
        cpuPercentOfOneCore: (100 * cpu) / seconds,
        rssMiB: stats(rSample),
        httpLatencyMs: stats(latencies),
        sseLatencyMs: stats(echo),
        dbAfter: db(),
      },
      (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v),
      2
    )
  )
} finally {
  clearInterval(timer)
  stopping = true
  ctrl.abort()
  await Promise.allSettled(watchers)
  if (child.exitCode === null) {
    const ended = once(child, 'exit')
    child.kill('SIGTERM')
    await ended
  }
  rmSync(dataDir, { recursive: true, force: true })
}
