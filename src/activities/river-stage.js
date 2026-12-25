/** @file 七桥护灯的河谷布景。按河段合批雪岸、木屋与桥身，流速和桥洞位置取自同一局的河道数据。 */

import * as T from 'three'
import { spruce } from '../world/spruce.js'

const tau = Math.PI * 2
const snow = 0xf2f5ff
const wood = 0x522e30
const gold = 0xffb04c
const sides = [-1, 1]

/**
 * 绘制一条随中心线转弯的带状网格。里程沿游戏的 +z 增长，在 Three.js 中对应 -z。
 * @param {object} course 本局河道，宽度和坐标均采用米。
 * @param {number} side 水面为 0，河岸为 -1 或 1。
 * @returns {import('three').BufferGeometry} 水面或河岸带状网格。
 */
function ribbon(course, side) {
  const positions = [],
    uv = [],
    triangles = [],
    colors = []
  const c = new T.Color()
  for (let z = -24; z <= course.length + 150; z += 1) {
    const center = course.center(z),
      half = course.half(z)
    const strip = side
      ? [
          [0, -0.42, 0x24243b],
          [0.1, 0.58, 0x8390a5],
          [0.5, 0.81, 0xf2f5ff],
          [2, 0.84, 0xc4d6ec],
          [4, 0.84, 0xe5edf7],
          [16, 0.84, 0xaebdd8],
          [27, 5, 0xcbd5e9],
          [80, 24, 0x8b9bc5],
        ]
      : [
          [-1, 0],
          [1, 0],
        ]
    for (let i = 0; i < strip.length; i++) {
      const [offset, y, tint] = strip[i]
      const x = side ? side * (half + offset) : offset * half
      const k = positions.length / 3,
        n = strip.length
      positions.push(center + x, y, -z)
      uv.push(i, z / 23)
      if (side) colors.push(...c.setHex(tint).toArray())
      if (i && k >= n) {
        if (side < 0) triangles.push(k - n - 1, k, k - n, k - n - 1, k - 1, k)
        else triangles.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (side) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(triangles)
  return geometry
}

function waterway(scene, course, kit, rand, level) {
  const { paint, use } = kit
  const ice = use(
    new T.MeshBasicMaterial({ vertexColors: true, color: [0xfff6f4, 0xdfeafd, 0x899cce][level] })
  )
  const banks = sides.map((side) => use(ribbon(course, side)))
  for (const bank of banks) scene.add(new T.Mesh(bank, ice))
  const water = paint(768, 768, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, w, 0)
    for (const [v, color] of [
      [0, '#102539'],
      [0.09, '#154058'],
      [0.34, '#246481'],
      [0.51, '#347f93'],
      [0.75, '#255678'],
      [0.93, '#1a435f'],
      [1, '#082239'],
    ])
      gradient.addColorStop(v, color)
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 4400; i++) {
      const x = rand() * w,
        y = rand() * h
      c.fillStyle = rand() < 0.42 ? '#cde8ec' : '#071631'
      c.globalAlpha = 0.02 + rand() * 0.07
      c.fillRect(x, y, 2 + rand() * 30, 1 + rand() * 2.2)
    }
    // 每隔 11.5 米设一盏河灯，岸灯与倒影共用相同的间距与起点。
    for (const fraction of [0.25, 0.75])
      for (const s of sides) {
        c.globalAlpha = 1
        const x = s > 0 ? w : 0
        const shadow = c.createRadialGradient(x, h * fraction, 5, x, h * fraction, 192)
        shadow.addColorStop(0, '#ffae45dc')
        shadow.addColorStop(0.47, '#ff83634c')
        shadow.addColorStop(1, '#fc6a5e00')
        c.fillStyle = shadow
        c.fillRect(0, 0, w, h)
        for (let i = 0; i < 210; i++) {
          const t = rand()
          c.globalAlpha = (1 - t) * rand() * 0.87
          c.fillStyle = i % 3 ? '#ffb447' : '#fff4bc'
          c.fillRect(
            x - s * t * 236,
            (fraction + (rand() - 0.5) * (0.064 + t * 0.18)) * h,
            (rand() * 18 + 3) * s,
            1 + rand() * 4
          )
        }
      }
  })
  water.wrapT = T.RepeatWrapping
  const stream = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#cffaff'
    for (let i = 0; i < 850; i++) {
      c.globalAlpha = rand() * 0.45
      c.fillRect(rand() * w, rand() * h, rand() * 7 + 0.5, rand() * 1.3 + 0.6)
    }
  })
  stream.wrapT = T.RepeatWrapping
  const geo = use(ribbon(course, 0))
  const river = new T.Mesh(
    geo,
    use(new T.MeshBasicMaterial({ map: water, color: [0xffecf6, 0xffffff, 0x98b1dc][level] }))
  )
  const ripples = new T.Mesh(
    geo,
    use(new T.MeshBasicMaterial({ map: stream, opacity: 0.65, transparent: true, depthWrite: false }))
  )
  ripples.position.y = 0.009
  ripples.renderOrder = -1
  scene.add(river, ripples)
  return (z, t) => {
    // 只提交视野内约 180 米的条带。顶点从 -24 米起，水面每米一个四边形，岸边每米七个。
    const start = Math.floor(z)
    geo.setDrawRange(start * 6, 180 * 6)
    for (const bank of banks) bank.setDrawRange(start * 42, 180 * 42)
    stream.offset.y = -t * 0.128
  }
}

