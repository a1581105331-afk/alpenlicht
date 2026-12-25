/** @file 沿实测步行轨迹生成雪脊、木桁架、观景平台与山道标记。所有坐标使用小镇世界坐标。 */
import * as T from 'three'
import { stationDrop } from './summit-route.js'
import { groundHeight } from '../world/terrain.js'
import { spruce } from '../world/spruce.js'

const sides = [-1, 1],
  tau = 2 * Math.PI,
  frost = 0xe8f2ff,
  oak = 0x9c603e,
  timber = 0x593534,
  iron = 0x303142,
  brass = 0xe8a54d
const mix = T.MathUtils.lerp
function ease(t) {
  const x = T.MathUtils.clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// 顶点色烘焙雪路压痕、松影和提灯的暖光。面片合批，避免按木板、岩石或脚印各发一次绘制指令。
function surface() {
  const positions = [],
    colors = [],
    indices = [],
    dye = new T.Color()
  function vertex(p, color, value = 1) {
    dye.set(color).multiplyScalar(value)
    positions.push(p.x, p.y, p.z)
    colors.push(dye.r, dye.g, dye.b)
    return positions.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  function mesh(material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    if (!material.isMeshBasicMaterial) geo.computeVertexNormals()
    return new T.Mesh(geo, material)
  }
  return { vertex, quad, indices, mesh }
}

// 镜头可从桥下看上来。桥梁、横担、栏杆和提灯边框均以实心木方实例绘制。
function joinery() {
  const blocks = [],
    axis = new T.Vector3(0, 1, 0),
    pose = new T.Object3D()
  function save(color, w, h, depth) {
    pose.scale.set(w, h, depth)
    pose.updateMatrix()
    blocks.push([pose.matrix.clone(), color])
  }
  function block(color, p, w, h, depth, yaw = 0) {
    pose.position.copy(p)
    pose.rotation.set(0, yaw, 0)
    save(color, w, h, depth)
  }
  function beam(color, a, b, size) {
    const dir = new T.Vector3().subVectors(b, a)
    const length = dir.length()
    if (length < 0.001) return
    pose.position.lerpVectors(a, b, 0.5)
    pose.quaternion.setFromUnitVectors(axis, dir.normalize())
    save(color, size, length + 0.01, size)
  }
  function mesh() {
    const batch = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), blocks.length)
    const dye = new T.Color()
    blocks.forEach(([matrix, color], i) => {
      batch.setMatrixAt(i, matrix)
      batch.setColorAt(i, dye.set(color))
    })
    return batch
  }
  return { block, beam, mesh }
}

// 侧向量按相邻两段平均，连续跨过发卡弯。终点横梁与取景平面平行，镜头正前方不伸出木板。
function crossSections(samples, stops) {
  const end = samples.at(-1).d
  return samples.map((p, i) => {
    const a = samples[i - 1] || p,
      b = samples[i + 1] || p
    const dx = b.x - a.x,
      dz = b.z - a.z,
      yaw = Math.atan2(-dx, -dz) * ease((end - p.d) / 3)
    const gap = Math.min(...stops.map((s) => Math.abs(s.d - p.d)))
    return { ...p, yaw, gap, width: 1.72 + 1.08 * ease((4.2 - gap) / 2.7) }
  })
}

// u 向步行者右侧，v 向前，h 相对脚底。沿坡面划分横截面时直接对两端顶点插值。
function point(p, u, h = 0, v = 0) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  return new T.Vector3(p.x + c * u - s * v, p.y + h, p.z - s * u - c * v)
}

function nearest(track, x, z) {
  let min = Infinity,
    closest
  for (const p of track) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < min) {
      closest = p
      min = d
    }
  }
  return { closest, distance: Math.sqrt(min) }
}

// 用不规则棱面叠出花岗岩和顶部偏向背风侧的覆雪，底圈埋入山体。
function outcrop(land, x, y, z, size, rand) {
  const height = size * (0.64 + rand() * 0.67)
  let last
  for (const [level, scale, color] of [
    [-1.4, 1, 0x42455c],
    [0.46, 0.93, 0x78819c],
    [0.74, 0.69, 0x929fbc],
    [0.8, 0.69, 0xc5d8ec],
    [1, 0.45, frost],
  ]) {
    const ring = []
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7,
        r = scale * size * (0.78 + rand() * 0.25)
      ring.push(
        land.vertex(
          {
            x: x + r * Math.sin(a) + level * size * 0.16,
            y: y + height * (level + rand() * 0.09),
            z: z + r * Math.cos(a) * 0.76,
          },
          color,
          0.81 + rand() * 0.26
        )
      )
    }
    if (last)
      for (let i = 0; i < 7; i++) {
        const j = (i + 1) % 7
        land.quad(last[i], last[j], ring[j], ring[i])
      }
    last = ring
  }
  for (let i = 1; i < 6; i++) land.indices.push(last[0], last[i], last[i + 1])
}

