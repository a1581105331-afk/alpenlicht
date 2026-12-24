/** @file 雪球弹道与碰撞判定。准星和服务端共用水平距离，飞行高度相对当前位置的路面计算。 */

const start = 1.34,
  gravity = 0.0068,
  range = 18
const slope = (pitch) => 0.09 + 0.69 * Math.tan(pitch)

/**
 * 计算雪球离路面的高度，过桥或上坡时由调用方叠加路面海拔。
 * @param {number} d 已飞行的水平距离，单位米。
 * @param {number} [pitch] 瞄准仰角，单位弧度。省略表示快投。
 * @returns {number} 离地高度，单位米。
 */
export function flightHeight(d, pitch) {
  if (pitch === undefined) return start + 0.111 * d - 0.00954 * d * d
  return Math.max(0, start + d * (slope(pitch) - gravity * d))
}

/**
 * 求抛物线的落地点，并将水平射程限制在 18 米以内。
 * @param {number} [pitch] 瞄准仰角，单位弧度。快投使用固定射程。
 * @returns {number} 最大水平飞行距离，单位米。
 */
export function flightLimit(pitch) {
  if (pitch === undefined) return range
  const v = slope(pitch)
  return Math.min(range, (v + Math.sqrt(v * v + 4 * gravity * start)) / (2 * gravity))
}

/**
 * 沿本次飞行区间连续检测圆柱体，避免雪球在两帧之间穿过目标。
 * @param {number} ox 投掷起点 X 坐标，单位米。
 * @param {number} oz 投掷起点 Z 坐标，单位米。
 * @param {number} dx 水平单位方向向量的 X 分量。
 * @param {number} dz 水平单位方向向量的 Z 分量。
 * @param {{x:number,z:number,big?:boolean,stage?:number,hp?:number}} o 玩家或雪人的位置与体型状态。
 * @param {boolean} isMan 目标为雪人时传 true，使用搭建阶段和剩余耐久估算高度。
 * @param {number} travel 本次检测的起始距离，单位米。
 * @param {number} end 本次检测的终止距离，单位米。
 * @param {number} [pitch] 瞄准仰角，单位弧度。
 * @returns {number} 从投掷起点到首次命中位置的水平距离，未命中返回 Infinity。
 */
export function intercept(ox, oz, dx, dz, o, isMan, travel, end, pitch) {
  const scale = o.big ? 1.6 : 1
  const x = o.x - ox,
    z = o.z - oz,
    r = isMan ? 0.62 * scale : 0.57
  const lateral = x * dz - z * dx,
    span = r * r - lateral * lateral
  const along = x * dx + z * dz
  if (span < 0 || along < 0) return Infinity
  const half = Math.sqrt(span)
  let at = Math.max(travel, along - half)
  const last = Math.min(end, along + half)
  if (at > last) return Infinity
  // 快投只判断水平相交。手动瞄准还要判断雪球是否高过目标。
  if (pitch !== undefined) {
    const top = isMan
      ? (o.stage === 1 ? 0.94 : o.stage === 2 ? 1.38 : o.hp === 1 ? 1.65 : o.hp === 2 ? 1.8 : 2) * scale
      : 2.3
    if (flightHeight(at, pitch) > top) {
      // 进入圆柱时可能仍在目标上方，检查下降途中是否在飞出前穿过顶面。
      const v = slope(pitch)
      at = (v + Math.sqrt(Math.max(0, v * v + 4 * gravity * (start - top)))) / (2 * gravity)
      if (at > last) return Infinity
    }
  }
  return at
}

/**
 * 将射线变换到每面墙的局部坐标，取最近的遮挡位置。
 * @param {number[][]} walls 碰撞盒，依次为中心 X、Z、半宽、半深及朝向的余弦、正弦。
 * @param {number} ox 起点 X 坐标，单位米。
 * @param {number} oz 起点 Z 坐标，单位米。
 * @param {number} dx 水平单位方向向量的 X 分量。
 * @param {number} dz 水平单位方向向量的 Z 分量。
 * @param {number} max 未遇到墙时的最远检测距离，单位米。
 * @returns {number} 遇墙前可通过的距离，单位米。起点在墙内时返回 0。
 */
export function clearLength(walls, ox, oz, dx, dz, max) {
  for (const [x, z, w, d, c, s] of walls) {
    const a = ox - x,
      b = oz - z
    if (Math.abs(a) > max + w + d || Math.abs(b) > max + w + d) continue
    let near = 0,
      far = max
    for (const [offset, dir, r] of [
      [a * c - b * s, dx * c - dz * s, w],
      [a * s + b * c, dx * s + dz * c, d],
    ]) {
      if (Math.abs(dir) < 1e-7) {
        if (Math.abs(offset) > r) {
          far = -1
          break
        }
      } else {
        const u = (-r - offset) / dir,
          v = (r - offset) / dir
        near = Math.max(near, Math.min(u, v))
        far = Math.min(far, Math.max(u, v))
      }
    }
    if (near <= far) max = near
  }
  return max
}