function lanternPost(put, x, y, z) {
  put('box', 0x202337, x, y + 0.93, z, 0.12, 1.86, 0.12)
  put('box', 0x343443, x, y + 0.19, z, 0.3, 0.38, 0.3)
  put('light', 0xffdd86, x, y + 2, z, 0.32, 0.47, 0.32)
  put('pine', 0x4c3044, x, y + 2.34, z, 0.32, 0.32, 0.32)
  put('pine', snow, x, y + 2.4, z, 0.28, 0.29, 0.28)
  put('glow', 0xcc6e25, x, y + 2, z + 0.12, 2.64, 2.64, 1, -0.49)
  put('pool', 0xb06724, x, y + 0.03, z, 5, 1, 4)
}

// 沿用小镇的覆雪枝梢。河岸和背坡各用一个实例批次，只有临河的树需要近景枝叶和灯串。
function hillside(kit) {
  const models = [1, 2].map((detail) => kit.use(spruce(T, 2872, detail)))
  const leaves = kit.use(new T.MeshLambertMaterial({ vertexColors: true }))
  const tree = new T.Object3D()
  return (put, group) => {
    // 每批 8 个地块。每个地块最多布置 4 棵背坡树与 3 棵临河树。
    const groves = models.map((geo, i) => new T.InstancedMesh(geo, leaves, i ? 24 : 32))
    for (const grove of groves) grove.count = 0
    group.add(...groves)
    return (x, z, h, yaw, near = false, lit = false) => {
      const grove = groves[Number(near)]
      tree.position.set(x, 0.835, z)
      tree.rotation.y = yaw
      tree.scale.set(h * 1.19, h, h * 1.19)
      tree.updateMatrix()
      grove.setMatrixAt(grove.count++, tree.matrix)
      put('shade', 0x1d2e54, x, 0.875, z, h * 0.94, 1, h * 0.8)
      if (!lit) return
      for (let i = 0; i < 30; i++) {
        const t = i / 30
        const a = yaw + t * tau * 3.6
        const r = h * 0.235 * (1 - t * 0.78)
        const xx = x + Math.cos(a) * r,
          zz = z + Math.sin(a) * r,
          yy = 0.84 + h * (0.16 + t * 0.66)
        put('gem', i % 5 ? 0xffdd85 : 0xff6452, xx, yy, zz, 0.078, 0.097, 0.078)
        if (i % 3 === 1) put('glow', 0xc66d2a, xx, yy, zz, 0.68, 0.68, 1, -0.65)
      }
      put('gem', 0xffda6e, x, 0.89 + h, z, 0.174, 0.334, 0.174)
    }
  }
}

