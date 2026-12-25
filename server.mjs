/** @file 小镇 HTTP 服务入口。组装 SQLite 存储、静态资源和多人事件流，统一处理身份与请求错误。 */

import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { json, limitBuckets, readBody, staticFiles } from './server/http.mjs'
import { createPresence } from './server/presence.mjs'
import { suggestedLanguages } from './server/language.mjs'
import { replay } from './server/scores.mjs'
import { digest, openStore } from './server/store.mjs'
import { fail, fields, queryTown, valid } from './server/validation.mjs'

/** 单次保存小屋的完整 JSON 字节上限，含图片的 Base64 编码。 */
const MAX_BODY = 220 * 1024

/**
 * 创建小镇服务，每个实例独享数据库连接、限流记录与实时连接集合。
 * @param {object} [options] 服务配置，测试时可指定临时目录和可控时钟。
 * @param {string} [options.dataDir] SQLite 数据目录，默认取 DATA_DIR 或项目下的 data。
 * @param {string} [options.distDir] 静态资源和街道碰撞数据所在目录。
 * @param {boolean} [options.trustProxy] 仅在可信代理独占后端入口时启用转发头。
 * @param {string} [options.publicOrigin] 对外协议和主机名，留空时根据请求推导。
 * @param {() => number} [options.now] 房间与多人事件使用的毫秒时间戳来源。
 * @returns {import("node:http").Server & {closeStreams: () => void}} 尚未监听的服务，停止前先结束事件流。
 * @throws {Error} 读取碰撞数据或打开、初始化数据库失败。
 */
