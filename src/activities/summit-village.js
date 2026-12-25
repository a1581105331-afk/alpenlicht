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
  function origin(x, y, z, yaw = 0) {
    dx = x
    dy = y
    dz = z
    c = Math.cos(yaw)
    s = Math.sin(yaw)
  }
  function position(x, y, z) {
    return [dx + c * x + s * z, dy + y, dz + c * z - s * x]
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
          size: 2.1,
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
const level = (d) => -1.51 - d * 0.153
const bend = (d) => -1.74 + 1.41 * Math.cos((d - 9) * 0.94)
const rise = (x, d) => level(d) + Math.min(1, Math.max(0, Math.abs(x - bend(d)) - 1) * 0.08)

function terrace({ face, block, glow }, random) {
  // 北沿止于原有铁路的南边。西南角缩回山体，为第二机位的齿轨列车留出空间。
  let last
  for (let i = 0; i <= 48; i++) {
    const x = -15.6 + i * 0.66
    const shoulder = Math.max(0, Math.min(1, (x + 15.6) / 3, (16.08 - x) / 3))
    const row = []
    const edge = Math.min(11.4, 7.75 + Math.max(0, -4.1 - x) * 0.395 + Math.max(0, -8.5 - x) * 1.38)
    for (const [j, d] of [17.95, 17.58, 17.2, 16.67, 16.18, 15, 13, 11.7, edge, edge - 0.55].entries()) {
      const rock = j < 3 || j === 9
      const relief = [-40, -23, -10, -1.6, 0, 0, 0, 0, 0, -40][j]
      const y = -40 + shoulder * Math.max(0, 40 + rise(x, d) + relief + random() * (rock ? 1.4 : 0.06))
      const point = [x, y, -d]
      if (i && j)
        face(
          rock || j === 3 ? 0x44516b : 0x7999c3,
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
    0x596b87, 0x8294ba, 0xe3b48a, 0xffc26c, 0xcb783a, 0x9d5b34, 0xb67848, 0xdc9d5b, 0xd59053, 0xb97846,
    0x935837, 0xbc793d, 0xffc279, 0xf1be88, 0x89a0c5, 0x596b87,
  ]
  for (let i = 0; i <= 64; i++) {
    const d = 7.85 + i * 0.13
    const x = bend(d),
      y = level(d) + 0.122
    // 雪堤边缘压入坡面，沿步道回看时也不会露出路面下的缝隙。
    const row = cuts.map((r) => [
      x + r,
      y + (Math.abs(r) > 1 ? -0.32 : Math.max(0, Math.abs(r) - 0.59) * 0.21),
      -d,
    ])
    if (!i || i === 64) {
      for (let j = 1; j < row.length; j++) {
        const a = row[j - 1],
          b = row[j]
        face(0x687fa3, [a, b, [b[0], y - 0.36, -d], [a[0], y - 0.36, -d]])
      }
    }
    for (let j = 1; i && j < row.length; j++) {
      const a = snow[j - 1],
        b = snow[j]
      face(
        [a, b, b, a],
        [last[j - 1], last[j], row[j], row[j - 1]],
        0.83 + 0.18 * Math.cos(((i - 4) * Math.PI) / 6)
      )
    }
    if (i % 12 === 4) {
      const u = x + (i % 24 === 4 ? 0.76 : -0.76)
      block(eaves, u, y + 0.35, -d, 0.042, 0.74, 0.042)
      block(0xffe6a6, u, y + 0.77, -d, 0.112, 0.18, 0.112)
      block(eaves, u, y + 0.88, -d, 0.16, 0.046, 0.16)
      block(frost, u, y + 0.911, -d, 0.13, 0.03, 0.13)
      glow(u, y + 0.78, -d + 0.064)
      glow(u, y + 0.062, -d)
    }
    last = row
  }
}

// 宽山墙和侧墙共用窗格。每层分别布置暗窗与亮窗，避免整幢房子均匀发光。
function chalet(model, lot, index, random) {
  const [x, d, w, depth, stories, yaw] = lot
  const { origin, face, block, glow } = model
  const y = rise(x, d) + 0.08,
    half = w / 2,
    front = depth / 2,
    storey = 0.58 + random() * 0.096,
    h = stories * storey,
    peak = w * (0.17 + random() * 0.09)
  const plaster = [0x989099, 0x8c7980, 0x927675, 0x737485][index % 4]
  const walls = [0x55333a, 0x352737, 0x714334, 0x614043, 0x392936][index % 5]
  const place = () => origin(x, y, -d, yaw)
  place()
  block(plaster, 0, storey / 2 - 0.39, 0, w, storey + 0.78, depth)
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
      k < 0 ? 0x92aed4 : 0x7295c1,
      (k * span) / 2,
      ridge + 0.079,
      0,
      length + 0.023,
      0.096,
      depth + 0.457,
      angle
    )
  }
  const pot = half * (index % 2 ? 0.56 : -0.49)
  block(0x553c46, pot, h + peak, -0.19, 0.16, 0.63, 0.19)
  block(wood, pot, h + peak + 0.305, -0.19, 0.22, 0.074, 0.24)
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
        const lit = door || random() < (primary ? 0.5 : 0.38)
        const fill = lit ? (random() > 0.5 ? 0xffc36d : 0xffe1a0) : 0x212738
        panel(0x261e2e, u, v, r + 0.08, a + 0.083, 0.017)
        const lower = lit ? 0xe77c32 : 0x172234
        panel([lower, lower, fill, fill], u, v, r, a, 0.021)
        if (primary) {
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
    origin(x, y, -d, yaw + (Math.PI * k) / 2)
    facade(depth, half, false)
  }
  place()
  const balcony = index % 3 === 2 ? 0.68 : 0.93
  for (let i = 1; i < stories; i++) {
    const u = w * balcony,
      base = storey * i,
      outer = front + 0.209
    block(wood, 0, base, front + 0.115, u, 0.064, 0.27)
    block(0x6c4034, 0, base + 0.202, outer, u, 0.054, 0.052)
    block(frost, 0, base + 0.239, outer, u, 0.031, 0.056)
    const count = Math.ceil(u / 0.122)
    for (let k = 0; k < count; k++) {
      const px = u * ((k + 0.5) / count - 0.5)
      face(k % 2 ? 0x573534 : 0x694037, [
        [px - 0.037, base, outer],
        [px + 0.037, base, outer],
        [px + 0.03, base + 0.2, outer],
        [px - 0.03, base + 0.2, outer],
      ])
      if (i === stories - 1 && index % 3 === 0 && k % 2 === 0)
        block(amber, px, base + 0.185, outer + 0.03, 0.034, 0.034, 0.031)
    }
    for (const side of sides)
      block(wood, (side * (u - 0.045)) / 2, base + 0.166, front + 0.086, 0.053, 0.1, 0.254)
  }
}

// 由近及远手排地块。数字依次为平台相对横距、北向纵深、开间、进深、层数、朝向。
const lots = [
  [-5, 9.83, 2.57, 1.71, 3, 0.13],
  [-7.35, 10.48, 1.65, 1.45, 2, -0.08],
  [2.07, 9.56, 2.39, 1.64, 2, -0.29],
  [5.44, 9.91, 2.75, 1.79, 3, 0.11],
  [8.55, 9.64, 2.06, 1.65, 2, -0.33],
  [-10.08, 12.97, 2.43, 1.39, 3, 0.04],
  [-6.29, 12.73, 2.58, 1.85, 2, 0.29],
  [-0.32, 12.61, 2.38, 1.9, 3, -0.2],
  [2.92, 12.8, 2.17, 1.78, 2, 0.04],
  [6.04, 12.54, 2.38, 1.84, 4, -0.22],
  [9.46, 12.46, 2.65, 1.68, 3, 0.28],
  [-10.71, 15.23, 1.86, 1.26, 2, -0.27],
  [-8.17, 15.26, 1.79, 1.45, 4, 0.14],
  [-5.2, 15.24, 2.25, 1.43, 3, -0.08],
  [1.68, 15.45, 2.34, 1.4, 4, 0.07],
  [4.73, 15.27, 2.25, 1.46, 2, -0.09],
  [7.43, 15.38, 2.12, 1.26, 3, 0.12],
  [10.84, 15.27, 2.67, 1.35, 2, -0.12],
]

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
  lots.forEach((lot, i) => chalet(model, lot, i, random))
  model.complete(group)
  const trees = [
    [-3.42, 8.56, 2.15],
    [-4.96, 11.64, 1.48],
    [0.27, 10.98, 1.53],
    [4.28, 11.4, 1.71],
    [8.25, 13.93, 1.57],
    [-8.48, 13.28, 2.36],
    [11.56, 10.5, 3.03],
    [-11.78, 13.62, 3.22],
  ]
  const forest = new T.InstancedMesh(
    spruce(T, 465, 1),
    new T.MeshLambertMaterial({ vertexColors: true }),
    trees.length
  )
  const pose = new T.Object3D()
  trees.forEach(([x, d, h], i) => {
    pose.position.set(x, rise(x, d) - 0.12, -d)
    pose.rotation.y = random() * Math.PI * 2
    pose.scale.setScalar(h)
    pose.updateMatrix()
    forest.setMatrixAt(i, pose.matrix)
  })
  group.add(forest)
  return group
}
