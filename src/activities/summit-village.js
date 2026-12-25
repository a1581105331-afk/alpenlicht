/** @file 采尔马特观景台下的山坡街区。保留中间的弯道和山口，两侧屋脊顺着斜坡降低。 */
import * as T from 'three'
import { spruce } from '../world/spruce.js'

const wood = 0x35222a,
  eaves = 0x251e2d,
  frost = 0x99b8dd,
  amber = 0xffcd72,
  sides = [-1, 1]

// 把屋面、窗格、木栏和坡面烘焙到同一索引网格。玻璃和路面受光写入顶点色。
function scenery() {
  const xyz = [],
    rgb = [],
    indices = [],
    lamps = [],
    tint = new T.Color()
  let dx = 0,
    dy = 0,
    dz = 0,
    c = 1,
    s = 0
  let unit = 1
  function origin(x, y, z, yaw = 0, scale = 1) {
    unit = scale
    dx = x
    dy = y
    dz = z
    c = Math.cos(yaw)
    s = Math.sin(yaw)
  }
  function position(x, y, z) {
    return [dx + unit * (c * x + s * z), dy + unit * y, dz + unit * (c * z - s * x)]
  }
  function glow(x, y, z) {
    lamps.push(...position(x, y, z))
  }
  function face(colour, points, shade = 1) {
    const start = xyz.length / 3
    for (const [i, p] of points.entries()) {
      xyz.push(...position(...p))
      tint.set(Array.isArray(colour) ? colour[i] : colour).multiplyScalar(shade)
      rgb.push(tint.r, tint.g, tint.b)
      if (i > 1) indices.push(start, start + i - 1, start + i)
    }
  }
  function block(colour, x, y, z, w, h, d, tilt = 0) {
    const u = (Math.cos(tilt) * w) / 2,
      v = (Math.sin(tilt) * w) / 2,
      a = (Math.cos(tilt) * h) / 2,
      b = (Math.sin(tilt) * h) / 2
    const section = (k) => [
      [x - u + b, y - v - a, k],
      [x + u + b, y + v - a, k],
      [x + u - b, y + v + a, k],
      [x - u - b, y - v + a, k],
    ]
    const front = section(z + d / 2),
      back = section(z - d / 2)
    face(colour, front)
    face(colour, back, 0.72)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(colour, [front[i], front[j], back[j], back[i]], [0.4, 0.68, 1.17, 0.84][i])
    }
  }
  function complete(group) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geometry.setIndex(indices)
    group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
    // 不追加点光源，细小光晕只在玻璃和路灯可见时叠加，避免透过雪顶。
    const alpha = new Uint8Array(32 * 32 * 4)
    for (let i = 0; i < 32 * 32; i++) {
      const r = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16
      alpha.set([255, 255, 255, 200 * Math.max(0, 1 - r) ** 3], i * 4)
    }
    const map = new T.DataTexture(alpha, 32, 32)
    map.magFilter = T.LinearFilter
    map.needsUpdate = true
    const bulbs = new T.BufferGeometry()
    bulbs.setAttribute('position', new T.Float32BufferAttribute(lamps, 3))
    group.add(
      new T.Points(
        bulbs,
        new T.PointsMaterial({
          color: 0xff942a,
          map,
          size: 1.42,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        })
      )
    )
  }
  return { origin, face, block, glow, complete }
}

// d 为从第一处平台向北的距离。压缩远处坡度，使人站在平台上仍能看清街巷的转折。
const level = (d) => -3.15 + (d - 9) * 0.285
const bend = (d) => {
  const curve = Math.max(d, 8.4)
  return -0.14 * curve + 1.06 * Math.cos((curve - 9.35) * 1.115) + Math.max(0, 8.4 - d) * 0.22
}
const lane = (d) => 0.752 - (d - 8) * 0.039
const rise = (x, d) =>
  level(d) + Math.min(0.67, Math.max(0, Math.abs(x - bend(d)) - 0.92) * (0.08 + 0.03 * Math.sin(x * 1.6 + d)))

