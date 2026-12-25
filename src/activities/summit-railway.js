/** @file 两条上山铁路。静态桥轨合并绘制，单节车厢沿圆曲线独立转向。 */
import * as T from 'three'

const sides = [-1, 1]
const steel = 0x465067,
  iron = 0x232839,
  ballast = 0x57596b,
  granite = 0x757689,
  silver = 0x9ca9c1,
  ivory = 0xfff2d9,
  lamp = 0xffdf94

// 每组只生成一份静态顶点色网格。在颜色里保留车内暖光和积雪的蓝色阴影，避免新增光源。
function model() {
  const positions = [],
    colors = [],
    indices = [],
    dye = new T.Color()
  function face(color, a, b, c, d, shade = 1) {
    const i = positions.length / 3
    dye.set(color).multiplyScalar(shade)
    for (const p of [a, b, c, d]) {
      positions.push(p.x, p.y, p.z)
      colors.push(dye.r, dye.g, dye.b)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  // 截面顺序从远侧底边开始，绕过近侧，再回到远侧上边。
  function span(color, a, b, end = true) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(color, a[i], a[j], b[j], b[i], [0.4, 1, 1.23, 0.81][i])
    }
    if (end) for (const ring of [a, b]) face(color, ...ring, 0.78)
  }
  function block(color, point, x, y, z, width, height, depth) {
    const section = (u) => [
      point(u, y - height / 2, z - depth / 2),
      point(u, y - height / 2, z + depth / 2),
      point(u, y + height / 2, z + depth / 2),
      point(u, y + height / 2, z - depth / 2),
    ]
    span(color, section(x - width / 2), section(x + width / 2))
  }
  function bar(color, a, b, size) {
    const line = b.clone().sub(a).normalize()
    const v = new T.Vector3(0, 0, 1)
    if (Math.abs(line.z) > 0.9) v.set(1, 0, 0)
    const h = v
      .cross(line)
      .normalize()
      .multiplyScalar(size * 0.5)
    const w = line.cross(h)
    const section = (p) => [
      p.clone().sub(w).sub(h),
      p.clone().add(w).sub(h),
      p.clone().add(w).add(h),
      p.clone().sub(w).add(h),
    ]
    span(color, section(a), section(b))
  }
  function build() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  }
  return { block, face, span, bar, build }
}

// 五孔高架桥。齿轨线用斜腹杆钢梁，湖畔线用连续石拱。拱腹和桥墩从步道下方也可见。
function viaduct(mesh, at, rack, snow, west) {
  const { bar, face, block } = mesh
  const span = (20 - west) / 5
  for (let i = 0; i <= 5; i++) {
    const d = west + span * i
    block(granite, at, d, -21.1, 0, 1.8, 38.5, 2.65)
    block(steel, at, d, -2.1, 0, 2.02, 0.42, 2.84)
    block(snow, at, d, -1.85, 0, 2.11, 0.11, 2.91)
    block(granite, at, d, -1.21, 0, 1.8, 1.22, 2.65)
    if (i === 5) break
    if (rack) {
      for (const s of sides) {
        const side = (j, h) => at(d + (span * j) / 6, h, s * 1.17)
        for (let j = 0; j < 6; j++) {
          bar(steel, side(j, -2.02), side(j + 1, -2.02), 0.19)
          bar(iron, side(j, -0.59), side(j, -2.02), 0.11)
          bar(steel, side(j, j % 2 ? -0.63 : -2.02), side(j + 1, j % 2 ? -2.02 : -0.63), 0.145)
        }
      }
      continue
    }
    const arch = (j, r, u, top = false) => {
      const angle = (Math.PI * j) / 16
      return at(d + span / 2 - Math.cos(angle) * r, top ? -0.64 : -4.53 + Math.sin(angle) * r, u)
    }
    for (let j = 0; j < 16; j++) {
      const edge = (a, z) => arch(a, 3.1, z)
      face(steel, edge(j, -1.32), edge(j, 1.32), edge(j + 1, 1.32), edge(j + 1, -1.32))
      for (const s of sides) {
        const z = s * 1.32
        face(granite, edge(j, z), edge(j + 1, z), arch(j + 1, 3.1, z, true), arch(j, 3.1, z, true))
        const v = s * 1.34
        face(
          j % 3 === 0 ? silver : 0x8892aa,
          edge(j, v),
          edge(j + 0.95, v),
          arch(j + 0.95, 3.48, v),
          arch(j, 3.48, v)
        )
      }
    }
  }
}