function chalet(put, x, z, side, rand) {
  const w = 5.1 + rand() * 2.2,
    h = 3.9 + rand() * 3.8,
    d = 6 + rand() * 2
  const hue = [0x9d5644, 0x8d5142, 0xffd198, 0xb86132, 0x904d43, 0xd69a68][Math.floor(rand() * 6)]
  const edge = x - side * w * 0.5
  put('shade', 0x0b1e42, x, 0.88, z, w * 2, 1, d * 2)
  put('box', 0xa08a83, x, 1.25, z, w + 0.19, 1.1, d + 0.25)
  put('box', hue, x, 1 + h * 0.5, z, w, h, d)
  put('box', wood, x, h + 0.92, z, w + 0.19, 0.46, d + 0.14)
  const pitch = 0.67,
    run = w * 0.5 + 0.58
  put('box', wood, x, h + 0.87 + run * 0.38, z + d * 0.5 + 0.07, 0.17, run * 0.79, 0.15)
  put('box', wood, x, h + 0.87, z + d * 0.5 + 0.065, w, 0.23, 0.14)
  put('light', gold, x, h + 1.51, z + d * 0.5 + 0.164, 0.53, 0.54, 0.07, 0, 0, 0.785)
  put('glow', 0xa95d15, x, h + 1.51, z + d * 0.5 + 0.29, 2, 2, 1, -0.55)
  for (const s of sides) {
    const xx = x + s * run * 0.5,
      yy = h + 0.86 + Math.tan(pitch) * run * 0.5
    put('box', wood, xx, yy, z, run / Math.cos(pitch) + 0.18, 0.33, d + 0.97, 0, 0, -s * pitch)
    put('box', snow, xx, yy + 0.24, z, run / Math.cos(pitch) + 0.13, 0.32, d + 0.93, 0, 0, -s * pitch)
    for (let i = 0; i < 7; i++) {
      const dx = ((i + 0.5) * run) / 7,
        dy = (run - dx) * Math.tan(pitch)
      put('box', hue, x + s * dx, h + 0.82 + dy * 0.5, z, run / 7 + 0.01, dy + 0.1, d)
      put('light', i % 2 ? gold : 0xffefb9, x + s * dx, h + 0.76 + dy, z + d * 0.5 + 0.54, 0.09, 0.115, 0.09)
    }
    put('box', wood, edge - side * 0.072, 1 + h * 0.5, z + s * (d * 0.5 - 0.12), 0.22, h, 0.2)
  }
  put('box', 0xa76758, x + w * 0.18, h + 2, z - 1, 0.68, 4, 0.8)
  put('box', snow, x + w * 0.18, h + 4, z - 1, 0.85, 0.21, 0.96)
  const floors = h > 5.7 ? 3 : 2
  for (let i = 0; i < floors; i++) {
    const yy = 1 + ((i + 0.5) * h) / floors
    put('box', wood, edge - side * 0.062, yy - 0.91, z, 0.25, 0.2, d)
    for (let j = -1; j <= 1; j++) {
      const zz = z + j * d * 0.301
      put('box', wood, edge - side * 0.078, yy, zz, 0.14, 1.42, 1.34)
      put(
        'light',
        rand() < 0.82 ? (rand() < 0.45 ? 0xffd07a : 0xffeaac) : 0x304965,
        edge - side * 0.168,
        yy,
        zz,
        0.044,
        1.18,
        1.1
      )
      put('box', wood, edge - side * 0.21, yy, zz, 0.047, 1.18, 0.073)
      put('box', wood, edge - side * 0.21, yy + 0.12, zz, 0.047, 0.076, 1.16)
      put('box', snow, edge - side * 0.19, yy - 0.7, zz, 0.32, 0.09, 1.42)
      put('light', 0xffc677, x + j * w * 0.295, yy, z + d / 2 + 0.044, 0.92, 1.22, 0.078)
      put('box', wood, x + j * w * 0.295, yy, z + d / 2 + 0.107, 0.08, 1.29, 0.067)
      put('box', wood, x + j * w * 0.295, yy + 0.11, z + d / 2 + 0.107, 0.95, 0.081, 0.067)
    }
    if (i === 1) {
      put('box', wood, edge - side * 0.48, yy - 0.85, z, 1, 0.23, d * 0.92)
      put('box', wood, edge - side * 0.92, yy - 0.14, z, 0.135, 0.14, d * 0.92)
      for (let j = 0; j < 18; j++) {
        const t = j / 17
        const xg = edge - side * 1.08,
          yg = yy - 0.14 - 0.32 * Math.sin(t * Math.PI * 2) ** 2,
          zg = z + (t - 0.5) * d * 0.89
        put('box', 0x204231, xg, yg, zg, 0.15, 0.16, d * 0.065, 0, 0, 0.1)
        put('gem', j % 3 ? 0xffdf92 : 0xff523f, xg - side * 0.1, yg - 0.062, zg, 0.064, 0.081, 0.064)
      }
      for (let j = -8; j <= 8; j++)
        put('box', wood, edge - side * 0.94, yy - 0.51, z + j * d * 0.053, 0.076, 0.76, 0.082)
    }
  }
}

