/** @file 选房卡片的三维预览，复用当前小镇的模型与渲染上下文。 */

import * as T from 'three'
import { districts } from './districts.js'
import { groundHeight } from './terrain.js'

const studios = new WeakMap()
function cloth(w, h) {
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  const tex = new T.CanvasTexture(sheet)
  tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  return tex
}
function studio() {
  const scene = new T.Scene(),
    stage = new T.Group(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  const backdrop = cloth(870, 594),
    glass = cloth(96, 96)
  const c = glass.image.getContext('2d'),
    grad = c.createLinearGradient(0, 0, 32, 90)
  for (const [p, v] of [
    [0, '#163951'],
    [0.44, '#487ea0'],
    [0.72, '#296084'],
    [1, '#173a59'],
  ])
    grad.addColorStop(p, v)
  c.fillStyle = grad
  c.fillRect(0, 0, 96, 96)
  c.translate(64, 0)
  c.rotate(0.48)
  c.fillStyle = '#d2f6ff33'
  c.fillRect(-4, -30, 16, 150)
  c.fillRect(17, -30, 5, 150)
  const windowMat = new T.MeshBasicMaterial({ map: glass })
  scene.background = backdrop
  // 仅写深度的地面从各角度遮住埋入地下的基础。
  const floor = new T.Mesh(new T.PlaneGeometry(44, 44), new T.MeshBasicMaterial({ colorWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.renderOrder = -1
  scene.add(stage, floor, new T.HemisphereLight(0xcfe6ff, 0xf6cfb3, 1.69))
  for (const [x, y, z, c, p] of [
    [-8, 10, 8, 0xffd39b, 1.67],
    [6, 8, -7, 0x98d8ff, 1.66],
    [4, 3, 6, 0xffe4ca, 0.48],
  ]) {
    const lamp = new T.DirectionalLight(c, p)
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }
  return { scene, cam, stage, backdrop, windowMat }
}

function winter(tex, t, floorY, scale) {
  const c = tex.image.getContext('2d'),
    W = 580,
    H = 396
  c.save()
  c.scale(1.5, 1.5)
  let seed = 159 + t
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sky = c.createLinearGradient(0, 0, 0, 300)
  const palette = [
    ['#214669', '#7cb2d1', '#ffe3cb'],
    ['#413e6e', '#b990b4', '#ffd9a3'],
    ['#0d204c', '#456589', '#9fcbd9'],
  ][t]
  for (const [j, k] of palette.entries()) sky.addColorStop(j * 0.5, k)
  c.fillStyle = sky
  c.fillRect(0, 0, W, H)
  const dot = (x, y, r, v) => {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = v
    c.fill()
  }
  const mist = (x, y, rx, ry, color) => {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const q = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    q.addColorStop(0, color)
    q.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = q
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  mist(464, 76, 137, 135, '#ffecbd6a')
  dot(464, 76, t === 2 ? 15 : 13, '#fff6d4')
  for (let i = 0; i < 180; i++) dot(rand() * W, rand() * 259, 0.33 + rand() * 0.82, '#fffbe685')
  function poly(fill, ...xy) {
    c.beginPath()
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  // 锯齿山脊与背阴积雪。
  for (let j = 0; j < 2; j++)
    for (let k = 0; k < 10; k++) {
      const x = k * 69 - 42 + rand() * 41,
        y = 126 + rand() * 55 + 44 * j,
        r = 84 + rand() * 44
      poly(
        j ? '#6889a9' : '#96b4ce',
        x - r,
        298,
        x - r * 0.42,
        y + 41,
        x,
        y,
        x + r * 0.32,
        y + 27,
        x + r,
        298
      )
      poly(j ? '#516e93' : '#7796b4', x, y, x + r * 0.32, y + 27, x + r, 298, x + 31, y + 95, x + 1, y + 47)
      poly(
        j ? '#b1ccdd' : '#d8e7f2',
        x - r * 0.42,
        y + 41,
        x,
        y,
        x + r * 0.25,
        y + 21,
        x + 4,
        y + 12,
        x + 9,
        y + 44,
        x - 7,
        y + 20,
        x - 24,
        y + 44,
        x - 20,
        y + 28
      )
    }
  function fir(x, y, h, tint, ice) {
    c.fillStyle = tint
    c.fillRect(x - h * 0.024, y - h * 0.55, h * 0.048, h * 0.55)
    for (let i = 0; i < 4; i++) {
      const u = h * (0.254 - i * 0.045),
        b = y - h * (0.09 + i * 0.187),
        a = b - h * 0.34
      poly(tint, x - u, b, x, a, x + u, b, x, b + h * 0.055)
      if (ice)
        poly(
          ice,
          x - u * 0.9,
          b - h * 0.046,
          x,
          a,
          x + u * 0.67,
          b - h * 0.084,
          x + 0.2 * u,
          b - h * 0.11,
          x - u * 0.33,
          b - h * 0.045
        )
    }
  }
  for (let i = 0; i < 155; i++) fir(rand() * W, 251 + rand() * 35, 19 + rand() * 59, '#3a5b78', null)
  const drift = c.createLinearGradient(0, 241, 0, H)
  drift.addColorStop(0, '#b7d2e8')
  drift.addColorStop(0.52, '#edf6ff')
  drift.addColorStop(1, '#b3cfe8')
  c.beginPath()
  c.moveTo(0, 243)
  c.bezierCurveTo(201, 277, 342, 236, 580, 262)
  c.lineTo(W, H)
  c.lineTo(0, H)
  c.fillStyle = drift
  c.fill()
  for (const s of [-1, 1])
    for (let j = 0; j < 13; j++) {
      const x = 290 + s * (158 + rand() * 151),
        y = 252 + j * 3.5,
        h = (Math.abs(x - 290) - 105) * (0.3 + rand() * 0.5)
      mist(x, y, h * 0.42, h * 0.052, '#38557568')
      fir(x, y, h, '#24455b', '#cfe6f2')
    }
  for (let i = 0; i < 190; i++) dot(rand() * W, 263 + rand() * 133, rand() * 1.32, '#ffffffaa')
  mist(303, floorY, 8.3 * scale, 2.22 * scale, '#344b7daa')
  mist(292, floorY + scale * 0.63, 6.88 * scale, 1.18 * scale, '#26365cbb')
  mist(282, floorY + 0.92 * scale, 2.56 * scale, scale * 0.65, '#ffbf5682')
  c.restore()
  tex.needsUpdate = true
}

/**
 * 借用场景渲染器绘制一张住宅卡片，结束时还原视口和渲染设置。
 *
 * @param {import('three').WebGLRenderer} renderer 当前小镇使用的渲染器。
 * @param {Object} w makeWorld 返回的小镇对象。
 * @param {number} index 住宅编号，0 至 5。
 * @param {HTMLCanvasElement} canvas 接收预览图的目标画布。
 * @param {number} [yaw=0.28] 模型绕竖直轴的旋转角，单位为弧度。
 * @returns {boolean} 成功绘制时返回 true，模型或渲染上下文不可用时返回 false。
 */
export function portrait(renderer, w, index, canvas, yaw = 0.28) {
  if (!renderer?.isWebGLRenderer || !renderer.domElement || !canvas?.getContext) return false
  const house = w.pickables().find((o) => o.userData.slot === index)
  const ctx = canvas.getContext('2d'),
    surface = renderer.domElement
  if (!house || !ctx || !surface.width || !surface.height || renderer.getContext().isContextLost())
    return false
  let kit = studios.get(renderer)
  if (!kit) {
    kit = studio()
    studios.set(renderer, kit)
  }
  const { scene, stage, cam, backdrop, windowMat } = kit
  const town = w.town ?? 0
  if (kit.house !== house) {
    stage.clear()
    // 合批时已把地面高程和朝向写入顶点，包含光晕中心。预览仅在父组逆变换一次。
    const [x, z, angle] = districts[town].houses[index],
      base = groundHeight(x, z, town)
    const model = new T.Group()
    model.rotation.y = -angle
    model.position.set(-x, -base, -z).applyAxisAngle(new T.Vector3(0, 1, 0), -angle)
    let height = 0
    for (const part of house.children) {
      if (!part.isMesh) continue
      const geo = part.geometry
      if (!part.userData.halos) {
        if (!geo.boundingBox) geo.computeBoundingBox()
        height = Math.max(height, geo.boundingBox.max.y - base)
      }
      model.add(new T.Mesh(geo, part.material.name === 'unlit' ? windowMat : part.material))
    }
    stage.add(model)
    const pitch = 0.231,
      span = Math.max(11.8, height * Math.cos(pitch) + 3.91)
    const half = span / 2,
      targetY = (height - 0.33) * 0.5
    cam.top = half
    cam.bottom = -half
    cam.right = (half * 580) / 396
    cam.left = -cam.right
    cam.position.set(0, targetY + 36 * Math.sin(pitch), 36 * Math.cos(pitch))
    cam.lookAt(0, targetY, 0)
    cam.updateProjectionMatrix()
    winter(backdrop, town, 198 + (targetY * Math.cos(pitch) * 396) / span, 396 / span)
    kit.house = house
  }
  stage.rotation.y = -yaw
  const ratio = renderer.getPixelRatio(),
    k = Math.min(1.5, surface.width / 580, surface.height / 396)
  const vw = Math.floor(580 * k),
    vh = Math.floor(396 * k)
  const oldView = renderer.getViewport(new T.Vector4()),
    oldClip = renderer.getScissor(new T.Vector4())
  const test = renderer.getScissorTest(),
    target = renderer.getRenderTarget()
  try {
    if (target) renderer.setRenderTarget(null)
    renderer.setViewport(0, 0, vw / ratio, vh / ratio)
    renderer.setScissor(0, 0, vw / ratio, vh / ratio)
    renderer.setScissorTest(true)
    renderer.render(scene, cam)
    if (canvas.width !== 580) canvas.width = 580
    if (canvas.height !== 396) canvas.height = 396
    ctx.save()
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(surface, 0, surface.height - vh, vw, vh, 0, 0, 580, 396)
      ctx.fillStyle = '#fffef5b8'
      for (let i = 1; i < 68; i++) {
        const x = (i * 379) % 577,
          y = (i * i * 179) % 390
        ctx.beginPath()
        ctx.arc(x, y, i % 8 ? 0.65 + (i % 3) * 0.33 : 2.06, 0, Math.PI * 2)
        ctx.fill()
      }
    } finally {
      ctx.restore()
    }
    return true
  } finally {
    renderer.setViewport(oldView)
    renderer.setScissor(oldClip)
    renderer.setScissorTest(test)
    if (target) renderer.setRenderTarget(target)
  }
}