// 两端的防雪廊道长于一节车厢。只有完全躲进洞内的车厢才会摘除，视线斜穿洞口也看不到重置。
function gallery(mesh, at, end, side, snow) {
  const { face, block } = mesh
  const depth = 7
  for (let i = 0; i < depth; i++) {
    const d = end + side * (i + 0.5)
    block(granite, at, d, -20, 0, 1.02, 39.6, 4.36)
    block(iron, at, d, -0.12, 0, 1.02, 0.2, 3.44)
    for (const s of sides) {
      block(granite, at, d, 1.84, 1.9 * s, 1.01, 4.24, 0.58)
      block(iron, at, d, 1.84, 1.6 * s, 1.01, 4.25, 0.05)
    }
    block(steel, at, d, 3.94, 0, 1.02, 0.46, 4.55)
    block(snow, at, d, 4.24, 0, 1.02, 0.22, 4.64)
  }
  block(iron, at, end + side * 6.8, 1.86, 0, 0.36, 4.1, 4.3)
  // 雪廊洞口的拱石向外挑出。弧顶留出接触线和受电弓的高度。
  const arc = (i, r, back = false) => {
    const a = (Math.PI * i) / 14
    return at(end - side * (back ? 0.025 : 0.095), back ? 4.09 : 2.18 + Math.sin(a) * r, Math.cos(a) * r)
  }
  for (let j = 0; j < 14; j++) {
    face(steel, arc(j, 1.59), arc(j + 1, 1.59), arc(j + 1, 1.59, true), arc(j, 1.59, true))
    face(silver, arc(j, 1.59), arc(j + 0.96, 1.59), arc(j + 0.96, 1.9), arc(j, 1.9))
  }
  for (const s of sides) block(silver, at, end - side * 0.08, 1.09, s * 1.75, 0.19, 2.18, 0.33)
}

function rightOfWay(at, rack, west) {
  const mesh = model()
  const { bar, block } = mesh
  const snow = rack ? 0xc4d6ed : 0x9cbde2
  viaduct(mesh, at, rack, snow, west)
  gallery(mesh, at, west, -1, snow)
  gallery(mesh, at, 20, 1, snow)
  // 承重梁、石砟、枕木与钢轨共用同一组断面，随坡度和水平曲率一起变化。
  for (let d = west + 0.5; d < 20; d++) {
    block(steel, at, d, -0.57, 0, 1.002, 0.44, 3.02)
    block(ballast, at, d, -0.26, 0, 1.002, 0.2, 2.97)
    for (const s of sides) {
      block(snow, at, d, -0.18, s * 1.34, 1.002, 0.28, 0.67)
      block(iron, at, d, -0.14, s * 0.55, 1.002, 0.14, 0.088)
      block(silver, at, d, -0.035, s * 0.55, 1.002, 0.074, 0.085)
      block(0x4d4243, at, d + 0.25 * s, -0.11, 0, 0.19, 0.11, 1.84)
    }
    if (rack) {
      block(iron, at, d, -0.04, 0, 1.002, 0.09, 0.17)
      for (let n = -2; n <= 2; n++) block(steel, at, d + n / 5, 0.02, 0, 0.08, 0.07, 0.175)
    }
  }
  for (let i = 0; i < 5; i++) {
    const span = (20 - west) / 5
    const d = west + span * i
    if (i) {
      bar(steel, at(d, -0.36, -1.4), at(d, 4.48, -1.4), 0.11)
      bar(steel, at(d, 4.13, -1.43), at(d, 4.13, 0.27), 0.09)
      bar(steel, at(d, 3.08, -1.4), at(d, 4.13, -0.33), 0.068)
      block(iron, at, d, 3.87, 0, 0.045, 0.57, 0.045)
      block(ivory, at, d, 1, -1.4, 0.145, 0.37, 0.145)
    }
    for (let j = 0; j < 4; j++) {
      const wire = (k, sag) => at(d + (k * span) / 4, 3.4 + sag * (k - 2) ** 2, 0)
      bar(iron, wire(j, 0), wire(j + 1, 0), 0.026)
      bar(steel, wire(j, 0.18), wire(j + 1, 0.18), 0.023)
    }
  }
  return mesh.build()
}

