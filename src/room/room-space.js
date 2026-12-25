/** @file 平面布置到立体房间的换算：摆件位置、贴图轮廓、可走范围和需要变透明的墙。只做计算，不依赖浏览器。 */

import { footprint } from './room-layout.js'
import { navigatorFor } from '../world/paths.js'

import { planFor, spanAt } from './room-plan.js'

/** 未指定楼栋时使用雪松小屋。后墙在 -Z 一侧，门在 +Z 一侧。 */
export const SPACE = planFor()
/** 平面布置的原始画布宽度。扩建只拉开相邻家具间距，不能将座椅和照片一起拉宽。 */
export const SHEET_WIDTH = 7.6

const SHEET = 4.42,
  FLOOR_SCALE = 0.86

/** 立牌的厚度，单位为米。 */
export const THICK = 0.05

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

/**
 * 把平面图中的纵坐标换算成离后墙的远近。画面上部的家具靠墙，越往下离门越近，始终保持先后次序。
 * @param {number} y 摆件中心的纵坐标百分比。
 * @param {Object} [plan] 楼栋户型。
 * @returns {number} 房间内的 z 坐标，单位为米。
 */
export function depthOf(y, plan = SPACE) {
  const far = 0.06 * clamp(y / 52, 0, 1),
    near = 0.94 * clamp((y - 52) / 38, 0, 1) ** 1.5
  return -plan.depth / 2 + 0.4 + (far + near) * (plan.depth - 1.85)
}

/**
 * 按存档数据计算每件摆件在房间里的位置，不改动传入的数据。
 * 墙饰贴在后墙上，横纵坐标对应横向和高度；其余放在地上，横纵坐标对应横向和远近。
 * 平面图里叠在家具上的小物（桌上的杯子、沙发上的小熊、壁炉上的袜子）跟着那件家具走，否则会落到家具背后看不见。
 * @param {Object[]} pieces 摆件列表，字段与存档相同，hung 表示挂在墙上。
 * @param {Object} [plan] 楼栋户型。
 * @returns {Object[]} 与传入顺序一致的位置。x、y、z 为中心坐标，width、height 为未旋转的宽高，half、rise 为旋转后的半宽和半高，
 * 单位均为米；angle 为绕画面中心的弧度，正值为逆时针；kind 为 wall、floor、rug 或 top，top 另有所在家具的序号 host 和高度差 lift。
 */
export function arrange(pieces, plan = SPACE) {
  const X = plan.width / 2,
    Z = plan.depth / 2
  const placed = [],
    boxes = pieces.map((p) => footprint(p))
  pieces.forEach((p, index) => {
    const box = boxes[index],
      host = holder(pieces, boxes, placed, index)
    const kind = host >= 0 ? 'top' : p.hung ? 'wall' : p.id === 'rug' ? 'rug' : 'floor'
    const rise = (box.v / 100) * SHEET
    // 平面图包含地面，最大的摆件会比墙还高，超出时等比缩小。
    const scale =
      host >= 0
        ? placed[host].scale
        : Math.min(kind === 'wall' ? 1 : FLOOR_SCALE, (plan.height - 0.1) / 2 / rise)
    const spot = {
      index,
      kind,
      scale,
      width: (box.width / 100) * SHEET_WIDTH * scale,
      height: (box.height / 100) * SHEET * scale,
      half: (box.half / 100) * SHEET_WIDTH * scale,
      rise: rise * scale,
      flip: !!p.flip,
      angle: (-(p.rot || 0) * Math.PI) / 180,
    }
    const { half } = spot
    spot.x = clamp((p.x / 100 - 0.5) * plan.width, half - X + 0.02, X - half - 0.02)
    if (kind === 'top') {
      const base = placed[host]
      spot.host = host
      spot.lift = ((pieces[host].y - p.y) / 100) * SHEET * scale
      spot.x = base.x + ((p.x - pieces[host].x) / 100) * SHEET_WIDTH * scale
      spot.y = base.y + spot.lift
      // 叠放的立牌紧贴家具正面，后放的更靠外。
      spot.z = base.z + THICK + index * 0.002
    } else if (kind === 'wall') {
      spot.y = clamp(plan.height - (p.y / 100) * SHEET, spot.rise + 0.05, plan.height - spot.rise - 0.05)
      // 后放的墙饰逐层靠外几毫米，重叠时与平面图的前后次序相同。
      spot.z = -Z + 0.03 + index * 0.004
    } else {
      spot.y = kind === 'rug' ? 0.004 + index * 0.0008 : spot.rise
      spot.z = depthOf(p.y, plan)
      if (kind === 'floor') spread(spot, placed, Z)
    }
    placed.push(spot)
  })
  return placed
}

