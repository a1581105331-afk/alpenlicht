/** @file 同镇玩家的匿名昵称、姿态插值与合批绘制。 */

import { messages } from '../i18n.js'

import { guides } from '../activities/guides.js'
import { coats, dressed, scarves } from '../shared/look.js'
import * as T from 'three'
const animal = messages([
  ['雪狐', 'Snow fox', 'Polarfuchs', 'Renard', 'Volpe'],
  ['冬鹿', 'Deer', 'Hirsch', 'Cerf', 'Cervo'],
  ['白熊', 'Polar bear', 'Eisbär', 'Ours blanc', 'Orso'],
  ['山雀', 'Chickadee', 'Meise', 'Mésange', 'Cincia'],
  ['雪兔', 'Snow hare', 'Schneehase', 'Lièvre', 'Lepre'],
  ['松鼠', 'Squirrel', 'Eichhörnchen', 'Écureuil', 'Scoiattolo'],
  ['海豹', 'Seal', 'Robbe', 'Phoque', 'Foca'],
  ['企鹅', 'Penguin', 'Pinguin', 'Manchot', 'Pinguino'],
])
const winterNames = ['雪狐', '冬鹿', '白熊', '山雀', '雪兔', '松鼠'].map((key) => animal(key))

/**
 * 榜单使用服务端分配的动物名和五位短码。只翻译系统化名，保留短码和原始排名身份。
 * @param {string} name 排行榜返回的化名。
 * @returns {string} 本地化的显示名称。
 */
export function racerName(name) {
  return name.replace(/^([一-龥]+)(?=·[A-F0-9]{5}$)/, (key) => animal(key))
}

const style = (id) => parseInt(id.slice(-2), 16) % winterNames.length || 0

/**
 * 用实时连接标识生成在本次连接中稳定的昵称。
 *
 * @param {string} id 服务端分配的临时旅人标识。
 * @returns {string} 名称与短标识组成的显示文本。
 */
export const nickname = (id) => winterNames[style(id)] + ' · ' + id.slice(0, 3).toUpperCase()
const interp = (a, b, s) => a + (b - a) * s
const spinTo = (a, b, s) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * s
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
function ease(t) {
  const u = clamp(t)
  return u * u * (3 - 2 * u)
}

// 板腰、拱度、板刃和两端共用一份雪板网格。
function skiGeometry() {
  const positions = [],
    colors = [],
    ink = new T.Color()
  const red = 0xea3134,
    cream = 0xfffbea,
    navy = 0x172841,
    gold = 0xffbf32
  const rings = [
    [-1.13, 0.018, 0.135, cream],
    [-1.115, 0.06, 0.124, red],
    [-1.07, 0.088, 0.09, red],
    [-0.995, 0.096, 0.047, red],
    [-0.91, 0.096, 0.014, gold],
    [-0.86, 0.094, 0.005, cream],
    [-0.73, 0.09, 0, red],
    [-0.675, 0.089, 0, navy],
    [-0.41, 0.081, 0.004, red],
    [0, 0.072, 0.012, navy],
    [0.39, 0.078, 0.004, red],
    [0.52, 0.085, 0, cream],
    [0.57, 0.087, 0, gold],
    [0.685, 0.09, 0, red],
    [0.855, 0.092, 0.002, navy],
    [0.92, 0.09, 0.026, red],
    [0.975, 0.073, 0.067, red],
    [1, 0.043, 0.088, cream],
  ]
  function face(a, b, c, d, color) {
    ink.setHex(color)
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let k = 0; k < 6; k++) colors.push(ink.r, ink.g, ink.b)
  }
  let prev
  for (const [z, r, y, color] of rings) {
    const row = [
      [-r, y + 0.037, z],
      [r, y + 0.037, z],
      [r, y, z],
      [-r, y, z],
    ]
    if (prev)
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        face(prev[j], row[j], row[k], prev[k], j === 0 ? color : j === 2 ? navy : 0x698199)
      }
    else face(...row, red)
    prev = row
  }
  face(...prev.reverse(), navy)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
function shadeGeometry() {
  const disk = new T.CircleGeometry(1, 20)
  const color = [1, 1, 1, 0.66]
  for (let i = 1; i < disk.attributes.position.count; i++) color.push(1, 1, 1, 0)
  disk.setAttribute('color', new T.Float32BufferAttribute(color, 4))
  return disk.rotateX(-Math.PI / 2)
}

/**
 * 把同镇位置增量转换为可插值的角色姿态。人物局部前方为 -Z。
 *
 * @param {import('three').Scene} scene 当前小镇的场景。
 * @param {function(number,number):number} heightAt 根据 x、z 获取站立高度。
 * @param {Object[]} [hosts=guides] 场景里的雪人向导，小屋室内没有向导时传入空数组。
 * @returns {{receive: Function, draw: Function, remote: Map}} 增量接收器、逐帧绘制器和当前旅人表。
 */
