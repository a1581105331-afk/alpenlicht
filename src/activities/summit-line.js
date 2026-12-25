/** @file 观景索道。车厢和钢索按同一剖面取样，整组可随乘车阶段装卸。 */
import * as T from 'three'
import { groundHeight } from '../world/terrain.js'

const supports = [0, 0.34, 0.69, 1],
  levels = [21, 26, 32.6, 39],
  hanger = 4.2,
  spacing = 5,
  inset = 0.84,
  sides = [-1, 1]
const iron = 0x343848,
  steel = 0x6d7b8b,
  oak = 0x9d5c35,
  beam = 0x603628,
  gold = 0xe5ae52,
  snow = 0xe7f0fc,
  pine = 0x195040,
  cream = 0xffeac4,
  amber = 0xffcf76

/**
 * 沿上行线计算地板中心。各跨端点落在托架上，跨内按跨度平方计算抛物线垂度。
 * @param {number} progress 水平行程比例，范围为 0 至 1。
 * @returns {{x:number,y:number,z:number}} 世界坐标，单位为米。
 */
function railAt(progress) {
  const p = T.MathUtils.clamp(progress, 0, 1)
  const i = p < supports[1] ? 0 : p < supports[2] ? 1 : 2
  const a = supports[i],
    b = supports[i + 1]
  const y = levels[i] + ((levels[i + 1] - levels[i]) * (p - a)) / (b - a) - 32 * (p - a) * (b - p)
  return { x: 102 * p, y, z: 0 }
}

// 索道沿山谷东侧向南延伸。站房、地脚与滑轮都按相同坐标系转换，钢索不会穿越取景台。
const axisX = 67,
  axisZ = -19
const footHeight = (x, z, town) => groundHeight(axisX - z, axisZ + x, town)

/**
 * 查询上、下行车厢在小镇里的世界坐标。上站地面与通往第一机位的木桥齐平。
 * @param {number} progress 对应车道自下而上的进度。
 * @param {boolean} down 是否查询下行轨道。
 * @returns {{x:number,y:number,z:number}} 车厢地板中心。
 */
export function cableAt(progress, down = false) {
  const { x, y } = railAt(progress)
  return { x: axisX + (down ? 0 : spacing), y, z: axisZ + x }
}

// 全线静态构件按几何和材质合批。发光窗、灯泡不使用实时光源。
function foundry() {
  const blocks = [],
    rods = [],
    panes = [],
    bulbs = []
  const pose = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0),
    direction = new T.Vector3()
  function add(list, color, w, h, d) {
    pose.scale.set(w, h, d)
    pose.updateMatrix()
    list.push([pose.matrix.clone(), color])
  }
  function box(color, x, y, z, w, h, d, rx = 0, lit = false) {
    pose.position.set(x, y, z)
    pose.rotation.set(rx, 0, 0)
    add(lit ? panes : blocks, color, w, h, d)
  }
  function rod(color, a, b, r, round = r >= 0.18) {
    direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = direction.length()
    pose.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    pose.quaternion.setFromUnitVectors(axis, direction.normalize())
    // 桁架、吊杆与灯串用方材，仅滑轮、钟面和两种钢索保留圆截面。
    if (round) add(rods, color, r, length + 0.002, r)
    else add(blocks, color, r * 1.6, length + 0.002, r * 1.6)
  }
  function light(color, x, y, z, r) {
    pose.position.set(x, y, z)
    pose.rotation.set(0, 0, 0)
    add(bulbs, color, r, r, r)
  }
  function finish(group) {
    const metal = new T.MeshLambertMaterial(),
      glow = new T.MeshBasicMaterial(),
      cube = new T.BoxGeometry(),
      gem = new T.IcosahedronGeometry(1),
      tint = new T.Color()
    function batch(list, geometry, material) {
      const mesh = new T.InstancedMesh(geometry, material, list.length)
      list.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.set(color))
      })
      group.add(mesh)
    }
    batch(blocks, cube, metal)
    batch(rods, new T.CylinderGeometry(1, 1, 1, 10), metal)
    batch(panes, cube, glow)
    batch(bulbs, gem, glow)
    // 小灯的第二层光晕穿过薄雾仍可见，和灯芯共用实例位置与颜色。
    const halo = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.15,
    })
    for (const [matrix] of bulbs) matrix.scale(direction.setScalar(2.2))
    batch(bulbs, gem, halo)
  }
  return { box, rod, light, finish }
}

