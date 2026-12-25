/** @file 穆奥塔斯穆拉佑方向的恩加丁湖谷。冰面、石滩、灯路和山脊由同一片地形连续起伏。 */
import * as T from 'three'
import { spruce } from '../world/spruce.js'

const { sin, cos, PI, abs, max, min, exp } = Math
const { smoothstep } = T.MathUtils
const haze = new T.Color(0x456589)
const moon = new T.Color(0x8eb9da)
const snow = new T.Color(0x7291b5)
const rock = new T.Color(0x182a40)
const edgeIce = new T.Color(0x1b3048)
const amber = new T.Color(0xe5a363)

// 三个冰湖错开分布。沿湖公路的弯道半径大于岸线，过石滩时也保持连续。
function section(v) {
  const t = (v - 4.48) / 2.58
  const bowl = min(2, max(0, Math.floor(t)))
  const span = sin((t - bowl) * PI)
  const center = 1.73 + 0.33 * (v - 5) + 0.88 * cos((v - 5.59) * 1.21)
  const width = max(0, span) ** 0.51 * [2.47, 2.29, 2.56][bowl]
  const road = 4.81 + 0.34 * (v - 5) + 0.96 * cos((v - 5.68) * 1.17)
  const level = -0.76 + 0.42 * smoothstep(t, 0.92, 1.08) + 0.48 * smoothstep(t, 1.92, 2.08)
  return { center, width, road, level }
}

// 背光的实心雪松按同一树种实例化。靠近镜头的林缘留出不规则间隙，树冠避开光带。
function conifers(trees) {
  const forest = new T.InstancedMesh(
    spruce(T, 325, 1),
    new T.MeshLambertMaterial({ vertexColors: true, color: 0xc2d7ee }),
    trees.length
  )
  const pose = new T.Object3D()
  trees.forEach(({ x, y, z, h, yaw }, i) => {
    pose.position.set(x, y - 0.068, z)
    pose.scale.set(h * 0.85, h, h * 0.85)
    pose.rotation.y = yaw
    pose.updateMatrix()
    forest.setMatrixAt(i, pose.matrix)
  })
  return forest
}

/**
 * 依照发卡弯内的净空展开三段湖面。x 向东，v 沿斜向的谷底推进，最外圈接回原来的山脊。
 * @param {{x:number,y:number,z:number}} stop 松岭镇第三机位的落脚点。
 * @returns {T.Group} 由小镇观景控制器负责装卸和释放的完整地形。
 */