// 只有带台面或座面的家具可以承托另一件摆设。
const holders = new Set(['table', 'bench', 'chair', 'books', 'fire', 'sled'])
// 找出托住这件小物的家具：先放、更宽，小物中心在它的横向范围内，底边落在它的上中部。
// 墙饰只有低到不像挂在墙上时才算，画在圣诞树旁边的相框仍挂回后墙。
function holder(pieces, boxes, placed, index) {
  const p = pieces[index],
    foot = p.y + boxes[index].v
  if (p.id === 'rug' || (p.hung && (p.y < 50 || !['stocking', 'fairy'].includes(p.id)))) return -1
  for (let i = index - 1; i >= 0; i--) {
    const o = pieces[i],
      { half, v } = boxes[i]
    if (!holders.has(o.id) || placed[i].kind !== 'floor' || boxes[index].half > half * 0.7) continue
    if (Math.abs(p.x - o.x) <= half * 0.85 && foot >= o.y - v && foot <= o.y + v * 0.5) return i
  }
  return -1
}

// 立牌正面重叠又几乎同样远近时会互相穿插，后放的往门口挪一点。
function spread(spot, placed, Z) {
  for (let moved = true, k = 0; moved && k < 40; k++) {
    moved = false
    for (const o of placed) {
      if (o.kind !== 'floor' || Math.abs(o.x - spot.x) > (o.half + spot.half) * 0.9) continue
      if (Math.abs(o.z - spot.z) >= 0.14) continue
      spot.z = o.z + 0.15
      moved = true
    }
  }
  spot.z = Math.min(spot.z, Z - 1.1)
}

/**
 * 根据贴图里实际画出的部分，找出立牌的落脚处。贴图四周留有空白，不能直接用外框着地。
 * @param {{alpha:Uint8Array,w:number,h:number}} mask 贴图缩小后的不透明度，逐行存放，取值 0 至 255。
 * @param {Object} spot arrange 给出的位置。
 * @returns {{y:number,from:number,to:number}} 最低点恰好着地时的中心高度，以及着地部分相对中心的左右边界，单位为米。
 */
export function standing({ alpha, w, h }, spot) {
  const sin = Math.sin(spot.angle),
    cos = Math.cos(spot.angle),
    side = spot.flip ? -1 : 1
  const points = []
  let low = Infinity
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (alpha[j * w + i] < 128) continue
      const a = ((i + 0.5) / w - 0.5) * spot.width * side,
        b = (0.5 - (j + 0.5) / h) * spot.height
      const y = a * sin + b * cos
      points.push(a * cos - b * sin, y)
      low = Math.min(low, y)
    }
  if (low === Infinity) return { y: spot.rise, from: -spot.half, to: spot.half }
  let from = Infinity,
    to = -Infinity
  const reach = low + Math.max(0.05, spot.rise * 0.1)
  for (let k = 0; k < points.length; k += 2)
    if (points[k + 1] <= reach) {
      from = Math.min(from, points[k])
      to = Math.max(to, points[k])
    }
  // 采样点在像素中心，补上半个像素才是真正的边缘。
  return { y: -low + spot.height / h / 2, from, to }
}

