/** @file 根据街区障碍物建立空间索引，供玩家移动、自动绕行和交互视线检查使用。 */

import { districtBounds } from './terrain.js'
import { districts } from './districts.js'

/**
 * 沿正门朝向寻找门前停靠点，避免自动导航把玩家带进墙内。
 *
 * @param {number} i 住宅编号，0 至 5。
 * @param {number} [town=0] 小镇索引。
 * @returns {number[]} 门前的 [x, z] 世界坐标，单位为米。
 */
export function doorAt(i, town = 0) {
  const [x, z, a] = districts[town].houses[i]
  return [x + Math.sin(a) * 6.65, z + Math.cos(a) * 6.65]
}

/**
 * 为当前镇建立一次静态碰撞索引。切换小镇或替换建筑后需重建。小屋室内也用它寻路，只是可走范围不同。
 *
 * @param {Object[]} objects 含中心、半宽、半深及旋转正余弦的障碍物列表。
 * @param {function(number,number):boolean} [inside=districtBounds] 判断 x、z 是否在可走范围内，默认为街区边界。
 * @returns {{open: Function, clear: Function, route: Function}} 可行走点、直线通行与求路接口。route 不可达时返回空数组。
 */
export function navigatorFor(objects, inside = districtBounds) {
  // 每个固定障碍只需登记一次。移动时仅检查所在网格内的候选障碍。
  const cells = new Map(),
    key = (x, z) => Math.floor(x / 4) + 64 * Math.floor(z / 4)
  for (const o of objects) {
    const extent = Math.hypot(o.rx + 0.33, o.rz + 0.33)
    for (let x = Math.floor((o.x - extent) / 4); x <= Math.floor((o.x + extent) / 4); x++)
      for (let z = Math.floor((o.z - extent) / 4); z <= Math.floor((o.z + extent) / 4); z++) {
        const k = x + 64 * z
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(o)
      }
  }
  const open = (x, z) => {
    if (!inside(x, z)) return false
    const local = cells.get(key(x, z))
    if (!local) return true
    for (const o of local) {
      const a = x - o.x,
        b = z - o.z
      if (Math.abs(a * o.cs - b * o.sn) < o.rx + 0.33 && Math.abs(b * o.cs + a * o.sn) < o.rz + 0.33)
        return false
    }
    return true
  }
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 8)
    for (let i = 1; i <= n; i++)
      if (!open(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
    return true
  }
  const edges = new Uint8Array(232 * 350),
    tested = new Uint8Array(edges.length)
  const route = (from, to) => {
    if (!open(...to)) return []
    if (clear(from, to)) return [to]
    const W = 232,
      H = 350,
      idx = (x, z) => Math.round(2 * x + 116) + Math.round(2 * z + 228) * W
    const pos = (i) => [((i % W) - 116) / 2, (Math.floor(i / W) - 228) / 2]
    const near = (p) => {
      let i = idx(...p)
      for (const d of [0, 1, -1, W, -W, W + 1, W - 1, 1 - W, -W - 1]) {
        if (open(...pos(i + d)) && clear(p, pos(i + d))) return i + d
      }
      return -1
    }
    const start = near(from),
      end = near(to)
    if (start < 0 || end < 0) return []
    const prev = new Int32Array(W * H).fill(-1),
      todo = [start]
    // 在半米网格上广度优先搜索。每点用八个位分别缓存八条边是否已测试、是否可通行。
    prev[start] = start
    for (let j = 0; j < todo.length && prev[end] < 0; j++) {
      const id = todo[j]
      let bit = 1
      for (const d of [1, -1, W, -W, 1 + W, 1 - W, -1 - W, -1 + W]) {
        const n = id + d,
          mask = bit
        bit <<= 1
        if (prev[n] !== -1) continue
        if (!(tested[id] & mask)) {
          tested[id] |= mask
          if (open(...pos(n)) && clear(pos(id), pos(n))) edges[id] |= mask
        }
        if (!(edges[id] & mask)) continue
        prev[n] = id
        todo.push(n)
      }
    }
    if (prev[end] < 0) return []
    let line = [to],
      cur = end
    while (cur !== start) {
      line.push(pos(cur))
      cur = prev[cur]
    }
    line.push(pos(start))
    line.reverse()
    // 回溯后跳过可以直达的中间点，避免角色在每一个网格拐角转身。
    const way = []
    for (let i = 0; i < line.length; ) {
      let j = line.length - 1
      while (j > i && !clear(from, line[j])) j--
      from = line[j]
      way.push(from)
      i = j + 1
    }
    return way
  }
  return { open, clear, route }
}