function terrace({ face, block, glow }, random) {
  // 北沿止于原有铁路的南边。西南角缩回山体，为第二机位的齿轨列车留出空间。
  let last
  for (let i = 0; i <= 48; i++) {
    const x = -15.6 + i * 0.66
    const shoulder = Math.max(0, Math.min(1, (x + 15.6) / 3, (16.08 - x) / 3))
    const row = []
    const edge = Math.min(
      11.4,
      6.64 + Math.max(0, -3 - x) * 0.226 + Math.min(0.31, Math.max(0, -x - 2) * 0.11)
    )
    for (const [j, d] of [17.95, 17.58, 17.2, 16.87, 16.3, 15, 13, 11.7, edge, edge - 0.035].entries()) {
      const rock = j < 3 || j === 9
      const relief = [-40, -23, -10, -1.6, 0, 0, 0, 0, 0, -40][j]
      const y = -40 + shoulder * Math.max(0, 40 + rise(x, d) + relief + random() * (rock ? 1.4 : 0.06))
      const point = [x, y, -d]
      if (i && j)
        face(
          j === 9 ? [0x46658b, 0x17273e, 0x17273e, 0x46658b] : rock || j === 3 ? 0x213350 : 0x46658b,
          [last[j - 1], last[j], point, row[j - 1]],
          0.83 + 0.22 * random()
        )
      row.push(point)
    }
    last = row
  }
  // 以细分横断面给积雪、轮迹、街灯照亮的路肩分别着色。
  const cuts = [
    -1.12, -0.98, -0.77, -0.69, -0.58, -0.42, -0.34, -0.18, 0.16, 0.32, 0.43, 0.56, 0.69, 0.77, 0.98, 1.12,
  ]
  const snow = [
    0x596b87, 0x8294ba, 0xe3b48a, 0xffc26c, 0xf78926, 0x774034, 0xb06531, 0xe79947, 0xd78c42, 0xb16e3a,
    0x935837, 0xbc793d, 0xffc279, 0xf1be88, 0x89a0c5, 0x596b87,
  ]
  const pool = (i) => {
    const gain = 0.88 + 0.37 * Math.cos(((i - 4) * Math.PI) / 4)
    return snow.map((c) => new T.Color(c).multiplyScalar(gain))
  }
  let previous
  for (let i = -12; i <= 64; i++) {
    const d = 8.4 + i * 0.123
    const colours = pool(i)
    const x = bend(d),
      y = level(d) + 0.122
    // 雪堤边缘压入坡面，沿步道回看时也不会露出路面下的缝隙。
    const row = cuts.map((r) => [
      x + r * lane(d),
      y + (Math.abs(r) > 1 ? -0.32 : Math.max(0, Math.abs(r) - 0.59) * 0.21),
      -d,
    ])
    if (i === -12 || i === 64) {
      for (let j = 1; j < row.length; j++) {
        const a = row[j - 1],
          b = row[j]
        face(0x687fa3, [a, b, [b[0], y - 0.36, -d], [a[0], y - 0.36, -d]])
      }
    }
    for (let j = 1; previous && j < row.length; j++) {
      face(
        [previous[j - 1], previous[j], colours[j], colours[j - 1]],
        [last[j - 1], last[j], row[j], row[j - 1]]
      )
    }
    previous = colours
    if (i % 8 === 4 && i !== 12) {
      const u = x + (i % 16 === 4 ? 0.76 : -0.76) * lane(d)
      const h = 0.51 + (16 - d) * 0.026
      block(eaves, u, y + h / 2, -d, 0.035, h + 0.05, 0.035)
      block(0xffe6a6, u, y + h + 0.048, -d, 0.112, 0.18, 0.112)
      block(eaves, u, y + h + 0.128, -d, 0.16, 0.046, 0.16)
      block(frost, u, y + h + 0.158, -d, 0.13, 0.03, 0.13)
      glow(u, y + h + 0.052, -d + 0.064)
      glow(u, y + 0.062, -d)
    }
    last = row
  }
}