function cables({ rod }) {
  // 中间细索走独立导轮，外侧承载索始终给车厢的滑轮与吊臂留出通道。
  for (const lane of [0, -spacing, -inset, inset - spacing]) {
    const inner = lane < 0 && lane > -spacing
    const point = (p) => {
      const { x, y, z } = railAt(p)
      return [x, y + hanger + (inner ? 0.225 : 0), z + lane]
    }
    let prev = point(0)
    for (let i = 1; i < supports.length; i++) {
      // 一跨分成十二段，车厢吊臂和可见钢索之间的最大偏差小于一厘米。
      for (let j = 1; j <= 12; j++) {
        const next = point(T.MathUtils.lerp(supports[i - 1], supports[i], j / 12))
        rod(iron, prev, next, inner ? 0.023 : 0.044, true)
        prev = next
      }
    }
  }
}

// 格构柱在两股道之间收窄，横担高于车顶滑轮。正中会车时两侧均无遮挡。
function tower({ box, rod, light }, town, progress) {
  const p = railAt(progress)
  const x = p.x,
    z = p.z - spacing / 2,
    top = p.y + hanger + 1.14
  const bottom = footHeight(x, z, town) + 0.65
  const tiers = Math.ceil((top - bottom) / 3.3)
  const foot = (s, t, k) => {
    const u = k / tiers,
      width = 0.18 + 0.97 * (1 - u) ** 2
    return [x + s * width, bottom + (top - bottom) * u, z + t * width]
  }
  for (const s of sides) {
    for (const t of sides) {
      const a = foot(s, t, 0)
      const base = footHeight(a[0], a[2], town) - 0.65
      box(steel, a[0], (bottom + base) / 2, a[2], 0.77, bottom - base, 0.77)
      box(snow, a[0], bottom, a[2], 0.81, 0.105, 0.81)
      for (let k = 0; k < tiers; k++) {
        const v = foot(s, t, k)
        rod(iron, v, foot(s, t, k + 1), 0.103)
        const target = k % 2 ? foot(-s, t, k + 1) : foot(s, -t, k + 1)
        rod(steel, v, target, 0.057)
        if (s < 0) rod(iron, v, foot(1, t, k), 0.071)
        if (t < 0) rod(iron, v, foot(s, 1, k), 0.071)
      }
    }
    box(iron, x + s * 0.33, top, z, 0.22, 0.28, 5.43)
    box(snow, x + s * 0.33, top + 0.155, z, 0.24, 0.068, 5.47)
    rod(steel, [x, top - 1.7, z], [x, top, z + s * 1.95], 0.113)
    const offset = z + s * (spacing / 2 - inset)
    box(steel, x, top, offset, 0.93, 0.21, 0.53)
    box(steel, x, top - 0.51, offset - s * 0.16, 0.27, 1.1, 0.15)
    box(iron, x, top - 1.14, offset - s * 0.16, 1.35, 0.16, 0.18)
    for (const j of [-1, 0, 1]) {
      const u = x + j * 0.45
      const at = railAt(progress + j * 0.0045)
      const h = at.y + hanger,
        v = at.z - spacing / 2 + s * (spacing / 2 - inset)
      rod(iron, [u, top - 1.14, offset - s * 0.16], [u, h, v], 0.067)
      rod(steel, [u, h, v - s * 0.11], [u, h, v + s * 0.07], 0.205)
      rod(gold, [u, h, v + s * 0.07], [u, h, v + s * 0.11], 0.088)
    }
    light(0xff552a, x, top + 0.19, z + s * 2.58, 0.105)
  }
  box(iron, x, top - 1.7, z, 0.58, 0.16, 0.58)
  box(iron, x, top, z, 1.13, 0.24, 1.06)
}

