/** @file 步行地图的坐标变换与静态底图，使用独立图层显示实时位置及路线。 */

import { alpineHorizon } from './atlas-sky.js'
import { building } from './atlas-buildings.js'
import { pine, lantern, snowman } from './atlas-nature.js'
import { outerRoads, centerRoads, districts, centerline } from '../world/districts.js'
import { guides } from '../activities/guides.js'

/**
 * 步行地图的逻辑宽度 W 和高度 H。底图、路线与图标共用该坐标系。
 * @type {number}
 */
export const W = 1000,
  H = 840
const sx = 7.45,
  sy = 5.94,
  cx = 500,
  cy = 427,
  foot = cy - 40 * sy,
  top = 87
const X = (x) => cx + x * sx,
  Y = (z) => (z >= -40 ? cy + z * sy : foot + ((Math.max(-112, z) + 40) * (foot - top)) / 72)

/**
 * 把世界水平坐标投影到地图。北侧山路从 z = -40 起压缩，超过山顶的点固定在山顶高度。
 *
 * @param {number[]} point 世界坐标 [x, z]，单位为米。
 * @returns {number[]} 地图坐标 [x, y]，原点位于左上角。
 */
export const project = ([x, z]) => [X(x), Y(z)]

/**
 * 按市街和山路各自的比例将地图点击位置还原到地面。
 *
 * @param {number[]} point 地图逻辑坐标 [x, y]。
 * @returns {number[]} 供寻路模块检查的世界坐标 [x, z]。
 */
export const unproject = ([x, y]) => [
  (x - cx) / sx,
  y >= foot ? (y - cy) / sy : ((y - foot) * 72) / (foot - top) - 40,
]

/**
 * 按楼号汇总已点亮房间，每栋用四个二进制位表示四扇主窗。
 *
 * @param {number[]} lit 当前镇已点亮的房间编号，取值 0 至 23。
 * @returns {number[]} 按住宅编号排列的四位掩码，最低位对应楼内序号 0。
 */
export function masks(lit) {
  const a = [0, 0, 0, 0, 0, 0]
  for (const id of lit) a[Math.floor(id / 4)] |= 1 << id % 4
  return a
}
const tau = Math.PI * 2

/**
 * 绘制当前小镇的静态底图。旅人位置和路线单独更新，无需每帧重绘建筑。
 *
 * @param {CanvasRenderingContext2D} c 地图画布的二维绘制上下文。
 * @param {number} t 小镇索引，0 至 2。
 * @param {Array} shops 三维街区登记的 [x, z, 店名] 列表。
 * @param {number[]} lit 当前镇已点亮的房间编号，取值 0 至 23。
 * @returns {void} 将按纵深排序的地形、建筑和向导绘制到画布。
 */
