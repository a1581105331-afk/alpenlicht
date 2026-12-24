/** @file 地面高程、步行边界和导览路线的共享定义。 */

import { course } from '../shared/ski.js'
const ease = (v) => {
  const k = Math.max(0, Math.min(1, v))
  return k * k * (3 - 2 * k)
}

/**
 * 结合山坡、街道与雪道剖面计算高程，建筑基座和人物脚底使用同一基准。
 *
 * @param {number} x 东西向坐标，单位为米。
 * @param {number} z 南北向坐标，单位为米，向南递增。
 * @param {number} t 小镇索引，0 至 2。
 * @returns {number} 该点的世界坐标 y，单位为米。
 */
export function groundHeight(x, z, t) {
  const a = Math.abs(x)
  // 桥面、冰场、雪道与铁轨保持横向平坦，住宅区两侧按各镇的坡度抬升。
  const slope = z < -111 ? course(t).height(z) : Math.max(0, -z - 41) * 0.295
  const north = ease((-z - 4) / 42),
    west = t === 0 ? x < 0 : t === 1 ? x > 0 : x < 0
  const bank = t === 1 ? ease((Math.abs(z - 10) - 3.5) / 24) : 1
  const terrace = ease((a - 11) / 34) * (1.7 + 1.8 * north) + ease((a - 33) / 32) * (1.35 + 1.8 * north)
  const main =
    (terrace * (west ? 1.2 : 0.88) + ease((a - 4) / 20) * north * 1.86) * bank * ease((53 - z) / 21)
  const shoulder = Math.max(a - 55, -z - 37)
  const bench = ease(shoulder / 21) * 6 + ease((shoulder - 18) / 23) * 10 + ease((shoulder - 36) / 32) * 13
  const broken =
    ease(shoulder / 29) *
    (2 * Math.sin(0.145 * x + t) + 1.45 * Math.cos(z * 0.17) + 2 * Math.cos(0.07 * x + 0.095 * z))
  const hill =
    (bench * (west ? 1.12 : 0.82) + broken) * ease((Math.abs(z - 62) - 3) / 23) + ease((z - 66) / 34) * 8
  // 雪道中心贴合滑雪物理高度，向山侧平滑过渡到起伏地形。
  const offset = z < -111 ? Math.abs(x - course(t).center(z)) : a
  const ridge = ease((offset - 12) / 21)
  const low = main * (1 - ease((-z - 25) / 16) * (1 - ease((offset - 12) / 10)))
  return slope * (1 - ridge) * (1 - ease((-z - 169) / 36)) + low + ridge * hill
}

/**
 * 检查街区和山顶步道的外边界，建筑碰撞由寻路模块单独检查。
 *
 * @param {number} x 东西向坐标，单位为米。
 * @param {number} z 南北向坐标，单位为米，向南递增。
 * @returns {boolean} 位于可步行范围时返回 true。
 */
export function districtBounds(x, z) {
  if (z < -40) return z >= -112 && Math.abs(x) <= 11.65 && (z >= -41 || z <= -109 || Math.abs(x) > 8.65)
  return Math.abs(x) <= 56 && z <= 59
}

/**
 * 跨镇共用的导览目的地。at 为停靠点 [x, z]，yaw 和可选的 pitch 为到达后的镜头角度，单位为弧度。
 * @type {Object[]}
 */
export const outings = [
  { name: '面包坊街', at: [-29, -13], yaw: 1.92, pitch: 0.155, desc: '西街 · 木屋橱窗' },
  { name: '东巷花园', at: [30, 27], yaw: -1.57, desc: '东街 · 雪人和长椅' },
  { name: '雪岭车站', at: [0, 52], yaw: Math.PI, desc: '南站 · 等一班红色列车' },
  { name: '雪场入口', at: [0, -36], yaw: 0, pitch: 0.18, desc: '北街 · 看跳台赛道' },
  { name: '山顶看台', at: [10, -106], yaw: 2.98, pitch: -0.29, desc: '沿栈道上山，俯瞰整个镇子' },
  { name: '雪具店', at: [28, -1], yaw: -0.7, pitch: 0.22, desc: '东街 · 从橱窗望向山腰旅店' },
]
