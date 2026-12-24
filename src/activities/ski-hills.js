/** @file 根据赛道剖面生成两侧山壁、积雪和云杉。 */

import { spruce } from '../world/spruce.js'
import { groundHeight } from '../world/terrain.js'

const pi = Math.PI
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const mix = (a, b, u) => a + (b - a) * u

/**
 * 两岸沿同一纵向网格取样。栈桥处两岸下切，半幅断崖仅切开对应一侧。
 * @param {Object} options 山坡建模依赖。
 * @param {Object} options.K 提供 Three.js 的绘制上下文。
 * @param {import("three").Scene} options.scene 接收山体分段的场景。
 * @param {Object} options.course 共享雪道参数及地形采样函数。
 * @param {Function} options.rand 场景随机数生成函数。
 * @returns {{show:Function,hide:Function}} 按滑手 Z 坐标显示邻近分段或隐藏两岸。
 */
export function skiHills({ K, scene, course, rand }) {
  const T = K.THREE
  const { town, start, center, width, height, ramps, bridges } = course
  const canyons = [
    ...bridges.map((b) => ({ ...b, side: 0, depth: 37 })),
    ...ramps
      .filter((r) => r.gap)
      .map((r) => ({ begin: r.z, end: r.z + r.gap, side: Math.sign(r.u), depth: 28 })),
  ]
  const stone = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true })
  const needles = new T.MeshLambertMaterial({ vertexColors: true })
  const spruceGeo = [spruce(T, 209 + town, 1), spruce(T, 791 + town, 2)]
  const snow = new T.Color([0xd7e8fc, 0xfbe5e1, 0xd0e7ff][town])
  const rock = new T.Color([0x58657d, 0x756474, 0x465972][town])
  const shade = new T.Color([0x6e8eb9, 0xa08ba4, 0x6087b0][town])
  const stream = new T.Color(0x40aec7),
    foam = new T.Color(0xc6f6ff)
  const color = new T.Color(),
    pose = new T.Object3D()
  const pieces = []
  const group = new T.Group()
  group.name = 'Upper ski valley'
  group.visible = false
  scene.add(group)

  // 相邻分段使用连续噪声对齐边界。近岸采样更密，负值表示从护栏向赛道内偏移。
  const field = Array.from({ length: 1024 }, () => rand() * 2 - 1)
  function noise(v) {
    const i = Math.floor(v)
    return mix(field[i & 1023], field[(i + 1) & 1023], ease(v - i))
  }
  const bands = [
    -1, -1, -0.53, 0, 0.48, 1.45, 2.85, 4.85, 7.4, 10.4, 14.1, 18.6, 24, 31, 39, 49, 60, 73, 88, 106, 129,
    159,
  ]
  const n = bands.length
  const first = start - 25,
    last = -112
  const stations = new Set([last])
  for (let z = first; z < last; z += 1.5) stations.add(z)
  for (const { begin, end } of canyons) {
    for (const p of [0, 0.006, 0.024, 0.048, 0.09, 0.16, 0.28, 0.39, 0.435, 0.454, 0.482, 0.5]) {
      stations.add(begin + (end - begin) * p)
      stations.add(end - (end - begin) * p)
    }
  }
  const rows = [...stations].sort((a, b) => a - b)
  // 三个山谷各自设置林线、坡度和积雪。
  const seed = town * 53
  function section(from, to) {
    const part = new T.Group(),
      p = [],
      rgb = [],
      idx = [],
      slots = [[], []]
    part.name = 'Alpine flank ' + rows[from]
    part.visible = false
    group.add(part)
    pieces.push({ part, near: rows[from], far: rows[to] })
    function vertex(x, y, z, c, light = 1) {
      const id = p.length / 3
      p.push(x, y, z)
      rgb.push(c.r * light, c.g * light, c.b * light)
      return id
    }
    // 岩柱、斜向岩层和雪盖并入山壁网格，避免为每块岩石增加绘制调用。
    function crag(x, y, z, r, h) {
      const a = rand() * pi,
        shear = (rand() - 0.5) * 0.56
      const footing = p.length / 3
      for (let j = 0; j < 5; j++) {
        const angle = a + (2 * pi * (j + rand() * 0.29)) / 5,
          d = r * (0.84 + rand() * 0.33)
        const u = Math.cos(angle) * d,
          v = Math.sin(angle) * d
        const top = y + h * (0.81 + rand() * 0.19),
          light = 0.56 + rand() * 0.37 - 0.14 * Math.sin(angle)
        vertex(x + u * 1.17, y - h * 0.96, z + v * 1.17, rock, light * 0.67)
        vertex(x + u, y + h * 0.49, z + v * 1.12, rock, light * 0.94)
        vertex(x + u * 0.81 + shear * r, top, z + v * 0.72, rock, light)
        vertex(x + u * 0.88 + shear * r, top + 0.065 * r, z + v * 0.81, snow, 0.72)
      }
      const peak = vertex(x + shear * r, y + h + 0.18 * r, z, snow)
      for (let j = 0; j < 5; j++) {
        const l = footing + j * 4,
          m = footing + ((j + 1) % 5) * 4
        for (let k = 0; k < 3; k++) idx.push(l + k, m + k, l + k + 1, l + k + 1, m + k, m + k + 1)
        idx.push(peak, l + 3, m + 3)
      }
    }
    for (const side of [-1, 1]) {
      const a = seed + side * 162
      const base = p.length / 3
      for (let i = from; i <= to; i++) {
        const z = rows[i],
          cx = center(z),
          w = width(z),
          cy = height(z)
        const basin = canyons.find((b) => (!b.side || b.side === side) && z >= b.begin && z <= b.end)
        const phase = basin ? (z - basin.begin) / (basin.end - basin.begin) : 0
        const bank = Math.min(phase, 1 - phase)
        const village = ease((z + 145) / 33)
        const flank = clamp(0.58 + 0.44 * side * Math.sin(0.025 * z + town) + 0.19 * noise(z / 62 + a))
        const ridge = 0.58 + 0.31 * noise(z / 44 + a) + 0.16 * noise(z / 13 + a)
        for (let j = 0; j < n; j++) {
          const d = bands[j],
            u = d < 0 ? w * (1 + d) : w + d
          const x = cx + side * u
          const shelf = clamp(d / 6),
            rocky = clamp((d - 6) / 24)
          const v = z * 0.083 + a
          const fold =
            noise(v + d * 0.061) + 0.47 * noise(v * 2.6 - d * 0.104) + 0.19 * noise(v * 5 + d * 0.31)
          const grain = noise(z * 1.44 + j * 83 + a)
          // 高耸的岩脊和积雪平台切开倾斜岩层。
          const ridgeHeight = (9 + 38 * flank) * ridge + fold * 4.7 + grain * 1.6
          const distant = clamp((d - 28) / 55) * (ridgeHeight * 0.83 + 8 * noise(v * 0.39 - j * 0.23))
          const drift = clamp(d * 1.32) * (0.22 + 0.2 * noise(z * 0.47 + a) + grain * 0.073)
          const apron = shelf * (0.36 + 1.26 * fold + 1.51 * flank) + drift
          const rise = apron + rocky * rocky * ridgeHeight + distant
          const gouge = basin && !(j === 0 && basin.side)
          const across = 1 - ease((d - 13) / 68)
          const floor = ease((bank - 0.27) / 0.135)
          // 两岸必须在桥面下方的同一条谷底线上接合。
          const erode = (1 - floor) * Math.sin(bank * pi * 2) * (0.096 * fold + 0.063 * grain) * clamp(u / 6)
          const depth = gouge ? basin.depth * across * clamp(Math.sqrt(1 - Math.exp(-bank * 15)) + erode) : 0
          const creek = gouge && bank > 0.44 && d < 39
          const fall = basin ? depth / basin.depth : 0
          const shoulder = rise * (1 - 0.98 * floor * across)
          const lip = cy - (d < 0 ? 0.09 : 0.025)
          let y = lip + shoulder - depth
          if (village) y = mix(y, groundHeight(x, z, town) - 0.16, village * ease(d / 5))
          const stratum = clamp(0.55 + 0.36 * fold + grain * 0.21)
          if (creek) {
            color.copy(stream).lerp(foam, bank < 0.47 ? 0.85 : 0.22 + 0.16 * grain)
          } else if (depth > 0.15) {
            color.copy(rock).lerp(shade, stratum * 0.56)
            if (floor > 0) color.lerp(snow, floor * (0.45 + 0.33 * stratum))
            if (bank < 0.019) color.lerp(snow, 0.41)
          } else {
            const bare = rocky * clamp(1.16 - 1.53 * stratum + 0.49 * noise(v * 0.8 + j * 0.31))
            color.copy(snow).lerp(shade, 0.12 + 0.28 * clamp(-fold) + 0.17 * rocky)
            color.lerp(rock, bare)
          }
          const lit = (0.91 + 0.08 * grain + 0.09 * side * rocky) * (1 - (creek ? 0.13 : 0.61) * fall)
          const k = vertex(x, y, z, color, lit)
          if (j && i > from) {
            const b = k - n
            if (side > 0) idx.push(b - 1, k - 1, b, k - 1, k, b)
            else idx.push(b - 1, b, k - 1, k - 1, b, k)
          }
        }
      }

      // 在实际三角面上采样树根高度。近景使用枝叶细节，远处树群向岩壁逐渐变稀。
      for (let i = from; i < to; i++) {
        const z = rows[i],
          dz = rows[i + 1] - z
        if (z > -133 || dz < 0.4) continue
        const cliff = canyons.find((b) => (!b.side || b.side === side) && z > b.begin - 3 && z < b.end + 1)
        const lush = 0.62 + 0.42 * noise(z * 0.055 + a) + town * 0.082
        for (let j = cliff ? 4 : 6; j <= 14; j++) {
          const d = bands[j],
            detail = d < 7 ? 1 : 0
          const crags = cliff || (d > 4 && noise(0.038 * z + a - j * 0.08) > 0.36)
          const odds = crags ? 0.099 : detail ? 0.045 : d < 24 ? 0.155 : 0.084
          if (rand() > odds * dz * (crags ? 1 : lush)) continue
          const u = rand(),
            v = rand()
          const k = base + (i - from) * n + j
          const at = (axis) => {
            const A = p[k * 3 + axis],
              B = p[(k + 1) * 3 + axis],
              C = p[(k + n) * 3 + axis],
              D = p[(k + n + 1) * 3 + axis]
            return u + v <= 1 ? A + (B - A) * u + (C - A) * v : D + (B - D) * (1 - v) + (C - D) * (1 - u)
          }
          if (crags) {
            const size = Math.min(d * 0.53, 0.76 + rand() * (cliff ? 3.95 : 2.87))
            crag(at(0), at(1) - 0.23, at(2), size, size * (cliff ? 1.9 : 0.82 + rand() * 1.54))
            continue
          }
          const h = (detail ? 5.2 : 3.9) + (detail ? 5 : 7.1) * rand() ** 1.4
          const size = h * (0.77 + rand() * 0.43)
          pose.position.set(at(0), at(1) - (detail ? 0.24 : 0.67), at(2))
          pose.rotation.set(0.04 * (rand() - 0.5), rand() * 2 * pi, 0.07 * (rand() - 0.5))
          pose.scale.set(size, h, size)
          pose.updateMatrix()
          slots[detail].push(pose.matrix.clone())
          for (const q of [k, k + 1, k + n, k + n + 1])
            for (let axis = 0; axis < 3; axis++) rgb[q * 3 + axis] *= 0.82
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    part.add(new T.Mesh(geo, stone))
    slots.forEach((stems, i) => {
      if (!stems.length) return
      const mesh = new T.InstancedMesh(spruceGeo[i], needles, stems.length)
      stems.forEach((m, j) => mesh.setMatrixAt(j, m))
      mesh.computeBoundingSphere()
      part.add(mesh)
    })
  }
  for (let i = 0; i < rows.length - 1; ) {
    let end = i + 1
    while (end < rows.length - 1 && rows[end] < rows[i] + 98) end++
    section(i, end)
    i = end
  }
  return {
    show(z) {
      group.visible = true
      for (const { part, near, far } of pieces) part.visible = far > z - 21 && near < z + 230
    },
    hide() {
      group.visible = false
    },
  }
}