// 以车厢中点正下方的轨面为原点。驾驶室两端内收，窗带、雪白腰线和裙板由同一圈截面放样。
function carriage(cab, rack) {
  const mesh = model()
  const { face, bar } = mesh
  const p = (x, y, z) => new T.Vector3(x, y, z)
  const box = (color, ...args) => mesh.block(color, p, ...args)
  const red = rack ? 0xe22a2b : 0xd51831
  const dark = 0x8b1c2d
  const edge = (h, half, depth) => {
    const tip = half - (cab ? 0.27 : 0.09)
    return [
      p(-half, h, -depth * 0.8),
      p(-half, h, depth * 0.8),
      p(-tip, h, depth),
      p(tip, h, depth),
      p(half, h, depth * 0.8),
      p(half, h, -depth * 0.8),
      p(tip, h, -depth),
      p(-tip, h, -depth),
    ]
  }
  let last = edge(0.41, 2.98, 0.87)
  for (const [h, half, depth, color] of [
    [0.58, 3.1, 1, dark],
    [1.09, 3.1, 1, red],
    [1.17, 3.1, 1, ivory],
    [1.25, 3.1, 1, red],
    [2.01, 2.91, 1, rack ? red : iron],
    [2.12, 2.88, 1, red],
    [2.27, 2.87, 0.91, silver],
    [2.35, 2.82, 0.73, 0xc1c9da],
  ]) {
    const next = edge(h, half, depth)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      face(color, last[i], last[j], next[j], next[i], [0.9, 0.74, 1, 0.77][i % 4])
    }
    last = next
  }
  for (let i = 1; i < 7; i += 2) face(0xb9c6de, last[0], last[i], last[i + 1], last[i + 2])
  box(iron, 0, 0.45, 0, 6.58, 0.31, 1.39)
  box(steel, 0, 2.4, 0, 1.53, 0.16, 1.15)
  for (let i = -3; i <= 3; i++) box(iron, i * 0.18, 2.49, 0, 0.058, 0.025, 0.9)
  for (const s of sides) {
    // 两扇车门、客舱窗框和暖色顶灯。夜车窗内保留远侧窗和座椅投下的暗影。
    const plate = (color, x, y, z, w, h) => box(color, x, y, s * z, w, h, 0.018)
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.752
      const door = Math.abs(i) === 3
      const w = door ? 0.44 : 0.63
      if (door) {
        plate(dark, x, 1.27, 1.009, 0.69, 1.48)
        plate(rack ? red : silver, x, 1.28, 1.012, 0.62, 1.41)
        plate(iron, x, 0.57, 1.05, 0.68, 0.081)
      }
      plate(iron, x, 1.63, 1.025, w + 0.065, 0.73)
      plate(i % 3 ? 0xe0a359 : 0xbe7748, x, 1.64, 1.036, w, 0.57)
      plate(lamp, x, 1.84, 1.044, w, 0.14)
      plate(0x433444, x + 0.06, 1.415, 1.05, w * 0.6, 0.15)
    }
    plate(ivory, 0, 0.84, 1.014, 0.107, 0.354)
    plate(ivory, 0, 0.84, 1.023, 0.354, 0.107)
    // 转向架各有两根轮轴。轮缘半径为 0.24 米，最低点落在轨面。
    for (const end of sides) {
      box(steel, 1.91 * end, 0.29, 0.68 * s, 1.12, 0.22, 0.14)
      for (const x of [1.56, 2.26]) {
        const rim = (j, z) =>
          p(end * x + 0.24 * Math.sin((j * Math.PI) / 5), 0.24 + 0.24 * Math.cos((j * Math.PI) / 5), s * z)
        for (let i = 0; i < 10; i++) {
          face(iron, rim(i, 0.45), rim(i, 0.68), rim(i + 1, 0.68), rim(i + 1, 0.45))
        }
        for (let i = 1; i < 9; i += 2)
          face(iron, rim(0, 0.68), rim(i, 0.68), rim(i + 1, 0.68), rim(i + 2, 0.68))
      }
    }
    if (cab === s) {
      for (const side of sides) {
        const pane = (h, z) => p(s * (3.145 - (h - 1.25) * 0.25), h, side * z)
        face(0x172136, pane(1.27, 0.025), pane(1.27, 0.74), pane(1.99, 0.74), pane(1.99, 0.025))
        face(0x537290, pane(1.69, 0.03), pane(1.69, 0.71), pane(1.95, 0.71), pane(1.95, 0.03))
        box(iron, 3.12 * s, 0.81, side * 0.57, 0.14, 0.24, 0.34)
        box(s > 0 ? lamp : 0xff3111, 3.205 * s, 0.81, side * 0.57, 0.055, 0.13, 0.24)
      }
      box(iron, 3.125 * s, 0.48, 0, 0.28, 0.18, 1.8)
    } else box(iron, 3.16 * s, 1.26, 0, 0.31, 1.8, 1.54)
  }
  if (cab === 1) {
    // 单臂受电弓的滑板中心与桥上接触线等高。
    for (const s of sides) {
      bar(iron, p(-1.95, 2.34, s * 0.31), p(-0.94, 2.94, s * 0.28), 0.066)
      bar(iron, p(-0.94, 2.94, s * 0.28), p(-1.74, 3.38, s * 0.31), 0.049)
    }
    box(steel, -1.74, 3.38, 0, 0.16, 0.05, 1.46)
  }
  return mesh.build()
}

