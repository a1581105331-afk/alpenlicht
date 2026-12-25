/** @file 三镇观景索道与步道。按世界坐标和真实弧长取样，拍照与行走共用同一条路。 */
import { tr } from './summit-copy.js'

import { cableAt } from './summit-line.js'
import { districts } from '../world/districts.js'

export const EYE = 1.64
const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const mix = (a, b, t) => a + (b - a) * t

/** 上站桥板与车厢地面高差（米）。 */
export function stationDrop(d) {
  const t = clamp((d - 7.4) / 4, 0, 1)
  return 0.72 * (1 - t * t * (3 - 2 * t))
}

// 各取景点都在同一条可连续行走的三维步道上，第四处沿用入镇时的相机。
const destinations = [
  [tr('采尔马特暮色'), tr('戈尔内格拉特齿轨列车'), tr('马特洪峰倒影')],
  [tr('劳特布龙嫩瀑布'), tr('小夏戴克山口'), tr('少女峰夕照')],
  [tr('圣莫里茨湖'), tr('贝尔尼纳铁路'), tr('恩加丁湖群')],
]
const views = [
  [
    [0.14, -0.077, 54],
    [0.14, 0.03, 50],
    [0.14, -0.015, 58],
  ],
  [
    [0.34, -0.025, 50],
    [-0.515, 0.067, 37],
    [1.22, 0.305, 38],
  ],
  [
    [0.07, -0.022, 49],
    [0.28, 0.03, 50],
    [-0.12, -0.025, 50],
  ],
]

const bends = [
  [
    [37, 38, 96],
    [17, 35, 99],
    [-3, 34, 91],
    [-25, 30, 87],
    [-21, 27, 77],
    [-5, 24, 73],
  ],
  [
    [32, 38, 90],
    [19, 36, 96],
    [-7, 34, 101],
    [-31, 30, 93],
    [-29, 28, 81],
    [-13, 25, 73],
  ],
  [
    [40, 37, 97],
    [21, 35, 91],
    [2, 32, 94],
    [-19, 29, 96],
    [-24, 27, 83],
    [-7, 25, 75],
  ],
]

/**
 * 使用三次插值平滑弯道，先密采样再按弧长分段，避免陡坡或急弯引起速度突变。
 * @param {number} town 镇号。
 * @returns {Object} 路径样本、四处拍摄点、全程米数与按米查询位置的函数。
 */
export function summitRoute(town) {
  const [x, y, z, yaw, pitch, fov] = districts[town].view
  const station = cableAt(1)
  const points = [
    [station.x, station.y, station.z],
    [57, 39, 83],
    [46, 39, 83],
    ...bends[town],
    [x, 21.5, 63],
    [x, y - EYE, z],
  ]
  const samples = [],
    stops = []
  let d = 0
  const shot = [...views[town], [yaw, pitch, fov]]
  function record([x, y, z], mark) {
    const prev = samples.at(-1)
    if (prev) d += Math.hypot(x - prev.x, y - prev.y, z - prev.z)
    const p = { x, y, z, d }
    samples.push(p)
    if (mark) {
      const [yaw, pitch, fov] = shot[stops.length]
      const name = destinations[town][stops.length] ?? tr('小镇原景')
      Object.assign(p, { name, yaw, pitch, fov })
      stops.push(p)
    }
  }
  record(points[0], false)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 2] || points[0],
      b = points[i - 1],
      c = points[i],
      e = points[i + 1] || c
    const n = Math.ceil(Math.hypot(...c.map((v, k) => v - b[k])))
    for (let j = 1; j <= n; j++) {
      const t = j / n
      const p =
        j === n
          ? c
          : c.map((v, k) => {
              const u = b[k],
                m = (v - a[k]) / 2,
                q = (e[k] - u) / 2
              return u + t * (m + t * (3 * (v - u) - 2 * m - q + t * (2 * (u - v) + m + q)))
            })
      // 最后数米从下坡过渡到平坦的木平台，给回看小镇的合影镜头留出净空。
      if (i === points.length - 1 && j < n) {
        const k = clamp((p[2] - z) / 10, 0, 1)
        p[1] = mix(y - EYE, p[1], k * k * (3 - 2 * k))
      }
      record(p, j === n && (i === 2 || i === 4 || i === 6 || i === points.length - 1))
    }
  }
  function at(distance) {
    const along = clamp(distance, 0, d)
    let lo = 0,
      hi = samples.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (samples[mid].d > along) hi = mid
      else lo = mid
    }
    const a = samples[lo],
      b = samples[hi],
      t = (along - a.d) / (b.d - a.d)
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), d: along }
  }
  return { samples, stops, length: d, at }
}

/**
 * 求指定步程和侧移对应的脚下位置与行走方向。镜头用较长的切线平滑木桥转角。
 * @param {Object} route summitRoute 返回的路径。
 * @param {number} d 进度，单位米。
 * @param {number} offset 向右的侧移，单位米。
 * @returns {Object} 平台边界内的落脚点和正向朝向。
 */
export function footing(route, d, offset) {
  const p = route.at(d)
  function bearing(reach) {
    const a = route.at(d - reach),
      b = route.at(d + reach)
    return Math.atan2(a.x - b.x, a.z - b.z)
  }
  const yaw = bearing(0.85)
  const side = clamp(offset, -1.12, 1.12)
  // 出站下两级踏步，经过缆车底部后回到与观景台齐平的桥面。
  const y = p.y - stationDrop(p.d) * clamp(p.d / 1.4, 0, 1)
  return { x: p.x + side * Math.cos(yaw), y, z: p.z - side * Math.sin(yaw), yaw, facing: bearing(3.1) }
}

/**
 * 在机位附近允许手动还原，越过正北时按最小夹角判定。视场角使用适配屏幕前的值。
 * @param {Object} stop 拍摄点与标准构图。
 * @param {number[]} view 当前第一人称相机的六项参数。
 * @returns {boolean} 是否在取景范围内。
 */
export function composed(stop, [x, y, z, yaw, pitch, fov]) {
  const delta = yaw - stop.yaw
  return (
    Math.hypot(x - stop.x, y - stop.y - EYE, z - stop.z) <= 1.5 &&
    Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= 0.06 &&
    Math.abs(pitch - stop.pitch) <= 0.055 &&
    Math.abs(fov - stop.fov) <= 3
  )
}

/**
 * 回到机位水平中心，终点直接取街道开场的原始参数。
 * @param {number} town 镇号。
 * @param {Object} route 当前路线。
 * @param {number} i 机位下标。
 * @returns {number[]} 世界坐标、水平和垂直角度、视场角。
 */
export function postcard(town, route, i) {
  if (i === route.stops.length - 1) return districts[town].view.slice()
  const p = route.stops[i]
  return [p.x, p.y + EYE, p.z, p.yaw, p.pitch, p.fov]
}
