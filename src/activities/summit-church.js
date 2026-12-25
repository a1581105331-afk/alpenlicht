/** @file 霞谷镇的雪坡教堂。依照劳特布龙嫩归正教堂的比例搭建尖塔、后殿和村舍。 */
import * as T from 'three'
import { groundHeight } from '../world/terrain.js'
import { spruce } from '../world/spruce.js'

const snow = 0xf1f5ff,
  stucco = 0xfff8e9,
  stone = 0x766f78,
  slate = 0x292839,
  timber = 0x46292a,
  brass = 0xf7c475,
  sides = [-1, 1],
  tau = 2 * Math.PI

// 在每栋建筑的局部坐标中建模。实体和透光面各合为一个网格，避免逐扇窗绘制。
function masonry(group) {
  const solid = { pos: [], rgb: [] },
    light = { pos: [], rgb: [] },
    tint = new T.Color()
  let dx = 0,
    dy = 0,
    dz = 0,
    c = 1,
    s = 0
  function place(x, y, z, yaw = 0) {
    dx = x
    dy = y
    dz = z
    c = Math.cos(yaw)
    s = Math.sin(yaw)
  }
  function face(color, points, lit = false) {
    const { pos, rgb } = lit ? light : solid
    tint.set(color)
    for (let i = 2; i < points.length; i++) {
      for (const [x, y, z] of [points[0], points[i - 1], points[i]]) {
        pos.push(dx + x * c + z * s, dy + y, dz - x * s + z * c)
        rgb.push(tint.r, tint.g, tint.b)
      }
    }
  }
  function block(color, x, y, z, width, height, depth, tilt = 0) {
    const a = (width * Math.cos(tilt)) / 2,
      b = (width * Math.sin(tilt)) / 2,
      h = (height * Math.cos(tilt)) / 2,
      k = (height * Math.sin(tilt)) / 2
    const ring = (d) => [
      [x - a + k, y - b - h, d],
      [x + a + k, y + b - h, d],
      [x + a - k, y + b + h, d],
      [x - a - k, y - b + h, d],
    ]
    const front = ring(z + depth / 2),
      back = ring(z - depth / 2)
    face(color, front)
    face(color, [...back].reverse())
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(color, [back[i], back[j], front[j], front[i]])
    }
  }
  // 屋脊沿本地 Z 轴。三角山墙封住两坡下的空隙，积雪顶面独立悬出木檐。
  function roof(color, x, z, width, depth, eave, rise, overhang) {
    const tilt = Math.atan2(rise, width / 2),
      span = width / 2 + overhang,
      height = span * Math.tan(tilt)
    for (const side of sides) {
      const end = z + (side * depth) / 2
      face(color, [
        [x - width / 2, eave, end],
        [x + width / 2, eave, end],
        [x, eave + rise, end],
      ])
      const px = x + (side * span) / 2,
        py = eave + rise - height / 2
      const length = Math.hypot(span, height)
      block(timber, px, py, z, length + 0.05, 0.105, depth + 0.46, -side * tilt)
      block(snow, px, py + 0.113, z, length + 0.093, 0.112, depth + 0.51, -side * tilt)
    }
  }
  function finish() {
    for (const batch of [solid, light]) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(batch.pos, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(batch.rgb, 3))
      const material = batch === light ? T.MeshBasicMaterial : T.MeshLambertMaterial
      if (batch === solid) geo.computeVertexNormals()
      group.add(new T.Mesh(geo, new material({ vertexColors: true, side: T.DoubleSide })))
    }
  }
  return { place, face, block, roof, finish }
}

