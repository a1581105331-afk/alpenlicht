/** @file 将本地坐标的模型放回玩家的布置，转换尺寸、挂墙位置和家具承托面。 */
import * as T from 'three'
import { SPACE, SHEET_WIDTH } from '../room-space.js'

// 这些常数来自家具的座垫或台面，单位与模型一致。[高度，朝向正面的偏移，水平可用半宽]
const surfaces = {
  table: [0.52, 0, 0.45],
  chair: [0.43, 0.13, 0.31],
  bench: [0.26, 0.05, 0.43],
  books: [0.97, 0, 0.43],
  fire: [0.88, 0, 0.43],
  sled: [0.28, 0, 0.32],
}

const clamp = (x, bound) => Math.max(-bound, Math.min(bound, x))

/**
 * 计算落地和墙面物件的实体范围。落地物件绕竖轴转向，挂件在墙面内转动。
 * 桌椅上的小物跟随家具转向，壁炉前的圣诞袜挂在炉沿。
 * @param {T.Mesh} mesh 一件摆设，坐标原点在底部。
 * @param {Object} spot arrange 返回的这一件的位置，在这里更新为实际的中心和包围范围。
 * @param {Object[]} placed 此前已经摆好的位置，按存档序号查找承托家具。
 * @param {Object[]} pieces 平面布置的原始数据。
 * @param {Object} [plan] 楼栋户型。
 * @returns {void}
 */
export function placeModel(mesh, spot, placed, pieces, plan = SPACE) {
  const p = pieces[spot.index],
    base = placed[spot.host]
  const stocking = base?.id === 'fire' && p.id === 'stocking'
  const wall = spot.kind === 'wall'
  const yaw = (base?.yaw || 0) + (wall || stocking ? 0 : spot.angle)
  spot.yaw = yaw
  spot.id = p.id
  mesh.rotation.set(0, yaw, wall || stocking ? spot.angle : 0, 'YXZ')
  mesh.scale.x = spot.flip ? -1 : 1
  // 大餐桌主要增加可用台面，避免桌腿等比拉高后挡住人物视线。
  if (p.id === 'table') mesh.scale.y = Math.min(1, 2 / spot.width)
  mesh.updateMatrix()
  const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  const support = base && surfaces[base.id]
  const floor = support && !stocking ? base.bottom + base.vertical * support[0] : 0
  const unit = Math.min(
    spot.width,
    Math.max(0.08, plan.height - 0.06 - floor) / size.y,
    (plan.width - 0.1) / size.x,
    (plan.depth - 0.12) / size.z
  )
  spot.unit = unit
  spot.vertical = unit * mesh.scale.y
  spot.half = (size.x * unit) / 2
  spot.rise = (size.y * unit) / 2
  spot.depth = (size.z * unit) / 2
  if (wall) {
    spot.z = -plan.depth / 2 + spot.depth + 0.018 + spot.index * 0.003
  } else if (support) {
    const dx = clamp(((p.x - pieces[spot.host].x) * SHEET_WIDTH * base.scale) / 100, base.unit * support[2])
    const dz = stocking ? 0.25 * base.unit + spot.depth : support[1] * base.unit
    const c = Math.cos(base.yaw),
      s = Math.sin(base.yaw)
    spot.x = base.x + c * dx + s * dz
    spot.z = base.z - s * dx + c * dz
    spot.y = stocking ? base.bottom + 0.8 * base.unit - spot.rise : floor + spot.rise
  } else {
    spot.y = spot.rise
    // 贴近后墙时按真实厚度前移，避开相邻物件，门前留出落脚点。
    spot.z = Math.max(spot.z, -plan.depth / 2 + spot.depth + 0.05)
    for (let i = 0; i < spot.index; i++) {
      const other = placed[i]
      if (
        other.kind !== 'floor' ||
        !other.depth ||
        Math.abs(spot.x - other.x) >= (spot.half + other.half) * 0.88
      )
        continue
      const gap = (spot.depth + other.depth) * 0.92
      if (Math.abs(spot.z - other.z) < gap) spot.z = other.z + gap + 0.025
    }
    spot.z = Math.min(spot.z, plan.depth / 2 - 1.35 - spot.depth)
  }
  spot.x = clamp(spot.x, plan.width / 2 - spot.half - 0.015)
  spot.z = clamp(spot.z, plan.depth / 2 - spot.depth - 0.01)
  spot.y = Math.min(plan.height - spot.rise - 0.01, Math.max(spot.rise, spot.y))
  spot.bottom = spot.y - spot.rise
  mesh.scale.multiplyScalar(unit)
  mesh.position.set(spot.x, spot.y, spot.z).addScaledVector(center, -unit)
}
