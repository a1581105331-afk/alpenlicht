/** @file 可以走动的 3D 小屋。按需加载，自带渲染器，离开时释放全部显存。 */
import { tr } from './room-copy.js'

import * as T from 'three'
import { visitors } from '../world/visitors.js'
import { chaseCamera, dragPitch, BODY } from '../world/camera.js'
import { thirdPerson, chooseView } from '../world/view.js'
import { roomActions } from './room-use.js'
import { ownLook } from '../world/closet.js'
import { drawShell } from './room-shell.js'
import { planFor } from './room-plan.js'
import { structure } from './room-structure.js'
import { roomPaths, blockedWalls, wallOpacity } from './room-space.js'
import { paint, textureOf, buildCards } from './room-cards.js'

const TURN = 1.65,
  WALK = 2.7,
  STROLL = 3.1,
  MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const NIGHT = new T.Color(0x0c1a30)
const nearAngle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * 将滚轮和触控板的行、页或像素增量换算成纵向拖动距离，限制单次转动幅度。
 * @param {WheelEvent} event 画布收到的滚动事件。
 * @param {number} height 画布的可见高度，单位为像素。
 * @returns {number} 向上为负，纯横向手势返回零。
 */
export function roomWheel({ deltaMode, deltaX, deltaY }, height) {
  if (!deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return 0
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? height : 1
  return Math.min(100, Math.max(-100, deltaY * unit)) * 0.45
}

// 第三人称围绕上半身转动，第一人称从角色的眼睛向外看。
function seatCamera(seat, heading, lift) {
  const { x, y, z, first, scale } = seat
  const reach = first ? 0 : scale * 2.8
  const pitch = first ? lift : Math.min(0.17, Math.max(-0.85, lift))
  const back = Math.cos(pitch) * reach
  return {
    x: x + Math.sin(heading) * back,
    z: z + Math.cos(heading) * back,
    y: y + (first ? 0.96 : 0.64) * scale - Math.sin(pitch) * reach,
    pitch,
    reach,
  }
}

// 五面墙和地面。墙面始终按半透明材质绘制，镜头退到墙外时只需调整不透明度。
async function buildShell(theme, building, plan) {
  const { width: w, height: h, depth: d, ridge } = plan,
    art = drawShell(theme, building)
  // 扩大实际通行面积时限制墙面贴图长边，避免移动设备显存占用随面积翻倍。
  const sheets = await Promise.all(
    [
      ['sky', 7.6, h, 1140],
      ['back', w, h + ridge, 1536],
      ['front', w, h + ridge, 1152],
      ['side', d, h, 1152],
      ['ceiling', 7.6, 6.4, 760],
      ['floor', 7.6, 6.4, 1520],
    ].map(async ([name, x, y, pixels]) => [name, textureOf(await paint(art[name], pixels, (pixels * y) / x))])
  )
  const maps = Object.fromEntries(sheets)
  const { group, walls, floor } = structure(plan, building, maps)
  // 将窗景沿四周镜像拼接，地平线贴近雪地，远山不随角色移动产生视差。
  maps.sky.wrapS = T.MirroredRepeatWrapping
  maps.sky.repeat.set(4, 4.6)
  maps.sky.offset.set(0.5, -1.92)
  const sky = new T.Mesh(
    new T.SphereGeometry(36, 48, 24),
    new T.MeshBasicMaterial({ map: maps.sky, side: T.BackSide, color: 0x9fb3d3 })
  )
  group.add(sky)
  return { group, walls, floor, sky }
}

// 镜头退到墙外时看得到的雪地，向四周渐渐没入夜色。
function snowfield() {
  const disk = new T.CircleGeometry(15, 40),
    near = new T.Color(0x7690b4),
    color = []
  for (let i = 0; i < disk.attributes.position.count; i++) color.push(...(i ? NIGHT : near).toArray())
  disk.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  const mesh = new T.Mesh(disk, new T.MeshBasicMaterial({ vertexColors: true }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -0.06
  return mesh
}

/**
 * 释放本次漫游的几何体、材质、贴图和阴影。相同摆件共享的资源只回收一次。
 * @param {T.Scene} scene 即将退出的房间。
 * @returns {void}
 */
export function release(scene) {
  const resources = new Set()
  scene.traverse((o) => {
    if (o.isDirectionalLight) o.shadow.dispose()
    if (o.geometry) resources.add(o.geometry)
    if (o.isInstancedMesh) o.dispose()
    if (!o.material) return
    if (o.material.map) resources.add(o.material.map)
    resources.add(o.material)
  })
  for (const resource of resources) resource.dispose()
}

/**
 * 在给定的界面里搭起房间并开始漫游。
 * @param {Object} options 房间数据、界面元素和回调。
 * @param {HTMLElement} options.stage 包含画布、摇杆、视角按钮和提示的界面。
 * @param {Object[]} options.pieces 摆件列表，字段见 buildCards。
 * @param {number} options.theme 配色主题编号。
 * @param {number} options.building 楼栋编号。
 * @param {string} options.id 玩家的临时旅人标识，决定外套颜色，与街上一致。
 * @param {function(string):void} options.notify 操作反馈。
 * @param {?Function} options.bake 打开烘焙台。
 * @param {function(string):void} options.onBreak 显卡中断等原因无法继续时调用。
 * @returns {Promise<function():void>} 离开房间时调用，停止渲染并释放资源。
 * @throws {Error} 浏览器无法使用 WebGL，或墙面插画读取失败。
 */
export async function walkRoom({ stage, pieces, theme, building, id, notify, bake, onBreak }) {
  // 先等插画就绪。途中已离开小屋或墙面加载失败时，不向浏览器申请 WebGL 上下文。
  const plan = planFor(building)
  const [shell, cards] = await Promise.all([buildShell(theme, building, plan), buildCards(pieces, plan)])
  if (!stage.isConnected) return () => {}
  const canvas = stage.querySelector('canvas'),
    stick = stage.querySelector('.walk-stick'),
    toggle = stage.querySelector('.walk-view'),
    hint = stage.querySelector('.walk-hint')
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.1, 60)
  scene.background = NIGHT
  scene.add(snowfield(), shell.group, cards.group, new T.HemisphereLight(0xffedcd, 0xaa6448, 1.94))
  const lamp = new T.DirectionalLight(0xffd6a6, 1.68)
  lamp.position.set(3.5, 8, 4)
  lamp.castShadow = true
  const reach = Math.hypot(plan.width, plan.depth) / 2 + 0.4
  Object.assign(lamp.shadow.camera, {
    left: -reach,
    right: reach,
    bottom: -reach,
    top: reach,
    near: 0.1,
    far: 22,
  })
  lamp.shadow.camera.updateProjectionMatrix()
  lamp.shadow.mapSize.set(1024, 1024)
  lamp.shadow.bias = -0.0004
  lamp.shadow.normalBias = 0.013
  lamp.shadow.radius = 2.5
  // 房内的摆件不会移动。入屋时只算一次投影，漫游和转头不重复渲染阴影贴图。
  const shade = new T.Mesh(
    shell.floor.geometry,
    new T.ShadowMaterial({
      side: T.DoubleSide,
      forceSinglePass: true,
      color: 0x20162e,
      opacity: 0.32,
      depthWrite: false,
    })
  )
  shade.position.y = 0.035
  shade.receiveShadow = true
  scene.add(lamp, shade)
  const marker = new T.Mesh(
    new T.RingGeometry(0.17, 0.215, 40),
    new T.MeshBasicMaterial({ color: 0xffdc8d, transparent: true, depthWrite: false })
  )
  marker.rotation.x = -Math.PI / 2
  marker.position.y = 0.045
  marker.visible = false
  scene.add(marker)

  const people = visitors(scene, () => 0, []),
    paths = roomPaths(cards.spots, plan),
    chase = chaseCamera(),
    ray = new T.Raycaster(),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const keys = new Set(),
    self = { id, x: 0, z: 0, yaw: 0, action: 'idle' },
    person = { x: 0, z: 0 },
    stop = new AbortController(),
    { signal } = stop
  let renderer,
    [px, pz] = paths.start,
    heading = 0,
    lift = -0.06,
    route = [],
    arrive = null,
    joy = [0, 0],
    held = null,
    pointer = null,
    settle = true,
    detail = 1.5,
    frames = 0,
    elapsed = 0,
    lastT = 0,
    time = 0,
    raf = 0

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, detail, Math.sqrt(2300000 / (w * h))))
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.fov = 65 + (cam.aspect < 0.9 ? 8 : 0)
    cam.updateProjectionMatrix()
  }
  function halt() {
    route = []
    arrive = null
    marker.visible = false
  }
  function letGo() {
    halt()
    keys.clear()
    joy = [0, 0]
    held = pointer = null
    stick.firstElementChild.style.transform = ''
  }
  function paintView() {
    const third = actions.seat ? !actions.seat.first : thirdPerson()
    toggle.classList.toggle('live', third)
    toggle.setAttribute('aria-pressed', third)
    // 与街道按钮一致，文字显示接下来能切换到的视角。
    toggle.querySelector('span').textContent = third ? tr('第一人称') : tr('第三人称')
  }
  function switchView() {
    if (actions.seat) {
      actions.seat.first = !actions.seat.first
      heading = actions.seat.first ? actions.seat.yaw : actions.seat.spot.yaw + 0.25
      lift = -0.18
    } else chooseView(!thirdPerson())
    if (reduce) settle = true
    paintView()
  }
  function lookAt(spot) {
    heading = Math.atan2(px - spot.x, pz - spot.z)
    lift = Math.atan2(spot.y - 1.68, Math.hypot(px - spot.x, pz - spot.z)) * 0.6
  }
  function goTo(x, z, look) {
    const to = paths.near(x, z)
    const close = Math.hypot(to[0] - px, to[1] - pz) < 0.12
    route = close ? [] : paths.route([px, pz], to)
    if (!close && !route.length) {
      halt()
      notify(tr('这里被挡住了，换个位置试试。'))
      return
    }
    arrive = look
    marker.position.x = to[0]
    marker.position.z = to[1]
    marker.visible = route.length > 0
    if (close) {
      halt()
      look?.()
    }
  }
  // 点摆件会走到它跟前看，点地面或墙会走到最近的空地。
  function tap(x, y) {
    const box = canvas.getBoundingClientRect()
    ray.setFromCamera(
      { x: (2 * (x - box.left)) / box.width - 1, y: 1 - (2 * (y - box.top)) / box.height },
      cam
    )
    const spot = cards.pick(ray)
    if (actions.use(spot)) return
    actions.leave()
    if (spot && spot.kind !== 'rug') {
      const away = spot.kind === 'wall' ? 2 : 1.25 + spot.rise * 0.6
      goTo(spot.x, spot.z + (spot.depth || 0) + away, () => lookAt(spot))
      return
    }
    const floor = ray.intersectObject(shell.floor, false)[0]
    if (floor) {
      goTo(floor.point.x, floor.point.z)
      return
    }
    const { origin: o, direction: v } = ray.ray
    let far = v.y < 0 ? -o.y / v.y : Infinity
    for (const [from, along, edge] of [
      [o.x, v.x, plan.width / 2 + (v.x < 0 ? plan.left : plan.right)],
      [o.z, v.z, plan.depth / 2],
    ])
      if (along) far = Math.min(far, (Math.sign(along) * edge - from) / along)
    if (!(far > 0 && far < Infinity)) return
    // 靠墙落点交给与键盘移动相同的边界检测，窗间也能点到。
    goTo(o.x + v.x * far, o.z + v.z * far)
  }

  const on = (target, type, fn, options) => target.addEventListener(type, fn, { signal, ...options })
  let savedView
  const actions = roomActions({
    stage,
    cards,
    on,
    goTo,
    stop: letGo,
    lookAt,
    notify,
    bake,
    sit(pose) {
      savedView = [heading, lift]
      // 临时从座位斜前方看人物，不改街上和下次进屋的视角偏好。
      heading = pose.spot.yaw + (pose.x > 0 ? -0.24 : 0.24)
      lift = -0.18
      paintView()
    },
    stand() {
      ;[heading, lift] = savedView
      settle = true
      paintView()
    },
  })
  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0 || pointer) return
    canvas.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, h: heading, moved: false }
  })
  on(canvas, 'pointermove', (e) => {
    if (pointer?.id !== e.pointerId) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (Math.hypot(dx, dy) > 4) pointer.moved = true
    if (!pointer.moved) return
    halt()
    heading = pointer.h - dx * 0.0046
    // 使用上一帧的纵坐标，达到俯仰极限后反拖也能立即响应。
    lift = dragPitch(lift, dy, false)
    pointer.y = e.clientY
  })
  on(
    canvas,
    'wheel',
    (e) => {
      if (pointer || stage.hidden || e.defaultPrevented || e.ctrlKey || e.metaKey) return
      const amount = roomWheel(e, canvas.clientHeight)
      if (!amount) return
      e.preventDefault()
      halt()
      lift = dragPitch(lift, amount, false)
    },
    { passive: false }
  )
  on(canvas, 'pointerup', (e) => {
    if (pointer?.id !== e.pointerId) return
    if (!pointer.moved) tap(e.clientX, e.clientY)
    pointer = null
  })
  for (const type of ['pointercancel', 'lostpointercapture'])
    on(canvas, type, (e) => {
      if (pointer?.id === e.pointerId) pointer = null
    })
  const drive = (e) => {
    if (held !== e.pointerId) return
    const b = stick.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    const d = Math.max(32, Math.hypot(x, y))
    joy = [x / d, y / d]
    stick.firstElementChild.style.transform = 'translate(' + joy[0] * 30 + 'px,' + joy[1] * 30 + 'px)'
  }
  on(stick, 'pointerdown', (e) => {
    held = e.pointerId
    stick.setPointerCapture(held)
    drive(e)
  })
  on(stick, 'pointermove', drive)
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'])
    on(stick, type, () => {
      held = null
      joy = [0, 0]
      stick.firstElementChild.style.transform = ''
    })
  on(toggle, 'click', switchView)
  const dress = stage.querySelector('.walk-dress')
  if (dress) on(dress, 'click', letGo)
  // 焦点在界面内时按键不再传给平面编辑器，Tab 和 Esc 仍交给它处理焦点循环和返回。
  function press(e) {
    if (stage.hidden || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (actions.key(e)) {
      e.preventDefault()
      return
    }
    if (e.code === 'KeyV' && !e.repeat) return switchView()
    if (!MOVES.includes(e.code)) return
    e.preventDefault()
    // 从衣柜回来后仍按着的旧按键不应重新触发移动。
    if (!e.repeat) keys.add(e.code)
  }
  on(stage, 'keydown', (e) => {
    if (e.key === 'Tab') return
    if (e.key === 'Escape') {
      if (actions.key(e)) {
        e.stopPropagation()
        e.preventDefault()
      }
      return
    }
    e.stopPropagation()
    press(e)
  })
  // 点过音乐按钮后焦点会回到页面，此时方向键和 V 键也应可用。
  on(window, 'keydown', (e) => {
    if (e.target === document.body) press(e)
  })
  on(window, 'keyup', (e) => keys.delete(e.code), { capture: true })
  on(window, 'blur', letGo)
  on(window, 'resize', () => (lastT = 0))
  on(document, 'visibilitychange', letGo)
  on(canvas, 'webglcontextlost', (e) => {
    e.preventDefault()
    interrupt()
  })

  function step(dt) {
    const key = (a) => Number(keys.has(a))
    heading += (key('ArrowLeft') - key('ArrowRight')) * dt * TURN
    const r = key('KeyD') - key('KeyA') + joy[0],
      f = key('KeyW') - key('KeyS') + key('ArrowUp') - key('ArrowDown') - joy[1]
    let moving = false
    if (Math.abs(f) + Math.abs(r) > 0.05) {
      halt()
      actions.leave()
      const m = (dt * WALK) / Math.max(1, Math.hypot(f, r)),
        vx = (Math.cos(heading) * r - Math.sin(heading) * f) * m,
        vz = (-Math.sin(heading) * r - Math.cos(heading) * f) * m
      if (paths.open(px + vx, pz)) px += vx
      if (paths.open(px, pz + vz)) pz += vz
      moving = true
    } else if (route.length) {
      const [a, b] = route[0],
        x = a - px,
        z = b - pz,
        m = Math.hypot(x, z)
      const amount = Math.min(1, (dt * STROLL) / Math.max(m, 0.00001))
      px += x * amount
      pz += z * amount
      if (m > 0.15) heading += nearAngle(heading, Math.atan2(-x, -z)) * Math.min(1, dt * 5)
      moving = true
      if (amount === 1) {
        route.shift()
        if (!route.length) {
          const look = arrive
          halt()
          look?.()
        }
      }
    }
    if (moving) hint.classList.add('gone')
    return moving
  }
  function render(ms) {
    // 打开衣柜时房间已经隐藏，不必继续绘制。
    if (document.hidden || stage.hidden || actions.watching) {
      if (lastT) letGo()
      lastT = 0
      return
    }
    // 隐藏期间窗口大小可能变过，恢复时重新取一次。
    if (!lastT) resize()
    const diff = ms - lastT
    if (lastT && diff < 15) return
    // 与街上相同，持续低帧率时才降低像素比。
    if (lastT && diff < 300) {
      frames++
      elapsed += diff
    }
    if (elapsed > 2500) {
      if ((frames * 1000) / elapsed < 24 && detail > 0.75) {
        detail = Math.max(0.75, detail - 0.25)
        resize()
      }
      elapsed = frames = 0
    }
    const dt = lastT ? Math.min(0.055, diff / 1000) : 1 / 60
    lastT = ms
    time += dt
    const moving = step(dt)
    if (actions.watching || stage.hidden) return
    const seat = actions.seat
    // 镜头可以退到墙外，挡住视线的墙和摆件改为半透明，因此不需要避让。
    const shot = seat
      ? seatCamera(seat, heading, lift)
      : chase.frame({
          x: px,
          y: 0,
          z: pz,
          yaw: heading,
          lift,
          third: thirdPerson(),
          aiming: false,
          far: 3.2,
          free: () => true,
          dt: settle ? Infinity : dt,
        })
    const bob = !reduce && !shot.reach && moving ? Math.sin(time * 10) * 0.02 : 0
    cam.position.set(shot.x, shot.y + bob, shot.z)
    shell.sky.position.copy(cam.position)
    cam.rotation.set(shot.pitch, heading, 0, 'YXZ')
    const visible = shot.reach >= BODY,
      k = settle || reduce ? 1 : 1 - Math.exp(-10 * dt),
      blocked = blockedWalls(cam.position, plan)
    settle = false
    let back = 1
    for (const wall of shell.walls) {
      wall.level = wallOpacity(wall.level, blocked[wall.name], k)
      wall.material.opacity = wall.level
      for (const item of wall.decor) item.visible = wall.level > 0.8
      wall.material.depthWrite = wall.level === 1
      // 实心的墙最先画，变淡的墙最后盖上，透过它才能看到屋里的东西。
      wall.mesh.renderOrder = wall.level === 1 ? -1 : 1
      if (wall.name === 'back') back = wall.level
    }
    person.x = seat?.x ?? px
    person.z = seat?.z ?? pz
    cards.fade(k, back, cam.position, visible ? person : null, seat?.spot)
    actions.update(reduce ? 1 : time, person)
    self.x = person.x
    self.z = person.z
    self.y = seat?.y ?? 0
    self.seatScale = seat?.scale
    self.reading = !!seat?.reading
    self.yaw = seat?.yaw ?? heading
    self.look = ownLook()
    self.action = seat ? 'sit' : moving ? 'walk' : 'idle'
    people.draw(dt, reduce ? 1 : time, cam, visible ? self : null)
    renderer.render(scene, cam)
  }
  function dispose() {
    if (signal.aborted) return
    cancelAnimationFrame(raf)
    stop.abort()
    actions.dispose()
    release(scene)
    renderer?.dispose()
    if (renderer && !renderer.getContext().isContextLost()) renderer.forceContextLoss()
  }
  function interrupt() {
    if (signal.aborted) return
    dispose()
    onBreak(tr('3D 画面中断了，已换成平面小屋。'))
  }
  function frame(ms) {
    try {
      render(ms)
      if (!signal.aborted) raf = requestAnimationFrame(frame)
    } catch {
      interrupt()
    }
  }
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
    if (renderer.getContext().isContextLost()) throw new Error(tr('WebGL 上下文已失效。'))
    paintView()
    // 先画好第一帧再由上层移除开门提示，避免白屏。
    render(performance.now())
    raf = requestAnimationFrame(frame)
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
