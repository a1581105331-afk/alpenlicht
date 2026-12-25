/** @file 按设备出口网段推荐界面语言。只做本地查询，不保留地址或向客户端返回国家、地址。 */
import { isIP } from 'node:net'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

// 顺序由 tools/build-language-map.py 定义。多语地区第一项为缺省语言。
const choices = [
  [],
  ['zh-Hans'],
  ['en'],
  ['de'],
  ['fr'],
  ['it'],
  ['de', 'fr', 'it'],
  ['fr', 'de'],
  ['en', 'fr'],
  ['en', 'zh-Hans'],
]
let index
function address(ip) {
  const family = isIP(ip)
  if (!family) return
  if (family === 4) return Buffer.from(ip.split('.').map(Number))
  const hex = ip
    .split('%')[0]
    .replace(
      /(\d+)\.(\d+)\.(\d+)\.(\d+)$/,
      (_, a, b, c, d) => ((a << 8) + Number(b)).toString(16) + ':' + ((c << 8) + Number(d)).toString(16)
    )
  const [l, r] = hex.split('::')
  const left = l ? l.split(':') : [],
    right = r ? r.split(':') : []
  const blocks = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
  const bytes = Buffer.alloc(16)
  blocks.forEach((v, i) => bytes.writeUInt16BE(parseInt(v, 16), 2 * i))
  if (bytes.readBigUInt64BE(0) === 0n && bytes.readUInt32BE(8) === 65535) return bytes.subarray(12)
  return bytes
}

/**
 * 在按网络字节序排序的 IPv4/IPv6 闭区间中二分查找。首次使用时解压一次。
 * @param {string} ip 由 HTTP 层按受信代理设置提取的连接地址。
 * @returns {string[]} 推荐语言，未知地址、内网或缺失数据时为空。
 */
export function suggestedLanguages(ip) {
  const key = address(ip)
  if (!key) return choices[0]
  if (index === undefined) {
    try {
      index = gunzipSync(readFileSync(new URL('./languages.dat', import.meta.url)), {
        maxOutputLength: 16 * 1024 * 1024,
      })
      const n = index.readUInt32BE(0)
      if (n > index.length - 4 || n % 9 || (index.length - n - 4) % 33) index = null
    } catch {
      index = null
    }
  }
  if (!index) return choices[0]
  const boundary = 4 + index.readUInt32BE(0)
  const size = key.length,
    stride = 2 * size + 1
  const start = size === 4 ? 4 : boundary,
    end = size === 4 ? boundary : index.length
  let lo = 0,
    hi = (end - start) / stride
  while (lo < hi) {
    const mid = (lo + hi) >>> 1,
      pos = start + mid * stride
    if (key.compare(index, pos, pos + size) < 0) hi = mid
    else if (key.compare(index, pos + size, pos + 2 * size) > 0) lo = mid + 1
    else return choices[index[pos + 2 * size]] ?? choices[0]
  }
  return choices[0]
}
