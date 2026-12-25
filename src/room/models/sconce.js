/** @file 侧窗立柱上的黄铜壁灯。灯罩、金属骨架与冬青装饰共用一份网格。 */
import * as T from 'three'

const bead = new T.SphereGeometry(1, 6, 4).rotateY(Math.PI / 6)
const brass = 0xb27432,
  gold = 0xf6c16a,
  bronze = 0x663714

/**
 * 按车制轮廓拼出一盏壁灯。以灯罩中心为横纵原点，背面贴墙，+Z 朝向室内。
 * @returns {T.Mesh} 使用顶点色的单网格壁灯，尺寸约为 0.28 × 0.48 × 0.2 米。
 */
export function sconce() {
  const vertices = [],
    colors = [],
    indices = []
  const color = new T.Color()
  // 轮廓和小装饰用毫米标注，写入场景时统一换算成米。
  function vertex(x, y, z, ink, light, shine = 0) {
    vertices.push(x / 1000, y / 1000, z / 1000)
    color.set(ink)
    colors.push(color.r * light + shine, color.g * light + shine, color.b * light + shine)
  }
  function oval(x, y, z, w, h, d, ink) {
    const base = vertices.length / 3
    const { position } = bead.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i),
        f = position.getZ(i)
      const sun = Math.max(0, -0.46 * u + 0.63 * v + 0.62 * f)
      vertex(x + w * u, y + h * v, z + d * f, ink, 0.45 + 0.67 * sun, 0.26 * sun ** 8)
    }
    for (const index of bead.index.array) indices.push(base + index)
  }

  // 贴墙的椭圆底座、内圈和托臂。
  oval(0, 0, 14, 89, 240, 14, bronze)
  oval(0, 0, 20, 78, 228, 17, brass)
  oval(0, -142, 65, 33, 24, 61, bronze)
  for (const s of [-1, 1]) oval(0, 204 * s, 31, 10, 10, 8, gold)

  // 每圈依次给出高度、半宽、半深、颜色及是否为透光玻璃。下托盘与上檐都留有卷边。
  const profile = [
    [-203, 0, 0, brass],
    [-186, 22, 18, gold],
    [-167, 17, 14, bronze],
    [-154, 37, 31, brass],
    [-131, 89, 67, bronze],
    [-123, 98, 72, gold],
    [-113, 96, 70, brass],
    [-109, 82, 60, bronze],
    [-99, 90, 65, 0xffc267, true],
    [-65, 99, 71, 0xffeab6, true],
    [14, 111, 78, 0xfff9df, true],
    [85, 115, 80, 0xffe398, true],
    [109, 109, 76, 0xfbb758, true],
    [111, 121, 83, bronze],
    [118, 140, 90, gold],
    [128, 138, 89, brass],
    [131, 123, 80, bronze],
    [154, 82, 57, brass],
    [176, 48, 35, gold],
    [181, 49, 36, bronze],
    [187, 36, 27, gold],
    [201, 15, 12, brass],
    [203, 0, 0, bronze],
  ]
  // 每个象限留一条窄棱做铜框，两侧与玻璃共边，从斜侧看也不会穿插或闪烁。
  const angles = []
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    angles.push(a, a + 0.74, a + 0.83)
  }
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i],
      b = angles[i + 1] ?? 2 * Math.PI
    const rib = i % 3 === 1
    const base = vertices.length / 3
    for (const [j, [y, w, d, ink, glass]] of profile.entries()) {
      for (const angle of [a, b]) {
        const u = Math.sin(angle),
          v = Math.cos(angle)
        // 冷暖明暗烘进顶点，保留金属反光和灯罩中心较亮的乳白色。
        const sun = Math.max(0, 0.78 * v - 0.62 * u)
        const lit = glass && !rib
        const shade = lit ? 0.84 + 0.16 * Math.abs(v) : 0.48 + 0.57 * sun
        vertex(u * w, y, 108 + v * d, glass && rib ? brass : ink, shade, lit ? 0 : 0.23 * sun ** 12)
      }
      if (j === 0) continue
      const p = base + 2 * j
      if (j > 1) indices.push(p - 2, p - 1, p)
      if (w) indices.push(p - 1, p + 1, p)
    }
  }
  oval(0, 212, 108, 19, 19, 19, gold)

  // 冬青叶沿中脉折起，两侧的尖齿向托盘外伸出。
  for (const s of [-1, 1]) {
    const start = vertices.length / 3
    vertex(s * 63, -127, 191, 0x4e9859, 1)
    const edge = [
      [8, -146],
      [40, -160],
      [63, -147],
      [87, -153],
      [95, -133],
      [118, -133],
      [136, -103],
      [105, -110],
      [96, -94],
      [73, -110],
      [49, -101],
      [42, -122],
    ]
    for (const [i, [x, y]] of edge.entries()) {
      vertex(s * x, y, 183 - x * 0.21, 0x237453, y > -121 ? 1 : 0.58)
      const a = start + i + 1,
        b = start + ((i + 1) % edge.length) + 1
      if (s > 0) indices.push(start, a, b)
      else indices.push(start, b, a)
    }
    oval(s * 15, -144, 182, 16, 16, 16, 0xdf3031)
  }
  oval(0, -123, 186, 15, 15, 15, 0xf65035)

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true }))
}