// 山坡只从铁路以南开始。用同一网格插值得到树根和石头的落点，避免在陡坡上漂浮。
function mountains(group, track, stops, town, rand) {
  const land = surface(),
    step = 1.5,
    cols = 106,
    rows = 46,
    left = -69,
    back = 65,
    heights = []
  const trees = [[], []]
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = left + step * i,
        z = back + step * j,
        ground = groundHeight(x, z, town) - 0.25
      const { closest: p, distance } = nearest(track, x, z)
      const relief = 2.6 * Math.sin(x * 0.22 + town) + 2 * Math.cos(z * 0.4 + x * 0.12) + rand() * 1.6
      const rise = Math.max(0, distance - 2)
      const apron = 8 + ease(rise / 10) * (6 + relief)
      const outer = ease(Math.min(i, cols - i, rows - j) / 9) * ease((z - back) / apron)
      const upland = ease((z - 93) / 10) * ease((z - p.z) / 5)
      const flank = mix(-1.16 * rise, 0.44 * Math.min(16, rise) - Math.max(0, rise - 16), upland)
      const ridge = p.y - 0.42 + flank + relief * ease(rise / 7)
      // 木桥东侧留出索道和上站平台，山坡不高于桥底。
      const approach = 1 - 0.28 * ease((x - 52) / 12)
      const y = mix(ground, Math.max(ground, ridge), outer * approach)
      heights.push(y)
      const ice = j > 0 && y - heights[heights.length - cols - 2] > step * 1.55
      const id = land.vertex({ x, y, z }, ice ? 0x8392ac : frost, 0.82 + rand() * 0.19)
      if (i && j) land.quad(id - cols - 2, id - 1, id, id - cols - 1)
    }
  }
  function height(x, z) {
    const u = (x - left) / step,
      v = (z - back) / step
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + (cols + 1) * j
    const a = u - i,
      b = v - j
    const y0 = heights[k],
      y1 = heights[k + cols + 2]
    return (
      (1 - Math.max(a, b)) * y0 + Math.min(a, b) * y1 + Math.abs(a - b) * heights[k + (a > b ? 1 : cols + 1)]
    )
  }
  // 按每个拍摄点各自的视野保留山峰轮廓。近松保留覆雪枝条，远林共享低面数树冠。
  const occupied = []
  for (let i = 0; i < 180; i++) {
    const near = i < 65
    const p = track[Math.floor(rand() * track.length)]
    const { x, z } = near
      ? point(p, (rand() > 0.5 ? -1 : 1) * (3.25 + rand() * 5))
      : { x: -46 + rand() * 105, z: 72 + rand() * 46 }
    if (x > 61 || z < 68 || z > 125 || x < left + 3 || x > 85) continue
    const rock = rand() < 0.37
    const size = rock ? 0.38 + rand() * 1.4 : near ? 2.1 + rand() * 4.7 : 4.3 + rand() * 6.9
    const radius = rock ? size * 1.2 : size * 0.24
    if (occupied.some((o) => Math.hypot(x - o.x, z - o.z) < (radius + o.radius) * 0.94)) continue
    const { closest, distance } = nearest(track, x, z)
    if (distance < closest.width + radius + 0.75) continue
    const y = height(x, z)
    if (inFrame(stops, { x, y: y + size * 1.24, z }, radius + 1.2)) continue
    if (rock) outcrop(land, x, y - 0.18 * size, z, size, rand)
    else {
      const row = distance < 9 && trees[1].length < 13 ? 1 : 0
      if (!row && trees[0].length >= 38) continue
      trees[row].push({ x, z, y: y - 0.28, size, yaw: tau * rand() })
    }
    occupied.push({ x, z, radius })
  }
  group.add(land.mesh(new T.MeshLambertMaterial({ vertexColors: true })))
  const leaves = new T.MeshLambertMaterial({ vertexColors: true })
  trees.forEach((line, i) => {
    if (!line.length) return
    const batch = new T.InstancedMesh(spruce(T, 720 + town * 3 + i, i + 1), leaves, line.length)
    const tree = new T.Object3D()
    line.forEach(({ x, y, z, size, yaw }, k) => {
      tree.position.set(x, y, z)
      tree.rotation.y = yaw
      tree.scale.setScalar(size)
      tree.updateMatrix()
      batch.setMatrixAt(k, tree.matrix)
    })
    group.add(batch)
  })
}