// 宽山墙和侧墙共用窗格。每层分别布置暗窗与亮窗，避免整幢房子均匀发光。
function chalet(model, lot, index, random) {
  const [x, d, scale, stories, yaw] = lot
  const w = 2.33 + random() * 0.17,
    depth = 1.48 + random() * 0.22
  const { origin, face, block, glow } = model
  const y = rise(x, d) + 0.08,
    half = w / 2,
    front = depth / 2,
    storey = 0.58 + random() * 0.096,
    h = stories * storey,
    peak = w * (0.17 + random() * 0.09)
  const plaster = [0xa5918c, 0x887575, 0x80656d, 0x6c6777][index % 4]
  const walls = [0x4b292a, 0x2b2337, 0x84695e, 0x652f2b, 0x332331, 0x945d41, 0x1d212b, 0x947975][index % 8]
  const place = () => origin(x, y, -d, yaw, scale)
  place()
  block(plaster, 0, storey / 2 - 0.39, 0, w, storey + h + 0.052, depth)
  block(walls, 0, (h + storey) / 2, 0, w, h - storey, depth)
  for (const k of sides) {
    face(walls, [
      [-half, h, k * front],
      [half, h, k * front],
      [0, h + peak, k * front],
    ])
    const angle = -k * Math.atan2(peak, half),
      span = half + 0.16
    const length = span / Math.cos(angle)
    const ridge = h + peak - (span * peak) / (2 * half)
    block(eaves, (k * span) / 2, ridge, 0, length, 0.085, depth + 0.41, angle)
    block(
      k < 0 ? 0x6487bd : 0x405d8c,
      (k * span) / 2,
      ridge + 0.079,
      0,
      length + 0.023,
      0.096,
      depth + 0.457,
      angle
    )
  }
  // 阁楼窗、两道山墙板及屋檐下的暖色木托。
  const gable = front + 0.02
  if (d < 14) block(wood, 0, h - 0.038, gable, w + 0.16, 0.088, 0.09)
  if (peak > 0.43) {
    if (d < 13) block(eaves, 0, h + 0.14, gable, 0.36, 0.27, 0.078)
    block(index % 3 === 0 ? 0x243450 : amber, 0, h + 0.14, gable + 0.05, 0.275, 0.19, 0.025)
    if (d < 13) block(wood, 0, h + 0.14, gable + 0.068, 0.021, 0.22, 0.019)
  }
  // 临街檐下保留雪檐托梁和深色檐影。
  if (d < 12.5) {
    for (const side of sides) {
      block(wood, side * (half - 0.04), h - 0.116, front + 0.05, 0.115, 0.18, 0.3)
      for (let i = 0; i < 7; i++) {
        const u = (side * (i + 0.6) * half) / 7
        const v = h + peak - (Math.abs(u) * peak) / half
        if (index % 4 === 0) block(amber, u, v - 0.061, front + 0.187, 0.044, 0.044, 0.04)
      }
    }
    for (let i = 0; i < stories * 5; i++) {
      const v = (i * storey) / 5
      if (i > 5)
        face(0x301f25, [
          [-half, v, front + 0.006],
          [half, v, front + 0.006],
          [half, v + 0.018, front + 0.006],
          [-half, v + 0.018, front + 0.006],
        ])
    }
  }
  const pot = half * (index % 2 ? 0.56 : -0.49)
  block(0x443744, pot, h + peak - 0.054, -0.19, 0.16, 0.82, 0.19)
  if (d < 13) block(wood, pot, h + peak + 0.305, -0.19, 0.22, 0.074, 0.24)
  block(frost, pot, h + peak + 0.363, -0.19, 0.206, 0.05, 0.235)
  function facade(width, z, primary) {
    const n = Math.max(2, Math.round(width / 0.69))
    function panel(colour, u, v, r, a, offset) {
      const l = u - r / 2,
        t = v + a / 2,
        right = u + r / 2,
        bottom = v - a / 2
      const f = z + offset
      face(colour, [
        [l, bottom, f],
        [right, bottom, f],
        [right, t, f],
        [l, t, f],
      ])
    }
    for (let f = 0; f < stories; f++) {
      const base = f * storey
      panel(wood, 0, base, width + 0.034, 0.055, 0.012)
      for (let i = 0; i < n; i++) {
        const u = width * ((i + 0.5) / n - 0.5)
        const door = primary && !f && i === Math.floor(n / 2)
        const v = base + (door ? 0.26 : 0.34),
          a = door ? 0.5 : 0.305,
          r = door ? 0.285 : 0.252
        const lit = door || random() < (primary ? 0.64 : 0.51)
        const fill = lit ? (random() > 0.5 ? 0xffc36d : 0xffe1a0) : 0x212738
        panel(0x261e2e, u, v, r + 0.08, a + 0.083, 0.017)
        const lower = lit ? 0xe77c32 : 0x172234
        panel([lower, lower, fill, fill], u, v, r, a, 0.021)
        if (primary && d < 13.9) {
          panel(wood, u, v, 0.019, a, 0.026)
          panel(wood, u, v + 0.053, r, 0.016, 0.026)
          panel(frost, u, v - a / 2 - 0.023, r + 0.08, 0.028, 0.027)
        }
        if (lit && primary) glow(u, v, z + 0.055)
      }
    }
  }
  facade(w, front, true)
  for (const k of sides) {
    origin(x, y, -d, yaw + (Math.PI * k) / 2, scale)
    facade(depth, half, false)
  }
  place()
  const balcony = index % 3 === 2 ? 0.68 : 0.93
  for (let i = 1; i < stories; i++) {
    const u = w * balcony,
      base = storey * i,
      outer = front + 0.209
    block(wood, 0, base, front + 0.115, u, 0.064, 0.27)
    if (d > 13.8) {
      face(0x563634, [
        [-u / 2, base, outer],
        [u / 2, base, outer],
        [u / 2, base + 0.207, outer],
        [-u / 2, base + 0.207, outer],
      ])
      block(frost, 0, base + 0.23, outer, u, 0.034, 0.056)
      continue
    }
    block(0x6c4034, 0, base + 0.202, outer, u, 0.054, 0.052)
    block(frost, 0, base + 0.239, outer, u, 0.031, 0.056)
    const count = Math.ceil(u / (d < 13.2 ? 0.122 : 0.185))
    for (let k = 0; k < count; k++) {
      const px = u * ((k + 0.5) / count - 0.5)
      face(k % 2 ? 0x573534 : 0x694037, [
        [px - 0.037, base, outer],
        [px + 0.037, base, outer],
        [px + 0.03, base + 0.2, outer],
        [px - 0.03, base + 0.2, outer],
      ])
      if (d < 13 && i === stories - 1 && index % 3 === 0 && k % 2 === 0)
        block(amber, px, base + 0.185, outer + 0.03, 0.034, 0.034, 0.031)
    }
    for (const side of sides)
      block(wood, (side * (u - 0.045)) / 2, base + 0.166, front + 0.086, 0.053, 0.1, 0.254)
  }
}