// 梁柱跨在列车轨道两侧，近地桁架不横穿铁轨。每根基础独立按雪面高度落脚。
function trestle({ box, rod }, town, x, y, z) {
  const h = y - 0.59
  for (const t of sides) {
    const v = z + t * 4.59
    for (const s of sides) {
      const u = x + s * 2.32
      const base = footHeight(u, v, town) - 1.05
      box(0x6f7280, u, (h + base) / 2, v, 0.83, h - base, 0.83)
      box(iron, u, h - 0.14, v, 1.07, 0.35, 1.07)
      const n = Math.ceil((h - 1 - base) / 5.2)
      for (let j = 0; j < n; j++) {
        const rise = (h - 1 - base) / n
        const level = base + 1 + j * rise
        rod(beam, [u, level, v], [x - s * 2.32, level + rise, v], 0.165)
      }
      rod(beam, [u, h - 4.7, v], [u, h, v - 4 * t], 0.185)
    }
    box(beam, x, h, v, 6.06, 0.44, 0.62)
  }
}

function station(kit, town, end) {
  const { box, rod, light } = kit
  const { x, y, z: lane } = railAt(end)
  const sign = end ? 1 : -1,
    z = lane - spacing / 2
  const accent = [0xc83635, 0xd68c27, 0x147256][town]
  // 以两线中点为基准，沿 X 向站内延伸。所有墙面、立柱均在端门以外。
  const at = (u, v, w) => [x + u * sign, y + v, z + w]
  const block = (ink, u, v, w, ...size) => box(ink, ...at(u, v, w), ...size)
  const post = (ink, a, b, r, round) => rod(ink, at(...a), at(...b), r, round)
  trestle(kit, town, x + 5.12 * sign, y, z)
  block(beam, 5.12, -0.31, 0, 6.22, 0.5, 11.18)
  block(gold, 2.02, -0.15, 0, 0.085, 0.085, 11.18)
  for (let i = -20; i <= 20; i++) block(i % 2 ? oak : 0xae7046, 5.12, -0.035, i * 0.27, 6.2, 0.07, 0.264)

  // 两根索在站内绕同一个水平迂回轮，悬挂点前方不设横墙。
  for (const s of sides) {
    post(iron, [0, hanger, s * 2.5], [3.2, hanger, s * 2.5], 0.044, true)
    const w = s * (spacing / 2 - inset)
    post(iron, [0, hanger + 0.225, w], [3.2, hanger + 0.225, w], 0.023, true)
  }
  post(iron, [3.2, 4.36, 0], [3.2, 4.49, 0], spacing / 2 - inset)
  post(iron, [3.2, 4.1, 0], [3.2, 4.31, 0], 2.49)
  post(accent, [3.2, 4.02, 0], [3.2, 4.11, 0], 2.42)
  post(gold, [3.2, 3.95, 0], [3.2, 4.03, 0], 0.63)
  post(steel, [3.2, 4.29, 0], [3.2, 5.63, 0], 0.31)

  // 斜坡积雪屋面、深檐木梁和两面的吊灯。
  for (const s of sides) {
    const pitch = s * 0.29
    block(beam, 3.24, 5.82, s * 3.12, 10.9, 0.35, 6.58, pitch)
    block(snow, 3.24, 6.08, s * 3.18, 11, 0.26, 6.7, pitch)
    block(oak, 3.24, 4.87, s * 6.19, 10.95, 0.3, 0.22)
    for (const u of [2.44, 7.77]) {
      block(beam, u, 2.57, s * 5.13, 0.33, 5.14, 0.33)
      block(accent, u, 0.34, s * 5.13, 0.4, 0.68, 0.4)
      block(gold, u, 0.7, s * 5.13, 0.41, 0.07, 0.41)
      post(oak, [u, 3.62, s * 5.13], [u, 5.54, s * 2.97], 0.128)
    }
    block(beam, 5.1, 0.96, s * 5.24, 5.38, 0.14, 0.18)
    block(snow, 5.1, 1.055, s * 5.24, 5.44, 0.08, 0.21)
    for (let i = 1; i < 14; i++) block(oak, 2.44 + i * 0.38, 0.48, s * 5.24, 0.103, 0.96, 0.115)
    post(iron, [2.41, 3.9, s * 4.75], [2.41, 5.34, s * 4.75], 0.031)
    for (const h of [3.42, 3.94]) block(iron, 2.41, h, s * 4.75, 0.48, 0.085, 0.48)
    block(amber, 2.41, 3.68, s * 4.75, 0.34, 0.48, 0.34, 0, true)
    // 两侧檐边绕过车厢，灯串随跨距自然下垂。
    for (let i = 0; i < 2; i++) {
      let last
      for (let j = 0; j <= 10; j++) {
        const u = j / 10
        const here = at(-2.1 + 5.3 * (i + u), 4.78 - 1.62 * u * (1 - u), s * 6.21)
        if (last) rod(pine, last, here, 0.054)
        if (j < 10) light(j % 3 ? amber : cream, ...here, 0.084)
        last = here
      }
    }
    // 车窗上沿可见的悬挂雪晶。灯穗在主视线的上方，避免遮住山峰。
    const w = s * 6.21
    post(iron, [0.55, 4.15, w], [0.55, 4.49, w], 0.016)
    for (let j = 0; j < 6; j++) {
      const angle = (Math.PI * j) / 3
      const u = 0.55 + 0.27 * Math.sin(angle),
        v = 3.9 + 0.27 * Math.cos(angle)
      post(gold, [0.55, 3.9, w], [u, v, w], 0.022)
      light(cream, ...at(u, v, w), 0.044)
    }
    light(amber, ...at(0.55, 3.9, w), 0.079)
  }
  block(beam, 3.24, 5.45, 0, 0.46, 0.36, 8.8)
  // 木板等候室，暖窗前保留长凳，中央用铜边站钟指示时间。
  block(beam, 7.72, 2.55, 0, 0.25, 5.1, 10.32)
  for (let i = -15; i <= 15; i++) {
    const h = 6.65 - 0.098 * Math.abs(i)
    block(i % 2 ? oak : 0xb57042, 7.54, h / 2, i * 0.327, 0.12, h, 0.316)
  }
  for (const s of sides) {
    const w = s * 2.66
    block(beam, 7.45, 2.13, w, 0.19, 2.21, 2.97)
    block(amber, 7.33, 2.13, w, 0.096, 1.94, 2.72, 0, true)
    for (const j of [-1, 1]) block(beam, 7.24, 2.13, w + j * 0.46, 0.1, 1.95, 0.075)
    block(beam, 7.23, 2.55, w, 0.1, 0.097, 2.72)
    for (const j of [-1, 1]) block(beam, 6.59, 0.25, w + j * 0.82, 0.42, 0.5, 0.15)
    block(oak, 6.59, 0.54, w, 0.58, 0.12, 2.5)
    block(accent, 6.81, 0.91, w, 0.11, 0.48, 2.5)
    block(0xc32b34, 2.25, 2.54, s * 5.13, 0.14, 0.83, 0.83)
    block(cream, 2.16, 2.54, s * 5.13, 0.06, 0.56, 0.17, 0, true)
    block(cream, 2.16, 2.54, s * 5.13, 0.06, 0.17, 0.56, 0, true)
  }
  post(gold, [7.51, 2.63, 0], [7.24, 2.63, 0], 0.8)
  post(cream, [7.24, 2.63, 0], [7.19, 2.63, 0], 0.696)
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * i) / 6
    block(iron, 7.15, 2.63 + 0.58 * Math.cos(angle), 0.58 * Math.sin(angle), 0.08, 0.113, 0.05, angle)
  }
  post(iron, [7.12, 2.63, 0], [7.12, 2.93, -0.22 * sign], 0.045)
  post(iron, [7.12, 2.63, 0], [7.12, 2.86, 0.44 * sign], 0.03)
}

/**
 * 同一批次绘制两端车站和两座索塔。反向车共享上行车的几何及材质。
 * @param {number} town 小镇编号，决定地基高度和木饰颜色。
 * @param {T.Group} cabin 上行车，原点位于车厢地板中心。
 * @returns {{group:T.Group, update:function(number):T.Group}} 索道组和按行程同步双车的函数。
 */
export function createLine(town, cabin) {
  const group = new T.Group(),
    other = cabin.clone(),
    kit = foundry()
  group.position.set(axisX, 0, axisZ)
  group.rotation.y = -Math.PI / 2
  cabin.rotation.y = other.rotation.y = Math.PI
  group.add(cabin, other)
  cables(kit)
  for (const p of supports.slice(1, -1)) tower(kit, town, p)
  station(kit, town, 0)
  station(kit, town, 1)
  kit.finish(group)
  function update(progress) {
    const up = railAt(progress),
      down = railAt(1 - progress)
    cabin.position.set(up.x, up.y, up.z - spacing)
    other.position.set(down.x, down.y, down.z)
    return cabin
  }
  update(0)
  return { group, update }
}