// 轴向和视野宽度按相机投影估算，留出宽屏余量，允许矮栏和远处低于脚下的树梢入景。
function inFrame(stops, top, radius) {
  return stops.some((s) => {
    const dx = top.x - s.x,
      dz = top.z - s.z
    const c = Math.cos(s.yaw || 0),
      sn = Math.sin(s.yaw || 0)
    const along = -sn * dx - c * dz
    const half = ((s.fov || 35) * Math.PI) / 360
    return (
      along > -radius &&
      Math.abs(c * dx - sn * dz) < radius + 2.4 * along * Math.tan(half) &&
      top.y > s.y + 1.42 + along * Math.tan((s.pitch || 0) - half)
    )
  })
}

// 沿桥面两侧布置两根连续纵梁，桥下以三角桁架跨过火车站，落地支座都在铁路南面。
function structure(track, wood, town) {
  const { beam, block } = wood
  let last, pier, brace
  for (let i = 0; i < track.length; i++) {
    const p = track[i]
    if (i && i < track.length - 1 && p.d - last.d < (p.z < 72 ? 2.15 : 3.1) && p.gap > 0) continue
    const span = p.z < 73
    if (span && p.z > 66.5) pier = p
    if (p.z > 47.5) brace = p
    const depth = span ? 1.66 : 0.71
    beam(oak, point(p, -p.width, -0.45), point(p, p.width, -0.45), 0.26)
    for (const s of sides) {
      const u = s * (p.width - 0.31)
      const upper = point(p, u, -0.42),
        lower = point(p, u, -depth)
      if (last) {
        const v = s * (last.width - 0.31)
        const prev = point(last, v, -0.42)
        beam(timber, prev, upper, 0.32)
        if (span) {
          const base = point(last, v, -1.66)
          beam(iron, base, lower, 0.22)
          beam(oak, prev, lower, 0.18)
          beam(oak, base, upper, 0.18)
          beam(timber, lower, upper, 0.19)
        }
      }
      if (lower.z > 65.6 && (!last || span || p.gap < 2.2 || (p.x > 51 && i % 2 === 0))) {
        const y = groundHeight(lower.x, lower.z, town)
        const ground = lower.clone().setY(y - 0.2)
        beam(timber, ground, upper, 0.38)
        block(0x666073, ground.clone().setY(y + 0.38), 0.68, 1, 0.68, p.yaw)
        beam(oak, upper.clone().setY(upper.y - 3.4), point(p, -u, -0.42), 0.21)
      }
    }
    last = p
  }
  // 由最后一座桥墩斜撑至站房上方。最低一端也高于车顶，列车经过时不会穿梁。
  if (pier && brace && pier.d < brace.d)
    for (const s of sides) {
      const root = point(pier, s * (pier.width - 0.31)).setY(6)
      const top = point(brace, s * (brace.width - 0.31), -1.66)
      beam(iron, root, top, 0.41)
      let prev = root
      for (const p of track) {
        if (p.d <= pier.d || p.d > brace.d) continue
        const base = root.clone().lerp(top, (p.d - pier.d) / (brace.d - pier.d))
        if (base.distanceTo(prev) < 3.2) continue
        const upper = point(p, s * (p.width - 0.31), -1.66)
        beam(iron, base, upper, 0.19)
        beam(timber, prev, upper, 0.21)
        prev = base
      }
    }
}

function lantern(p, side, wood, detail) {
  const { block } = wood
  const u = side * (p.width - 0.09)
  const at = (h, du = 0, v = 0) => point(p, u + du, h, v)
  const slab = (color, y, w, h) => block(color, at(y), w, h, w, p.yaw)
  slab(iron, 1.06, 0.29, 0.09)
  slab(brass, 1.12, 0.24, 0.045)
  for (const a of sides)
    for (const b of sides) {
      block(iron, at(1.29, a * 0.114, b * 0.114), 0.021, 0.33, 0.021, p.yaw)
    }
  const loop = (y, r, color) =>
    [
      [-r, -r],
      [r, -r],
      [r, r],
      [-r, r],
    ].map(([x, z]) => detail.vertex(at(y, x, z), color))
  let last = loop(1.13, 0.108, 0xff9e35)
  for (const [h, r, color] of [
    [1.26, 0.108, 0xfff1ad],
    [1.45, 0.108, 0xffb348],
    [1.46, 0.2, 0x514248],
    [1.58, 0.063, 0x2d2c3c],
    [1.59, 0.063, 0xbccde8],
  ]) {
    const row = loop(h, r, color)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      detail.quad(last[i], last[j], row[j], row[i])
    }
    last = row
  }
  slab(iron, 1.45, 0.34, 0.035)
  slab(frost, 1.58, 0.145, 0.039)
  slab(brass, 1.64, 0.055, 0.08)
  return at(1.29)
}