export function createEngadin(stop) {
  const group = new T.Group()
  group.name = 'Upper Engadin lakes'
  group.position.set(stop.x, stop.y, stop.z)
  const xyz = [],
    rgb = [],
    indices = [],
    slopes = [],
    trees = []
  let seed = 83529
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const dye = new T.Color()
  function point(x, y, v, tint, light = 1) {
    xyz.push(x, y, -v - 0.3 * x)
    dye.set(tint).multiplyScalar(light)
    rgb.push(dye.r, dye.g, dye.b)
    return xyz.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  function lamp(x, y, v) {
    let prev
    for (const [radius, h, ink] of [
      [0.012, -0.036, 0x293641],
      [0.012, 0.09, 0x676658],
      [0.034, 0.104, 0xffac43],
      [0.022, 0.144, 0xfff1d0],
      [0.038, 0.149, 0x6f8095],
      [0, 0.179, 0x8499aa],
    ]) {
      const ring = []
      for (let j = 0; j < 4; j++)
        ring.push(point(x + radius * cos((j * PI) / 2), y + h, v + radius * sin((j * PI) / 2), ink))
      if (prev) for (let j = 0; j < 4; j++) quad(prev[j], prev[(j + 1) % 4], ring[(j + 1) % 4], ring[j])
      prev = ring
    }
  }

  let previous
  const steps = 108
  for (let i = 0; i <= steps; i++) {
    const v = 2.55 + i * 0.11
    const { center, width, road, level } = section(v)
    const row = []
    const valley = smoothstep(v, 2.93, 5.03) * (1 - smoothstep(v, 11.85, 14.43))
    const dusk = smoothstep(v, 4, 12)
    const nearLamp = abs(((i + 2) % 7) - 3)
    // 中部以公路为基准向两侧布点，窄路两边加密。岸线独立采样，避免水边和灯路一起拉伸。
    for (let j = -60; j <= 41; j++) {
      const k = abs(j)
      const side = j < 0 ? -1 : 1
      const limit = j < 0 ? 60 : 41
      const edge = j < 0 ? -3.54 : 14.8
      const delta = k <= 2 ? 0.081 * k : 0.162 + ((k - 2) / (limit - 2)) * (abs(road - edge) - 0.162)
      const x = road + side * delta
      const z = -v - 0.3 * x
      const shore =
        abs(x - center) -
        width +
        0.13 * sin(7.21 * v + 0.9 * x) +
        0.065 * sin(13 * v - 4.6 * x) +
        0.044 * cos(11 * x)
      const margin = smoothstep(x, -2.87, 0.14) * (1 - smoothstep(x, 10.7, 14.8))
      // 陡坡收进两道缓行的积雪脊线。低处顺着原山体延展，避免平台旁出现切面。
      const west = exp(-(((x + 0.33 + 0.36 * cos(v * 1.14)) / 2.13) ** 2)) * (1.15 + 0.36 * sin(v * 1.54))
      const east = smoothstep(x, 5.85, 10.81) * (1.52 + 0.48 * sin(v * 1.24 + x * 0.27))
      const fold =
        0.2 * cos(v * 2.16 + x * 0.88) + 0.11 * sin(v * 4.16 - x * 2.49) + 0.057 * cos(v * 10.2 + x * 5.65)
      const ridge =
        (west + east) * (0.83 + fold) * smoothstep(shore, 0.12, 2.4) * smoothstep(delta, 0.1, 0.86)
      const sideDrop = (1 - margin) ** 2 * (x < 0 ? 5.3 : 13)
      const endDrop = (1 - valley) ** 2 * (i < 35 ? 5.8 : 11)
      const drop = max(sideDrop, endDrop)
      const bank = smoothstep(shore, -0.06, 0.27)
      const rise = bank * (0.06 + 0.047 * fold + 0.055 * smoothstep(shore, 0.25, 1.5)) + ridge
      const height = level + rise - drop
      const tint = new T.Color()
      let light = 1
      if (shore < 0.04 && width > 0.12 && valley > 0.75) {
        // 冰缘较暗，月下的碎光沿谷底延伸。相邻像素使用不同强度，避免重复的横条纹。
        const dx = x + 0.318 * z
        const ripple = 0.61 + 0.12 * sin(22.9 * z + 6.6 * x) + 0.25 * random()
        tint
          .set(0x365e88)
          .lerp(haze, 0.4 * dusk)
          .lerp(moon, 0.14 + dusk * 0.14 + exp(-dx * dx * 3.2) * ripple * 0.64)
          .lerp(edgeIce, smoothstep(shore, -0.41, 0.03) * 0.93)
        light = 0.86 + random() * 0.16
      } else {
        const patch = 0.22 + 0.14 * sin(x * 5.87 + v) + 0.24 * random() + 0.11 * cos(v * 7.4 - x * 1.21)
        tint
          .set(0x162d46)
          .lerp(haze, 0.28 * dusk)
          .lerp(snow, min(0.96, max(0, patch + 0.37 * ridge)))
        // 林脊上的破雪和岸脚的暗边保留湖盆轮廓，陡坡向下过渡到裸岩。
        const ledge = smoothstep(shore, 0.08, 0.36) * smoothstep(ridge + fold, 0.54, 1.8)
        tint.lerp(rock, 0.88 * smoothstep(drop, 0.12, 1.6) + 0.1 * ledge)
        light = (0.73 + 0.26 * fold + 0.17 * random()) * (0.64 + 0.36 * bank)
      }
      if (k <= 2 && valley > 0.8) {
        const glow = exp(-0.5 * nearLamp * nearLamp - 0.34 * (j - 1) ** 2)
        tint.set(k < 2 ? 0x485977 : 0x2f435b).lerp(amber, 0.78 * glow)
        light = 0.75 + 0.25 * glow
        if (j === 1 && nearLamp === 0 && valley > 0.96) lamp(x, height, v)
      }
      if (shore > 0.28 && delta > 0.33 && valley > 0.9 && margin > 0.72 && random() < 0.084) {
        const h = (0.26 + 0.68 * random()) * (1 - 0.39 * dusk)
        if (trees.every((p) => (x - p.x) ** 2 + (z - p.z) ** 2 > (h + p.h) ** 2 * 0.026))
          trees.push({ x, y: height, z, h, yaw: random() * PI * 2 })
      }
      const vertex = point(x, height, v, tint, light)
      if (k > 2 && shore >= 0.04) slopes.push(vertex)
      row.push(vertex)
    }
    if (previous) for (let j = 1; j < row.length; j++) quad(previous[j - 1], previous[j], row[j], row[j - 1])
    previous = row
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setIndex(indices)
  // 顶点法线只用于烘焙月光。跳过灯路与冰面，避免远岸像一整块平滑的蓝色幕布。
  geometry.computeVertexNormals()
  const { normal, color } = geometry.attributes
  const direction = new T.Vector3(0.26, 0.62, -0.74).normalize()
  const n = new T.Vector3()
  for (const i of slopes) {
    const strength = 0.53 + 0.95 * max(0, n.fromBufferAttribute(normal, i).dot(direction))
    dye.fromBufferAttribute(color, i).multiplyScalar(strength)
    color.setXYZ(i, dye.r, dye.g, dye.b)
  }
  geometry.deleteAttribute('normal')
  group.add(
    new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })),
    conifers(trees)
  )
  return group
}
