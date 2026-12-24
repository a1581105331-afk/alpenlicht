/** @file 服务端输入校验。拒绝未约定字段，统一业务错误，并把房间布置整理成允许保存的结构。 */

// 在写入数据库前约束请求字段、摆件数量、坐标和 WebP 内容。
const IDS = new Set(
  (
    'tree wreath stocking gift bell star ginger cake mint cane cocoa house ' +
    'chair lamp fire clock rug books cat bear snowman bunny deer penguin photo card sticker mixer tray jar teapot pie pudding telescope moon lantern globe fairy cloud skis skates sled mittens snowflake scarf fern poinsettia hanging table bench watering'
  ).split(' ')
)

/**
 * 中止当前操作。最外层请求处理器将业务错误转为 JSON 响应。
 * @param {number} status HTTP 状态码。
 * @param {string} code 客户端识别的稳定错误码。
 * @param {string} message 可直接向用户展示的提示。
 * @returns {never}
 * @throws {Error} 携带 status 和 code 的业务错误。
 */
export function fail(status, code, message) {
  throw Object.assign(new Error(message), { status, code })
}
/**
 * 校验请求条件。
 * @param {unknown} test 必须成立的条件。
 * @returns {void}
 * @throws {Error} 条件不成立时返回 400。
 */
export function valid(test) {
  if (!test) fail(400, 'invalid', '提交的内容不符合要求。')
}
/**
 * 限制对象键名。必填字段和值域仍由各业务入口检查。
 * @param {unknown} o 待检查的 JSON 值。
 * @param {string[]} keys 允许出现的键。
 * @returns {void}
 * @throws {Error} 输入不是普通 JSON 对象或出现额外字段。
 */
export function fields(o, keys) {
  valid(o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every((k) => keys.includes(k)))
}
/**
 * 读取唯一的 town 参数，避免重复参数造成选镇歧义。
 * @param {?URLSearchParams} params 请求查询参数。
 * @returns {number} 从 0 开始的小镇编号。
 * @throws {Error} 缺少参数、重复参数或编号超出 0 至 2。
 */
export function queryTown(params) {
  valid(params?.getAll('town').length === 1 && /^[012]$/.test(params.get('town')))
  return +params.get('town')
}
/**
 * 按 Unicode 码点限制长度，保留换行与制表符。
 * @param {unknown} value 文本输入。
 * @param {number} max 允许的最大码点数。
 * @returns {string} 校验后的原文。
 * @throws {Error} 类型、长度、Unicode 编码或控制字符不符合要求。
 */
export function text(value, max) {
  valid(
    typeof value === 'string' &&
      value.length <= max * 2 &&
      [...value].length <= max &&
      value.isWellFormed() &&
      !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value)
  )
  return value
}

/**
 * 检查静态 WebP 的容器和帧尺寸，移除颜色配置、EXIF 和 XMP 元数据。
 * @param {string} uri 编辑器生成的 WebP Data URL。
 * @returns {string} 仅保留图像和必要透明通道的 Data URL。
 * @throws {Error} 格式异常、任一边超过 512 像素或原图超过 48 KiB。
 */