// 双色搪瓷机位牌，沿着栈道的两个行走方向均可看清相机与编号。灯位和牌位分开。
function signpost(track, stops, wood, detail, town) {
  const { block } = wood
  const accent = [0xb63839, 0xa45b28, 0x1f7264][town]
  for (const [index, stop] of stops.entries()) {
    const direction = index === 0 ? 1 : -1
    const p = track.find((p) => p.d >= stop.d + direction * 1.45)
    if (!p) continue
    const s = sides.find((side) => !inFrame(stops, point(p, side * p.width, 1.95), 0.65))
    if (!s) continue
    const at = (x, h, v = 0) => point(p, s * (p.width + 0.04) + x, h, v)
    block(timber, at(0, 0.65), 0.098, 1.78, 0.098, p.yaw)
    block(oak, at(0, 1.56), 0.68, 0.56, 0.11, p.yaw)
    block(brass, at(0, 1.56), 0.63, 0.51, 0.13, p.yaw)
    block(accent, at(0, 1.56), 0.595, 0.475, 0.14, p.yaw)
    block(frost, at(0, 1.86), 0.72, 0.065, 0.18, p.yaw)
    for (const side of sides) {
      const stamp = (x, y, z, color = frost) => detail.vertex(at(x, 1.56 + y, z * side), color)
      const rect = (x, y, w, h) =>
        detail.quad(
          ...[
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, -1],
          ].map(([u, v]) => stamp(x + (u * w) / 2, y + (v * h) / 2, 0.075))
        )
      rect(0, 0.025, 0.34, 0.2)
      rect(-0.045, 0.145, 0.13, 0.04)
      for (let i = 0; i <= index; i++) rect((i - index / 2) * 0.065, -0.15, 0.039, 0.033)
      const dot = (i, r) =>
        stamp(Math.sin((tau * i) / 14) * r, Math.cos((tau * i) / 14) * r + 0.025, 0.082, 0x293852)
      for (let i = 0; i < 14; i++)
        detail.quad(dot(i, 0.08), dot(i + 1, 0.08), dot(i + 1, 0.045), dot(i, 0.045))
    }
  }
}

