/** @file 阿尔卑斯小屋侧窗的圣诞松枝花环。枝叶、蝴蝶结和灯珠合并为单个网格。 */
import * as T from 'three'

// 让球的两极沿 X 轴，便于沿松枝的长度收尖。原型只读，不挂入场景。
const round = new T.SphereGeometry(1, 6, 4).rotateZ(-Math.PI / 2)
const pine = [0x1c5741, 0x317453, 0x226446, 0x3f805d]

/**
 * 生成沿窗框下垂的松枝和缎带。原点是上沿中心，+Z 朝室内，灯珠中心保存在 userData.bulbs。
 * @param {number} length 横向挂幅，单位为米，普通窗为 2.6，全景窗为 4.9。
 * @returns {T.Mesh} 有独立材质的窗幔，可随所在墙面一同变淡。
 */
export function garland(length) {
  const vertices = [],
    colors = [],
    indices = [],
    bulbs = []
  const color = new T.Color()
  const { position } = round.attributes
  // 枝叶和缎带以两端不等宽的椭球拼成。将来自左上方的明暗烘进顶点，省去逐帧灯光计算。
  function oval(ink, x, y, z, a, b = a, d = b, turn = 0, taper = 0, lit = false) {
    const base = vertices.length / 3
    const c = Math.cos(turn),
      s = Math.sin(turn)
    color.set(ink)
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i),
        w = position.getZ(i)
      const width = 1 - u * taper
      const dx = a * u,
        dy = b * v * width
      vertices.push(x + c * dx - s * dy, y + s * dx + c * dy, z + d * w * width)
      const light = Math.max(0, -0.32 * (c * u - s * v) + 0.62 * (s * u + c * v) + 0.72 * w)
      const shade = lit ? 1 : 0.42 + 0.79 * light
      const shine = lit ? Math.max(0, w) ** 2 : 0.09 * light ** 12
      colors.push(color.r * shade + shine, color.g * shade + shine, color.b * shade + shine)
    }
    for (const index of round.index.array) indices.push(base + index)
  }

  function ribbon(x) {
    // 黄铜挂钩从木框上沿探出，托住松枝与绳结。
    oval(0xe0a147, x, -0.044, 0.036, 0.011, 0.044, 0.0415)
    for (const side of [-1, 1]) {
      // 缎带末端垂到枝下，双层绳圈与暗红的内褶朝向室内。
      oval(0xab1f35, x + side * 0.034, -0.134, 0.073, 0.076, 0.022, 0.014, -side * 1.12, -side * 0.38)
      oval(0xe23939, x + side * 0.049, -0.073, 0.088, 0.053, 0.046, 0.027, side * 0.27, -side * 0.38)
      oval(0x981f33, x + side * 0.047, -0.076, 0.112, 0.031, 0.013, 0.006, side * 0.19, -side * 0.32)
    }
    oval(0xef3b35, x, -0.082, 0.101, 0.029, 0.033, 0.024)
    oval(0xffcc59, x, -0.082, 0.121, 0.012, 0.012, 0.009)
  }
  const arches = length > 3 ? 3 : 2
  const span = (length - 0.202) / arches
  const bunches = Math.ceil(span / 0.17)
  const lamps = Math.round(span / 0.22)
  const sag = 0.105
  const height = (t) => -0.091 - 4 * sag * t * (1 - t)
  const slope = (t) => Math.atan((4 * sag * (2 * t - 1)) / span)
  for (let arc = 0; arc < arches; arc++) {
    const start = (arc - arches / 2) * span
    ribbon(start)
    for (let i = 0; i < bunches; i++) {
      const t = (i + 0.5) / bunches,
        x = start + t * span,
        y = height(t),
        turn = slope(t)
      // 一根深色主枝和两侧错开的针叶束向每一段的中间汇拢。
      const flow = t < 0.5 ? 1 : -1
      oval(0x113e34, x, y, 0.04, 0.134, 0.047, 0.036, turn)
      for (const side of [-1, 1]) {
        const index = (i * 3 + arc + (side > 0 ? 2 : 0)) % pine.length
        oval(
          pine[index],
          x - side * 0.019,
          y + side * 0.022,
          0.054,
          0.087,
          0.035,
          0.032,
          turn + side * flow * 0.57,
          0.39 * flow
        )
      }
    }
    // 红果每簇三颗，错开穿行在松枝前方的小灯。
    for (const t of [0.29, 0.71]) {
      const x = start + t * span,
        y = height(t) + 0.026
      oval(0xb31b2b, x - 0.018, y, 0.081, 0.019)
      oval(0xf44832, x + 0.018, y + 0.003, 0.088, 0.02)
      oval(0xe82d28, x, y + 0.028, 0.091, 0.018)
    }
    for (let i = 1; i <= lamps; i++) {
      const t = i / (lamps + 1),
        x = start + t * span,
        y = height(t) - 0.016 + Math.cos(i * Math.PI) * 0.011
      bulbs.push(new T.Vector3(x, y, 0.092))
      oval(i % 2 ? 0xffbf49 : 0xffe7a6, x, y, 0.092, 0.023, 0.027, 0.024, 0, 0, true)
    }
  }
  ribbon((span * arches) / 2)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true }))
  mesh.userData.bulbs = bulbs
  return mesh
}