// 近景木廊桥横跨第一道转弯，桥墩沿道路法线落在两边雪堤外。
function footbridge({ origin, block, glow }) {
  const d = 10.23
  origin(bend(d), level(d) + 0.11, -d, -0.49)
  for (const side of sides) {
    const x = side * 0.96
    block(0x5c4b4c, x, 0.106, 0, 0.326, 1.07, 0.463)
    block(wood, x, 0.42, 0, 0.392, 0.163, 0.495)
    block(wood, x * 0.77, 0.421, 0, 0.47, 0.065, 0.392, -side * 0.51)
    for (let i = 0; i < 5; i++) {
      const u = side * (1.09 + 0.103 * i)
      block(0x493336, u, 0.19 - 0.072 * i, 0, 0.12, 0.788, 0.435)
      block(0x8098b9, u, 0.592 - 0.072 * i, 0, 0.13, 0.026, 0.436)
    }
  }
  block(0x34222b, 0, 0.566, 0, 2.23, 0.111, 0.435)
  for (const side of sides) {
    const z = 0.196 * side
    for (let i = -6; i <= 6; i++) {
      const u = i * 0.178
      block(wood, u, 0.773, z, 0.04, 0.39, 0.041)
      if (!(i % 2)) {
        block(0xffd679, u, 0.892, z + 0.027, 0.042, 0.05, 0.026)
        if (side === 1) glow(u, 0.89, z + 0.052)
      }
    }
    block(0x52342a, 0, 0.704, z, 2.197, 0.115, 0.046)
    block(0x835035, 0, 0.915, z, 2.219, 0.043, 0.057)
  }
  origin(bend(d), level(d) + 0.11, -d, Math.PI / 2 - 0.49)
  for (const side of sides) {
    block(wood, 0.142 * side, 0.994, 0, 0.328, 0.043, 2.39, -side * 0.38)
    block(0x7597c3, 0.142 * side, 1.028, 0, 0.328, 0.045, 2.396, -side * 0.38)
  }
}

