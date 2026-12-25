/** @file 街道、观景台和小屋共用的视角换算。 */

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

/** 镜头离角色不足这个长度（米）时会贴进帽子里，此时按第一人称显示。 */
export const BODY = 0.75

const mix = (a, b, k) => a + (b - a) * k
const EYE = 1.68,
  FOCUS = 2.2
// 为近裁面的边角留出余量，避免镜头擦过墙面时切进模型。
const GAP = 0.15

/**
 * 创建街上跟随镜头的状态。镜头从角色眼睛出发，沿一条先升过头顶、再向后退的路径移动。
 * 退出的长度为 0 时就是第一人称，因此两种视角共用同一套计算，切换和避让都是连续的。
 *
 * @returns {{frame: function(Object): Object}} frame 每帧调用一次，返回可复用的镜头姿态，
 * x、y、z 为世界坐标（米），pitch 为俯仰角（弧度），reach 为镜头沿路径退出的长度（米）。
 */
export function chaseCamera() {
  let reach = 0,
    aim = 0,
    hold = 0
  const view = { x: 0, y: 0, z: 0, pitch: 0, reach: 0 }
  // 按退出长度计算镜头姿态。瞄准雪球时镜头靠近并移到右肩，避免身体挡住落点。
  function place(s, { x, y, z, yaw, lift }) {
    const rise = Math.min(1, s / 0.9),
      k = rise * rise * (3 - 2 * rise)
    const pitch = Math.max(-1.25, Math.min(1.12, lift - 0.2 * k * (1 - aim)))
    // 抬头时只转动视线，镜头仍留在头顶以上，不会钻到角色脚边。
    const drop = Math.min(pitch, mix(pitch, -0.05, k)),
      back = Math.cos(drop) * s,
      side = 0.24 * aim * s
    view.x = x + Math.sin(yaw) * back + Math.cos(yaw) * side
    view.y = y + mix(EYE, FOCUS, k) - Math.sin(drop) * s
    view.z = z + Math.cos(yaw) * back - Math.sin(yaw) * side
    view.pitch = pitch
    view.reach = s
    return view
  }
  /**
   * @param {Object} input 当前帧的角色姿态和环境。
   * @param {number} input.x 角色东西向坐标，单位为米。
   * @param {number} input.y 角色脚下的地面高度，单位为米。
   * @param {number} input.z 角色南北向坐标，单位为米。
   * @param {number} input.yaw 视线偏航角，单位为弧度。
   * @param {number} input.lift 视线俯仰角，单位为弧度，正值表示抬头。
   * @param {boolean} input.third 是否选择第三人称。
   * @param {boolean} input.aiming 是否正在瞄准雪球。
   * @param {number} [input.far=4.2] 第三人称时镜头退出的长度，单位为米。
   * @param {function(number,number,number):boolean} input.free 查询某点能否放镜头。
   * @param {number} input.dt 距上一帧的秒数，传入 Infinity 时直接到位。
   * @returns {Object} 镜头姿态，下次调用会改写同一对象。
   */
  function frame(input) {
    const { yaw, third, aiming, far = 4.2, free, dt } = input
    // 传送和主动切换视角时，旧位置的避让延迟不应跟到新视角。
    if (!third || dt === Infinity) hold = 0
    if (!third && (!reach || dt === Infinity)) {
      aim = reach = 0
      return place(0, input)
    }
    aim += (Number(aiming) - aim) * (1 - Math.exp(-9 * dt))
    const goal = third ? mix(far, 2.7, aim) : 0
    // 收镜时还没到达目标距离。先算出这一帧的实际位置，转身时才不会漏掉身后的墙。
    const speed = goal > reach ? 3.4 : 11
    let next = mix(reach, goal, 1 - Math.exp(-speed * dt))
    if (Math.abs(next - goal) < 0.01) next = goal
    // 沿路径检查中心和四周，最后一段即使短于步长也要检查终点。
    const u = Math.cos(yaw) * GAP,
      v = -Math.sin(yaw) * GAP
    const clear = (s) => {
      const { x, y, z } = place(s, input)
      return (
        free(x, y, z) &&
        free(x, y - GAP, z) &&
        free(x, y + GAP, z) &&
        free(x + u, y, z + v) &&
        free(x - u, y, z - v)
      )
    }
    let limit = 0
    while (limit < next) {
      const probe = Math.min(next, limit + 0.1)
      if (!clear(probe)) break
      limit = probe
    }
    // 靠近遮挡时立即收回。前方空出来后稍等片刻再退，走过一排路灯时镜头不会反复伸缩。
    if (third && dt < Infinity && limit < next && limit < reach) hold = 0.35
    if (hold > 0 && limit > reach) hold -= dt
    else reach = limit
    return place(reach, input)
  }
  return { frame }
}