/**
 * 沿不透明部分的边缘取线段，用来拼出立牌的厚度。边缘内的空洞也会取到。
 * @param {{alpha:Uint8Array,w:number,h:number}} mask 贴图缩小后的不透明度。
 * @returns {number[][]} 线段列表，每条为 [x1, y1, x2, y2]，以图片左上角为 0、右下角为 1。
 */
export function outline({ alpha, w, h }) {
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : alpha[j * w + i])
  const lines = []
  // 依次检查相邻四个采样点围成的小格，按各边上不透明度过半的位置连线。
  for (let j = -1; j < h; j++)
    for (let i = -1; i < w; i++) {
      const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
        cuts = []
      for (let k = 0; k < 4; k++) {
        const a = v[k],
          b = v[(k + 1) % 4]
        if (a >= 128 === b >= 128) continue
        const t = (127.5 - a) / (b - a)
        cuts.push([i + [t, 1, 1 - t, 0][k], j + [0, t, 1, 1 - t][k]])
      }
      for (let k = 0; k + 1 < cuts.length; k += 2)
        lines.push([...cuts[k], ...cuts[k + 1]].map((n, d) => clamp((n + 0.5) / (d % 2 ? h : w), 0, 1)))
    }
  return lines
}

/**
 * 建立房间内的行走和寻路。街道寻路使用半米网格，这里把坐标放大一倍，相当于四分之一米网格。
 * 进屋的位置选在最大的一片空地中离门最近的地方，摆件再多也不会困住人。
 * @param {Object[]} spots arrange 给出的位置。
 * @param {Object} [plan] 楼栋户型。
 * @returns {{open:Function,route:Function,near:Function,start:number[]}} open 查询某点能否站立，
 * route 返回途经点，near 返回离目标最近的可到达位置，start 为进屋位置 [x, z]。
 */
export function roomPaths(spots, plan = SPACE) {
  const Z = plan.depth / 2
  const inside = (x, z) =>
    Math.abs(x) <= spanAt(plan, x, Math.abs(z) + 0.24) - 0.36 && z >= -Z + 0.4 && z <= Z - 0.36
  const CELL = 0.25,
    COLUMNS = Math.ceil((plan.width + 2 * Math.max(plan.left, plan.right)) / CELL) + 1,
    ROWS = Math.ceil(plan.depth / CELL) + 1
  const cell = (n) => [
    ((n % COLUMNS) - (COLUMNS - 1) / 2) * CELL,
    (Math.floor(n / COLUMNS) - (ROWS - 1) / 2) * CELL,
  ]
  const solids = spots
    .filter((s) => s.kind === 'floor')
    .map((s) => ({
      x: s.x * 2,
      z: s.z * 2,
      rx: s.depth ? s.half * 2 + 0.13 : s.half * 1.6 + 0.33,
      rz: s.depth ? s.depth * 2 + 0.13 : 0.59,
      cs: 1,
      sn: 0,
    }))
  const build = (list) => {
    const nav = navigatorFor(list, (x, z) => inside(x / 2, z / 2))
    const open = (x, z) => nav.open(x * 2, z * 2),
      clear = (a, b) => nav.clear([a[0] * 2, a[1] * 2], [b[0] * 2, b[1] * 2])
    const seen = new Uint8Array(COLUMNS * ROWS)
    let largest = []
    for (let n = 0; n < seen.length; n++) {
      if (seen[n] || !open(...cell(n))) continue
      const area = [n]
      seen[n] = 1
      for (let k = 0; k < area.length; k++) {
        const c = area[k],
          x = c % COLUMNS
        for (const next of [x > 0 && c - 1, x < COLUMNS - 1 && c + 1, c - COLUMNS, c + COLUMNS]) {
          if (next === false || next < 0 || next >= seen.length || seen[next]) continue
          if (!open(...cell(next)) || !clear(cell(c), cell(next))) continue
          seen[next] = 1
          area.push(next)
        }
      }
      if (area.length > largest.length) largest = area
    }
    return { nav, open, clear, area: largest.map(cell) }
  }
  // 门口留有整条横向通道。即使摆件达到上限也始终保留实体碰撞。
  const { nav, open, clear, area } = build(solids)
  const near = (x, z) => {
    let best = area[0],
      least = Infinity
    for (const p of area) {
      const d = Math.hypot(p[0] - x, p[1] - z)
      if (d < least) {
        least = d
        best = p
      }
    }
    return open(x, z) && clear([x, z], best) ? [x, z] : best
  }
  return {
    open,
    near,
    route: (from, to) =>
      nav.route([from[0] * 2, from[1] * 2], [to[0] * 2, to[1] * 2]).map(([x, z]) => [x / 2, z / 2]),
    start: near(0, Z - 0.55),
  }
}

