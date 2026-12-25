/** @file HTTP 传输层。提供预构建文件、请求限流、受限 JSON 读取和房间响应分段发送。 */

import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { pipeline } from 'node:stream'
import { fail } from './validation.mjs'

/** 只公开登记的资源类型。街道碰撞数据和预压缩副本没有独立下载路由。 */
const mime = {
  '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.grid': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
}
/**
 * 启动时索引静态文件及其压缩副本。更换构建产物后需重新创建服务。
 * @param {string} dir 构建输出目录。
 * @returns {function(string, import("node:http").IncomingMessage, import("node:http").ServerResponse): void} 按 URL 路径响应 GET 或 HEAD 的处理函数。
 * @throws {Error} 目录存在但无法读取，或处理请求时没有匹配资源。
 */
export function staticFiles(dir) {
  const routes = new Map()
  /**
   * 递归登记普通文件，跳过隐藏文件和符号链接。
   * @param {string} folder 当前磁盘目录。
   * @param {string} prefix 对应的 URL 路径前缀。
   * @returns {void}
   */
  function scan(folder, prefix) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      const file = join(folder, entry.name),
        key = prefix + entry.name
      if (entry.isDirectory()) {
        scan(file, key + '/')
        continue
      }
      const type = mime[extname(file)]
      if (!entry.isFile() || !type) continue
      const plain = statSync(file),
        gz = statSync(file + '.gz', { throwIfNoEntry: false })
      routes.set(key, { type, file, plain, gz: gz?.isFile() ? gz : null })
    }
  }
  if (existsSync(dir)) scan(dir, '/')
  return (path, req, res) => {
    const asset = routes.get(path === '/' ? '/index.html' : path)
    if (!asset || !['GET', 'HEAD'].includes(req.method)) fail(404, 'not_found', '未找到页面。')
    const gzip =
      asset.gz &&
      (req.headers['accept-encoding'] || '')
        .split(',')
        .some((v) => /^\s*gzip\b/i.test(v) && !/;\s*q=0(?:\.0*)?\s*$/i.test(v))
    const { size, mtimeMs } = gzip ? asset.gz : asset.plain
    const etag = `W/"${Math.trunc(mtimeMs)}-${size}"`
    res.setHeader('Content-Type', asset.type)
    // 允许站外卡片展示公开封面，其余资源沿用服务入口的同源策略。
    if (/^\/assets\/share-[0-9a-f]{12}\.jpg$/.test(path))
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader(
      'Cache-Control',
      path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache'
    )
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('ETag', etag)
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304)
      res.end()
      return
    }
    if (gzip) res.setHeader('Content-Encoding', 'gzip')
    res.setHeader('Content-Length', size)
    if (req.method === 'HEAD') res.end()
    else pipeline(createReadStream(asset.file + (gzip ? '.gz' : '')), res, () => {})
  }
}

/**
 * 创建实例内的固定窗口限流器。最多保留 4096 个键，超限请求抛出 429 错误。
 * @returns {function(string, number, number=): void} 依次接收分组键、请求次数上限和窗口毫秒数，默认一分钟。
 */
export function limitBuckets() {
  const quotas = new Map()
  return (key, max, period = 60_000) => {
    const now = Date.now()
    let q = quotas.get(key)
    if (!q || q.end <= now) {
      if (quotas.size >= 4096) quotas.delete(quotas.keys().next().value)
      quotas.set(key, (q = { end: now + period, count: 0 }))
    }
    if (++q.count > max) fail(429, 'too_fast', '操作太频繁，请稍后再试。')
  }
}
/**
 * 仅接收未压缩的 UTF-8 JSON，同时检查声明长度和实际字节数。
 * @param {import("node:http").IncomingMessage} req 请求流。
 * @param {number} max 本接口允许的最大字节数。
 * @returns {Promise<unknown>} 解析后的 JSON 值，业务层负责校验字段。
 * @throws {Error} 媒体类型或内容编码不受支持。读取失败、超限或 JSON 非法时 Promise 被拒绝。
 */
export function readBody(req, max) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''))
    fail(415, 'json', '请使用 JSON。')
  if (req.headers['content-encoding']) fail(415, 'encoding', '不支持压缩请求。')
  return new Promise((resolve, reject) => {
    let total = 0
    const tooBig = () =>
      reject(Object.assign(new Error('提交的内容太大。'), { status: 413, code: 'too_large' }))
    const capacity = Number(req.headers['content-length'] ?? max)
    if (capacity > max) return tooBig()
    // 复用一块有上限的内存，避免大量微小分片各自占用额外空间。
    const bytes = Buffer.allocUnsafe(capacity)
    req.on('data', (chunk) => {
      if (total > capacity) return
      total += chunk.length
      if (total > capacity) return tooBig()
      chunk.copy(bytes, total - chunk.length)
    })
    req.on('error', reject)
    req.on('end', () => {
      if (total > capacity) return
      try {
        resolve(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, total))))
      } catch {
        reject(Object.assign(new Error('无法读取 JSON。'), { status: 400, code: 'invalid' }))
      }
    })
  })
}
/**
 * 小屋 JSON 响应。分段发送元数据、含图片的摆件数组和结束符，避免重复分配整间小屋的字符串。
 * @author Alpenlicht contributors
 * @since 1.0.0（2026-12-24）
 */
export class RoomResponse {
  /**
   * 按访问场景选择独立房间响应或含小镇列表的住户响应。
   * @param {object} meta 房间主题、地址或留言等元数据。
   * @param {?Buffer} objects 已编码的摆件 JSON，未布置时可为空。
   * @param {object[]} [towns] 提供时将房间包在状态对象的 me 字段中。
   */
  constructor(meta, objects, towns) {
    const head = JSON.stringify(meta).slice(0, -1) + ',"objects":'
    /** @type {string} 摆件数组之前的 JSON 文本。 */
    this.prefix = towns ? '{"towns":' + JSON.stringify(towns) + ',"me":' + head : head
    /** @type {Buffer} 摆件 JSON 字节或字面量 null。 */
    this.body = objects ?? Buffer.from('null')
    /** @type {string} 与嵌套层数对应的 ASCII 结束符。 */
    this.suffix = towns ? '}}' : '}'
  }
}
/**
 * 写入不可缓存的 JSON。房间响应按 UTF-8 字节长度声明总大小。
 * @param {import("node:http").ServerResponse} res 目标响应。
 * @param {unknown} value 普通 JSON 数据或 RoomResponse 实例。
 * @param {number} [status=200] HTTP 状态码。
 * @returns {void}
 */
export function json(res, value, status = 200) {
  if (value instanceof RoomResponse) {
    res.setHeader(
      'Content-Length',
      Buffer.byteLength(value.prefix) + value.body.byteLength + value.suffix.length
    )
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  if (value instanceof RoomResponse) {
    res.write(value.prefix)
    res.write(value.body)
    res.end(value.suffix)
  } else res.end(JSON.stringify(value))
}
