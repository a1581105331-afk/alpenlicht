/** @file 以米为单位描述主厅、窗边凹间和屋脊。渲染、点击和寻路都使用同一份轮廓。 */

// 主厅宽、进深、屋脊升高、左右窗台向外的进深、窗前平直段宽度、折角的纵向长度。
// 顺序与 room-layout 的 interiors 一致。窗前凹间保持地面齐平，可以直接走进去。
const plans = [
  [9.8, 9, 1.85, 1.4, 0, 3.2, 0.65], // 雪松屋的高屋架和单侧壁龛
  [11.6, 8.8, 0.55, 1.15, 1.15, 3.6, 0.7], // 金厅两侧对坐的窗间
  [9.4, 10.6, 0.9, 0, 1.8, 4.2, 0.45], // 纵向拱廊
  [10, 9.4, 1.45, 1.45, 1.45, 5.2, 1.25], // 玻璃温室
  [11.8, 8.6, 1.05, 1.2, 1.2, 5.3, 1.4], // 八角观景厅
  [10.4, 9.2, 0, 0, 1.65, 3.8, 1.1], // 烘焙坊的临窗一角
]

/**
 * 楼栋决定户型，换色或换装不会改变已入住小屋的轮廓。
 * @param {number} [building=0] 楼栋编号。
 * @returns {Object} 主厅尺寸、檐高、屋脊升高与窗间轮廓。
 */
export function planFor(building = 0) {
  const [width, depth, ridge, left, right, bay, slope] = plans[building] || plans[0]
  return { width, depth, height: 3.05, ridge, left, right, bay, slope }
}

/**
 * 求某道截面从中线到指定侧墙的距离，供墙面顶点和人物边界共用。
 * @param {Object} plan 房间户型。
 * @param {number} side 左侧为 -1，右侧为 1。
 * @param {number} z 相对房间中心的纵向距离。
 * @returns {number} 这一侧的半宽。
 */
export function spanAt(plan, side, z) {
  const t = 1 - Math.max(0, Math.abs(z) - plan.bay / 2) / plan.slope
  return plan.width / 2 + Math.max(0, t) * (side < 0 ? plan.left : plan.right)
}

/**
 * 截取地面、侧墙和天花板共用的各段折点。每段内墙体为直线。
 * @param {Object} plan 房间户型。
 * @returns {number[]} 从后墙到正门的纵坐标。
 */
export function sections(plan) {
  const h = plan.bay / 2,
    end = plan.depth / 2
  return [-end, -h - plan.slope, -h, h, h + plan.slope, end]
}