// 单张内存纹理和一个点批次绘制提灯柔光，不为每盏灯增加点光源或独立精灵。
function halos(lights) {
  const texels = new Uint8Array(48 * 48 * 4)
  for (let i = 0; i < 48 * 48; i++) {
    const r = Math.hypot((i % 48) - 23.5, Math.floor(i / 48) - 23.5) / 24
    texels.set([255, 255, 255, 200 * Math.max(0, 1 - r) ** 3], i * 4)
  }
  const map = new T.DataTexture(texels, 48, 48)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const material = new T.PointsMaterial({
    map,
    color: 0xff994a,
    size: 2.85,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  return new T.Points(new T.BufferGeometry().setFromPoints(lights), material)
}

function railing(track, stops, wood, detail) {
  const { block, beam } = wood
  const lights = []
  const heights = new Map()
  let last,
    next = 0,
    which = 1
  for (const p of track) {
    if (p.d < 7.7) continue
    if (p.d > track.at(-1).d - 0.5) break
    if (last && p.d - last.d < 1.95 && p.gap > 0 && Math.abs(last.width - p.width) < 0.36) continue
    for (const side of sides) {
      const u = side * (p.width - 0.09)
      const at = (h) => point(p, u, h)
      const light = ((p.d >= next && which === side) || !p.gap) && !inFrame(stops, at(1.7), 0.52)
      // 取景侧只留低矮的防滑挡沿，避免近处的栏杆与灯顶横穿照片。
      const low = inFrame(stops, at(1.12), 0.82)
      const height = light ? 1.05 : low ? 0.24 : 0.89
      const rail = low ? 0.14 : 0.74
      const previous = heights.get(side)
      heights.set(side, rail)
      block(oak, at((height - 0.21) / 2), 0.155, height + 0.21, 0.155, p.yaw)
      block(iron, at(0.14), 0.175, 0.14, 0.175, p.yaw)
      block(brass, at(height - 0.07), 0.175, 0.045, 0.175, p.yaw)
      if (light) {
        lights.push(lantern(p, side, wood, detail))
        which = -side
        next = p.d + 7.2
      } else block(frost, at(height + 0.03), 0.185, 0.066, 0.185, p.yaw)
      if (!last) continue
      const from = (h) => point(last, side * (last.width - 0.09), h)
      beam(timber, from(previous), at(rail), 0.11)
      beam(frost, from(previous + 0.067), at(rail + 0.067), 0.045)
      if (rail > 0.5 && previous > 0.5) beam(iron, from(0.37), at(0.37), 0.036)
    }
    last = p
  }
  return lights
}

// 贴着实际坡面构造一对交替鞋印，鞋跟和前掌分开，随步幅轻微偏转。
function print(detail, a, b, index, rand) {
  const s = index % 2 ? -1 : 1
  const center = 0.28 * Math.sin(a.d * 0.26) + 0.16 * s
  const angle = s * (0.05 + rand() * 0.18)
  const vertex = (u, v) => {
    const dx = center + u + v * angle
    const t = 0.5 + (v - u * angle) / (b.d - a.d)
    return detail.vertex(point(a, dx, 0.007).lerp(point(b, dx, 0.007), t), 0x718bad, 0.9 + rand() * 0.15)
  }
  const heel = [vertex(-0.047, -0.13), vertex(0.047, -0.13), vertex(0.052, -0.045), vertex(-0.052, -0.045)]
  detail.quad(...heel)
  detail.quad(vertex(-0.052, -0.022), vertex(0.052, -0.022), vertex(0.064, 0.09), vertex(-0.064, 0.09))
  detail.quad(vertex(-0.064, 0.09), vertex(0.064, 0.09), vertex(0.04, 0.137), vertex(-0.04, 0.137))
}

// 观景平台嵌黄铜环与取景框。标记按相同的横截面插值，随木板俯仰而不悬浮。
function emblem(a, b, detail, town) {
  const s = Math.min(0.56, (b.d - a.d) * 0.44)
  const vertex = (x, z, color, h) =>
    detail.vertex(point(a, s * x, h).lerp(point(b, s * x, h), 0.5 + (s * z) / (b.d - a.d)), color)
  const brass = 0xffca71
  const center = vertex(0, 0, 0x283142, 0.012)
  let prev
  for (let i = 0; i <= 32; i++) {
    const x = Math.cos((tau * i) / 32),
      z = Math.sin((tau * i) / 32)
    const row = [
      vertex(x, z, brass, 0.012),
      vertex(x * 0.92, z * 0.92, brass, 0.012),
      vertex(x * 0.92, z * 0.92, 0x283142, 0.012),
    ]
    if (prev) {
      detail.quad(prev[0], row[0], row[1], prev[1])
      detail.indices.push(center, prev[2], row[2])
    }
    prev = row
  }
  function rect(x, z, w, h, color) {
    detail.quad(
      ...[
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([u, v]) => vertex(x + (u * w) / 2, z + (v * h) / 2, color, 0.018))
    )
  }
  for (const i of sides)
    for (const j of sides) {
      rect(0.5 * i, 0.46 * j, 0.26, 0.047, brass)
      rect(0.61 * i, 0.355 * j, 0.047, 0.21, brass)
    }
  rect(0, -0.04, 0.79, 0.45, frost)
  rect(-0.12, 0.23, 0.32, 0.11, frost)
  for (let i = 0; i < 16; i++) {
    const dot = (j, r) =>
      vertex(Math.sin((tau * j) / 16) * r, Math.cos((tau * j) / 16) * r - 0.04, 0x273349, 0.023)
    detail.quad(dot(i, 0.18), dot(i + 1, 0.18), dot(i + 1, 0.11), dot(i, 0.11))
  }
  const accent = [0xd94843, 0xe58044, 0x4fc9b7][town]
  detail.indices.push(
    vertex(-0.19, 0.55, accent, 0.019),
    vertex(0, 0.81, accent, 0.019),
    vertex(0.19, 0.55, accent, 0.019)
  )
}

// 沿两道截面逐段铺设木板、冰雪和两侧不规则雪堆。灯池写入顶点色，行走时无需更新。
function decking(track, lights, detail, town, rand) {
  const dye = new T.Color(),
    amber = new T.Color(0xffb75e)
  const snow = [0xb7d6fd, 0xdcd7ea, 0x9cbce6][town]
  const wood = [0x79524a, 0x96654d, 0x65505a][town]
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1],
      b = track[i]
    const boards = a.x > 45 || b.z < 72 || Math.min(a.gap, b.gap) < 3.25
    const count = boards ? Math.ceil((b.d - a.d) / 0.27) : 1
    const lamp = lights.filter((l) => l.distanceToSquared(a) < 35)
    function lit(p, color, k) {
      dye.set(color).multiplyScalar(k)
      for (const bulb of lamp) {
        const distance = p.distanceToSquared(bulb)
        dye.lerp(amber, 0.75 * Math.exp(-distance * 0.26))
      }
      return detail.vertex(p, dye)
    }
    function join(left, right) {
      for (let j = 1; j < left.length; j++) detail.quad(left[j - 1], left[j], right[j], right[j - 1])
    }
    const base = (p) =>
      [
        [-1, 0],
        [-1, -0.32],
        [1, -0.32],
        [1, 0],
        [-1, 0],
      ].map(([side, y]) => detail.vertex(point(p, side * p.width, y - 0.025), boards ? 0x392838 : 0x74809a))
    join(base(a), base(b))
    if (i === 1 || i === track.length - 1) {
      const [u, v, w, x] = base(i === 1 ? a : b)
      detail.quad(u, v, w, x)
    }
    for (let j = 0; j < count; j++) {
      const value = boards ? 0.78 + rand() * 0.47 : 1
      function strip(t, k) {
        return [-1, -0.87, -0.71, -0.41, -0.22, 0, 0.22, 0.41, 0.71, 0.87, 1].map((f) => {
          const p = point(a, a.width * f).lerp(point(b, b.width * f), t)
          const edge = Math.abs(f)
          const shade = boards ? (edge > 0.8 ? 0.83 : 1) : edge > 0.8 ? 0.8 : edge === 0.22 ? 0.88 : 1
          return lit(p, boards ? wood : snow, shade * value * k * (0.92 + rand() * 0.11))
        })
      }
      const inset = boards ? 0.022 : 0
      join(strip((j + inset) / count, 1), strip((j + 1 - inset) / count, boards ? 0.8 : 1))
    }
    if (b.d < 7.7) continue
    for (const s of sides) {
      function drift(p) {
        const w = 0.27 + Math.sin(p.d * 1.4 + s) * 0.07
        const h = (0.14 + Math.sin(p.d * 0.69 + s) * 0.064) * (p.gap < 3 ? 0.5 : 1)
        return [
          [-w, 0.01, 0.88],
          [-w * 0.5, h * 0.8, 1.1],
          [-0.04, h, 1.2],
          [0.075, h * 0.55, 1],
          [0.075, -0.1, 0.69],
        ].map(([u, y, k]) => lit(point(p, s * (p.width + u), y), snow, k))
      }
      join(drift(a), drift(b))
    }
    if (!boards && b.d - a.d > 0.38) print(detail, a, b, i, rand)
    if (b.gap === 0) emblem(a, b, detail, town)
  }
}