// 拱圈在两侧桥墩间逐节铺设。临近时只淡出上部，保留碰撞位置和通行宽度。
function stoneBridge(kit, bridge, index, course) {
  const { z, gates } = bridge
  const base = kit.batch(),
    top = kit.batch()
  const cap = [0x913542, 0x6e342f, 0x98492c, 0x5e4a61, 0x20594f, 0xbd4537, 0x555577][index]
  const center = course.center(z),
    half = course.half(z)
  const gaps = [
    [center - half - 1, gates[0].x - gates[0].half],
    [gates[0].x + gates[0].half, gates[1].x - gates[1].half],
    [gates[1].x + gates[1].half, center + half + 1],
  ]
  const high = 4.24 + (index % 3) * 0.49
  for (const [a, b] of gaps) {
    const x = (a + b) / 2,
      w = b - a
    base.put('box', 0x665464, x, 0.59, -z, w, 1.2, 1.85)
    base.put('box', snow, x, 1.2, -z, w + 0.03, 0.13, 1.93)
    base.put('light', 0xff7342, x, 0.66, -z + 0.956, w * 0.74, 0.14, 0.05)
    top.put('box', 0x946e69, x, (high + 1.22) / 2, -z, w, high - 1.22, 1.8)
    top.put('box', wood, x, high + 0.5, -z, w * 0.81, 1, 2.34)
    top.put('box', snow, x, high + 1.03, -z, w * 0.87, 0.11, 2.44)
    lanternPost(top.put, x, high + 1.1, -z)
  }
  for (const gate of gates) {
    const color = gate.risky ? 0xffb524 : 0x57e9de
    const { x, half: r } = gate
    const sections = 19
    for (let j = 0; j < sections; j++) {
      const k = (j + 0.5) / sections
      const dx = r * (k * 2 - 1),
        y = Math.sqrt(1 - (dx / r) ** 2)
      const height = 1.49 + 1.86 * y
      const rot = Math.atan2(-1.86 * dx, r * r * y)
      const span = (2 * r) / sections
      top.put(
        'box',
        j % 2 ? 0xaf8780 : 0x967979,
        x + dx,
        (high + height) / 2,
        -z,
        span + 0.001,
        high - height,
        1.85
      )
      top.put(
        'box',
        j % 2 ? 0xf5d29d : 0xd6a387,
        x + dx,
        height,
        -z + 0.956,
        span / Math.cos(rot) + 0.021,
        0.32,
        0.16,
        0,
        0,
        rot
      )
      top.put('box', cap, x + dx, high + 0.45, -z + 0.88, 0.116, 0.9, 0.13)
      top.put('gem', color, x + dx, height - 0.15, -z + 1.03, 0.112, 0.19, 0.11)
      if (j % 2 === 0)
        top.put(
          'light',
          0xffe482,
          x + dx,
          high + 0.56 - 0.24 * Math.sin(k * Math.PI * 2) ** 2,
          -z + 1,
          0.12,
          0.12,
          0.12
        )
    }
    top.put('box', cap, x, high + 0.89, -z + 0.88, 2 * r, 0.16, 0.23)
    top.put('box', snow, x, high + 0.99, -z + 0.88, 2 * r, 0.14, 0.28)
    top.put('box', cap, x, high - 0.18, -z, 2 * r + 0.1, 0.44, 2.36)
    top.put('box', snow, x, high + 0.04, -z, 2 * r + 0.1, 0.13, 2.39)
    for (const s of sides) {
      base.put('light', color, x + s * (r + 0.05), 0.84, -z + 1, 0.16, 1.37, 0.16)
      base.put('pool', color, x + s * (r - 0.2), 0.067, -z + 1.67, 1.42, 1, 3.02)
    }
    base.put('shade', 0x0d1e39, x, 0.016, -z, r * 3.2, 1, 5.5)
    base.put('pool', color, x, 0.061, -z + 2.25, r * 2, 1, 6)
  }
  const fixed = base.finish(),
    arch = top.finish()
  return (distance) => {
    fixed.visible = distance > -26 && distance < 116
    if (distance > 116 || distance < -24) arch.visible = false
    else if (distance < 12) top.fade(Math.max(0.02, (distance - 4) / 8))
    else top.fade(1)
  }
}