function webp(uri) {
  const check = (ok) => {
    if (!ok) fail(400, 'image', '请使用不超过 512 像素、48 KiB 的静态 WebP 图片。')
  }
  const prefix = 'data:image/webp;base64,'
  check(typeof uri === 'string' && uri.startsWith(prefix) && uri.length <= prefix.length + 65536)
  const data = Buffer.from(uri.slice(prefix.length), 'base64')
  const tag = (pos) => data.toString('latin1', pos, pos + 4)
  check(
    data.length >= 26 &&
      data.length <= 48 * 1024 &&
      data.toString('base64') === uri.slice(prefix.length) &&
      tag(0) === 'RIFF' &&
      data.readUInt32LE(4) === data.length - 8 &&
      tag(8) === 'WEBP'
  )
  let canvas,
    alpha,
    frame,
    count = 0
  for (let pos = 12; pos < data.length; ) {
    check(++count <= 8 && pos + 8 <= data.length)
    const type = tag(pos),
      n = data.readUInt32LE(pos + 4),
      i = pos + 8
    pos = i + n + (n % 2)
    check(n > 0 && pos <= data.length)
    if (canvas && ['ICCP', 'EXIF', 'XMP '].includes(type)) continue
    check(!frame)
    if (type === 'VP8X') {
      check(i === 20 && n === 10 && (data.readUInt32LE(i) & ~0x3c) === 0)
      canvas = [1 + data.readUIntLE(i + 4, 3), 1 + data.readUIntLE(i + 7, 3)]
    } else if (type === 'ALPH') {
      check(canvas && !alpha && n > 1)
      alpha = data.subarray(i - 8, pos)
    } else {
      let w, h
      if (type === 'VP8 ') {
        check(n > 10 && (data[i] & 1) === 0 && data.readUIntLE(i + 3, 3) === 0x2a019d)
        w = data.readUInt16LE(i + 6) & 16383
        h = data.readUInt16LE(i + 8) & 16383
      } else {
        check(type === 'VP8L' && !alpha && n > 5 && data[i] === 47 && data[i + 4] < 32)
        const bits = data.readUInt32LE(i + 1)
        w = (bits & 16383) + 1
        h = ((bits >>> 14) & 16383) + 1
      }
      check(w > 0 && h > 0 && w <= 512 && h <= 512 && (!canvas || (w === canvas[0] && h === canvas[1])))
      frame = data.subarray(i - 8, pos)
    }
  }
  check(frame)
  if (!canvas) return uri
  // 单独的 VP8 或 VP8L 可直接封装，分离的 ALPH 和 VP8 则需保留 VP8X 头。
  const head = data.subarray(0, alpha ? 30 : 12)
  if (alpha) head[20] = 0x10
  const clean = Buffer.concat(alpha ? [head, alpha, frame] : [head, frame])
  clean.writeUInt32LE(clean.length - 8, 4)
  return prefix + clean.toString('base64')
}
/**
 * 为点灯操作重建摆件列表。坐标与宽度用百分比，旋转用角度。
 * @param {object} body 包含主题、点灯标识及摆件数组的请求体。
 * @returns {object[]} 最多 35 件摆件，其中至多 3 件带有图片。
 * @throws {Error} 未点灯、主题无效或摆件数据不符合约定。
 */
export function decorations(body) {
  fields(body, ['theme', 'objects', 'lit'])
  valid(
    body.lit === true &&
      [0, 1, 2, 3, 4, 5].includes(body.theme) &&
      Array.isArray(body.objects) &&
      body.objects.length <= 35
  )
  let images = 0
  return body.objects.map((p) => {
    fields(p, ['id', 'x', 'y', 'w', 'text', 'src', 'rot', 'flip', 'tone'])
    const { id, x, y, w } = p
    valid(
      IDS.has(id) &&
        [x, y, w].every(Number.isFinite) &&
        x >= 0 &&
        x <= 100 &&
        y >= 0 &&
        y <= 100 &&
        w >= 7 &&
        w <= 58
    )
    const o = { id, x, y, w, text: text(p.text === undefined ? '' : p.text, 36) }
    if (p.rot !== undefined) {
      valid(Number.isInteger(p.rot) && Math.abs(p.rot) <= 180)
      o.rot = p.rot
    }
    if (p.flip !== undefined) {
      valid(typeof p.flip === 'boolean')
      o.flip = p.flip
    }
    if (p.tone !== undefined) {
      valid(
        Number.isInteger(p.tone) && p.tone >= 0 && p.tone < 5 && !['photo', 'sticker', 'card'].includes(id)
      )
      o.tone = p.tone
    }
    if (p.src !== undefined) {
      valid((id === 'photo' || id === 'sticker') && ++images <= 3)
      o.src = webp(p.src)
    }
    return o
  })
}