/**
 * 建立当前小镇的冬季观景步道。山体、栈道和松林由外层统一挂载及释放。
 * @param {number} town 小镇索引，0 至 2。
 * @param {Object[]} samples 按弧长排列的步道中心点，y 为脚底高程。
 * @param {Object[]} stops 拍摄点，携带所处里程及取景方向。
 * @returns {T.Group} 位于小镇世界坐标的步道。
 */
export function createTrail(town, samples, stops) {
  const group = new T.Group()
  let seed = 781 + 71 * town
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // 进站段预留车厢底盘净空。在停靠区之后让木桥抬回山脊。
  const track = crossSections(samples, stops)
  for (const p of track) p.y -= stationDrop(p.d)
  const detail = surface(),
    wood = joinery()
  mountains(group, track, stops, town, rand)
  structure(track, wood, town)
  // 合影时相机退到路边。单独合批栏杆和路标，以免它们横在镜头和人物之间。
  const rails = new T.Group(),
    fixtures = surface(),
    posts = joinery()
  const lights = railing(track, stops, posts, fixtures)
  signpost(track, stops, posts, fixtures, town)
  const finish = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  rails.name = 'Trail furniture'
  rails.add(posts.mesh(), fixtures.mesh(finish), halos(lights))
  decking(track, lights, detail, town, rand)
  group.add(wood.mesh(), detail.mesh(finish), rails)
  return group
}
