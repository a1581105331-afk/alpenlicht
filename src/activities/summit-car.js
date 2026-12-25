/** @file 山顶索道的复古观景车厢。木饰、烤漆和铜件共用一份顶点色网格。 */
import * as T from 'three'

const liveries = [
  [0xe83532, 0x92182a],
  [0xffba23, 0xbb610e],
  [0x13896a, 0x074c43],
]
const ivory = 0xffedc2,
  brass = 0xe2a54d,
  bronze = 0x905329,
  rubber = 0x242434,
  steel = 0x657184,
  ash = 0xd29151,
  walnut = 0x75402a

/**
 * 车厢地板中心为原点，钢索沿 X 轴穿过 (0, 4.2, 0)，乘客面向 -Z 看山谷。
 * @param {number} town 小镇编号，依次为朱红、金黄和松绿涂装。
 * @returns {T.Group} 可直接克隆到对向索道，克隆体共享几何与材质。
 */
export function createCar(town) {
  const [paint, shade] = liveries[town] || liveries[0]
  const positions = [],
    colors = [],
    indices = []
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 12),
    dome = new T.SphereGeometry(1, 10, 6)
  const matrix = new T.Matrix4(),
    normal = new T.Matrix3(),
    rotation = new T.Quaternion(),
    scale = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    point = new T.Vector3(),
    color = new T.Color()
  // 按毫米拼装，写入顶点时换算为米。金属高光和乳白灯罩的亮度烘进颜色，车内无需点光源。
  function put(shape, ink, x, y, z, w, h, d, turn) {
    matrix.compose(point.set(x, y, z), turn || rotation.identity(), scale.set(w, h, d))
    normal.getNormalMatrix(matrix)
    const { position, normal: normals } = shape.attributes
    const base = positions.length / 3
    color.set(ink)
    const metal = ink === brass || ink === steel
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrix)
      positions.push(point.x / 1000, point.y / 1000, point.z / 1000)
      point.fromBufferAttribute(normals, i).applyNormalMatrix(normal)
      const sun = Math.max(0, 0.74 * point.y - 0.48 * point.x + 0.47 * Math.abs(point.z))
      const light = ink === 0xffedaa ? 1.35 : 0.51 + 0.61 * sun
      const glint = metal ? 0.46 * sun ** 9 : 0
      colors.push(color.r * light + glint, color.g * light + glint, color.b * light + glint)
    }
    const count = shape.index?.count ?? position.count
    for (let i = 0; i < count; i++) indices.push(base + (shape.index ? shape.index.getX(i) : i))
  }
  function box(...args) {
    put(cube, ...args)
  }
  function rod(ink, x, y, z, a, b, c, r) {
    const dir = point.set(a - x, b - y, c - z)
    const length = dir.length()
    const turn = rotation.setFromUnitVectors(up, dir.normalize())
    put(tube, ink, (x + a) / 2, (y + b) / 2, (z + c) / 2, r, length, r, turn)
  }

  // 围板和车顶同心倒圆，带孔的截面只封四周，车内保留完整净空。
  function course(ink, y, top, rim, hollow = false) {
    function outline(path, offset) {
      const r = 180 + offset
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        path.absarc(i === 0 || i === 3 ? 1640 : -1640, i < 2 ? 1240 : -1240, r, a, a + Math.PI / 2)
      }
      return path
    }
    const shape = outline(new T.Shape(), rim)
    if (hollow) shape.holes.push(outline(new T.Path(), -80))
    const shell = new T.ExtrudeGeometry(shape, { depth: top - y, bevelEnabled: false, curveSegments: 2 })
    put(shell.rotateX(-Math.PI / 2), ink, 0, y, 0, 1, 1, 1)
  }
  course(rubber, -158, -112, -54)
  course(shade, -112, -35, -12)
  course(walnut, -35, -16, 0)
  for (let i = -9; i <= 9; i++) box(i % 3 ? 0x945232 : 0xa76139, i * 180, -8, 0, 177, 16, 2640)
  course(paint, -16, 565, 0, true)
  course(ivory, 565, 640, 3, true)
  course(shade, 640, 678, 5, true)
  course(ash, 678, 717, 14, true)
  course(rubber, 717, 737, -8, true)
  course(rubber, 2220, 2242, -8, true)
  course(paint, 2242, 2400, 0, true)
  course(ivory, 2400, 2460, 38)
  course(shade, 2460, 2500, 45)
  course(paint, 2500, 2570, -12)
  course(steel, 2570, 2605, -120)

  // 车号由七段搪瓷字组成，内外两面分别排版，透过主窗看对向车也能正读。
  function number(z, facing) {
    const y = 2322
    box(brass, 0, y, z, 334, 148, 14)
    box(rubber, 0, y, z + facing * 9, 320, 134, 8)
    const digits = ['abcdef', ['bc', 'abdeg', 'abcdg'][town] || 'bc']
    for (const [i, digit] of digits.entries()) {
      for (const letter of digit) {
        const dx = 'bc'.includes(letter) ? 29 : 'ef'.includes(letter) ? -29 : 0
        const dy = [47, 24, -24, -47, -24, 24, 0]['abcdefg'.indexOf(letter)]
        const x = (i * 104 - 52 + dx) * facing
        box(ivory, x, y + dy, z + facing * 15, dx ? 14 : 58, dx ? 46 : 14, 5)
      }
    }
  }
  // 端部压弯的烤漆包角，窗洞一侧露出一圈黑色密封条。
  function corner(side, rise, lip) {
    const w = side * 152,
      h = rise * 138
    const arc = new T.Shape()
    arc.moveTo(-w, 0)
    arc.quadraticCurveTo(0, 0, 0, h)
    arc.lineTo(side * 62, h)
    arc.lineTo(side * 62, 0)
    return new T.ExtrudeGeometry(arc, { depth: lip ? 46 : 82, bevelEnabled: false, curveSegments: 5 })
  }
  for (const side of [-1, 1]) {
    for (const rise of [-1, 1]) {
      for (const lip of [false, true]) {
        const part = corner(side, rise, lip)
        const x = side * (lip ? 1630 : 1642)
        const y = (rise === 1 ? 732 : 2225) + (lip ? 11 * rise : 0)
        for (const s of [-1, 1]) put(part, lip ? rubber : paint, x, y, s * 1376 - (lip ? 23 : 41), 1, 1, 1)
      }
    }
  }
  for (const s of [-1, 1]) {
    number(s * 1426, s)
    number(s * 1334, -s)
    // 观景窗沿整面贯通，只在圆角处立柱。下方内衬木板，外侧为金边十字徽章。
    box(walnut, 0, 325, s * 1330, 3250, 681, 24)
    for (let i = -9; i <= 9; i++) box(i % 2 ? 0xad6034 : 0xb46838, i * 170, 340, s * 1315, 167, 608, 12)
    box(brass, 0, 639, s * 1309, 3240, 14, 12)
    rod(brass, 0, 284, s * 1418, 0, 284, s * 1444, 215)
    rod(0xc5212a, 0, 284, s * 1444, 0, 284, s * 1450, 188)
    box(ivory, 0, 284, s * 1456, 240, 79, 13)
    box(ivory, 0, 284, s * 1458, 79, 240, 13)
    for (const t of [-1, 1]) {
      const x = t * 1710,
        z = s * 1310
      rod(shade, x, 723, z, x, 2230, z, 104)
      rod(ivory, x, 805, z, x, 2156, z, 107)
      rod(brass, t * 1598, 763, s * 1198, t * 1598, 2195, s * 1198, 24)
      for (const y of [782, 2175]) rod(bronze, x, y, z, t * 1589, y, s * 1189, 32)
      box(ivory, t * 861, 315, s * 1423, 1212, 34, 11)
      box(brass, t * 688, 254, s * 1423, 844, 15, 11)
      rod(brass, t * 346, 2322, s * 1349, t * 346, 2322, s * 1302, 62)
      put(dome, 0xffedaa, t * 346, 2322, s * 1300, 47, 47, 36)
    }
    // 两端车门各有一道包边和内侧铜拉手。
    box(shade, s * 1780, 1110, 0, 92, 2220, 82)
    box(brass, s * 1731, 1474, 0, 12, 1450, 21)
    box(walnut, s * 1736, 326, 0, 13, 675, 2420)
    rod(brass, s * 1634, 868, 0, s * 1634, 1348, 0, 26)
    for (const y of [890, 1326]) rod(bronze, s * 1634, y, 0, s * 1740, y, 0, 28)
  }

  // 原木长椅靠后墙，前方的低扶手与窗台之间留出握持间隙。
  for (const x of [-1280, 0, 1280]) {
    box(rubber, x, 202, 1070, 66, 408, 314)
    box(walnut, x, 400, 1060, 76, 42, 503)
    box(walnut, x, 629, 1277, 68, 454, 54)
  }
  for (let i = 0; i < 4; i++) {
    box(i % 2 ? ash : 0xe4a45e, 0, 438, 870 + i * 122, 3050, 42, 115)
    box(i % 2 ? 0xc1793d : ash, 0, 531 + i * 91, 1234, 3050, 84, 38)
  }
  rod(brass, -1540, 786, -1220, 1540, 786, -1220, 25)
  for (const s of [-1, 1]) {
    rod(bronze, s * 1518, 786, -1220, s * 1518, 687, -1347, 28)
    rod(brass, s * 1462, 449, 870, s * 1462, 668, 870, 23)
    rod(brass, s * 1462, 664, 870, s * 1462, 664, 1230, 25)
    put(dome, brass, s * 1462, 665, 870, 31, 31, 31)
    const z = s * 598
    box(walnut, 0, 2390, z, 3460, 35, 84)
    rod(brass, 0, 2400, z, 0, 2335, z, 148)
    put(dome, 0xffedaa, 0, 2336, z, 126, 69, 126)
  }

  // 双侧吊臂夹住承重梁，走轮分列钢索上方，索道从两侧夹板之间通过。
  for (const s of [-1, 1]) {
    box(rubber, s * 1050, 2630, 0, 206, 74, 1840)
    box(steel, 0, 2695, s * 292, 2380, 127, 155)
    box(rubber, 0, 4190, s * 126, 1086, 165, 76)
    for (const t of [-1, 1]) {
      rod(steel, t * 1095, 2700, s * 292, t * 202, 4060, s * 126, 74)
      rod(rubber, t * 202, 4050, s * 126, t * 202, 4210, s * 126, 86)
    }
    rod(rubber, s * 391, 4345, -78, s * 391, 4345, 78, 127)
    rod(steel, s * 391, 4345, -132, s * 391, 4345, 132, 84)
    rod(brass, s * 391, 4345, -148, s * 391, 4345, 148, 43)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  const group = new T.Group()
  group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true })))
  return group
}