// 沿两侧街巷分批放样。近处宽屋顶、远处窄开间，高低与朝向由地块独立决定。
function district(model, random) {
  const lots = []
  for (const [d, scale, min, max] of [
    [9.25, 0.64, -6, 7],
    [11.04, 0.56, -9, 8],
    [12.83, 0.51, -10, 9],
    [14.38, 0.45, -11, 10],
    [15.78, 0.4, -11, 11],
  ]) {
    for (const k of sides) {
      const side = Math.max(...[-0.78, 0, 0.78].map((delta) => k * bend(d + delta)))
      let next = side + lane(d) * 0.95 + 0.12
      while (true) {
        const a = scale * (0.91 + random() * 0.17)
        const x = k * (next + 1.52 * a)
        if (x < min || x > max) break
        const stories = 2 + Math.floor(random() * (d > 11 ? 3 : 2))
        const z = d + (random() - 0.5) * 0.155
        lots.push([x, z, a, stories, random() * 0.66 - 0.33])
        next += 3.06 * a + 0.1 + random() * 0.31
      }
    }
  }
  // 弯道两侧留出山口，低处几栋木屋遮住后排房舍的石基。
  lots.push(
    [-6.88, 9.37, 0.605, 4, 0.06],
    [-8.94, 9.78, 0.54, 3, -0.095],
    [-9.84, 11.29, 0.535, 4, 0.25],
    [-11.17, 10.45, 0.52, 3, -0.3],
    [-3.48, 7.96, 0.525, 3, 0.13],
    [-1.84, 7.75, 0.47, 2, -0.11],
    [1.52, 7.72, 0.54, 3, 0.21],
    [4.32, 7.68, 0.55, 3, -0.21],
    [-2.73, 11.08, 0.346, 2, 0.48],
    [-5.75, 8.13, 0.47, 3, 0.04],
    [-7.81, 8.56, 0.43, 4, 0.12],
    [-1.05, 14.87, 0.3, 3, -0.05]
  )
  lots.forEach((lot, i) => chalet(model, lot, i, random))
}

/**
 * 仅挂到雪峰镇步道的第一个观景台。局部 +Z 朝向相机，街道及房基不进入玩家活动范围。
 * @param {{x:number, y:number, z:number}} stop 观景台地板的世界坐标。
 * @returns {T.Group} 共用三次绘制的坡面街区、路灯光晕和雪松。
 */
export function createVillage(stop) {
  const group = new T.Group()
  group.position.set(stop.x, stop.y, stop.z)
  group.name = 'Zermatt hillside'
  const model = scenery()
  let seed = 355
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  terrace(model, random)
  district(model, random)
  footbridge(model)
  model.complete(group)
  const trees = [
    [-4.88, 8.3, 1.68],
    [-2.51, 8.22, 1.28],
    [0.79, 8.21, 1.02],
    [3.28, 8.1, 1.62],
    [5.6, 8.2, 2.3],
    [-7.97, 9.92, 2.22],
    [-6.83, 7.97, 2.01],
    [-6.39, 7.8, 1.59],
    [-4.68, 7.52, 1.34],
    [-5.28, 7.51, 1.2],
    [-6.57, 7.86, 1.67],
    [-7.29, 8.02, 1.22],
    [-5.1, 7.56, 1.16],
    [1.66, 10.31, 1.34],
    [4.42, 10.3, 2.4],
    [-5.29, 10.43, 1.7],
    [1.37, 11.99, 1.15],
    [-9.44, 9.22, 1.56],
    [-9.91, 8.74, 1.67],
    [-10.04, 9.6, 2.1],
    [8.21, 9.26, 1.6],
    [-10.51, 10.31, 1.77],
    [-3.71, 10.32, 1.13],
    [-1.52, 13.61, 1.08],
  ]
  const forest = new T.InstancedMesh(
    spruce(T, 465, 1),
    new T.MeshLambertMaterial({ vertexColors: true }),
    trees.length
  )
  const pose = new T.Object3D()
  trees.forEach(([x, d, h], i) => {
    pose.position.set(x, rise(x, d) - 0.21, -d)
    pose.rotation.y = random() * Math.PI * 2
    pose.scale.setScalar(h)
    pose.updateMatrix()
    forest.setMatrixAt(i, pose.matrix)
  })
  group.add(forest)
  return group
}