/**
 * 判断哪些墙挡在镜头和房间之间。镜头退到墙外时，对应的墙要变透明。
 * @param {{x:number,y:number,z:number}} cam 镜头位置，单位为米。
 * @param {Object} [plan] 楼栋户型。
 * @returns {{back:boolean,front:boolean,left:boolean,right:boolean,ceiling:boolean}} 需要变透明的墙。
 */
export function blockedWalls({ x, y, z }, plan = SPACE) {
  const Z = plan.depth / 2
  const gap = 0.16
  return {
    back: z < -Z + gap,
    front: z > Z - gap,
    left: x < -spanAt(plan, -1, z) + gap,
    right: x > spanAt(plan, 1, z) - gap,
    ceiling: y > plan.height + plan.ridge * Math.max(0, 1 - (2 * Math.abs(x)) / plan.width) - gap,
  }
}

/**
 * 镜头穿墙的当帧就要看清屋内，不能等角色出现再变透明。回到室内后再逐渐恢复墙面。
 * @param {number} level 上一帧的不透明度。
 * @param {boolean} blocked 本帧墙面是否挡住镜头。
 * @param {number} k 本帧恢复的比例，范围 0 至 1。
 * @returns {number} 本帧的不透明度。
 */
export function wallOpacity(level, blocked, k) {
  if (blocked) return 0.09
  const next = level + (1 - level) * k
  return next > 0.99 ? 1 : next
}

/**
 * 判断物件是否挡住镜头看向角色的视线。
 * @param {Object} spot 立牌位置。
 * @param {{x:number,y:number,z:number}} cam 镜头位置，单位为米。
 * @param {{x:number,z:number}} person 角色脚下位置，单位为米。
 * @returns {boolean} 角色的头、胸或腿有一处被挡住时为真。
 */
export function hidesPerson(spot, cam, person) {
  // 从侧面看时，视线未必经过模型的中心平面。逐轴求出射线穿越包围盒的区间。
  if (spot.depth) {
    let enter = 0,
      leave = 1
    for (const [start, end, center, radius] of [
      [cam.x, person.x, spot.x, spot.half + 0.12],
      [cam.z, person.z, spot.z, spot.depth + 0.12],
    ]) {
      const delta = end - start
      if (Math.abs(delta) < 1e-6) {
        if (Math.abs(start - center) > radius) return false
        continue
      }
      const middle = (center - start) / delta,
        span = radius / Math.abs(delta)
      enter = Math.max(enter, middle - span)
      leave = Math.min(leave, middle + span)
      if (enter > leave) return false
    }
    const top = spot.y + spot.rise + 0.05,
      bottom = spot.y - spot.rise - 0.05
    const low = cam.y + (0.5 - cam.y) * (cam.y > 0.5 ? leave : enter)
    const high = cam.y + (1.8 - cam.y) * (cam.y > 1.8 ? enter : leave)
    return low < top && high > bottom
  }
  const t = (spot.z - cam.z) / (person.z - cam.z)
  if (!(t > 0 && t < 1)) return false
  const x = cam.x + (person.x - cam.x) * t - spot.x
  return [0.5, 1.1, 1.8].some(
    (h) => Math.abs(x) < spot.half + 0.2 && Math.abs(cam.y + (h - cam.y) * t - spot.y) < spot.rise + 0.05
  )
}