export function createVillage({
  dataDir = process.env.DATA_DIR || join(import.meta.dirname, 'data'),
  distDir = join(import.meta.dirname, 'dist'),
  trustProxy = process.env.TRUST_PROXY === '1',
  publicOrigin = process.env.PUBLIC_ORIGIN,
  now = Date.now,
} = {}) {
  const file = staticFiles(distDir),
    store = openStore(dataDir),
    rate = limitBuckets()
  const clients = new Set(),
    watches = new Map()
  let uploads = 0,
    downloads = 0,
    changed = false
  /**
   * 向订阅者发送一帧事件。慢连接改由客户端重连获取快照，避免待发队列持续增长。
   * @param {string} line 已包含 SSE 分隔空行的报文。
   * @returns {void}
   */
  function fanout(line) {
    for (const client of clients) if (!client.write(line)) client.destroy()
  }

  // 同一轮事件循环内的多次入住或点灯，只推送一次镇级摘要。
  function broadcast() {
    if (changed) return
    changed = true
    setImmediate(() => {
      changed = false
      if (clients.size) fanout('data: ' + JSON.stringify({ towns: store.towns() }) + '\n\n')
    })
  }
  let lastSweep = 0
  /**
   * 回收过期预留。入住和保存前强制刷新，普通读取合并到十秒一次。
   * @param {boolean} [force=false] 是否略过清理间隔。
   * @returns {void}
   */
  function sweep(force = false) {
    const t = now()
    if (!force && t - lastSweep < 10_000) return
    lastSweep = t
    if (store.expire(t)) broadcast()
  }
  const timer = setInterval(() => {
    sweep()
    fanout(': keepalive\n\n')
  }, 15_000)
  timer.unref()
  /**
   * 注册 SSE 连接并发送首份入住摘要。连接关闭时一并归还 IP 配额。
   * @param {import("node:http").ServerResponse} res 持续写入的事件流响应。
   * @param {string} ip 客户端地址。
   * @returns {void}
   * @throws {Error} 连接总数或单个 IP 达到上限时返回 503。
   */
  function stream(res, ip) {
    const count = watches.get(ip) || 0
    if (clients.size >= 192 || count >= 80) fail(503, 'busy', '实时连接繁忙，请稍后重试。')
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    })
    res.write('data: ' + JSON.stringify({ towns: store.towns() }) + '\n\n')
    clients.add(res)
    watches.set(ip, count + 1)
    res.once('close', () => {
      clients.delete(res)
      const left = watches.get(ip) - 1
      if (left) watches.set(ip, left)
      else watches.delete(ip)
    })
  }
  const boundsPath = join(distDir, 'street-bounds.dat')
  const bounds = existsSync(boundsPath) ? JSON.parse(readFileSync(boundsPath, 'utf8')) : []
  const people = createPresence({ now, stream, fail, fields, valid, bounds })
  /**
   * 按路径分发请求，区分持久的房主身份与本次连接的街头身份。
   * @param {import("node:http").IncomingMessage} req 当前请求。
   * @param {import("node:http").ServerResponse} res 当前响应。
   * @returns {Promise<void>} 请求分发结束，事件流可继续写入。
   * @throws {Error} 请求校验或业务操作失败，交给统一的 HTTP 错误处理器。
   */
  async function route(req, res) {
    const { headers: h, method } = req
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    const query = req.url.indexOf('?')
    const path = query < 0 ? req.url : req.url.slice(0, query)
    if (!path.startsWith('/api/')) return file(path, req, res)
    const params = query < 0 ? null : new URLSearchParams(req.url.slice(query + 1))
    const brief = params?.get('brief') === '1'
    const external = trustProxy && h['x-forwarded-proto'] === 'https'
    const origin = publicOrigin || (external ? 'https' : 'http') + '://' + h.host
    const ip = (trustProxy && h['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress
    if (
      (h.origin && h.origin !== origin) ||
      (h['sec-fetch-site'] && !['same-origin', 'none'].includes(h['sec-fetch-site']))
    ) {
      fail(403, 'origin', '请从本站访问。')
    }
    const secure = origin.startsWith('https:')
    if (method === 'GET' && path === '/api/language') {
      rate('all:' + ip, 600)
      return json(res, { languages: suggestedLanguages(ip) })
    }
    const name = secure ? '__Host-alpen' : 'alpen'
    const cookie = () =>
      h.cookie
        ?.split(';')
        .map((v) => v.trim())
        .find((v) => v.startsWith(name + '=') && /^[A-Za-z0-9_-]{43}$/.test(v.slice(name.length + 1)))
        ?.slice(name.length + 1)
    // 同一浏览器的多个标签页可以共用一间小屋，但每条实时连接都有自己的移动令牌。
    // 街头动作按连接分发，赠礼扣库存时还需要核对小屋的 Cookie。
    if (
      path === '/api/people' ||
      path === '/api/people/chat' ||
      path === '/api/people/gift' ||
      path === '/api/people/snow' ||
      path === '/api/people/fireworks'
    ) {
      if (method === 'GET' && path === '/api/people') {
        rate('all:' + ip, 600)
        return people.join(queryTown(params), res, ip)
      }
      if (method !== 'POST') fail(404, 'not_found', '未找到接口。')
      if (path === '/api/people') {
        rate('positions:' + ip, 512, 1_000)
        people.move(await readBody(req, 512))
      } else if (path === '/api/people/chat') {
        rate('chat:' + ip, 90)
        people.chat(await readBody(req, 1600))
      } else if (path === '/api/people/fireworks') {
        rate('fireworks:' + ip, 96)
        people.fireworks(await readBody(req, 128))
      } else if (path === '/api/people/snow') {
        rate('snow:' + ip, 160, 1_000)
        return json(res, people.snow(await readBody(req, 256)))
      } else {
        rate('gifts:' + ip, 120)
        people.gift(await readBody(req, 128), (id, gift, deliver) => {
          const token = cookie()
          store.give(token ? store.ownerFor(digest(token)) : null, id, gift, deliver)
        })
      }
      res.writeHead(204, { 'Cache-Control': 'no-store' })
      return res.end()
    }
    rate('all:' + ip, 600)
    sweep()
    if (method === 'GET' && path === '/api/events') return stream(res, ip)
    if (method === 'GET') {
      // 限制同时读取照片的请求数，慢客户端在关闭连接前仍会占用响应缓冲区。
      if (downloads >= 40) fail(503, 'busy', '访问人数较多，请稍后重试。')
      downloads++
      res.once('close', () => downloads--)
    }
    const token = cookie()
    const session = token || randomBytes(32).toString('base64url')
    const issue = (value) =>
      res.setHeader(
        'Set-Cookie',
        name +
          '=' +
          value +
          '; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict' +
          (secure ? '; Secure' : '')
      )
    if (!token || (method === 'GET' && path === '/api/state' && brief)) issue(session)
    const sessionHash = digest(session)
    // 读取请求体后再解析房主，避免上传期间发生退房或设备解绑后仍使用旧身份。
    const owner = () => store.ownerFor(sessionHash)
    if (method === 'GET' && path === '/api/state') return json(res, store.state(owner(), brief))
    if (method === 'GET' && path === '/api/treats') return json(res, store.treats(owner()))
    if (method === 'GET' && path === '/api/scores')
      return json(res, store.scores(queryTown(params), sessionHash))
    if (method === 'GET' && path === '/api/key') return json(res, { hasKey: store.hasKey(owner()) })
    const target = path.match(
      /^\/api\/room\/([012])\/([0-9]|1[0-9]|2[0-3])(?:\/notes(?:\/([0-9]|1[0-9]|2[0-3]))?)?$/
    )
    if (target && method === 'GET' && !path.includes('/notes')) {
      return json(res, store.visit(owner(), +target[1], +target[2], method))
    }
    rate('writes:' + ip, 120)
    if (path === '/api/treats' && method === 'POST') {
      rate('treats:' + sessionHash, 24)
      const body = await readBody(req, 256)
      return json(res, store.treats(owner(), body))
    } else if (path === '/api/scores' && method === 'POST') {
      rate('scores:' + sessionHash, 8)
      const body = await readBody(req, 120 * 1024)
      fields(body, ['town', 'inputs'])
      valid([0, 1, 2].includes(body.town))
      return json(res, store.scores(body.town, sessionHash, replay(body)))
    } else if (path === '/api/key' && method === 'POST') {
      rate('key:' + owner(), 5)
      rate('key-ip:' + ip, 30)
      fields(await readBody(req, 256), [])
      sweep(true)
      return json(res, store.resetKey(owner()))
    } else if (path === '/api/recover' && method === 'POST') {
      rate('recover:' + sessionHash, 6)
      rate('recover-ip:' + ip, 24)
      const body = await readBody(req, 256)
      sweep(true)
      const next = randomBytes(32).toString('base64url')
      const recovered = store.recover(sessionHash, body, digest(next))
      issue(next)
      return json(res, recovered)
    } else if (path === '/api/join' && method === 'POST') {
      rate('join:' + ip, 36)
      const body = await readBody(req, 1024)
      sweep(true)
      if (store.assign(owner(), body, now())) broadcast()
    } else if (path === '/api/room' && method === 'PUT') {
      rate('save:' + owner(), 15)
      if (uploads >= 12) fail(503, 'busy', '正在保存其他房间，请稍后重试。')
      uploads++
      try {
        const body = await readBody(req, MAX_BODY)
        sweep(true)
        store.publish(owner(), body)
        broadcast()
      } finally {
        uploads--
      }
    } else if (path === '/api/room' && method === 'DELETE') {
      if (store.leave(owner())) broadcast()
    } else if (
      target &&
      ((method === 'POST' && path.endsWith('/notes')) || (method === 'DELETE' && target[3] !== undefined))
    ) {
      if (method === 'POST') {
        rate('notes:' + owner(), 6)
        rate('notes-ip:' + ip, 30)
      }
      const body = method === 'POST' ? await readBody(req, 1024) : undefined
      return json(res, store.visit(owner(), +target[1], +target[2], method, body, +target[3]))
    } else fail(404, 'not_found', '未找到接口。')
    json(res, store.state(owner(), brief))
  }
  const server = createServer({ requestTimeout: 25_000, headersTimeout: 12_000 }, (req, res) => {
    route(req, res).catch((err) => {
      if (res.headersSent || res.destroyed) return res.destroy()
      if (!req.complete) {
        res.setHeader('Connection', 'close')
        req.resume()
      }
      if (err.status) return json(res, { error: err.code, message: err.message }, err.status)
      console.error('Request failed:', err.code || err.name)
      json(res, { error: 'internal', message: '服务暂时不可用。' }, 500)
    })
  })
  server.maxConnections = 360
  server.on('close', () => {
    clearInterval(timer)
    store.close()
  })
  /**
   * 主动结束 SSE 长连接，使普通 HTTP 请求可以在服务关闭期间完成。
   * @returns {void}
   */
  server.closeStreams = () => {
    for (const client of clients) client.end()
    clients.clear()
  }
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const server = createVillage()
  const port = Number(process.env.PORT || 8787),
    host = process.env.HOST || '127.0.0.1'
  server.listen(port, host, () => console.log('Alpenlicht listening at http://' + host + ':' + port))
  const stop = () => {
    server.closeStreams()
    server.close()
    setTimeout(() => server.closeAllConnections(), 5000).unref()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
