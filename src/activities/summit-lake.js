/** @file 圣莫里茨冬夜。按近岸灯路、封冻湖面、对岸木屋的顺序构建山腰冰湖。 */
import * as T from 'three'
import { spruce } from '../world/spruce.js'

const snow = 0xa0bce5,
  oak = 0x442e38,
  iron = 0x2d3144,
  gold = 0xffc66d

/**
 * 以步道第一座观景台为原点。d 向北递增，湖面的本地海拔设为零。
 * @param {{x:number,y:number,z:number}} stop 木平台中心。
 * @returns {T.Group} 带湖岸、街灯及雪松的湖盆。
 */
export function createLake(stop) {
  const group = new T.Group()
  group.name = 'St. Moritz lake'
  group.position.set(stop.x, stop.y - 2.53, stop.z)
  const xyz = [],
    rgb = [],
    indices = [],
    tint = new T.Color()
  let seed = 129
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // 玻璃、道路受光和冰层反光都写进顶点色，不另开反射相机。
  function face(color, points, shade = 1) {
    const k = xyz.length / 3
    for (const [i, [x, y, d]] of points.entries()) {
      xyz.push(x, y, -d)
      tint.set(Array.isArray(color) ? color[i] : color).multiplyScalar(shade)
      rgb.push(tint.r, tint.g, tint.b)
      if (i > 1) indices.push(k, k + i - 1, k + i)
    }
  }
  function box(col, x, y, d, w, h, t, slope = 0) {
    const section = (z) => [
      [x - w / 2, y - h / 2 - (slope * w) / 2, z],
      [x + w / 2, y - h / 2 + (slope * w) / 2, z],
      [x + w / 2, y + h / 2 + (slope * w) / 2, z],
      [x - w / 2, y + h / 2 - (slope * w) / 2, z],
    ]
    const a = section(d - t / 2),
      b = section(d + t / 2)
    face(col, a)
    face(col, b, 0.74)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(col, [a[i], a[j], b[j], b[i]], [0.4, 0.66, 1.27, 0.82][i])
    }
  }
  // 西端避让山间铁路和雪廊。两侧收口沉入地面，北坡止于镇南铁轨以南。
  const edge = (x) => 7.18 + Math.max(0, -x * 0.4)
  const near = (x) => Math.max(edge(x) + 1.18, 9.53 + x * 0.47 + 0.026 * x * x + 0.18 * Math.sin(x))
  const far = (x) => 15.71 + 0.17 * Math.sin(1.1 * x) + 0.12 * Math.cos(2.8 * x)
  let previous
  for (let i = 0; i <= 80; i++) {
    const x = -15 + i * 0.38
    const front = Math.min(near(x), 15.09),
      back = far(x)
    const lo = edge(x),
      road = front - 0.66
    const fall = Math.max(0, 1 - Math.min(i, 80 - i) / 6) * 40
    const glow = 0.5 + 0.5 * Math.cos(((x + 0.6) * Math.PI) / 1.2)
    const asphalt = new T.Color(0x63738d).lerp(new T.Color(0xffac57), 0.78 * glow)
    const ice = new T.Color(0x49638d).lerp(new T.Color(0x769cd3), 0.33 + 0.17 * Math.cos(x * 0.75))
    const snowbank = Math.min(1.15, Math.max(0, (road - lo - 1.6) * 0.27))
    const row = [
      [-0.2 + lo, -40, 0x33445a],
      [lo, 0.14 + snowbank, 0x7384a2],
      [road - 0.34, 0.15, 0x7794bc],
      [road - 0.27, 0.11, asphalt],
      [road + 0.26, 0.11, asphalt],
      [road + 0.37, 0.16, snow],
      [front - 0.08, 0.086, 0x7288ad],
      [front, 0, 0x334d75],
      [front + 0.09, 0, ice],
      [(front + back) / 2, 0, 0x7796c6],
      [back - 0.12, 0, 0x6780ad],
      [back, 0, 0x344667],
      [back + 0.17, 0.14, 0x7a97be],
      [17.24, 0.17, 0x849dc8],
      [17.55, -2.9, 0x475874],
      [17.97, -40, 0x33445a],
    ].map(([d, y, col]) => ({ p: [x, y - fall, d], col }))
    if (previous)
      for (let j = 1; j < row.length; j++) {
        const q = [previous[j - 1], previous[j], row[j], row[j - 1]]
        face(
          q.map((r) => r.col),
          q.map((r) => r.p),
          j >= 8 && j <= 11 ? 1 : 0.87 + random() * 0.17
        )
      }
    previous = row
  }

  // 错落布局山墙和阳台。屋脊朝向湖心，屋脚压进雪坡。
  function lodge(x, d, width, floors, depth = 1.16) {
    const h = floors * 0.59 + 0.17,
      front = d - depth * 0.5
    const walls = random() > 0.46 ? 0x68463d : 0x503138
    box(walls, x, h / 2 - 0.1, d, width, h + 0.2, depth)
    for (const s of [-1, 1]) {
      const z = d + s * depth * 0.5
      face(walls, [
        [x - width / 2, h, z],
        [x + width / 2, h, z],
        [x, h + 0.47, z],
      ])
      const half = width / 2 + 0.16
      const slope = (-s * 0.47) / (width / 2)
      box(
        iron,
        x + s * half * 0.5,
        h + 0.47 - (Math.abs(slope) * half) / 2,
        d,
        half,
        0.11,
        depth + 0.35,
        slope
      )
      box(
        snow,
        x + s * half * 0.5,
        h + 0.56 - (Math.abs(slope) * half) / 2,
        d,
        half,
        0.095,
        depth + 0.39,
        slope
      )
    }
    box(0x5f4c56, x - width * 0.29, h + 0.41, d + 0.16, 0.18, 0.66, 0.19)
    box(snow, x - width * 0.29, h + 0.76, d + 0.16, 0.23, 0.06, 0.24)
    for (let i = 0; i < floors; i++) {
      const base = i * 0.59 + 0.15
      const cols = Math.max(3, Math.floor(width / 0.46))
      for (let j = 0; j < cols; j++) {
        const u = x + ((j + 0.5) / cols - 0.5) * width
        box(iron, u, base + 0.31, front, 0.32, 0.37, 0.052)
        box(random() > 0.32 ? gold : 0x2c3247, u, base + 0.31, front - 0.03, 0.24, 0.29, 0.02)
        box(oak, u, base + 0.31, front - 0.05, 0.02, 0.31, 0.022)
      }
      if (i) {
        box(oak, x, base, front - 0.053, width + 0.09, 0.11, 0.23)
        box(snow, x, base + 0.064, front - 0.14, width + 0.08, 0.035, 0.095)
        box(oak, x, base + 0.22, front - 0.158, width, 0.044, 0.038)
        for (let j = -4; j <= 4; j++)
          box(oak, x + (j * width) / 9, base + 0.13, front - 0.154, 0.035, 0.19, 0.035)
      }
    }
    box(gold, x, h + 0.16, front - 0.02, 0.21, 0.19, 0.023)
  }
  for (const [x, w, n] of [
    [-10.4, 2.18, 3],
    [-7.86, 1.7, 2],
    [-2.3, 1.86, 3],
    [0.41, 2.41, 4],
    [2.86, 1.65, 2],
    [6.75, 2.43, 3],
    [9.6, 1.8, 4],
  ]) {
    lodge(x, 16.59, w, n)
    // 对岸灯光在薄冰里的短倒影。远离岸线后明度衰减。
    for (let i = 0; i < 24; i++) {
      const u = x + (random() - 0.5) * w * 0.84,
        t = random() ** 2
      const d = far(u) - 0.16 - t * 1.51
      if (d < near(u) + 0.12) continue
      const length = 0.035 + random() * 0.17
      const color = new T.Color(0x718ec0).lerp(new T.Color(gold), (0.9 - 0.77 * t) * random())
      face(color, [
        [u - length, 0.012, d],
        [u, 0.012, d + 0.044],
        [u + length, 0.012, d],
        [u, 0.012, d - 0.044],
      ])
    }
  }
  lodge(5.69, 9.28, 2.56, 3, 1.74)
  lodge(8.82, 10.37, 2.47, 4, 1.64)
  for (let i = -4; i <= 4; i++) {
    const x = i * 2.4 - 0.6,
      d = Math.min(15.09, near(x)) - 0.33
    box(iron, x, 0.5, d, 0.045, 0.8, 0.045)
    box(iron, x, 0.15, d, 0.1, 0.21, 0.1)
    box(0xffdc96, x, 0.96, d, 0.14, 0.2, 0.14)
    box(iron, x, 1.085, d, 0.25, 0.07, 0.25)
    box(snow, x, 1.133, d, 0.21, 0.05, 0.21)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setIndex(indices)
  group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  const pines = [
    [-11.94, 16.35, 2.65],
    [-9.16, 16.42, 2.25],
    [-6.18, 16.84, 2.45],
    [-5.63, 16.37, 1.4],
    [-4.25, 16.38, 1.9],
    [4.5, 16.51, 1.93],
    [5.13, 16.74, 1.55],
    [3.45, 8.13, 2.75],
    [7.31, 8.32, 2.47],
    [10.54, 9.04, 3.41],
  ]
  const grove = new T.InstancedMesh(
    spruce(T, 631, 1),
    new T.MeshLambertMaterial({ vertexColors: true }),
    pines.length
  )
  const pose = new T.Object3D()
  pines.forEach(([x, d, size], i) => {
    pose.position.set(x, 0, -d)
    pose.scale.setScalar(size)
    pose.rotation.y = random() * Math.PI * 2
    pose.updateMatrix()
    grove.setMatrixAt(i, pose.matrix)
  })
  group.add(grove)
  return group
}