/**
 * 将两座小镇的第二机位作为局部基准。d 沿水平圆弧计米，h 从轨顶起算，u 为横向偏移。
 * @param {number} town 雪峰镇为 0，松岭镇为 2。
 * @param {object[]} stops 步道的拍照位置。
 * @returns {{group:T.Group,update:Function}} 桥轨和列车，以及接收徒步累计秒数的更新函数。
 */
export function createRailway(town, stops) {
  const start = stops[1]
  const rack = town === 0
  // 松岭西侧收紧弯道，让雪廊顺山势折入近坡，避开下一处俯瞰湖谷的取景线。
  const [west, dx, dz, height, bearing, grade] = rack
    ? [-24, -3.5, -23.7, -3.35, -0.065, -0.125]
    : [-20, -3.3, -19.2, -2.9, -0.056, -0.012]
  function at(d, h, u, target = new T.Vector3()) {
    const radius = rack ? 77 : d < 0 ? 16.7 : 40
    const angle = bearing + d / radius
    return target.set(
      start.x + dx + (radius - u) * Math.sin(angle) - radius * Math.sin(bearing),
      start.y + height + h + d * grade,
      start.z + dz + radius * Math.cos(bearing) - (radius - u) * Math.cos(angle)
    )
  }
  const group = new T.Group()
  group.name = rack ? 'Gornergrat' : 'Bernina'
  const coach = carriage(0, rack)
  const cars = [carriage(1, rack), coach, ...(rack ? [] : [coach.clone()]), carriage(-1, rack)]
  group.add(rightOfWay(at, rack, west), ...cars)
  // 每节车由两组轮轴支撑，车身落在弦上。补偿圆弧与弦的间距，防止弯道内侧悬空。
  const head = new T.Vector3(),
    tail = new T.Vector3()
  const pitch = Math.atan(grade)
  const spacing = 6.58 * Math.cos(pitch)
  const cycle = 20 - west + spacing * (cars.length - 1) + 8
  function update(seconds) {
    const front = ((seconds * 7 + 17 - west) % cycle) + west - 4
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]
      const d = front - spacing * i
      car.visible = d >= west - 3.6 && d <= 23.6
      if (!car.visible) continue
      at(d + 1.91, 0, 0, head)
      at(d - 1.91, 0, 0, tail)
      car.position.lerpVectors(head, tail, 0.5)
      car.rotation.set(0, Math.atan2(tail.z - head.z, head.x - tail.x), pitch, 'YXZ')
    }
  }
  update(0)
  return { group, update }
}