// 以逐圈收分的八面斜屋顶复原教堂尖顶向外弯曲的檐脚。钟楼下方是白墙，顶层为百叶钟室。
function tower({ face, block }) {
  block(stucco, 0, 2.03, 0, 1.62, 5.26, 1.62)
  block(stone, 0, 0.02, 0, 1.7, 0.4, 1.7)
  block(timber, 0, 4.71, 0, 1.71, 0.12, 1.71)
  block(slate, 0, 5.034, 0, 1.56, 0.58, 1.56)
  for (let i = 0; i < 4; i++) block(0x544042, 0, 4.82 + i * 0.13, 0, 1.62, 0.045, 1.62)
  for (const i of sides) {
    for (const j of sides) block(timber, i * 0.79, 5, j * 0.79, 0.104, 0.57, 0.104)
  }
  block(slate, 0, 5.32, 0, 2.22, 0.11, 2.22)
  let last
  for (const [y, radius, corner] of [
    [5.36, 1.13, 1.08],
    [6.27, 0.72, 0.37],
    [7.18, 0.49, 0.21],
    [10.3, 0.022, 0.01],
  ]) {
    const ring = []
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      for (const sign of sides) {
        const x = radius * Math.sin(a) + sign * corner * Math.cos(a)
        const z = radius * Math.cos(a) - sign * corner * Math.sin(a)
        ring.push([x, y, z])
      }
    }
    if (last) {
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        const color = [0x202336, 0x40445b, 0x35384f, 0x252839][i % 4]
        face(color, [last[i], last[j], ring[j], ring[i]])
      }
    }
    last = ring
  }
  block(brass, 0, 10.285, 0, 0.15, 0.15, 0.15)
  block(slate, 0, 10.59, 0, 0.043, 0.75, 0.043)
  block(slate, 0, 10.75, 0, 0.48, 0.043, 0.043)
  // 金色刻度嵌在深棕色方形钟面。四面均有指针，转身走向下一处时能看到侧面。
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    function dial(x, y, d = 0.84) {
      return [x * Math.cos(a) + d * Math.sin(a), 4.19 + y, d * Math.cos(a) - x * Math.sin(a)]
    }
    face(0x471c1b, [
      dial(-0.49, -0.49, 0.82),
      dial(0.49, -0.49, 0.82),
      dial(0.49, 0.49, 0.82),
      dial(-0.49, 0.49, 0.82),
    ])
    function stroke(angle, inner, outer, width, depth) {
      const p = (r, w) =>
        dial(r * Math.sin(angle) + w * Math.cos(angle), r * Math.cos(angle) - w * Math.sin(angle), depth)
      face(brass, [p(inner, -width), p(inner, width), p(outer, width), p(outer, -width)], true)
    }
    for (let j = 0; j < 12; j++) stroke((j * tau) / 12, 0.32, 0.425, 0.028, 0.83)
    stroke(-0.98, -0.06, 0.22, 0.038, 0.84)
    stroke(1.07, -0.06, 0.31, 0.03, 0.85)
  }
}

// 白色山墙和半圆小后殿与钟楼错开。窗洞带灰石拱券、深色窗棂和暖色玻璃。
function nave({ face, block, roof }) {
  const x = 2.36,
    front = 1.16
  block(stucco, x, 0.98, -1.44, 4.16, 3.24, 5.2)
  block(stone, x, 0.025, -1.44, 4.23, 0.37, 5.26)
  roof(stucco, x, -1.44, 4.16, 5.2, 2.6, 1.3, 0.18)
  function arch(point, width, bottom, top, d, tint, lit) {
    const rim = [point(-width, bottom, d), point(width, bottom, d)]
    for (let i = 0; i <= 8; i++) {
      const angle = (i * Math.PI) / 8
      rim.push(point(width * Math.cos(angle), top + width * Math.sin(angle), d))
    }
    face(tint, rim, lit)
  }
  function archedWindow(point) {
    arch(point, 0.245, 0.71, 1.82, 0.015, stone, false)
    arch(point, 0.19, 0.78, 1.82, 0.025, 0xffbc67, true)
    face(timber, [
      point(-0.021, 0.77, 0.035),
      point(0.021, 0.77, 0.035),
      point(0.021, 2, 0.035),
      point(-0.021, 2, 0.035),
    ])
    face(timber, [
      point(-0.2, 1.57, 0.035),
      point(0.2, 1.57, 0.035),
      point(0.2, 1.62, 0.035),
      point(-0.2, 1.62, 0.035),
    ])
  }
  for (const sign of sides) {
    archedWindow((u, y, d) => [x + sign * 1.08 + u, y, front + d])
    for (let j = 0; j < 4; j++) archedWindow((u, y, d) => [x + sign * (2.08 + d), y, 0.435 - j * 1.25 + u])
  }
  const disc = []
  for (let i = 0; i < 14; i++)
    disc.push([x + 0.126 * Math.sin((i * tau) / 14), 3.1 + 0.15 * Math.cos((i * tau) / 14), front + 0.012])
  face(slate, disc)
  const point = (i, r, y) => [
    x + r * Math.sin((i * Math.PI) / 10),
    y,
    front + r * Math.cos((i * Math.PI) / 10),
  ]
  for (let i = -5; i < 5; i++) {
    const strip = (r, y, s, h, color) =>
      face(color, [point(i, r, y), point(i + 1, r, y), point(i + 1, s, h), point(i, s, h)])
    strip(0.58, -0.46, 0.58, 2.13, stucco)
    strip(0.7, 2.11, 0.7, 2.21, slate)
    strip(0.7, 2.21, 0.17, 2.54, snow)
  }
  block(snow, x, 2.52, front, 0.34, 0.055, 0.35)
  const central = (u, y, d) => [x + u, y, front + 0.58 + d]
  arch(central, 0.23, 1.4, 1.47, 0.016, stone, false)
  arch(central, 0.17, 1.45, 1.47, 0.029, 0xffd789, true)
}

