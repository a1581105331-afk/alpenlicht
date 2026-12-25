/** @file 索道和山路共用的实景相机，角度按最短弧插值，手动操作可中断引导。 */
const clamp = (n, low, high) => Math.max(low, Math.min(n, high))
const curve = (t) => t * t * (3 - 2 * t)
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * 镜头朝向、俯仰和焦距在原地缓动，脚步位置仍由路径控制。
 * @param {boolean} reduce 是否减少动效。
 * @returns {Object} 接收目标角度，返回本帧实际相机参数的控制器。
 */
export function summitCamera(reduce = false) {
  let current = null,
    from = null,
    time = 0,
    duration = 0
  return {
    begin(seconds) {
      if (!current || reduce) return
      from = [...current]
      duration = seconds
      time = 0
    },
    stop() {
      from = null
      return current
    },
    get active() {
      return !!from
    },
    sample(dt, yaw, pitch, fov) {
      if (from) {
        time += dt
        if (time < duration) {
          const t = curve(time / duration)
          return (current = [
            from[0] + turn(from[0], yaw) * t,
            from[1] + (pitch - from[1]) * t,
            from[2] + (fov - from[2]) * t,
          ])
        }
        from = null
      }
      return (current = [yaw, pitch, fov])
    },
  }
}

/**
 * 沿索道提前下车时，先沿余下弧线平滑抵站。首末帧与索道位置严格重合。
 * @param {number} origin 请求下车时的索道进度。
 * @param {number} seconds 请求后经过的秒数。
 * @returns {number} 新的索道进度。
 */
export function approach(origin, seconds) {
  const duration = Math.min(4.2, 0.42 + (1 - origin) * 5.2)
  const t = clamp(seconds / duration, 0, 1)
  return origin + (1 - origin) * curve(t)
}
