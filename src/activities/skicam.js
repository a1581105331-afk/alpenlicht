/** @file 滑雪追踪镜头、雪痕及飞雪粒子。 */

import * as T from 'three'

const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

/**
 * 创建一组可跨比赛复用的跟随镜头状态和雪迹。
 * @param {Object} world 小镇场景、赛道控制器和远山全景。
 * @param {boolean} [reduce=false] 为 true 时固定视野角并关闭倾斜和雪迹。
 * @returns {{clear:Function,frame:Function}} frame 提供镜头参数，clear 在离开雪道时还原雾效和背景。
 */
export function downhillCamera(world, reduce = false) {
  const { scene, piste, panorama } = world
  const n = 176,
    positions = new Float32Array(n * 3),
    velocity = new Float32Array(n * 3),
    lives = new Float32Array(n)
  const attr = new T.BufferAttribute(positions, 3)
  const cloud = new T.Points(
    new T.BufferGeometry().setAttribute('position', attr),
    new T.PointsMaterial({
      size: 0.073,
      transparent: true,
      opacity: 0.73,
      depthWrite: false,
      color: 0xeaffff,
    })
  )
  cloud.frustumCulled = false
  cloud.visible = false
  const marks = new Float32Array(150 * 2 * 6 * 3)
  const lines = new T.Mesh(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(marks, 3)),
    new T.MeshBasicMaterial({
      color: 0x5c88a6,
      transparent: true,
      opacity: 0.43,
      side: T.DoubleSide,
      depthWrite: false,
    })
  )
  lines.frustumCulled = false
  lines.visible = false
  scene.add(cloud, lines)
  let index = 0,
    trace = 0,
    previous,
    look,
    camY,
    fov,
    prevAir = false
  const haze = scene.fog.color.clone(),
    density = scene.fog.density
  function clear() {
    lives.fill(0)
    marks.fill(0)
    previous = null
    look = camY = fov = undefined
    lines.visible = cloud.visible = false
    piste.stop()
    panorama.rotation.set(0, 0, 0)
    scene.fog.color.copy(haze)
    scene.fog.density = density
  }
  function traceSnow(s, dt) {
    cloud.visible = lines.visible = true
    const dir = s.yaw - Math.PI,
      cos = Math.cos(dir),
      sin = Math.sin(dir)
    const force = Math.max(Math.abs(s.lean), s.braking ? 1 : 0, s.compression, s.tumble)
    const burst = prevAir && !s.airborne
    prevAir = s.airborne
    const count = s.airborne || s.remaining ? 0 : burst ? 54 : Math.round((force * 162 + 19) * dt)
    for (let k = 0; k < count; k++) {
      const i = index++ % n,
        j = i * 3,
        side = k % 2 ? 1 : -1
      positions[j] = s.x + side * 0.22 * cos - 0.46 * sin
      positions[j + 1] = s.y + s.altitude + 0.16
      positions[j + 2] = s.z - 0.48 * cos
      velocity[j] = (Math.random() - 0.5) * (2 + 5 * force) + s.lean * 2
      velocity[j + 1] = Math.random() * (1.05 + force * 2.7)
      velocity[j + 2] = Math.random() * -2
      lives[i] = 0.115 + Math.random() * 0.33
    }
    for (let k = 0; k < n; k++) {
      const j = k * 3
      if ((lives[k] -= dt) <= 0) {
        positions[j + 1] = -100
        continue
      }
      for (let h = 0; h < 3; h++) positions[j + h] += velocity[j + h] * dt
      velocity[j + 1] -= dt * 8.4
    }
    attr.needsUpdate = true
    if (s.airborne || s.tumble || s.remaining) {
      previous = null
      return
    }
    if (previous && Math.hypot(previous.x - s.x, previous.z - s.z) < 0.16) return
    const a = []
    for (const offset of [-0.22, -0.149, 0.149, 0.22]) {
      a.push([
        s.x + offset * cos,
        s.y + s.altitude + 0.074 + Math.sin(s.pitch) * (-offset * sin),
        s.z - offset * sin,
      ])
    }
    if (previous) {
      let at = (trace++ % 150) * 36
      for (const i of [0, 2]) {
        const v = [previous.a[i], previous.a[i + 1], a[i], a[i], previous.a[i + 1], a[i + 1]]
        for (const p of v) {
          marks.set(p, at)
          at += 3
        }
      }
      lines.geometry.attributes.position.needsUpdate = true
    }
    previous = { a, x: s.x, z: s.z }
  }
  /**
   * 平滑追踪滑手，同时更新可见赛段。
   * @param {Object} s 滑雪模拟快照。
   * @param {Object} c 赛道中心线与高度查询接口。
   * @param {number} dt 距上一帧的秒数。
   * @param {boolean} narrow 是否为窄屏。
   * @returns {number[]} 依次为三轴位置（米）、偏航与俯仰（弧度）、视野角（度）、滚转（弧度）。
   */
  function frame(s, c, dt, narrow) {
    piste.frame(s.z)
    // 下坡方向朝向小镇，复用同一张山景全景图。
    panorama.rotation.y = Math.PI
    const altitude = clamp((-s.z - 76) / 142, 0, 1)
    panorama.rotation.x = altitude * 0.164
    scene.fog.color.copy(haze).lerp(skyColor, altitude * 0.8)
    // 比赛的能见度独立于观景距离，保留原有的高速雪雾及赛段远端遮蔽。
    scene.fog.density = 0.0075 + altitude * 0.0026
    const diff = c.center(s.z + 13) - c.center(s.z)
    const target = clamp(Math.atan(diff / 13) * 0.65 + (s.yaw - Math.PI) * 0.34, -0.58, 0.58)
    if (look == null) look = target
    look += (target - look) * (1 - Math.exp(-6.7 * dt))
    const boom = narrow ? 6.46 : 5.15
    const x = s.x - Math.sin(look) * boom,
      z = s.z - Math.cos(look) * boom
    const y = c.height(z) + 2.63 + s.altitude * 0.69 + (narrow ? 0.42 : 0)
    if (camY == null) camY = y
    camY += (y - camY) * (1 - Math.exp(-13 * dt))
    const goal = reduce ? 67 : 60 + s.speed * 0.62 + Math.min(3, s.air * 1.1)
    if (fov == null) fov = goal
    fov += (goal - fov) * (1 - Math.exp(-5 * dt))
    const pitch = Math.atan2(s.y + s.altitude * 0.77 + 1.94 - camY, boom)
    if (!reduce) traceSnow(s, dt)
    return [
      x,
      camY,
      z,
      Math.PI + look,
      pitch,
      Math.round(fov * 4) / 4,
      reduce ? 0 : s.lean * 0.048 + s.tumble * 0.086,
    ]
  }
  const skyColor = new T.Color(0x8aaacb)
  return { clear, frame }
}