// 阳台、出檐梁和百叶窗向外凸出，朝向和楼层按山坡高差分别设置。
function chalet({ place, block, face, roof }, [x, y, z, yaw, width, levels, wall]) {
  place(x, y, z, yaw)
  const height = levels * 1.17,
    front = width * 0.49
  block(stone, 0, -0.73, 0, width - 0.07, 1.93, 2 * front - 0.07)
  const base = width > 3.9 || levels === 3 ? stucco : wall
  block(base, 0, 0.72, 0, width, 1.1, 2 * front)
  block(wall, 0, height / 2 + 0.62, 0, width, height - 1.24, 2 * front)
  const rise = width * (levels === 3 ? 0.235 : 0.28)
  roof(wall, 0, 0, width, front * 2, height, rise, 0.33)
  // 檐下阁楼小窗与托臂采用两种布局，斜向观看时可以看到梁端的厚度。
  for (const side of sides) {
    const z = side * (front + 0.06)
    for (let j = -2; j <= 2; j++) {
      const x = j * width * 0.217
      block(timber, x, height + rise * (1 - Math.abs(j) * 0.434) - 0.124, z, 0.118, 0.128, 0.346)
    }
    if (width > 3.6) {
      const y = height + 0.395
      block(timber, 0, y, z, 0.54, 0.42, 0.08)
      const d = z + side * 0.052
      face(
        x < 0 ? 0xffc777 : 0xffe3af,
        [
          [-0.21, y - 0.16, d],
          [0.21, y - 0.16, d],
          [0.21, y + 0.16, d],
          [-0.21, y + 0.16, d],
        ],
        true
      )
    }
  }
  block(stone, width * 0.21, height + width * 0.215, -0.42, 0.32, 1.1, 0.36)
  block(snow, width * 0.21, height + width * 0.215 + 0.57, -0.42, 0.4, 0.106, 0.44)
  for (let i = 0; i < levels; i++) {
    const y = 0.7 + i * 1.17
    block(timber, 0, y - 0.51, 0, width + 0.1, 0.135, front * 2 + 0.1)
    for (const sign of sides) {
      for (let j = -1; j <= 1; j++) {
        const x = j * width * 0.321
        block(timber, x, y, sign * (front + 0.01), 0.64, 0.77, 0.07)
        block(timber, sign * (width / 2 + 0.01), y, x, 0.065, 0.79, 0.67)
        const tint = [0xffbd68, 0xffdd93, 0xf39247, 0x243049, 0xffb054][(j + 2 * i + levels + 1 + sign) % 5]
        for (const k of sides) {
          if (sign > 0 && (i === 0 || levels === 2))
            block(yaw > 0 ? 0x455447 : 0x863331, x + 0.411 * k, y, front + 0.035, 0.16, 0.704, 0.064)
          const u = x + k * 0.137,
            d = sign * (front + 0.051)
          face(
            tint,
            [
              [u - 0.114, y - 0.31, d],
              [u + 0.114, y - 0.31, d],
              [u + 0.114, y + 0.31, d],
              [u - 0.114, y + 0.31, d],
            ],
            true
          )
          const a = sign * (width / 2 + 0.05)
          face(
            tint,
            [
              [a, y - 0.31, u - 0.114],
              [a, y - 0.31, u + 0.114],
              [a, y + 0.31, u + 0.114],
              [a, y + 0.31, u - 0.114],
            ],
            true
          )
        }
      }
    }
    if (i > 0) {
      block(timber, 0, y - 0.54, front + 0.22, width + 0.12, 0.12, 0.54)
      block(timber, 0, y - 0.14, front + 0.44, width + 0.14, 0.075, 0.1)
      block(snow, 0, y - 0.082, front + 0.44, width + 0.16, 0.053, 0.12)
      for (let b = -8; b <= 8; b++) block(wall, (b * width) / 16, y - 0.32, front + 0.44, 0.087, 0.4, 0.065)
    }
  }
}