/**
 * 创建河面、两岸街巷和桥梁，按玩家里程剔除当前视野外的批次。
 * @param {import('three').Scene} scene 当前护灯场景。
 * @param {object} kit 本局使用的实例批次与贴图工厂。
 * @param {object} course 含桥梁、中心线与边界的河道布局。
 * @param {number} [level=0] 对应晚霞、风雪和极夜的难度编号。
 * @returns {function(number,number):void} 使用船的里程与经过秒数更新河谷。
 */
export function riverStage(scene, kit, course, level = 0) {
  let seed = 7241
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const water = waterway(scene, course, kit, rand, level)
  const forest = hillside(kit)
  const blocks = []
  const bridges = course.bridges.map((bridge, i) => stoneBridge(kit, bridge, i, course))
  for (let pos = -46; pos < course.length + 117; pos += 46) {
    const chunk = new T.Group()
    scene.add(chunk)
    const { put, finish } = kit.batch(chunk)
    const plant = forest(put, chunk)
    for (const side of sides) {
      function bank(z, d = 0) {
        return course.center(z) + side * (course.half(z) + d)
      }
      for (let j = 0; j < 46; j++) {
        const z = pos + j
        const x = bank(z, 0.36)
        put('rock', 0x4e4b5b, x, 0.24, -z, 0.62, 0.38 + rand() * 0.37, 0.85, 0.17, rand(), 0.05)
        put('rock', snow, x, 0.63, -z, 0.56, 0.28, 0.92, 0, rand())
      }
      for (let i = 0; i < 4; i++) {
        const z = pos + i * 11.5 + 5.75
        if (!course.bridges.some((b) => Math.abs(b.z - z) < 3.2)) lanternPost(put, bank(z, 1), 0.86, -z)
        const cluster = Math.floor(z / 120)
        if (rand() < (cluster === 1 || cluster === 4 ? 0.23 : 0.74))
          chalet(put, bank(z, 7.6 + rand() * 3), -z, side, rand)
        else
          for (let j = 0; j < 3; j++) {
            const shift = z + j * 3 - 3
            plant(bank(shift, 3.5 + rand() * 4), -shift, 4 + rand() * 5, rand() * tau, true, j === 1)
          }
        for (let j = 0; j < 4; j++) {
          const shift = z + rand() * 10 - 5
          plant(bank(shift, 13 + rand() * 5), -shift, 6 + rand() * 6, rand() * tau)
        }
      }
    }
    finish()
    blocks.push({ pos, group: chunk })
  }
  return (z, time) => {
    water(z, time)
    for (const block of blocks) block.group.visible = block.pos + 46 > z - 15 && block.pos < z + 108
    for (const [i, bridge] of course.bridges.entries()) bridges[i](bridge.z - z)
  }
}
