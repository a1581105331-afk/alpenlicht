/** @file 街道和观景台共用的视角换算。 */

/**
 * 把从按下位置累计的屏幕纵向位移转换为相机俯仰角。
 *
 * @param {number} startPitch 按下时的俯仰角，单位为弧度。
 * @param {number} deltaY 向下为正的像素位移。
 * @param {boolean} overview 是否在视角范围较窄的观景台。
 * @returns {number} 限制在当前模式允许范围内的角度，单位为弧度，正值表示抬头。
 */
export function dragPitch(startPitch, deltaY, overview) {
  const pitch = startPitch - deltaY * 0.0037
  return overview ? Math.max(-0.61, Math.min(0.28, pitch)) : Math.max(-1.08, Math.min(1.12, pitch))
}