export function paintAtlas(c, t, shops, lit) {
  let seed = 337 + 71 * t
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const base = ['#cce0ec', '#f3ded0', '#afcfdd'][t],
    ink = '#1b374a'
  const edge = ['#94b3cb', '#c9acaa', '#789bb3'][t]
  const skySnow = ['#edf6fb', '#fff4e5', '#cce2ed'][t]
  function shape(fill, line, width = 1) {
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (line) {
      c.lineWidth = width
      c.strokeStyle = line
      c.stroke()
    }
  }
  function ellipse(x, y, rx, ry, fill, line, w) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, tau)
    shape(fill, line, w)
  }
  function line(color, w, ...pts) {
    c.beginPath()
    c.moveTo(...pts[0])
    for (const a of pts.slice(1)) c.lineTo(...a)
    shape(null, color, w)
  }
  const layer = []
  function tree(x, y, h, ornament = false) {
    const n = Math.floor(rand() * 6)
    layer.push([y, () => pine(c, x, y, h, t, n, ornament)])
  }
  const lamp = (x, y, h = 21) => layer.push([y, () => lantern(c, x, y, h)])
  const house = (kind, x, y, w, i = 0, bits = 0) =>
    layer.push([y, () => building(c, kind, x, y, w, t, i, bits)])
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = base
  c.fillRect(0, 0, W, H)
  alpineHorizon(c, t)
  // 步道后的积雪、风痕与林带。
  for (let i = 0; i < 430; i++) {
    const x = rand() * W,
      y = 190 + rand() * 655,
      r = 6 + rand() * 52
    ellipse(x, y, r, r * 0.43, rand() > 0.5 ? '#ffffff1d' : edge + '17')
  }
  for (let i = 0; i < 2400; i++) {
    c.fillStyle = i % 2 ? '#ffffff9c' : edge + '70'
    c.fillRect(rand() * W, 183 + rand() * 660, rand() * 2.9 + 0.5, rand() * 1.2 + 0.5)
  }
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.moveTo(-1, 157 + i * 11)
    c.bezierCurveTo(190, 176 + i * 11, 274, 118 + i * 10, 485, 171 + i * 10)
    c.bezierCurveTo(725, 119 + i * 12, 800, 191 + i * 10, 1002, 147 + i * 8)
    c.lineTo(1002, 260)
    c.lineTo(-1, 260)
    c.closePath()
    shape([skySnow, edge, skySnow, base][i])
  }
  // 上山步道使用压缩后的纵向比例。
  c.beginPath()
  c.moveTo(X(-11.6), foot + 7)
  c.lineTo(X(-11.6), top + 18)
  c.quadraticCurveTo(500, top - 14, X(11.6), top + 18)
  c.lineTo(X(11.6), foot + 7)
  shape(skySnow, edge, 2)
  for (const s of [-1, 1]) {
    const a = X(10.1 * s)
    line('#fffbec', 8, [a, top + 6], [a, foot + 6])
    line('#947458', 1.4, [a, top + 6], [a, foot + 6])
    for (let k = 0; k < 10; k++) {
      const x = X(8.7 * s),
        y = 106 + k * 8.4
      line(ink, 1.25, [x, y], [x, y - 8])
      c.fillStyle = k % 2 ? '#277398' : '#cd4833'
      c.fillRect(x, y - 9, 6 * s, 4.6)
    }
    for (let i = 0; i < 60; i++) {
      const x = cx + s * (99 + rand() * 405),
        y = 152 + rand() * 45
      tree(x, y, 17 + rand() * 33)
    }
    for (let k = 0; k < 14; k++) tree(500 + s * (98 + rand() * 21), 100 + k * 6, 15 + rand() * 22)
  }
  // 沿山坡逐层放置小型建筑。
  for (const side of [-1, 1]) {
    const dense = side === (t === 1 ? 1 : -1)
    for (let n = 0; n < (t === 2 ? 4 : dense ? 9 : 6); n++) {
      const k = (n * 7 + 5 * t + (side + 1) * 2) % 11
      const x = 500 + side * (140 + 30 * k),
        y = 139 + Math.sin(k * 1.15 + t) * 12 + (n % 3) * 11
      house(n % 3 === 1 ? 'lodge' : 'shop', x, y, 27 + 10 * Math.cos(n + t) + (n % 2) * 7, k, (k * 11) % 15)
    }
  }
  house('shop', X(10), top + 17, 42)
  for (const h of [115, 144, 172]) {
    const x = 500 + Math.sin(h * 0.12) * 18
    line('#89b4c9', 3, [x - 6, h], [x + 9, h])
    line('#fffdf1', 3, [x - 4, h - 3], [x + 7, h - 3])
  }
  // 与三维场景共用道路路径，另用浅色描边。
  c.save()
  c.translate(cx, cy)
  c.scale(sx, sy)
  for (const [w, color] of [
    [4.55, edge],
    [4.15, '#ffffff'],
    [3.62, skySnow],
    [2.6, t === 1 ? '#edcbaa' : '#b7cddc'],
  ]) {
    c.strokeStyle = color
    c.lineWidth = w
    outerRoads(c, t)
    c.stroke()
    centerRoads(c, t)
    c.stroke()
  }
  c.setLineDash([0.27, 0.9])
  c.strokeStyle = '#fffefa'
  c.lineWidth = 0.24
  outerRoads(c, t)
  c.stroke()
  centerRoads(c, t)
  c.stroke()
  c.restore()
  // 钟楼广场与中央石质花纹。
  ellipse(cx, cy, 49, 34, edge, '#fff6dd', 3)
  ellipse(cx, cy, 42, 29, '#f5e6ca', '#caa985', 1.7)
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18,
      dx = Math.cos(a),
      dy = Math.sin(a)
    line('#b99e77', 0.8, [cx + dx * 29, cy + dy * 18], [cx + dx * 41, cy + dy * 28])
  }
  if (t === 1) {
    const y = Y(10),
      water = c.createLinearGradient(0, y - 17, 0, y + 17)
    water.addColorStop(0, '#194055')
    water.addColorStop(0.48, '#367b94')
    water.addColorStop(1, '#26516c')
    for (const [width, color] of [
      [43, '#9f7561'],
      [39, '#fcf4ea'],
      [34, water],
    ])
      line(color, width, [0, y], [W, y])
    for (let i = 0; i < 185; i++) {
      const x = rand() * W,
        b = y + rand() * 29 - 14
      line(i % 5 ? '#b4dfed77' : '#ffc56e', rand() * 1.6, [x, b], [x + 2 + rand() * 10, b])
    }
    for (const k of [-49, -30, -14, 0, 14, 30, 49]) {
      const x = X(k),
        d = k ? 11 : 19
      c.fillStyle = k ? '#986845' : '#ad8967'
      c.fillRect(x - d, y - 24, d * 2, 48)
      for (let j = -22; j < 24; j += 4) line('#ddbd92', 1, [x - d, y + j], [x + d, y + j])
      for (const side of [-1, 1]) {
        const l = x + side * d
        line(ink, 3.3, [l, y - 24], [l, y + 24])
        line('#fef8ed', 1.6, [l - 1, y - 24], [l - 1, y + 24])
        for (const h of [y - 21, y + 21]) lamp(l, h, k ? 12 : 16)
      }
    }
    for (const i of [-36, -25, -6, 6, 21, 42]) {
      const x = X(i)
      ellipse(x, y + 1, 6, 3, '#ffa84170')
      c.fillStyle = '#ffbc55'
      c.fillRect(x - 2.5, y - 5, 5, 6)
      ellipse(x, y - 5, 2.5, 1.3, '#fff6ba')
    }
  } else if (t === 2) {
    const y = Y(11.7)
    ellipse(500, y, 66, 46, '#71c1d9', '#fff8e4', 6)
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      ellipse(500 + Math.cos(a) * 23, y + Math.sin(a) * 8, 22 + (i % 4), 10 + (i % 6), null, '#efffff77', 0.8)
      const x = 500 + Math.cos(a) * 63,
        b = y + Math.sin(a) * 44
      if (i % 6 === 0) continue
      line(ink, 2, [x, b], [x, b - 6])
      ellipse(x, b - 6, 2, 2, '#ffc05e')
    }
    for (const i of [-1, 1]) {
      const x = 500 + i * 25
      ellipse(x, y, 5.6, 8.4, ink)
      ellipse(x, y + 2, 3.85, 5.35, 'white')
      ellipse(x, y - 1, 2.4, 1.4, '#e88027')
    }
  } else {
    for (const s of [-1, 1]) {
      house('shop', X(10 * s), Y(s < 0 ? 24 : 27) + 14, 62, s + 3)
      for (const z of [14, 21, 29, 34]) lamp(X(centerline(z) + s * 3.1), Y(z))
    }
    for (const [i, x, z] of [
      [1, 5, 6],
      [2, 6.4, 9.8],
      [3, -6.8, 11.2],
    ])
      house('kiosk', X(x), Y(z), 27, i)
  }
  // 镇界和车站下方的列车。
  for (let i = 0; i < 131; i++) {
    const x = i * 7.8
    line('#735552', 3.4, [x, 784], [x, 803])
  }
  for (const h of [788, 798]) {
    line('#395266', 4, [0, h], [W, h])
    line('#eee9d4', 1, [0, h - 1], [W, h - 1])
  }
  house('train', [346, 672, 518][t], 798, 182)
  house('station', cx, Y(56) + 12, 154)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 95; i++) {
      const x = 500 + side * (445 + rand() * 67),
        y = 180 + rand() * 699
      if (t !== 1 || Math.abs(y - Y(10)) > 26) tree(x, y, 27 + rand() * 55)
    }
    for (let i = 0; i < 44; i++) {
      const y = 685 + rand() * 88,
        x = cx + side * ((766 - y) * 1.65 + 136 + rand() * 173)
      tree(x, y, 22 + rand() * 44)
    }
    for (let i = 0; i < 43; i++) tree(cx + side * (rand() * 508), 831 + rand() * 50, 29 + rand() * 52)
    for (const [x, z] of [
      [26, 4],
      [25, 24],
      [24, 40],
      [31, 44],
      [18, 48],
      [34, -1],
      [45, -10],
      [46, -23],
      [45, 17],
      [45, 32],
      [24, -34],
      [16, -34],
      [51, 43],
      [6, 36],
      [24, -9],
      [13, -28],
      [33, 33],
      [52, 4],
    ]) {
      for (let n = 0; n < (t === 2 ? 4 : 2); n++)
        tree(X(side * x) + rand() * 17 - 9, Y(z) + rand() * 11, 18 + rand() * 26)
    }
    for (const x of [3, 14, 23, 36, 45]) for (const z of [-24, 34]) lamp(X(x * side), Y(z), 16)
    for (const z of [-19, -9, 2, 18, 31, 41]) lamp(X(27 * side), Y(z), 20)
  }
  for (let i = 0; i < shops.length; i++) {
    const [x, z, txt] = shops[i],
      bakery = txt === 'BOULANGERIE'
    house(bakery ? 'bakery' : 'shop', X(x), Y(z) + 14, bakery ? 66 : 51 + (i % 3) * 3, i)
  }
  for (const z of [20, 33]) {
    for (let x = 37; x <= 44; x += 3) tree(X(x), Y(z), 31 + rand() * 22)
    for (const d of [0, 6]) line('#885634', 4, [X(34), Y(z) + d], [X(38), Y(z) + d])
  }
  for (const [x, z, h] of [
    [38, 26, 35],
    [41, 26.5, 22],
    [39.5, 27.6, 18],
  ])
    layer.push([Y(z), () => snowman(c, X(x), Y(z), h, t, 5)])
  const lights = masks(lit)
  districts[t].houses.forEach(([x, z], i) => house('lodge', X(x), Y(z) + 19, 74, i, lights[i]))
  house('tower', cx, cy + 4, 51)
  tree(...project(t === 2 ? [6, -0.45] : [-5.6, 3.3]), t === 2 ? 77 : 66, true)
  guides.forEach(({ x, z }, i) => layer.push([Y(z) + 2, () => snowman(c, X(x), Y(z) + 2, 26, t, i)]))
  layer.sort(([a], [b]) => a - b).forEach(([, draw]) => draw())
  c.restore()
}