export function visitors(scene, heightAt, hosts = guides) {
  const material = new T.MeshLambertMaterial()
  function pool(geo, limit = 44 * 42, mat = material) {
    const m = new T.InstancedMesh(geo, mat, limit)
    m.frustumCulled = false
    m.count = 0
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const soft = pool(new T.SphereGeometry(1, 10, 7), 64 * 42),
    hard = pool(new T.BoxGeometry())
  const root = new T.Object3D(),
    part = new T.Object3D(),
    limb = new T.Object3D(),
    tone = new T.Color()
  const remote = new Map()
  function piece(pool, base, c, x, y, z, w, h, d, rx = 0, rz = 0) {
    part.position.set(x, y, z)
    part.rotation.set(rx, 0, rz)
    part.scale.set(w, h, d)
    part.updateMatrix()
    part.matrix.premultiply(base.matrix)
    pool.setMatrixAt(pool.count, part.matrix)
    pool.setColorAt(pool.count++, tone.setHex(c))
  }
  // 复用关节向量和变换对象，所有滑雪角色额外共用两批雪板与阴影。
  const boards = pool(skiGeometry(), 84, new T.MeshLambertMaterial({ vertexColors: true }))
  const shadows = pool(
    shadeGeometry(),
    42,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  )
  const torso = new T.Object3D(),
    head = new T.Object3D(),
    shaft = new T.Object3D(),
    kit = new T.Object3D()
  const hip = new T.Vector3(),
    ankle = new T.Vector3(),
    knee = new T.Vector3()
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    glove = new T.Vector3()
  const dir = new T.Vector3(),
    normal = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  function frame(o, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz, 'ZXY')
    o.updateMatrix()
    o.matrix.premultiply(parent.matrix)
  }
  // 通过两端关节和弯曲方向确定中间关节所在平面，使膝盖向前、肘部向外。
  function joint(m, a, b, len, x, y, z) {
    dir.subVectors(b, a)
    const d = dir.lengthSq()
    normal
      .set(x, y, z)
      .addScaledVector(dir, -normal.dot(dir) / Math.max(0.0001, d))
      .normalize()
    m.lerpVectors(a, b, 0.5).addScaledVector(normal, Math.sqrt(Math.max(0, len * len - 0.25 * d)))
  }
  function segment(a, b, color, width) {
    dir.subVectors(b, a)
    const length = dir.length()
    shaft.position.lerpVectors(a, b, 0.5)
    shaft.quaternion.setFromUnitVectors(up, dir.normalize())
    shaft.updateMatrix()
    shaft.matrix.premultiply(root.matrix)
    piece(soft, shaft, color, 0, 0, 0, width, 0.5 * length + 0.69 * width, width)
  }
  const sides = [-1, 1],
    navy = 0x182840,
    cream = 0xfff4da,
    ink = 0x0c1627
  const flex = {}
  // 走路、入座和滑雪共用同一套帽子，坐标以头部中心为原点，前方为 -Z。
  function headwear(hat, coat, scarf) {
    const oval = (...args) => piece(soft, head, ...args)
    const fur = 0xfff2d0
    if (hat === 'santa') {
      const red = 0xc9252c
      oval(red, 0, 0.21, 0, 0.306, 0.235, 0.296)
      oval(red, 0.045, 0.392, 0.035, 0.213, 0.155, 0.208)
      oval(red, 0.142, 0.482, 0.075, 0.143, 0.102, 0.139, 0, -0.42)
      oval(red, 0.242, 0.452, 0.108, 0.097, 0.077, 0.094, 0, -0.95)
      oval(fur, 0.317, 0.367, 0.129, 0.088, 0.09, 0.088)
      oval(fur, 0, 0.112, 0, 0.334, 0.101, 0.336)
    } else if (hat === 'trapper') {
      oval(coat, 0, 0.206, 0, 0.312, 0.243, 0.302)
      oval(fur, 0, 0.104, 0.012, 0.327, 0.083, 0.322)
      oval(fur, 0, 0.192, -0.224, 0.215, 0.126, 0.108)
      for (const s of sides) {
        oval(coat, s * 0.297, -0.058, 0.042, 0.074, 0.212, 0.156)
        oval(fur, s * 0.302, -0.223, 0.026, 0.079, 0.074, 0.143)
      }
    } else if (hat === 'beret') {
      oval(coat, 0, 0.158, 0, 0.309, 0.092, 0.298)
      oval(coat, 0.052, 0.27, 0.022, 0.376, 0.128, 0.353, 0, -0.17)
      oval(coat, 0.076, 0.406, 0.022, 0.025, 0.055, 0.025)
    } else if (hat === 'bear') {
      oval(coat, 0, 0.214, 0, 0.312, 0.247, 0.302)
      oval(coat, 0, 0.109, 0, 0.323, 0.081, 0.325)
      for (const s of sides) {
        oval(coat, s * 0.213, 0.418, 0.012, 0.103, 0.105, 0.064)
        oval(fur, s * 0.215, 0.42, -0.036, 0.061, 0.062, 0.032)
      }
    } else if (hat === 'muffs') {
      for (let i = 1; i < 10; i++) {
        const a = (i * Math.PI) / 10
        piece(
          hard,
          head,
          navy,
          0.317 * Math.cos(a),
          0.327 * Math.sin(a),
          0,
          0.108,
          0.032,
          0.07,
          0,
          a - Math.PI / 2
        )
      }
      for (const s of sides) {
        oval(scarf, s * 0.313, 0.005, 0, 0.083, 0.142, 0.139)
        oval(fur, s * 0.363, 0.005, 0, 0.045, 0.084, 0.082)
      }
    } else {
      oval(coat, 0, 0.218, 0, 0.303, 0.253, 0.293)
      oval(fur, 0, 0.109, 0, 0.324, 0.092, 0.327)
      oval(fur, 0, 0.469, 0, 0.108, 0.111, 0.11)
    }
  }
  function skier(run, time, close, localDt) {
    const { x, z, id, yaw, spin = 0, alt = 0, air = alt, flip = 0, grab = 0, speed = 7, tumble = 0 } = run
    const y = heightAt(x, z),
      pitch = run.pitch ?? Math.atan(heightAt(x, z + 0.5) - heightAt(x, z - 0.5))
    const slope = Math.tan(pitch),
      trackPitch = Math.atan(-slope * Math.cos(yaw))
    const angle = run.skiPitch ?? trackPitch
    let flight = ease(air / 0.6),
      charge = run.charge ?? 0,
      compression = run.compression ?? 0
    // 物理起跳瞬间生效，角色伸腿和张臂分开过渡，避免姿态跳变。
    if (localDt !== undefined) {
      if (flex.id === id && Math.hypot(flex.x - x, flex.z - z) < 6) {
        charge = interp(flex.charge, charge, 1 - Math.exp(-localDt * 26))
        compression = interp(flex.compression, compression, 1 - Math.exp(-localDt * 42))
        flight = Math.min(flight, interp(flex.flight, flight, 1 - Math.exp(-localDt * 13)))
      }
      flex.id = id
      flex.x = x
      flex.z = z
      flex.charge = charge
      flex.flight = flight
      flex.compression = compression
    }
    const lean = clamp(run.lean ?? -Math.sin(yaw - Math.PI) * 1.35, -1, 1)
    const facing = Math.cos(spin),
      backward = ease(-facing) * (1 - flight)
    // 转弯压刃按运动员自身左右计算。
    const glide = ease(speed / 9),
      bank = lean * (1 - 0.8 * flight) * facing
    // 横切雪坡时让接触面跟随横坡倾角。
    const cross = clamp(Math.atan(Math.sin(angle) * Math.tan(yaw)), -0.64, 0.64) * (1 - flight)
    const ground = (run.airborne ?? air > 0) ? trackPitch : angle
    if (!run.isGap) {
      const fade = clamp(air / 6),
        lip = clamp(Math.abs(ground - trackPitch) * 2)
      root.position.set(x, y + alt - air + 0.042, z)
      root.rotation.set(ground, yaw, Math.atan(Math.sin(ground) * Math.tan(yaw)), 'YXZ')
      root.updateMatrix()
      piece(
        shadows,
        root,
        fade > 0.45 ? 0x5e789b : 0x192e50,
        0,
        0,
        0,
        0.56 + 0.15 * fade,
        1,
        (0.99 - 0.25 * fade) * (1 - 0.5 * lip)
      )
    }
    // 先对齐接触面，再绕重心旋转，保证起跳与落地时雪靴贴住板面。
    root.position.set(x, y + alt + 0.033, z)
    root.rotation.set(angle, yaw, cross, 'YXZ')
    root.position.add(dir.set(0, 0.8, 0).applyQuaternion(root.quaternion))
    // 先绕接触面法线转体，再绕自身右轴翻腾。倒滑时只反转雪板朝向。
    root.rotateY(spin)
    root.rotateX(flip)
    root.position.sub(dir.set(0, 0.8, 0).applyQuaternion(root.quaternion))
    root.updateMatrix()

    const worn = dressed(id, run.look),
      coat = coats[worn.coat][1],
      scarf = scarves[worn.scarf][1]
    const slip = ease((1 - tumble) * 5) * ease(tumble * 2.15)
    const fold = clamp(charge + 0.95 * compression)
    const tuck = clamp(grab + 0.66 * flight * Math.abs(Math.sin(0.5 * flip)))
    const pump = Math.sin(time * 8.4 + z * 0.37) * glide * (1 - flight)
    const squat = clamp(0.92 * fold + 0.29 * Math.abs(bank) + 0.77 * tuck)
    const waist = interp(
      0.749 - 0.081 * glide - 0.185 * squat + 0.055 * flight - 0.023 * tuck + 0.012 * pump,
      0.249,
      slip
    )
    const setback = 0.047 + 0.053 * glide + 0.107 * squat + 0.298 * slip
    const shift = 0.202 * bank + 0.098 * grab + 0.137 * slip
    const bend = interp(
      -0.125 - 0.255 * glide - 0.47 * squat - 0.18 * grab + 0.211 * flight + 0.14 * backward,
      0.83,
      slip
    )
    const roll = -0.34 * bank - 0.31 * grab - 0.71 * slip
    // 倒滑时打开肩部，视线仍朝下坡。
    const look = (style(id) % 2 ? 1 : -1) * backward * (1 - slip)
    frame(torso, root, shift, waist, setback, bend, 0.18 * bank - 0.34 * grab + 0.69 * look, roll)
    for (const s of sides) {
      const inside = s * bank,
        reach = s > 0 ? grab : 0
      const edge = -0.28 * bank + 0.09 * flight * s
      const footX = s * (0.177 + 0.055 * Math.abs(bank) + 0.086 * flight + 0.14 * slip)
      const footY = 0.083 * Math.abs(edge) + 0.222 * reach + 0.039 * (flight - grab)
      const footZ = -0.129 * inside + 0.075 * flight * s + 0.088 * slip * s - 0.104 * look * s
      frame(
        kit,
        root,
        footX,
        footY,
        footZ,
        0.37 * reach - 0.08 * flight,
        -s * (0.09 * flight + 0.3 * slip),
        edge
      )
      piece(boards, kit, 0xffffff, 0, 0, 0, 1, 1, 1)
      piece(hard, kit, navy, 0, 0.079, -0.024, 0.173, 0.061, 0.442)
      piece(soft, kit, ink, 0, 0.157, -0.043, 0.115, 0.102, 0.213)
      piece(soft, kit, navy, 0, 0.236, 0.014, 0.116, 0.145, 0.127)
      if (close) {
        piece(hard, kit, cream, 0, 0.104, 0.163, 0.154, 0.084, 0.069)
        piece(hard, kit, cream, 0, 0.119, -0.223, 0.154, 0.073, 0.067)
        piece(soft, kit, scarf, 0, 0.248, 0.013, 0.121, 0.044, 0.135)
      }
      ankle.set(0, 0.231, 0.01).applyQuaternion(kit.quaternion).add(kit.position)
      hip.set(shift + s * 0.122, waist, setback)
      joint(knee, hip, ankle, 0.304, s * 0.125, 0, -1)
      segment(hip, knee, navy, 0.135)
      segment(knee, ankle, 0x2c4364, 0.118)
      if (close) piece(soft, root, navy, knee.x, knee.y, knee.z, 0.123, 0.121, 0.142)

      shoulder
        .set(s * 0.236, 0.441, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      glove.copy(shoulder)
      glove.x += s * (0.167 + 0.27 * flight + 0.093 * inside + 0.105 * slip + 0.095 * backward)
      glove.y += -0.41 + 0.322 * flight + 0.122 * inside - 0.04 * s * pump + 0.184 * slip
      glove.z += -0.29 + 0.167 * flight + 0.16 * inside + 0.36 * slip + backward * 0.26 - s * look * 0.23
      glove.y = Math.max(0.119, glove.y)
      glove.lerp(dir.set(footX + 0.115, footY + 0.11, footZ - 0.154), reach)
      joint(elbow, shoulder, glove, 0.301, s * 0.5, 0.2, 1)
      segment(shoulder, elbow, coat, 0.115)
      segment(elbow, glove, coat, 0.106)
      if (close) piece(soft, shaft, cream, 0, 0.051, 0, 0.112, 0.047, 0.112)

      // 握把、杆身、雪托和杖尖一起绕手套旋转。
      const drop = clamp(
        0.86 - 0.23 * glide - 0.48 * flight - 0.125 * inside + 0.09 * pump * s,
        -0.44,
        glove.y - 0.04
      )
      const radius = Math.sqrt(1.24 - drop * drop)
      const spread = Math.asin((0.15 + 0.122 * flight + 0.115 * slip) / radius)
      const sweep = interp(spread, Math.PI - spread, backward)
      dir.set(s * radius * Math.sin(sweep), -drop, radius * Math.cos(sweep))
      shaft.position.copy(glove)
      shaft.quaternion.setFromUnitVectors(up, dir.normalize())
      shaft.updateMatrix()
      shaft.matrix.premultiply(root.matrix)
      piece(hard, shaft, 0xdce9ff, 0, 0.55, 0, 0.023, 1.12, 0.023)
      piece(hard, shaft, ink, 0, 0.025, 0, 0.051, 0.293, 0.051)
      piece(soft, shaft, navy, 0, 0.983, 0, 0.072, 0.021, 0.072)
      if (close) piece(hard, shaft, scarf, 0, 0.82, 0, 0.028, 0.21, 0.028)
      piece(soft, root, navy, glove.x, glove.y, glove.z, 0.113, 0.116, 0.118)
      if (close)
        piece(soft, root, scarf, glove.x - s * 0.069, glove.y + 0.035, glove.z - 0.042, 0.056, 0.067, 0.061)
    }
    for (let i = 0; i < 4; i++) piece(soft, torso, coat, 0, 0.078 + i * 0.136, 0, 0.3, 0.164, 0.232)
    piece(hard, torso, navy, 0, 0.289, -0.219, 0.025, 0.49, 0.028)
    piece(soft, torso, scarf, 0, 0.566, 0, 0.323, 0.101, 0.288)
    // 背包、徽章和围巾在背面也能辨认。
    piece(soft, torso, navy, 0, 0.288, 0.204, 0.229, 0.266, 0.119)
    piece(soft, torso, 0x286478, 0, 0.273, 0.237, 0.197, 0.22, 0.113)
    if (close) {
      piece(soft, torso, navy, 0, 0.171, 0.318, 0.163, 0.092, 0.056)
      piece(soft, torso, scarf, 0, 0.341, 0.341, 0.076, 0.076, 0.019)
      for (let i = 0; i < 3; i++)
        piece(hard, torso, cream, 0, 0.341, 0.359, 0.014, 0.111, 0.012, 0, (i * Math.PI) / 3)
    }
    const swing = Math.sin(time * 11) * 0.093 * glide
    frame(
      kit,
      torso,
      -0.205,
      0.538,
      0.152,
      -0.72 - 0.506 * glide + 0.55 * bend + swing,
      0,
      -0.43 + 0.33 * bank
    )
    piece(hard, kit, scarf, 0, -0.198, 0, 0.129, 0.41, 0.056)
    if (close) piece(hard, kit, cream, 0, -0.344, 0, 0.134, 0.038, 0.06)
    frame(
      head,
      torso,
      0,
      0.812,
      -0.036,
      -bend * 0.64 - angle * 0.47 * facing,
      0.95 * look - 0.38 * bank,
      -roll * 0.55
    )
    piece(soft, head, 0x462e28, 0, 0, 0, 0.292, 0.289, 0.276)
    piece(soft, head, 0xffbd88, 0, -0.015, -0.076, 0.268, 0.255, 0.257)
    headwear(worn.hat, coat, scarf)
    piece(soft, head, navy, 0, 0.046, 0, 0.336, 0.083, 0.318)
    piece(soft, head, ink, 0, 0.016, -0.238, 0.306, 0.134, 0.144)
    piece(soft, head, 0x42b6d3, 0, 0.014, -0.286, 0.283, 0.104, 0.116)
    if (close) {
      for (const s of sides) {
        piece(soft, head, navy, s * 0.281, -0.028, 0.008, 0.067, 0.122, 0.119)
        piece(soft, head, scarf, s * 0.309, -0.022, 0.017, 0.048, 0.082, 0.077)
        piece(soft, head, 0xff8568, s * 0.148, -0.119, -0.256, 0.043, 0.033, 0.028)
        piece(soft, head, 0xe5fcff, s * 0.126, 0.046, -0.386, 0.032, 0.012, 0.014, 0, 0.63)
      }
      piece(soft, head, 0x903528, 0, -0.151, -0.298, 0.048, 0.022, 0.017)
    }
  }
  // 以腰部为原点，站姿和坐姿共用同一件羽绒服与面部。入座时把围巾收在胸前，避开靠背。
  function winterCoat(worn, coat, scarf, step, seated = false, reading = false) {
    const dark = 0x19283e
    for (let i = 0; i < 4; i++) piece(soft, torso, coat, 0, 0.086 + i * 0.137, 0, 0.305, 0.165, 0.251)
    piece(hard, torso, dark, 0, 0.287, -0.215, 0.023, 0.55, 0.033)
    frame(head, torso, 0, 0.827, 0, reading ? -0.27 : 0)
    piece(soft, head, 0x483132, 0, 0, 0, 0.3, 0.31, 0.281)
    piece(soft, head, 0xffc18d, 0, 0, -0.065, 0.261, 0.282, 0.265)
    for (const s of sides) {
      piece(soft, head, dark, s * 0.095, -0.009, -0.318, 0.023, 0.037, 0.021)
      piece(soft, head, 0xf4806c, s * 0.144, -0.079, -0.266, 0.041, 0.026, 0.024)
    }
    piece(soft, torso, scarf, 0, 0.586, 0, 0.339, 0.106, 0.331)
    if (seated) {
      piece(hard, torso, scarf, -0.122, 0.424, -0.228, 0.124, 0.302, 0.064, 0.15, -0.12)
      piece(hard, torso, cream, -0.135, 0.318, -0.246, 0.127, 0.031, 0.067, 0.15, -0.12)
    } else {
      piece(hard, torso, scarf, -0.133, 0.505, 0.386, 0.124, 0.412, 0.069, -0.99, 0.2 + step * 0.21)
    }
    headwear(worn.hat, coat, scarf)
  }

  // 书脊是两半书页和双手共用的坐标原点。书页朝向读者，封面朝向镜头。
  function storybook() {
    frame(kit, root, 0, 0.435, -0.492, -0.76)
    const cover = 0x942935,
      gold = 0xf4bb5b
    piece(hard, kit, cover, 0, 0, -0.008, 0.033, 0.302, 0.047)
    for (const s of sides) {
      frame(limb, kit, s * 0.124, 0, 0.022, 0, -s * 0.18)
      piece(hard, limb, cover, 0, 0, -0.017, 0.254, 0.302, 0.02)
      piece(hard, limb, cream, 0, 0, 0.006, 0.24, 0.287, 0.027)
      piece(hard, limb, gold, 0, 0.114, -0.028, 0.207, 0.008, 0.005)
      for (let i = 0; i < 3; i++) {
        piece(hard, limb, gold, 0, 0.023, -0.028, 0.008, 0.1, 0.005, 0, (i * Math.PI) / 3)
        piece(hard, limb, 0x99785c, 0, 0.075 - i * 0.039, 0.02, 0.16, 0.009, 0.005)
      }
    }
  }

  /**
   * 仅用于小屋内的本地人物。原点为座面接触点，朝向与行走一致，局部前方为 -Z。
   * @param {Object} self 坐姿、坐标、朝向、服饰、座位缩放比例和阅读状态。
   * @param {number} time 动画时间，单位为秒。
   * @returns {void}
   */
  function sit(self, time) {
    const { x, y, z, yaw, reading = false } = self
    const scale = clamp(self.seatScale ?? 1, 0.65, 1),
      worn = dressed(self.id, self.look),
      coat = coats[worn.coat][1],
      scarf = scarves[worn.scarf][1],
      leather = 0x483132
    root.position.set(x, y, z)
    root.rotation.set(0, yaw, 0, 'YXZ')
    root.updateMatrix()
    // 只缩放本帧的矩阵，不能让下一个使用共用骨架的旅人也随座位缩小。
    root.matrix.scale(dir.setScalar(scale))
    const breath = Math.sin(time * 1.8) * 0.009
    frame(torso, root, 0, 0.14, 0, (reading ? -0.091 : -0.022) + breath)
    piece(soft, root, navy, 0, 0.136, 0, 0.257, 0.136, 0.176)
    if (reading) storybook()

    // 大腿平贴座垫。矮凳上把脚向前伸，保持小腿长度和靴底离地间隙。
    const clearance = Math.max(0, (y - heightAt(x, z)) / scale)
    const drop = Math.min(0.316, 0.136 + clearance - 0.123)
    const reach = Math.sqrt(0.32 ** 2 - drop ** 2)
    for (const s of sides) {
      hip.set(s * 0.13, 0.136, 0)
      knee.set(s * 0.15, 0.136, -0.313)
      ankle.set(s * 0.166, knee.y - drop, knee.z - reach)
      segment(hip, knee, navy, 0.134)
      piece(soft, root, navy, knee.x, knee.y, knee.z, 0.122, 0.119, 0.122)
      segment(knee, ankle, 0x253956, 0.117)
      frame(limb, root, ankle.x, ankle.y, ankle.z, 0, -s * 0.09)
      piece(soft, limb, leather, 0, 0, -0.044, 0.135, 0.119, 0.204)
      piece(soft, limb, ink, 0, -0.084, -0.051, 0.129, 0.037, 0.191)

      shoulder
        .set(s * 0.255, 0.438, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      if (reading) {
        glove
          .set(s * 0.25, -0.056, 0.045)
          .applyQuaternion(kit.quaternion)
          .add(kit.position)
      } else {
        glove.set(s * 0.19, 0.345, -0.284)
      }
      joint(elbow, shoulder, glove, 0.263, s * 0.67, -1, 0.16)
      segment(shoulder, elbow, coat, 0.12)
      segment(elbow, glove, coat, 0.107)
      piece(soft, shaft, 0xfff2d0, 0, 0.034, 0, 0.114, 0.044, 0.117)
      piece(soft, root, leather, glove.x, glove.y, glove.z, 0.103, 0.102, 0.108)
      piece(soft, root, leather, glove.x - s * 0.074, glove.y + 0.032, glove.z + 0.033, 0.047, 0.056, 0.053)
    }
    winterCoat(worn, coat, scarf, 0, true, reading)
  }

  function person(run, time, close = true, localDt) {
    if (run.action === 'ski') return skier(run, time, close, localDt)
    const { id, x, z, yaw, alt = 0, spin = 0, action } = run
    const worn = dressed(id, run.look),
      coat = coats[worn.coat][1],
      scarf = scarves[worn.scarf][1]
    const step = action === 'walk' ? Math.sin(time * (run.pace || 9.7)) : 0
    const y = heightAt(x, z)
    root.position.set(x, y + 0.012, z)
    root.rotation.set(0, yaw, 0, 'YXZ')
    root.updateMatrix()
    if (y === 0) piece(soft, root, 0x455063, 0, 0.015, 0, 0.33, 0.012, 0.25)
    root.position.y += alt + Math.abs(step) * 0.054
    root.rotation.set(0, yaw + spin, 0, 'YXZ')
    root.updateMatrix()
    const oval = (...args) => piece(soft, root, ...args)
    const cream = 0xfff2d0,
      dark = 0x19283e,
      leather = 0x483132
    const waist = 0.64
    for (const s of [-1, 1]) {
      limb.position.set(s * 0.13, waist, 0)
      limb.rotation.set(s * step * 0.51, 0, 0)
      limb.updateMatrix()
      limb.matrix.premultiply(root.matrix)
      piece(soft, limb, dark, 0, -0.158, 0, 0.136, 0.25, 0.132)
      piece(soft, limb, 0x253956, 0, -0.393, 0, 0.124, 0.22, 0.122, 0)
      piece(soft, limb, leather, 0, -0.53, -0.05, 0.135, 0.119, 0.204)
      // 右手举呲呲花，左手端热可可，两样可以同时拿。
      if (s === 1 ? run.sparkLit : run.mug) {
        // 从手套位置反求肘部，保证转身时呲呲花仍握在手心。
        shoulder.set(s * 0.253, waist + 0.438, 0)
        glove.set(
          s * (0.403 + 0.058 * Math.sin(time * 2.5)),
          waist + 0.46 + 0.04 * Math.sin(time * 3.9) + step * 0.026,
          -0.438
        )
        joint(elbow, shoulder, glove, 0.271, s * 0.39, -1, 0)
        segment(shoulder, elbow, coat, 0.126)
        segment(elbow, glove, coat, 0.112)
        piece(soft, shaft, cream, 0, 0.047, 0, 0.118, 0.05, 0.123)
        oval(0xd22637, glove.x, glove.y, glove.z, 0.109, 0.122, 0.117)
        oval(0xf14141, glove.x - s * 0.076, glove.y + 0.047, glove.z + 0.041, 0.055, 0.067, 0.072)
        if (close)
          for (let j = 0; j < 3; j++)
            piece(
              hard,
              root,
              cream,
              glove.x,
              glove.y,
              glove.z - 0.116,
              0.015,
              0.109,
              0.013,
              0,
              (j * Math.PI) / 3
            )
        const grip = s === 1 ? 'sparkHand' : 'mugHand'
        run[grip] ??= new T.Vector3()
        run[grip].copy(glove).applyMatrix4(root.matrix)
        if (s === 1) run.sparkVisible = true
        continue
      }
      limb.position.set(s * 0.265, waist + 0.44, 0)
      limb.rotation.set(-s * step * 0.57, 0, s * 0.165)
      limb.updateMatrix()
      limb.matrix.premultiply(root.matrix)
      piece(soft, limb, coat, 0, -0.178, 0, 0.123, 0.265, 0.132)
      piece(soft, limb, cream, 0, -0.38, 0, 0.114, 0.062, 0.12)
      piece(soft, limb, leather, 0, -0.463, 0, 0.102, 0.124, 0.12)
    }
    frame(torso, root, 0, waist, 0)
    winterCoat(worn, coat, scarf, step)
  }
  const carrot = pool(new T.ConeGeometry(1, 1, 10), 8),
    cap = pool(new T.CylinderGeometry(0.97, 1, 1, 18), 90)
  const facing = hosts.map(({ x, z, at }) => Math.atan2(x - at[0], z - at[1]))
  // viewer 是走在街上的玩家本人。第三人称时雪人看向玩家，而不是玩家身后的镜头。
  function snowman(g, i, cam, time, dt, viewer) {
    const { x, z, at, tone: scarf, hat } = g
    if (Math.hypot(cam.position.x - x, cam.position.z - z) > 68) return
    const elevation = heightAt(x, z),
      eye = viewer || cam.position
    const close = Math.hypot(eye.x - x, eye.z - z) < 6.7 && (!!viewer || cam.position.y - elevation < 3.1)
    const a = close ? Math.atan2(x - eye.x, z - eye.z) : Math.atan2(x - at[0], z - at[1])
    facing[i] = spinTo(facing[i], a, 1 - Math.exp(-dt * 5))
    root.position.set(x, elevation, z)
    root.rotation.set(0, facing[i], 0)
    root.updateMatrix()
    const oval = (...args) => piece(soft, root, ...args)
    const cyl = (...args) => piece(cap, root, ...args)
    const white = 0xf6fbff,
      coal = 0x222130,
      twig = 0x572d19,
      gold = 0xffc54d
    oval(0x69788e, 0, 0.018, 0, 0.63, 0.02, 0.55)
    oval(white, 0, 0.489, 0, 0.545, 0.55, 0.53)
    oval(white, 0, 1.07, 0, 0.438, 0.462, 0.433)
    oval(white, 0, 1.64, 0, 0.391, 0.372, 0.377)
    for (const [y, d] of [
      [0.62, 0.516],
      [0.944, 0.42],
      [1.157, 0.433],
    ])
      oval(coal, 0, y, -d, 0.045, 0.048, 0.04)
    for (const s of [-1, 1]) {
      const blink = (time + 1.4 * i) % 4.87 < 0.115 ? 0.012 : 0.051
      oval(coal, s * 0.132, 1.7, -0.356, 0.042, blink, 0.041)
      if (blink > 0.02) oval(white, s * 0.12, 1.719, -0.391, 0.012, 0.012, 0.009)
      oval(0xff9981, 0.211 * s, 1.591, -0.303, 0.057, 0.041, 0.019)
      limb.position.set(0.34 * s, 1.058, 0)
      limb.rotation.set(
        -0.34,
        0,
        -s * (s > 0 && close ? 0.612 + Math.sin(time * 5.1) * 0.296 : 1.47 + 0.15 * s)
      )
      limb.updateMatrix()
      limb.matrix.premultiply(root.matrix)
      piece(cap, limb, twig, 0, 0.224, 0, 0.038, 0.534, 0.035)
      piece(cap, limb, twig, -s * 0.072, 0.392, 0, 0.022, 0.208, 0.02, 0, 0.68 * s)
      piece(soft, limb, scarf, 0, 0.522, 0, 0.093, 0.139, 0.089)
      piece(cap, limb, white, 0, 0.409, 0, 0.089, 0.057, 0.084)
      piece(soft, limb, scarf, -s * 0.078, 0.491, -0.033, 0.05, 0.074, 0.056, 0, s * 0.62)
    }
    for (let j = -2; j <= 2; j++) oval(coal, 0.059 * j, 1.502 + j * j * 0.012, -0.351, 0.017, 0.017, 0.018)
    piece(carrot, root, 0xff801b, 0, 1.631, -0.49, 0.068, 0.32, 0.066, -Math.PI / 2 + 0.05)
    cyl(scarf, 0, 1.353, 0, 0.385, 0.154, 0.377)
    cyl(gold, 0, 1.39, 0, 0.386, 0.024, 0.38)
    for (const [y, h, c] of [
      [1.16, 0.402, scarf],
      [1.01, 0.039, gold],
      [0.964, 0.029, gold],
    ])
      piece(hard, root, c, -0.204, y, -0.401, 0.157, h, 0.092, 0.12, 0.087)
    if (hat === 'top' || hat === 'rail') {
      cyl(coal, 0, 1.888, 0, 0.449, 0.074, 0.441)
      cyl(hat === 'rail' ? scarf : coal, 0, 2, 0, 0.344, hat === 'rail' ? 0.183 : 0.374, 0.343)
      cyl(hat === 'rail' ? gold : scarf, 0, 1.96, 0, 0.356, 0.063, 0.358)
      oval(gold, 0, 2.01, -0.35, 0.065, 0.065, 0.028)
    } else if (hat === 'chef') {
      cyl(white, 0, 1.938, 0, 0.326, 0.263, 0.323)
      cyl(scarf, 0, 1.87, 0, 0.335, 0.038, 0.33)
      for (let n = 0; n < 5; n++)
        oval(white, 0.226 * Math.cos(n * 1.257), 2.124, 0.226 * Math.sin(n * 1.257), 0.222, 0.205, 0.223)
      oval(white, 0, 2.19, 0, 0.242, 0.226, 0.245)
    } else {
      oval(scarf, 0, 1.888, 0, 0.371, 0.335, 0.356)
      cyl(0xffedc1, 0, 1.871, 0, 0.392, 0.118, 0.381)
      oval(white, 0, 2.262, 0, 0.116, 0.117, 0.114)
      if (hat === 'ski') {
        cyl(coal, 0, 1.742, 0, 0.381, 0.113, 0.367)
        oval(coal, 0, 1.716, -0.328, 0.333, 0.134, 0.117)
        oval(0x5ad6ee, 0, 1.721, -0.361, 0.297, 0.1, 0.115)
      }
    }
  }
  // up 的字段顺序由服务端的多人同步协议定义，滑雪专属字段追加在基础姿态之后。
  // looks 只在旅人上街或换装时出现，旧服务端不会发送，此时沿用默认配色。
  function receive({ up = [], gone = [], looks = [] }, me) {
    for (const key of gone) remote.delete(key)
    for (const [
      id,
      x,
      z,
      yaw,
      action,
      alt = 0,
      spin = 0,
      flip,
      lean,
      grab,
      air,
      skiPitch,
      tumble,
      charge,
      isGap,
    ] of up) {
      if (me === id) continue
      const p = remote.get(id),
        goal = { id, x, z, yaw, action, alt, spin }
      if (action === 'ski' && flip !== undefined)
        Object.assign(goal, { flip, lean, grab, air, skiPitch, tumble, charge, isGap })
      // 大幅跳转直接更新位置，避免插值把刚传送的玩家带过房屋或山壁。
      if (!p || Math.hypot(p.x - x, p.z - z) > (action === 'ski' ? 9 : 4))
        remote.set(id, { ...goal, goal, look: p?.look })
      else p.goal = goal
    }
    for (const [id, coat, scarf, hat] of looks) {
      const p = remote.get(id)
      if (p) p.look = { coat, scarf, hat }
    }
  }
  function draw(dt, time, cam, local, litRemote) {
    soft.count = hard.count = cap.count = carrot.count = boards.count = shadows.count = 0
    const walker = local && local.action !== 'ski' ? local : null
    hosts.forEach((g, i) => snowman(g, i, cam, time, dt, walker))
    if (local?.action === 'sit') sit(local, time)
    else if (local) person(local, time, true, dt)
    if (!local || walker) flex.id = null
    const a = 1 - Math.exp(-dt * 13)
    for (const p of remote.values()) {
      const b = p.goal
      if (litRemote) p.sparkLit = litRemote.includes(p)
      p.sparkVisible = false
      for (const k of ['x', 'z', 'alt']) p[k] = interp(p[k], b[k], a)
      p.yaw = spinTo(p.yaw, b.yaw, a)
      p.spin = spinTo(p.spin, b.spin, a)
      p.action = b.action
      if (b.action === 'ski') {
        for (const k of ['lean', 'grab', 'air', 'skiPitch', 'tumble', 'charge']) {
          p[k] = b[k] === undefined || p[k] === undefined ? b[k] : interp(p[k], b[k], a)
        }
        p.flip = b.flip === undefined || p.flip === undefined ? b.flip : spinTo(p.flip, b.flip, a)
        p.isGap = b.isGap
      }
      const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z)
      if ((d > 0.58 || cam.position.y > heightAt(p.x, p.z) + 3) && d < 103) person(p, time, d < 21)
    }
    for (const m of [soft, hard, carrot, cap, boards, shadows]) {
      m.visible = !!m.count
      if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
    }
  }
  return { receive, draw, remote }
}