// 基岩向下延伸到小镇地形，靠栈道的一侧与 summit-trail 生成的雪脊相交。
// 村落中心留出台地，外沿由上向下逐渐露出岩壁。屋基、树根从同一个高度函数取样。
function terrace(group, kit) {
  const homes = [
    [-14.5, -1.7, 0.26, 3.32, 3, 0xa56545],
    [-9.1, -4.1, -0.52, 4.18, 2, 0xc89673],
    [-7.6, 2.9, 0.47, 3.85, 2, 0x785343],
    [-4.2, 7.3, -0.12, 3.43, 2, 0x855a43],
    [4.2, 6.5, -0.54, 3.8, 2, 0x9d5c3b],
    [7.8, -1.3, -0.21, 4.7, 2, 0x654336],
    [12.6, 3.1, -0.86, 3.88, 2, 0xbd8d63],
    [13.24, -3.57, -0.34, 4.3, 3, 0xaa6634],
  ]
  const pines = [
    [-11.9, 1.5, 4],
    [-10.5, 2.4, 5.46],
    [-10.7, 3.8, 4.41],
    [-6.7, -1.4, 4.4],
    [-5.4, -2.4, 5.35],
    [-4.56, 1.8, 3.84],
    [-3.94, 2.65, 2.26],
    [-1.69, 3.65, 1.97],
    [2.38, 2.92, 1.94],
    [2.22, 3.85, 1.18],
    [-2.17, 2.86, 1.31],
    [3.79, 0.44, 3.5],
    [4.38, 2.2, 5.6],
    [5.56, 2.96, 4.13],
    [8.35, 4.68, 4.31],
    [10.08, -5.68, 6.72],
    [10.89, -1.7, 3.1],
    [15.77, 1, 4.86],
    [0.38, -4.67, 4.07],
    [5.44, -5.36, 5.45],
    [6.34, -4.95, 3.9],
    [-11.98, -4.63, 5.84],
  ]
  function elevation(x, z) {
    const side = Math.max(0, Math.abs(x) - 3)
    const edge = Math.max(0, Math.hypot(x / 18, (z - 0.4) / 10.8) - 0.82)
    return (
      -0.09 * side -
      0.065 * z +
      Math.min(1, side / 3) * 0.36 * Math.sin(x + z * 0.4) -
      0.17 * Math.max(0, z - 4) -
      17 * edge * edge
    )
  }
  const stoneTint = new T.Color(),
    drift = new T.Color(snow),
    frost = new T.Color(0x95a5c9),
    gravel = new T.Color(0xbcaea9)
  const positions = [],
    colors = [],
    index = []
  const cols = 76,
    rows = 47,
    path = (z) => 0.18 + Math.sin(z * 0.55) * 0.94
  const point = new T.Vector3()
  // 村落里保持密网格。靠近山脚拉宽间隔，并用岩层走向打断规则的椭圆轮廓。
  function sample(x, z) {
    const r = Math.hypot(x / 18, (z - 0.4) / 10.8)
    const rough = Math.sin(4 * x - 2.6 * z) * Math.cos(0.7 * x + 2 * z)
    const seam = 0.083 * Math.sin(x * 0.51 + z * 0.3) + 0.042 * Math.sin(z * 1.7 + 0.45 * x) + 0.047 * rough
    point.set(x, 0, z).applyMatrix4(group.matrix)
    const base = groundHeight(point.x, point.z, 1) - group.position.y - 0.5
    const rim = Math.max(Math.abs(x) / 32.69, Math.abs(z) / 21.64)
    const outer = T.MathUtils.smoothstep(rim, 0.8, 1)
    const rock = T.MathUtils.smoothstep(r, 0.96, 1.26)
    const fall = Math.max(outer, T.MathUtils.smoothstep(r + seam * rock, 1.008, 1.975))
    const h = T.MathUtils.lerp(elevation(x, z) + 0.05 * rough, base, fall)
    return { h, rough, rock }
  }
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x =
          (i - cols / 2) * 0.75 + Math.sign(i - cols / 2) * Math.max(0, Math.abs(i - cols / 2) - 24) * 0.3,
        z = (j - rows / 2) * 0.75 + Math.sign(j - rows / 2) * Math.max(0, Math.abs(j - rows / 2) - 13) * 0.385
      const { h, rough, rock } = sample(x, z)
      positions.push(x, h, z)
      let shadow = Math.exp(-((x / 2.64) ** 2 + ((z - 0.86) / 2) ** 2))
      for (const [a, b, , w] of homes)
        shadow = Math.max(shadow, Math.exp((-((x - a) ** 2 + (z - b) ** 2) * 4) / (w * w)))
      for (const [a, b] of pines) shadow = Math.max(shadow, Math.exp(-((x - a) ** 2 + (z - b) ** 2)))
      stoneTint
        .copy(drift)
        .lerp(frost, Math.min(1, 1.45 * shadow))
        .lerp(gravel, z > 1.5 ? 1 - T.MathUtils.smoothstep(Math.abs(x - path(z)), 0.42, 0.93) : 0)
      const shelf = Math.cos(3.15 * h + 0.18 * x - 0.33 * z) + rough * 0.55
      stoneTint
        .lerp(frost, rock)
        .multiplyScalar((1 + 0.09 * rough) * (1 - (shelf > 0.8 ? 0.24 : 0.72 - 0.1 * shelf) * rock))
      colors.push(stoneTint.r, stoneTint.g, stoneTint.b)
      const k = i + j * (cols + 1)
      if (i && j) index.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const finish = new T.MeshLambertMaterial({ vertexColors: true })
  group.add(new T.Mesh(geometry, finish))
  for (const [x, z, angle, w, levels, tint] of homes)
    chalet(kit, [x, elevation(x, z), z, angle, w, levels, tint])
  // 覆雪针叶林和坡脚矮松使用同一批实例。陡坡处额外埋入一段树干。
  const ridge = [
    [-17.8, 2, 3.74],
    [-18.9, 1.25, 4.68],
    [-16.78, 4.43, 4.02],
    [-15.72, 5.96, 3.71],
    [-12.86, 7.3, 5.21],
    [-13.25, 8.34, 4.18],
    [-10.91, 8.77, 3.88],
    [-9.32, 9.07, 4.42],
    [16.91, 4.57, 4.94],
    [17.75, 5.15, 4.15],
    [18.7, 3.83, 3.4],
  ]
  const trees = new T.InstancedMesh(spruce(T, 4136, 2), finish, pines.length + ridge.length)
  const pose = new T.Object3D()
  pines.concat(ridge).forEach(([x, z, size], i) => {
    pose.position.set(x, sample(x, z).h - (i < pines.length ? 0.24 : 1.04), z)
    pose.rotation.y = i * 2.43
    pose.scale.setScalar(size)
    pose.updateMatrix()
    trees.setMatrixAt(i, pose.matrix)
  })
  group.add(trees)
}

/**
 * 建立从峡谷第一机位望去的教堂村落。钟楼偏向左侧，为右侧山体保留天空。
 * @param {{x:number, y:number, z:number, yaw:number}} stop 第一机位的脚底坐标与朝向。
 * @returns {T.Group} 由观光场景统一移除并释放的村庄。
 */
export function createChurch(stop) {
  const group = new T.Group()
  const distance = 25.5
  group.name = 'Lauterbrunnen'
  group.rotation.y = stop.yaw
  group.position.set(
    stop.x - Math.sin(stop.yaw) * distance,
    stop.y - 6.84,
    stop.z - Math.cos(stop.yaw) * distance
  )
  group.updateMatrix()
  const kit = masonry(group)
  terrace(group, kit)
  kit.place(-2.44, 0, 0, -0.235)
  nave(kit)
  tower(kit)
  kit.finish()
  return group
}
