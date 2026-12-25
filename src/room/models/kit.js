/** @file 将摆件的基础形体按顶点色合并。同款同色在一间房里共享一份几何。 */
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { palettes } from '../lumi-objects.js'
import { friends } from './friends.js'
import { furniture } from './furniture.js'
import { bakery } from './bakery.js'
import { ornaments } from './ornaments.js'

const up = new T.Vector3(0, 1, 0)
const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 10, 7)
const shaft = new T.CylinderGeometry(1, 1, 1, 7)

// 两侧都有凸起的棱，旋转到背面仍有立体轮廓。
function facetedStar() {
  const points = []
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI * (0.5 + i / 5),
      r = i % 2 ? 0.48 : 1
    return [r * Math.cos(a), r * Math.sin(a), 0]
  })
  for (const [i, a] of rim.entries()) {
    const b = rim[(i + 1) % 10]
    points.push(0, 0, 0.5, ...a, ...b, 0, 0, -0.5, ...b, ...a)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}
const jewel = facetedStar()

/**
 * 创建一个以地面为原点、正面朝 +Z 的模型。宽高深沿 X、Y、Z 轴，旋转角为弧度。
 * 基本形体仅在 CPU 上参与拼装，成品只占一次绘制调用，不为每颗灯泡创建材质。
 * @param {string} id 与平面编辑器共用的物件编号。
 * @param {number} [tone=0] 摆件配色编号。
 * @returns {T.BufferGeometry|null} 合并后的网格。地毯、照片、贴纸、贺卡走贴图流程。
 */
export function modelGeometry(id, tone = 0) {
  const positions = [],
    normals = [],
    colors = [],
    indices = [],
    lights = []
  const matrix = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    rotate = new T.Quaternion(),
    point = new T.Vector3(),
    scale = new T.Vector3(),
    color = new T.Color(),
    angles = new T.Euler()
  function emit(shape, ink, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!w || !h || !d) return
    if (rx instanceof T.Quaternion) rotate.copy(rx)
    else rotate.setFromEuler(angles.set(rx, ry, rz))
    matrix.compose(point.set(x, y, z), rotate, scale.set(w, h, d))
    normalMatrix.getNormalMatrix(matrix)
    const { position, normal } = shape.attributes,
      base = positions.length / 3
    color.set(ink)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrix)
      positions.push(point.x, point.y, point.z)
      const shade = 0.81 + 0.19 * Math.max(0, Math.min(1, point.y * 2))
      colors.push(color.r * shade, color.g * shade, color.b * shade)
      point.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      normals.push(point.x, point.y, point.z)
    }
    const count = shape.index?.count ?? position.count
    for (let i = 0; i < count; i++) indices.push(base + (shape.index ? shape.index.getX(i) : i))
  }
  const kit = {
    inks: (palettes[tone] || palettes[0]).inks,
    // 记录灯芯或灯罩的三角形和顶点范围，调光时不会染到相邻的木架。
    light(draw) {
      const start = indices.length,
        first = colors.length
      draw()
      lights.push({ start, end: indices.length, first, last: colors.length })
    },
    box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, radius = 0) {
      if (radius > 0) emit(new RoundedBoxGeometry(w, h, d, 1, radius), c, x, y, z, 1, 1, 1, rx, ry, rz)
      else emit(cube, c, x, y, z, w, h, d, rx, ry, rz)
    },
    ball(c, x, y, z, rx, ry = rx, rz = rx, ...rotation) {
      emit(sphere, c, x, y, z, rx, ry, rz, ...rotation)
    },
    cyl(c, x, y, z, top, bottom, height, rx = 0, ry = 0, rz = 0, sides = 12) {
      emit(new T.CylinderGeometry(top, bottom, height, sides), c, x, y, z, 1, 1, 1, rx, ry, rz)
    },
    rod(c, x, y, z, u, v, w, r) {
      const dir = new T.Vector3(u - x, v - y, w - z)
      const length = dir.length()
      if (length)
        emit(
          shaft,
          c,
          (x + u) / 2,
          (y + v) / 2,
          (z + w) / 2,
          r,
          length,
          r,
          rotate.setFromUnitVectors(up, dir.normalize())
        )
    },
    ring(c, x, y, z, r, t, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) {
      emit(
        new T.TorusGeometry(r, t, 6, Math.max(6, Math.ceil(arc * 3)), arc),
        c,
        x,
        y,
        z,
        1,
        1,
        1,
        rx,
        ry,
        rz
      )
    },
    star(c, x, y, z, r, depth, ...rotation) {
      emit(jewel, c, x, y, z, r, r, depth, ...rotation)
    },
  }
  for (const create of [furniture, friends, bakery, ornaments]) {
    create(id, kit)
    if (positions.length) break
  }
  if (!positions.length) return null
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  result.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  result.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  result.setIndex(indices)
  if (lights.length) result.userData.lights = lights
  result.computeBoundingBox()
  return result
}
