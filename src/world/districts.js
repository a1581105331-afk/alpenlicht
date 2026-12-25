/** @file 三镇布局的共同数据源，供三维场景、寻路和二维地图使用。 */

import { t as tr } from '../i18n.js'

/**
 * 按镇号索引的街区配置。houses 保存 [x, z, 朝向]，房间号除以 4 向下取整得到住宅编号。
 * 角度以弧度表示，view 末项为以度表示的相机视场角。
 * @type {Object[]}
 */
export const districts = [
  {
    houses: [
      [-12.4, 11.9, 2.2],
      [-16, -1, 1.35],
      [-8.6, -14.1, 0.46],
      [8.6, -14.1, -0.46],
      [16, -1, -1.35],
      [12.4, 11.9, -2.2],
    ],
    view: [2, 15, 42, 0.016, -0.095, 54],
    entry: [-0.27, 21, 0.01, 0.14],
    square: [0.65, 7.9],
    activity: tr('领热可可', 'Hot cocoa', 'Heißer Kakao', 'Chocolat chaud', 'Cioccolata calda'),
    spot: [3.28, 6.68],
    direction: [-0.67, 0.02],
  },
  {
    houses: [
      [-12.4, 20.8, 1.56],
      [-16, 0.6, 1.57],
      [-10.7, -14, 0.31],
      [8.6, -14, -0.24],
      [16, 0.4, -1.57],
      [12.4, 20.8, -1.56],
    ],
    view: [-5.8, 15.4, 35, -0.195, -0.155, 62],
    entry: [0.13, 21, 0.022, 0.195],
    square: [0.4, 5.85],
    activity: tr('七桥护灯', 'Seven Bridges', 'Sieben Brücken', 'Sept ponts', 'Sette ponti'),
    spot: [1.98, 11.71],
    direction: [-1.28, -0.275],
  },
  {
    houses: [
      [-19.4, 14.8, 1.63],
      [-17.9, -3.1, 1.4],
      [-6.4, -17, 0.06],
      [6.4, -17, -0.06],
      [17.9, -3.1, -1.4],
      [19.4, 14.8, -1.63],
    ],
    view: [4.4, 18, 36, 0.145, -0.192, 65],
    entry: [0.25, 21, 0.055, 0.14],
    square: [0.6, 5.75],
    activity: tr(
      '月光冰壶',
      'Moonlight Curling',
      'Mondschein-Curling',
      'Curling au clair de lune',
      'Curling al chiaro di luna'
    ),
    spot: [0, 15.7],
    direction: [0, 0.07],
  },
]

/**
 * 计算雪峰镇南街弯道的横向中心，供地图与地面贴图共用。
 *
 * @param {number} z 南北向坐标，单位为米，向南递增。
 * @returns {number} 道路中心的 x 坐标，单位为米。
 */
export function centerline(z) {
  return Math.sin((z - 5) * 0.217) * 1.9 + 0.07 * (z - 16)
}

/**
 * 建立中心街区路径，保留给调用方设置线宽与颜色。
 *
 * @param {CanvasRenderingContext2D} c 已变换到街区坐标系的绘图上下文。
 * @param {number} t 小镇索引，0 至 2。
 * @param {number} [offset=0] 沿路面横向偏移的距离，单位为米。
 * @returns {void} 替换当前路径，不执行描边。
 */
export function centerRoads(c, t, offset = 0) {
  const TAU = Math.PI * 2
  if (t === 1) {
    c.beginPath()
    c.moveTo(offset, 46)
    c.lineTo(offset, 4.95)
    c.moveTo(offset, -46)
    c.lineTo(offset, -5)
    for (const z of [-5, 5, 15.3]) {
      c.moveTo(-45, z + offset)
      c.lineTo(45, z + offset)
    }
    for (const x of [-14, 14]) {
      c.moveTo(x + offset, 5)
      c.lineTo(x + offset, 15.3)
    }
    for (const x of [-5, 5]) {
      c.moveTo(x + offset, -5)
      c.lineTo(x + offset, 5)
    }
    return
  }
  if (t === 2) {
    c.beginPath()
    c.ellipse(0, 11.7, 10.35 + offset, 8.95 + offset, 0, 0, TAU)
    c.moveTo(offset, 20.6)
    c.lineTo(offset, 46)
    c.moveTo(-46, -1 + offset)
    c.bezierCurveTo(-6, -0.5 + offset, -8, -11 + offset, 0, -10 + offset)
    c.bezierCurveTo(10, -11 + offset, 10, 1 + offset, 46, offset)
    for (const s of [-1, 1]) {
      c.moveTo(40 * s, 11.7 + offset)
      c.lineTo(10 * s, 11.7 + offset)
      c.moveTo(9 * s + offset, 7)
      c.lineTo(10 * s + offset, -8)
    }
    return
  }
  c.beginPath()
  c.moveTo(0, -46)
  c.lineTo(0, -7)
  c.moveTo(-46, 0)
  c.bezierCurveTo(-21, 4, -12, 0, -7, 0)
  c.moveTo(6, 0)
  c.bezierCurveTo(18, -2, 29, 3, 47, 0)
  c.moveTo(centerline(7) + offset, 7)
  for (let z = 7; z < 45; z += 0.4) c.lineTo(centerline(z) + offset, z)
  c.moveTo(7.25 + offset, 0)
  c.arc(0, 0, 7.25 + offset, 0, TAU)
}

/**
 * 按镇号建立外围街道路径。
 *
 * @param {CanvasRenderingContext2D} c 已变换到街区坐标系的绘图上下文。
 * @param {number} t 小镇索引，0 至 2。
 * @returns {void} 替换当前路径，不执行描边。
 */
export function outerRoads(c, t) {
  c.beginPath()
  for (const side of [-1, 1]) {
    c.moveTo(30 * side, t === 1 ? 5 : 35)
    c.lineTo(30 * side, -26)
    c.moveTo(49 * side, t === 1 ? 5 : 36)
    c.lineTo(49 * side, -26)
    if (t === 1)
      for (const x of [30, 49]) {
        c.moveTo(x * side, 15)
        c.lineTo(x * side, 36)
      }
    c.moveTo(30 * side, 36)
    c.quadraticCurveTo(30 * side, 52, 12 * side, 52)
    c.lineTo(0, 52)
    c.moveTo(30 * side, -14)
    c.lineTo(49 * side, -14)
    c.moveTo(30 * side, 26)
    c.lineTo(49 * side, 26)
  }
  for (const z of [-26, 36, ...(t === 1 ? [5, 15.3] : [0])]) {
    c.moveTo(-51, z)
    c.lineTo(51, z)
  }
  c.moveTo(0, -11)
  c.lineTo(0, -40)
  c.moveTo(0, 34)
  c.lineTo(0, 53)
  c.moveTo(-30, -26)
  c.bezierCurveTo(-20, -26, -22, -37, -7, -37)
  c.lineTo(7, -37)
  c.bezierCurveTo(22, -37, 20, -26, 30, -26)
}
