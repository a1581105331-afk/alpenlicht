/** @file 衣柜里的实时预览。用街上的角色模型画出当前搭配，自带渲染器，关闭时释放显存。 */

import * as T from 'three'
import { visitors } from '../world/visitors.js'

const FOV = 28,
  BAR = 62
// 各姿态的取景中心高度、半高和半宽，单位米。滑雪时雪板和雪杖更占地方。
const views = { idle: [1.04, 1.24, 0.72], walk: [1.04, 1.24, 0.78], ski: [0.98, 1.22, 1.16] }

/**
 * 在画布上展示一位可以转动的角色。
 * @param {Object} options 画布与外观来源。
 * @param {HTMLCanvasElement} options.canvas 用于绘制的画布，左右拖动可以转动角色。
 * @param {string} options.id 玩家的临时旅人标识，决定没有选过时的默认配色。
 * @param {function(): Object} options.look 逐帧读取当前搭配，字段见 shared/look.js。
 * @param {function(): void} options.onBreak 显卡中断、无法继续绘制时调用。
 * @returns {{pose: Function, stop: Function}} 切换姿态，以及停止渲染并释放资源。
 * @throws {Error} 浏览器无法使用 WebGL。
 */
export function fitting({ canvas, id, look, onBreak }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(FOV, 1, 0.1, 40)
  scene.add(new T.HemisphereLight(0xfff3e2, 0x9aa9c4, 2.2))
  const lamp = new T.DirectionalLight(0xffe2bd, 1.7)
  lamp.position.set(2.4, 4.5, 5)
  scene.add(lamp)
  const snow = new T.Mesh(
    new T.CylinderGeometry(1.36, 1.46, 0.12, 48),
    new T.MeshLambertMaterial({ color: 0xf2f7ff })
  )
  snow.position.y = -0.06
  scene.add(snow)

  const people = visitors(scene, () => 0, []),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches,
    stop = new AbortController(),
    // 角色朝向 -Z，镜头在 +Z 一侧，因此转半圈并略微侧身。
    self = { id, x: 0, z: 0, yaw: Math.PI - 0.42, action: 'idle', lean: 0, speed: 7 }
  let pointer = null,
    raf = 0,
    last = 0,
    time = 0,
    width = 0,
    height = 0

  function frame() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return false
    if (w !== width || h !== height) {
      width = w
      height = h
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1600000 / (w * h))))
      renderer.setSize(w, h, false)
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    }
    const [middle, tall, wide] = views[self.action],
      // 下方要给姿态按钮留出位置，免得挡住靴子和雪板。
      bar = Math.min(0.4, BAR / h),
      half = Math.max(tall / (1 - bar), wide / cam.aspect)
    const y = middle - half * bar
    cam.position.set(0, y + 0.32, half / Math.tan((FOV * Math.PI) / 360) + 0.5)
    cam.lookAt(0, y, 0)
    return true
  }
  function render(ms) {
    raf = requestAnimationFrame(render)
    if (document.hidden) {
      last = 0
      return
    }
    const dt = last ? Math.min(0.055, (ms - last) / 1000) : 1 / 60
    last = ms
    time += dt
    if (!frame()) return
    self.look = look()
    people.draw(dt, reduce ? 1 : time, cam, self)
    renderer.render(scene, cam)
  }
  const on = (type, fn) => canvas.addEventListener(type, fn, { signal: stop.signal })
  on('pointerdown', (e) => {
    if (e.button !== 0 || pointer) return
    canvas.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, yaw: self.yaw }
  })
  on('pointermove', (e) => {
    if (pointer?.id === e.pointerId) self.yaw = pointer.yaw + (e.clientX - pointer.x) * 0.011
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(type, (e) => {
      if (pointer?.id === e.pointerId) pointer = null
    })
  on('keydown', (e) => {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!side) return
    e.preventDefault()
    self.yaw += side * 0.26
  })
  on('webglcontextlost', (e) => {
    e.preventDefault()
    onBreak()
  })
  raf = requestAnimationFrame(render)
  return {
    pose(action) {
      self.action = action
    },
    stop() {
      cancelAnimationFrame(raf)
      stop.abort()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
