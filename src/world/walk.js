/** @file 三维小镇主循环，协调输入、步行、自动寻路、滑雪与多人互动。 */

import { t as tr } from '../i18n.js'

import '../activities/snowplay.css'
import { createSparklers } from '../activities/sparklers.js'
import { createFireworks } from '../activities/fireworks.js'
import { throwControl } from '../activities/snow-input.js'
import { snowPlay } from '../activities/snowplay.js'
import { portrait } from './lodge-portrait.js'
import { downhillCamera } from '../activities/skicam.js'
import { guides } from '../activities/guides.js'
import { createRace } from '../shared/ski.js'
import { coats } from '../shared/look.js'
import { visitors, nickname } from './visitors.js'
import { outings } from './terrain.js'
import * as T from 'three'
import { makeWorld, canvasMap } from './world.js'
import { districts } from './districts.js'
import { festival } from '../activities/events.js'
import { doorAt, navigatorFor } from './paths.js'
import { chaseCamera, dragPitch, BODY } from './camera.js'
import { thirdPerson, chooseView } from './view.js'
import { ownLook } from './closet.js'
import { loadSolids } from './solids.js'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const nearAngle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
// 滑冰进度 0 至 1 换算成 8 字路线的参数角，起步和收尾较慢。
const skateAngle = (skate) => 2 * Math.PI * (skate - Math.sin(2 * Math.PI * skate) * 0.105)
function batchLights(group) {
  const centers = [],
    dims = [],
    uv = [],
    faces = [],
    take = []
  let tex
  group.traverse((o) => {
    if (!o.isSprite) return
    const n = take.length * 4
    for (let j = 0; j < 4; j++) {
      centers.push(o.position.x, o.position.y, o.position.z)
      dims.push(o.scale.x, o.material.opacity)
      uv.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0)
    }
    faces.push(n, n + 1, n + 2, n + 2, n + 3, n)
    tex = o.material.map
    take.push(o)
  })
  if (!take.length) return
  for (const o of take) o.removeFromParent()
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(centers, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setAttribute('sizeOpacity', new T.Float32BufferAttribute(dims, 2))
  geom.setIndex(faces)
  const m = new T.ShaderMaterial({
    uniforms: { sprite: { value: tex } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 sizeOpacity;varying vec2 q;varying float a;
   void main(){
    q=uv;a=sizeOpacity.y;vec4 p=modelViewMatrix*vec4(position,1.);
    p.xy+=(uv-.5)*sizeOpacity.x;gl_Position=projectionMatrix*p;
   }`,
    fragmentShader: `uniform sampler2D sprite;varying vec2 q;varying float a;
   void main(){vec4 c=texture2D(sprite,q);gl_FragColor=vec4(c.rgb,c.a*a);
   #include <colorspace_fragment>
   }`,
  })
  m.map = tex
  const mesh = new T.Mesh(geom, m)
  mesh.userData.halos = true
  group.add(mesh)
}
function snowflakes(world) {
  const n = 950,
    pos = new Float32Array(n * 3)
  for (let i = 0; i < pos.length; i++) pos[i] = (Math.random() - 0.5) * 46
  const geo = new T.BufferGeometry()
  const attr = new T.BufferAttribute(pos, 3)
  geo.setAttribute('position', attr)
  const tex = canvasMap(32, 32, (c) => {
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(16, 16, 13, 0, Math.PI * 2)
    c.fill()
  })
  const flakes = new T.Points(
    geo,
    new T.PointsMaterial({ map: tex, size: 0.036, transparent: true, depthWrite: false, opacity: 0.79 })
  )
  world.scene.add(flakes)
  return (dt, cam, time) => {
    for (let j = 0; j < n * 3; j += 3) {
      pos[j] += (0.24 + Math.sin(time * 0.72 + j) * 0.19) * dt
      pos[j + 1] -= dt * (0.6 + 0.06 * (j % 13))
      for (let k = 0; k < 3; k++) {
        const dx = pos[j + k] - cam.getComponent(k)
        if (dx > 23) pos[j + k] -= 46
        if (dx < -23) pos[j + k] += 46
      }
    }
    attr.needsUpdate = true
    flakes.frustumCulled = false
  }
}

/**
 * 初始化一次渲染循环和输入监听。换镇时调用 regenerate 复用渲染器并释放旧场景。
 *
 * @param {Object} options 页面提供的画布、状态查询和交互回调。
 * @param {HTMLCanvasElement} options.canvas 显示小镇的主画布。
 * @param {HTMLElement} options.stick 移动端摇杆。
 * @param {Function} options.sendSnow 发送街头玩雪动作。
 * @param {Function} options.sendFire 向当前小镇提交点火请求。
 * @param {function():number} options.getTown 查询当前镇号。
 * @param {function(number,number):boolean} options.lit 查询指定楼和窗是否亮灯。
 * @param {Function} options.onMode 切换观景台与街道界面。
 * @param {Function} options.onDoor 选择住宅时打开门厅。
 * @param {Function} options.onNear 更新附近可交互建筑编号，-1 表示离开。
 * @param {function():boolean} options.active 检查页面是否允许场景响应输入。
 * @param {Function} options.notify 显示短提示。
 * @param {Function} options.onRace 更新比赛面板，结束时接收 None。
 * @param {Function} options.onFinish 接收完赛结果及重放输入。
 * @param {Function} options.onNearby 更新附近可赠礼的旅人。
 * @param {Function} options.onGift 打开指定旅人的送礼面板。
 * @param {Function} options.onGuide 打开雪人向导对话。
 * @returns {Object} 提供漫游、导航、比赛、实时同步和切镇操作的场景控制器。
 * @throws {Error} WebGL 初始化失败时由页面入口接管，改用静态镇景。
 */
export function walk({
  canvas,
  stick,
  sendSnow,
  sendFire,
  getTown,
  lit,
  onMode,
  onDoor,
  onNear,
  active,
  notify,
  onRace,
  onFinish,
  onNearby,
  onGift,
  onGuide,
}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const cam = new T.PerspectiveCamera(55, 1, 0.065, 670),
    ray = new T.Raycaster()
  let town,
    district,
    activity,
    skate = null,
    w,
    nav,
    flakes,
    sky = true,
    fly = null,
    route = [],
    arrive = null,
    keys = new Set(),
    pointer = null,
    held = null,
    joy = [0, 0],
    marker,
    show,
    pendingLight = null,
    px = 0,
    py = 0,
    heading = 0,
    lift = 0,
    near = -2,
    lastT = 0,
    time = 0,
    res = 1.4
  let third = thirdPerson(),
    chase = chaseCamera(),
    solids = null,
    gridRequest = null,
    settle = true,
    shown = 0,
    turn = 0
  const self = { spin: 0 },
    round = [],
    posts = guides.map(({ x, z }) => ({ x, z, r: 0.55, top: 0 }))
  const tags = document.getElementById('nametags'),
    point = new T.Vector3()
  const signs = guides.map(({ name, role }, i) => {
    const tag = document.createElement('button')
    tag.dataset.go = 'snowman:' + i
    tag.className = 'snowGuide'
    tag.hidden = true
    tag.textContent = role + ' · ' + name + ' ›'
    document.getElementById('onFoot').appendChild(tag)
    return tag
  })
  const perspective = document.getElementById('perspective')
  const spark = document.getElementById('spark'),
    sparkName = document.getElementById('sparkName')
  const litHands = new Map(),
    litRemote = []
  let sparks,
    showTime = 0,
    cloud,
    showCount = 0,
    firing = false
  let currentGuide = -1,
    screenWidth = 0,
    screenHeight = 0
  function sightline(g) {
    const dx = px - g.x,
      dz = py - g.z,
      d = Math.hypot(dx, dz)
    return d < 1.1 || nav.clear([px, py], [g.x + dx / d, g.z + dz / d])
  }
  function labelPeople() {
    currentGuide = -1
    let best = 10
    for (const [i, g] of guides.entries()) {
      const tag = signs[i],
        d = Math.hypot(px - g.x, py - g.z)
      if (race || sky || fly !== null || d > 10 || !sightline(g)) {
        tag.hidden = true
        continue
      }
      point.set(g.x, w.heightAt(g.x, g.z) + Math.min(2.62, 1.74 + d * 0.35), g.z).project(cam)
      if (point.z >= 1 || point.z < 0 || Math.abs(point.x) > 1.06 || Math.abs(point.y) > 1) {
        tag.hidden = true
        continue
      }
      if (d < best) {
        best = d
        currentGuide = i
      }
      tag.hidden = false
      // 横向给长译名留出半个标签宽度，不在渲染循环里读取布局。
      const edge = Math.min(44, Math.max(16, 9600 / screenWidth))
      tag.style.left = clamp(50 + point.x * 50, edge, 100 - edge) + '%'
      const low = screenWidth <= 600 && screenHeight > 545 ? Math.max(22, 25800 / screenHeight) : 22
      const top = clamp(50 - point.y * 50, low, 73)
      tag.style.top = top + '%'
      // 矮屏上方优先留给操作栏，隐藏重叠的文字气泡，雪人本身仍可点击或按 E 交谈。
      tag.classList.toggle('underToolbar', screenHeight <= 520 && (top * screenHeight) / 100 < 158)
    }

    let n = 0
    const marked = snow.markedPlayer()
    if (!race && !sky && fly === null)
      for (const { id, x, z, action } of people.remote.values()) {
        if (
          id === marked ||
          action === 'ski' ||
          Math.hypot(x - px, z - py) > 14 ||
          !nav.clear([px, py], [x, z])
        )
          continue
        point.set(x, w.heightAt(x, z) + 2.26, z).project(cam)
        if (point.z > 1 || point.z < 0 || Math.abs(point.x) > 0.97 || Math.abs(point.y) > 0.9) continue
        let tag = tags.children[n++]
        if (!tag) {
          tag = document.createElement('span')
          tags.appendChild(tag)
        }
        const name = nickname(id)
        if (tag.textContent !== name) tag.textContent = name
        tag.style.left = 50 + point.x * 50 + '%'
        tag.style.top = 50 - point.y * 50 + '%'
      }
    while (tags.children.length > n) tags.lastElementChild.remove()
  }
  const spinKey = document.getElementById('trick')
  let pulses = 0
  let snow,
    skiing,
    people,
    identity = '0a',
    race = null,
    run = null,
    inputs = [],
    accum = 0,
    spinning = false,
    walking = false,
    nearest = ''
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const throwing = throwControl({
    button: document.getElementById('pitchSnow'),
    allowed: () => active() && !race && !sky && fly === null && !document.hidden,
    prepare() {
      if (!snow.hasAmmo()) {
        snow.act('throw')
        return false
      }
      halt()
      pointer = null
      return true
    },
    turn(dx, dy) {
      heading += dx
      lift = clamp(lift + dy, -1.08, 1.12)
    },
    fire(precise) {
      snow.act('throw', precise ? { yaw: heading, pitch: lift } : null)
    },
  })
  // 位图尚未到达时仍可用第一人称行走。切镇要先中断旧请求，迟到的响应不能覆盖当前镇。
  async function prepareCamera() {
    if (!third || solids || gridRequest) return
    const request = new AbortController()
    gridRequest = request
    perspective.setAttribute('aria-busy', 'true')
    try {
      const space = await loadSolids(CAMERA_GRIDS[town], w, request.signal)
      if (request.signal.aborted) return
      solids = space
      if (reduce) settle = true
    } catch {
      if (request.signal.aborted) return
      third = chooseView(false)
      paintView()
      notify(
        tr(
          '暂时无法切换第三人称，请重试。',
          'Third-person view unavailable. Try again.',
          'Außenansicht nicht verfügbar. Versuche es erneut.',
          'Vue à la troisième personne indisponible. Réessaie.',
          'Vista in terza persona non disponibile. Riprova.'
        )
      )
    } finally {
      if (request === gridRequest) {
        gridRequest = null
        perspective.removeAttribute('aria-busy')
      }
    }
  }
  function regenerate() {
    gridRequest?.abort()
    gridRequest = null
    perspective.removeAttribute('aria-busy')
    chase = chaseCamera()
    turn = 0
    round.length = 0
    if (w) {
      snow.end()
      w.dispose()
      renderer.renderLists.dispose()
    }
    pendingLight = null
    solids = null
    town = getTown()
    district = districts[town]
    w = makeWorld(town, (i, k) => 4 * i + k !== pendingLight?.id && lit(i, k))
    for (const o of [...w.scene.children]) if (o.isGroup) batchLights(o)
    activity = festival(w.scene, town, canvasMap)
    people = visitors(w.scene, w.heightAt)
    skiing = downhillCamera(w, reduce)
    nav = navigatorFor(w.colliders)
    flakes = snowflakes(w)
    show = createFireworks(w.scene, reduce)
    sparks = createSparklers(w.scene, reduce)
    cloud = null
    litHands.clear()
    snow = snowPlay({
      world: w,
      nav,
      people,
      send: sendSnow,
      notify,
      pose,
      reduce,
      halt,
      faceSnow(m) {
        if (sky || race || walking || route.length || skate !== null || pointer || throwing.held()) return
        const d = Math.hypot(m.x - px, m.z - py)
        if (d < 0.2 || d > 4.85) return
        heading = Math.atan2(px - m.x, py - m.z)
        const y = [0, 0.52, 0.78, 0.97][m.stage || 3] * (m.big ? 1.6 : 1)
        lift = Math.atan2(w.heightAt(m.x, m.z) - w.heightAt(px, py) + y - 1.68, d)
      },
    })
    marker = new T.Mesh(
      new T.RingGeometry(0.19, 0.235, 48),
      new T.MeshBasicMaterial({ color: 0xffdc8d, side: T.DoubleSide })
    )
    marker.rotation.x = -Math.PI / 2
    marker.visible = false
    w.scene.add(marker)
    for (const post of posts) post.top = w.heightAt(post.x, post.z) + 2.4
    prepareCamera()
    view()
  }
  function relight(changes) {
    for (const o of w.pickables())
      if (changes.includes(o.userData.slot) || o.userData.slot === 6) {
        o.children.forEach((c) => {
          if (c.userData.halos) c.material.dispose()
        })
      }
    w.update(changes)
    for (const o of w.pickables())
      if (changes.includes(o.userData.slot) || o.userData.slot === 6) batchLights(o)
  }
  function setCamera(x, y, z, yaw, pitch, fov, roll = 0) {
    cam.position.set(x, y, z)
    cam.rotation.set(pitch, yaw, roll, 'YXZ')
    const F = fov + (cam.aspect < 0.9 ? 8 : 0)
    if (cam.fov !== F) {
      cam.fov = F
      cam.updateProjectionMatrix()
    }
  }
  // 雪人随时会堆起或散开，不写入占用格，按直立的圆柱单独避让。
  function roomy(x, y, z) {
    if (!solids.free(x, y, z)) return false
    for (const o of round) if (y < o.top && (x - o.x) ** 2 + (z - o.z) ** 2 < o.r ** 2) return false
    return true
  }
  /**
   * 计算街上的镜头姿态。第一人称时镜头就在角色眼睛处，与移动逻辑共用同一组坐标。
   * @param {number} dt 距上一帧的秒数，0 表示只读取当前姿态。
   * @returns {Object} chaseCamera 给出的可复用姿态。
   */
  function follow(dt) {
    // 收镜途中转身或走动时仍须检查本帧周围的雪人。
    if (solids && (third || shown > 0)) {
      round.length = 0
      for (const list of [posts, snow.shapes()])
        for (const o of list) if ((o.x - px) ** 2 + (o.z - py) ** 2 < 36) round.push(o)
    }
    const shot = chase.frame({
      x: px,
      y: w.heightAt(px, py),
      z: py,
      yaw: heading,
      lift,
      third: third && !!solids,
      aiming: throwing.aiming(),
      free: roomy,
      dt: settle ? Infinity : dt,
    })
    settle = false
    shown = shot.reach
    return shot
  }
  function paintView() {
    perspective.classList.toggle('live', third)
    perspective.setAttribute('aria-pressed', third)
  }
  function switchView() {
    if (race || sky) return
    if (fly !== null) enter(true)
    third = chooseView(!third)
    prepareCamera()
    if (reduce) settle = true
    paintView()
  }
  // 供人物模块绘制自己。镜头贴近眼睛时返回空值，避免看到帽子内侧。
  function ownFigure(dt, sparkLit) {
    if (run) return { ...run, id: identity, look: ownLook(), action: 'ski', alt: run.altitude }
    if (sky || shown < BODY) return null
    // 滑冰时视线朝向钟楼，身体顺着 8 字路线转动。同镇玩家收到的朝向不变。
    const angle = skate === null ? 0 : skateAngle(skate)
    const glide = skate === null ? 0 : Math.atan2(-4.4 * Math.cos(2 * angle), 4 * Math.sin(angle)) - heading
    turn += nearAngle(turn, glide) * (1 - Math.exp(-9 * dt))
    self.id = identity
    self.look = ownLook()
    self.x = px
    self.z = py
    self.yaw = heading + turn
    self.action = walking ? 'walk' : 'idle'
    self.pace = skate === null ? undefined : 3.6
    self.sparkLit = sparkLit
    self.mug = !!activity.held?.()
    return self
  }
  function resize() {
    const { clientWidth: x, clientHeight: y } = canvas
    if (!x || !y) return
    screenWidth = x
    screenHeight = y
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, res, Math.sqrt(2300000 / (x * y))))
    renderer.setSize(x, y, false)
    cam.aspect = x / y
    cam.updateProjectionMatrix()
  }
  function halt() {
    route = []
    arrive = null
    marker.visible = false
    skate = null
  }
  function stop() {
    throwing.cancel()
    snow?.cancel()
    keys.clear()
    pulses = 0
    spinning = false
    walking = false
    held = pointer = null
    joy = [0, 0]
    stick.firstElementChild.style.transform = ''
  }
  function view() {
    stop()
    skiing.clear()
    race = run = null
    onRace(null)
    sky = true
    fly = null
    halt()
    near = -2
    const [x, , z, yaw, pitch] = district.view
    heading = yaw
    lift = pitch
    px = x
    py = z
    activity.stop?.()
    settle = true
    shown = 0
    setCamera(...district.view)
    onMode(true)
    onNear(-1)
  }
  function enter(instant = false) {
    if (!sky && fly === null) return
    sky = false
    halt()
    ;[px, py, heading, lift] = district.entry
    // 多人同时入镇时，沿入口雪路寻找未被占用的落脚点。
    const occupied = Array.from(people.remote.values())
    if (occupied.length) {
      for (const [dx, dz] of [
        [-1.35, 2.8],
        [1.6, 2.4],
        [1.65, 0.65],
        [-1.45, -1.3],
        [1.5, -1.45],
        [0, 4.2],
      ]) {
        if (
          nav.open(px + dx, py + dz) &&
          occupied.every((p) => Math.hypot(p.x - px - dx, p.z - py - dz) > 1)
        ) {
          px += dx
          py += dz
          heading += dx * 0.129
          lift = 0.02
          break
        }
      }
    }
    fly = instant || reduce ? null : 0
    settle = true
    onMode(false)
  }
  function tour(to, then) {
    throwing.cancel()
    if (sky || fly !== null) enter(true)
    const path = nav.route([px, py], to)
    if (!path.length) {
      notify(
        tr(
          '前方有障碍，试试旁边的雪路。',
          'Path blocked. Try the snow path nearby.',
          'Weg versperrt. Nimm den Schneeweg daneben.',
          'Passage bloqué. Essaie le sentier voisin.',
          'Strada bloccata. Prova il sentiero vicino.'
        )
      )
      return
    }
    skate = null
    route = path
    arrive = then
    marker.position.set(to[0], w.heightAt(...to) + (town === 1 ? 0.105 : 0.04), to[1])
    marker.visible = true
  }
  function guideTo(i, chat = false) {
    const g = guides[i]
    tour(g.at, () => {
      heading = Math.atan2(px - g.x, py - g.z)
      lift = -0.12
      if (chat) onGuide(i)
      else
        notify(
          tr(
            '找到{0}了，点雪人聊一聊。',
            'You found {0}! Tap the snowman to chat.',
            '{0} gefunden! Tippe zum Reden auf den Schneemann.',
            'Voici {0} ! Touche le bonhomme pour discuter.',
            'Ecco {0}! Tocca il pupazzo per parlare.',
            g.name
          )
        )
    })
  }
  function talk(i) {
    if (Math.hypot(guides[i].x - px, guides[i].z - py) > 7) {
      guideTo(i, true)
      return
    }
    halt()
    stop()
    onGuide(i)
  }
  function somewhere(i) {
    const { at, yaw, pitch = 0.09, name } = outings[i]
    tour(at, () => {
      heading = yaw
      lift = pitch
      notify(tr('已到达', 'You’ve reached ', 'Angekommen · ', 'Arrivée · ', 'Arrivo · ') + name)
    })
  }
  function friends() {
    return [...people.remote.values()]
      .map(({ goal: p }) => ({ ...p, distance: Math.hypot(p.x - px, p.z - py) }))
      .sort((a, b) => a.distance - b.distance)
  }
  function meetSpot(p) {
    const angle = Math.atan2(px - p.x, py - p.z)
    for (let i = 0; i < 12; i++) {
      const dir = angle + (i * Math.PI) / 6
      const at = [p.x + 2.35 * Math.sin(dir), p.z + 2.35 * Math.cos(dir)]
      if (nav.open(...at) && nav.clear(at, [p.x, p.z])) return { at, dir }
    }
    return { at: [p.x, p.z], dir: heading }
  }
  function meet(id) {
    const p = friends().find((f) => f.id === id)
    if (!p) {
      notify(
        tr(
          '这位旅人已经离开。',
          'This traveler has left.',
          'Dieser Gast ist gegangen.',
          'Ce visiteur est parti.',
          'Questo viaggiatore se n’è andato.'
        )
      )
      return
    }
    if (p.action === 'ski') {
      somewhere(4)
      return
    }
    const { at, dir } = meetSpot(p)
    tour(at, () => {
      heading = dir
      lift = -0.21
      notify(
        tr(
          '到达 {0} 刚才的位置',
          'Last location of {0}',
          'Letzter Standort von {0}',
          'Dernière position de {0}',
          'Ultima posizione di {0}',
          nickname(id)
        )
      )
    })
  }
  function streetPlan() {
    const from = [px, py]
    return { from, heading, shops: w.shops, meetSpot, route: (to) => nav.route(from, to) }
  }
  function visit(i) {
    tour(doorAt(i, town), () => {
      heading = district.houses[i][2]
      lift = 0.17
      onDoor(i)
    })
  }
  // 首次保存时把住户带到自家窗前，镜头就位后再点亮对应窗格。
  function welcome(id, firstLight = true, showHouse = false) {
    const i = Math.floor(id / 4),
      [x, z, a] = district.houses[i]
    stop()
    halt()
    activity.stop?.()
    sky = false
    fly = null
    onMode(false)
    px = x + Math.sin(a) * 9.5
    py = z + Math.cos(a) * 9.5
    heading = a + (id % 2 === 0 ? 1 : -1) * [0.164, 0.38, 0.36, 0.365, 0.352, 0.367][i]
    lift = id % 4 < 2 ? 0.44 : 0.088
    if (showHouse) {
      heading = a
      lift = i === 1 ? 0.592 : 0.47
    }
    settle = true
    if (!reduce && firstLight) {
      pendingLight = { id, at: time + 0.55 }
      relight([i])
    }
  }
  function explore() {
    tour(district.spot, () => {
      ;[heading, lift] = district.direction
      if (town === 2) {
        if (!reduce) skate = 0
        notify(
          reduce
            ? tr(
                '已到冰场，拖动摇杆可以滑行。',
                'At the rink. Drag the stick to skate.',
                'Auf der Eisbahn. Ziehe den Stick zum Laufen.',
                'À la patinoire. Fais glisser le joystick pour patiner.',
                'Sei sulla pista. Trascina la levetta per pattinare.'
              )
            : tr(
                '沿冰面滑一圈，移动或拖动视角可随时停下。',
                'Skating a lap. Move or drag the view to stop.',
                'Eine Runde auf dem Eis. Bewege dich oder ziehe die Ansicht zum Anhalten.',
                'Un tour sur la glace. Bouge ou fais glisser la vue pour t’arrêter.',
                'Un giro sul ghiaccio. Muoviti o trascina la visuale per fermarti.'
              )
        )
      } else {
        activity.start()
        notify(
          town === 0
            ? tr(
                '市集送你一杯热可可，圣诞快乐。',
                'A hot cocoa from the market. Merry Christmas!',
                'Ein heißer Kakao vom Markt. Frohe Weihnachten!',
                'Un chocolat chaud offert par le marché. Joyeux Noël !',
                'Una cioccolata calda offerta dal mercato. Buon Natale!'
              )
            : tr(
                '河灯顺着溪水漂向下游。',
                'Your lantern floats downstream.',
                'Deine Laterne treibt flussabwärts.',
                'Ta lanterne dérive au fil de l’eau.',
                'La tua lanterna galleggia lungo il torrente.'
              )
        )
      }
    })
  }
  // 按点火时的视线确定烟花位置。行走和转头可继续进行，烟花不会跟随镜头。
  function festivalSky(data) {
    showTime = performance.now()
    const group = show.start(data)
    showCount = data.count
    if (group && cloud !== group && !sky && !race) {
      const scale = cam.aspect < 0.85 ? 0.39 : 0.47
      const distance = cam.aspect < 0.85 ? 22 : 18
      const { x, y, z, pitch } = follow(0)
      const elevation = clamp(pitch + 0.32, 0.22, 0.53)
      group.scale.setScalar(scale)
      group.rotation.y = heading
      group.position.set(
        x - Math.sin(heading) * distance,
        y + Math.tan(elevation) * distance - 26 * scale,
        z - Math.cos(heading) * distance
      )
    }
    cloud = group
  }
  function fireEvent({ holders, show: display }) {
    const now = performance.now()
    litHands.clear()
    for (const [key, remaining] of holders) litHands.set(key, now + remaining)
    if (display) festivalSky(display)
  }
  // 24 间房全部点亮会触发独立庆祝，避免打断玩家正在合放的烟花。
  function celebrate() {
    if (!show.remaining()) festivalSky({ count: 24, seed: 1224 + town })
  }
  async function fire() {
    if (race || firing || litHands.get(identity) > performance.now()) return
    if (sky || fly !== null) enter(true)
    firing = true
    try {
      await sendFire()
    } catch (e) {
      notify(e.message)
    } finally {
      firing = false
    }
  }
  function skyShow() {
    const now = performance.now()
    if (show.remaining() > 0) {
      show.tick((now - showTime) / 1000)
      showTime = now
    }
    litRemote.length = 0
    for (const [key, end] of litHands) {
      if (end <= now) {
        litHands.delete(key)
        continue
      }
      const guest = people.remote.get(key)
      if (guest && guest.action !== 'ski') litRemote.push(guest)
    }
    const left = Math.ceil(((litHands.get(identity) || 0) - now) / 1000)
    const local = left > 0 && !race && !sky && fly === null
    const count = litRemote.length + Number(local)
    const name = local
      ? tr(
          '呲呲花 · {0} 秒',
          'Sparkler · {0} s',
          'Funken · {0} s',
          'Étincelles · {0} s',
          'Stellina · {0} s',
          left
        )
      : tr('点呲呲花　G', 'Sparkler · G', 'Wunderkerze · G', 'Cierge magique · G', 'Stellina · G')
    const note =
      show.remaining() > 0
        ? tr(
            '{0} 人合放 · 烟花绽放中',
            '{0} together · Fireworks!',
            '{0} zusammen · Feuerwerk!',
            'À {0} · Feu d’artifice !',
            'In {0} · Fuochi d’artificio!',
            showCount
          )
        : count >= 3
          ? tr('{0} 人合放', '{0} together', '{0} zusammen', 'À {0}', 'In {0}', count)
          : count
            ? tr(
                '{0} / 3 人 · 再来 {1} 人放烟花',
                '{0}/3 · {1} more for fireworks',
                '{0}/3 · Noch {1} fürs Feuerwerk',
                '{0}/3 · Encore {1} pour le feu d’artifice',
                '{0}/3 · Mancano {1} per i fuochi',
                count,
                3 - count
              )
            : ''
    if (sparkName.textContent !== name) sparkName.textContent = name
    const info = document.getElementById('sparkInfo')
    if (info.textContent !== note) info.textContent = note
    spark.classList.toggle('live', !!count)
    spark.disabled = local
    return local
  }
  function tap(x, y) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera({ x: (2 * (x - r.left)) / r.width - 1, y: 1 - (2 * (y - r.top)) / r.height }, cam)
    if (!sky) {
      if (snow.tap(ray.ray)) return
      for (const [i, g] of guides.entries()) {
        const center = new T.Vector3(g.x, 1.25, g.z)
        if (
          !signs[i].hidden &&
          [0.56, 1.24, 1.88].some(
            (y) => ray.ray.distanceToPoint(center.setY(w.heightAt(g.x, g.z) + y)) < 0.56
          )
        ) {
          talk(i)
          return
        }
      }
      for (const p of friends()) {
        const mid = new T.Vector3(p.x, w.heightAt(p.x, p.z) + 1, p.z)
        if (p.distance < 5 && ray.ray.distanceToPoint(mid) < 0.84 && nav.clear([px, py], [p.x, p.z])) {
          onGift(p.id)
          return
        }
      }
    }
    const hit = ray
      .intersectObjects(w.pickables(), true)
      .find((h) => h.object.isMesh && !h.object.userData.halos)
    if (hit) {
      let obj = hit.object
      while (obj && obj.userData.slot == null) obj = obj.parent
      const k = obj?.userData.slot
      if (k === 6) fire()
      else if (k != null) visit(k)
      return
    }
    if (sky) {
      enter()
      return
    }
    const p =
      ray.intersectObject(w.road, false)[0]?.point || ray.intersectObject(w.road.parent, false)[0]?.point
    if (p) tour([p.x, p.z])
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (race || !active() || e.button !== 0 || throwing.held()) return
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, h: heading, p: lift, moved: false }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (pointer?.id !== e.pointerId || fly !== null) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (Math.hypot(dx, dy) > 4) pointer.moved = true
    if (!pointer.moved) return
    halt()
    heading = pointer.h - dx * 0.0046
    lift = dragPitch(pointer.p, dy, sky)
  })
  canvas.addEventListener('pointerup', (e) => {
    if (pointer?.id === e.pointerId && !pointer.moved && fly === null) tap(e.clientX, e.clientY)
    pointer = null
  })
  canvas.addEventListener('pointercancel', () => (pointer = null))
  document.getElementById('snowPlay').addEventListener('click', (e) => {
    const action = e.target.closest('[data-snow]')?.dataset.snow
    if (action && action !== 'throw' && !throwing.held() && active() && !race && !sky && fly === null)
      snow.act(action)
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
  stick.addEventListener('pointerdown', (e) => {
    held = e.pointerId
    stick.setPointerCapture(held)
    drive(e)
  })
  stick.addEventListener('pointermove', drive)
  for (const e of ['pointerup', 'lostpointercapture', 'pointercancel'])
    stick.addEventListener(e, () => {
      held = null
      joy = [0, 0]
      stick.firstElementChild.style.transform = ''
    })
  window.addEventListener('keydown', (e) => {
    if (!active() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (!race && !sky && fly === null && e.code === 'KeyG' && !e.repeat) {
      fire()
      return
    }
    if (race && ['Space', 'KeyJ', 'KeyK', 'KeyX'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) pulses |= { Space: 1, KeyJ: 8, KeyK: 16, KeyX: 32 }[e.code]
      if (e.code === 'Space') keys.add(e.code)
      return
    }
    if (!race && !sky && fly === null) {
      if (throwing.key(e)) return
      if (!throwing.held() && snow.key(e)) return
    }
    if (e.code === 'KeyV' && !e.repeat) {
      switchView()
      return
    }
    if (!race && !sky && e.code === 'KeyM' && !e.repeat) {
      document.querySelector('[data-go="map"]').click()
      return
    }
    if (race && e.code === 'KeyR' && !e.repeat) {
      e.preventDefault()
      startRace(run.practice)
      return
    }
    if (race && e.code === 'Escape') {
      endRace()
      return
    }
    if (
      ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(e.code)
    ) {
      e.preventDefault()
      if (sky) enter(true)
      keys.add(e.code)
    }
    if (!race && e.code === 'KeyE' && !e.repeat && currentGuide >= 0) {
      talk(currentGuide)
      return
    }
    if (e.code === 'KeyE' && !e.repeat && near >= 0) {
      if (near === 6) fire()
      else onDoor(near)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', stop)
  spinKey.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    spinKey.setPointerCapture(e.pointerId)
    spinning = true
    pulses |= 1
  })
  for (const ev of ['lostpointercapture', 'pointerup', 'pointercancel'])
    spinKey.addEventListener(ev, () => (spinning = false))
  // 记录短于一帧的按键脉冲，等固定时间步消耗，保证录像重放不会漏掉动作。
  spinKey.addEventListener('click', (e) => {
    if (!e.detail && race) pulses |= 1
  })
  for (const b of document.querySelectorAll('[data-move]')) {
    const trigger = () => {
      if (race && active()) pulses |= Number(b.dataset.move)
    }
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      trigger()
    })
    b.addEventListener('click', (e) => {
      if (!e.detail) trigger()
    })
  }
  function startRace(practice = false) {
    stop()
    halt()
    activity.stop?.()
    sky = false
    fly = null
    near = -1
    onNear(-1)
    onMode(false)
    skiing.clear()
    onRace(null)
    race = createRace(town, w.heightAt, practice)
    inputs = []
    accum = 0
    run = race.step(0)
    onRace(run)
    skiStep(0)
    lastT = 0
  }
  function endRace() {
    if (!race) return
    stop()
    skiing.clear()
    race = run = null
    onRace(null)
    px = 0
    py = -36
    heading = Math.PI
    lift = 0.1
    near = -2
    settle = true
  }
  function skiStep(dt) {
    accum += dt
    const left = keys.has('KeyA') || keys.has('ArrowLeft'),
      right = keys.has('KeyD') || keys.has('ArrowRight')
    const axis = Math.round(clamp(joy[0] + Number(right) - Number(left), -1, 1) * 100)
    const up = keys.has('KeyW') || keys.has('ArrowUp') || joy[1] < -0.52
    const down = keys.has('KeyS') || keys.has('ArrowDown') || joy[1] > 0.52
    const mask = (spinning || keys.has('Space') ? 1 : 0) | (up ? 2 : 0) | (down ? 4 : 0)
    // 与服务端按同样的 60 Hz 时间步重放。连续相同的输入只增加重复次数。
    while (accum >= 1 / 60 && !run.finished) {
      const buttons = mask | pulses
      pulses = 0
      run = race.step(1 / 60, axis / 100, buttons)
      accum -= 1 / 60
      const last = inputs.at(-1)
      if (last && last[0] === axis && last[1] === buttons) last[2]++
      else inputs.push([axis, buttons, 1])
    }
    px = run.x
    py = run.z
    heading = run.yaw
    lift = run.pitch
    setCamera(...skiing.frame(run, race.course, dt, cam.aspect < 0.9))
    onRace(run)
    if (run.finished) {
      const result = run,
        record = inputs
      endRace()
      onFinish(result, record)
    }
  }
  function pose() {
    if (sky || fly !== null) return { action: 'away' }
    // 步行平面中的 py 对应世界坐标 z。人物高度由接收端根据地形还原。
    const point = { x: px, z: py, yaw: heading }
    if (run) {
      const { altitude: alt, spin, flip, lean, grab, air, skiPitch, tumble, charge } = run
      return {
        ...point,
        action: 'ski',
        alt,
        spin,
        flip,
        lean,
        grab,
        air,
        skiPitch,
        tumble,
        charge,
        isGap: Number(run.isGap),
      }
    }
    return { ...point, action: walking ? 'walk' : 'idle' }
  }
  function step(dt) {
    walking = false
    if (race) {
      skiStep(dt)
      return
    }
    if (fly !== null) {
      fly += dt / 2.9
      const v = Math.min(fly, 1),
        u = v * v * (3 - 2 * v)
      const [x, y, z, yaw, pitch, fov] = district.view
      const to = follow(dt)
      setCamera(
        x + (to.x - x) * u,
        y + (to.y - y) * u,
        z + (to.z - z) * u,
        yaw + (heading - yaw) * u,
        pitch + (to.pitch - pitch) * u,
        fov + (65 - fov) * u
      )
      if (v >= 1) fly = null
      return
    }
    const key = (a) => Number(keys.has(a))
    const aiming = throwing.held()
    heading += (key('ArrowLeft') - key('ArrowRight')) * dt * (aiming ? 0.79 : 1.65)
    const vertical = key('ArrowUp') - key('ArrowDown')
    if (aiming) lift = clamp(lift + vertical * dt * 0.62, -1.08, 1.12)
    if (sky) {
      setCamera(px, district.view[1], py, heading, lift, district.view[5])
      return
    }
    const r = key('KeyD') - key('KeyA') + joy[0],
      f = key('KeyW') - key('KeyS') + (aiming ? 0 : vertical) - joy[1]
    const travel = dt * snow.speed()
    let vx = 0,
      vz = 0
    if (Math.abs(f) + Math.abs(r) > 0.05) {
      halt()
      const m = (travel * 4.3) / Math.max(1, Math.hypot(f, r))
      vx = (Math.cos(heading) * r - Math.sin(heading) * f) * m
      vz = (-Math.sin(heading) * r - Math.cos(heading) * f) * m
      if (nav.open(px + vx, py)) px += vx
      if (nav.open(px, py + vz)) py += vz
    } else if (skate !== null) {
      skate = Math.min(1, skate + travel / 8.5)
      const angle = skateAngle(skate)
      px = 2.2 * Math.sin(2 * angle)
      py = 11.7 + 4 * Math.cos(angle)
      heading = 0.21 * Math.sin(2 * angle)
      lift = 0.044 + 0.05 * Math.cos(angle)
      if (skate === 1) skate = null
    } else if (route.length) {
      const [a, b] = route[0],
        x = a - px,
        z = b - py,
        m = Math.hypot(x, z)
      const amount = Math.min(1, (travel * 5.35) / Math.max(m, 0.00001))
      vx = x * amount
      vz = z * amount
      px += vx
      py += vz
      if (m > 0.15) heading += nearAngle(heading, Math.atan2(-x, -z)) * Math.min(1, dt * 6.8)
      lift += (0.1 - lift) * Math.min(1, dt * 3)
      if (amount === 1) {
        route.shift()
        if (!route.length) {
          const cb = arrive
          halt()
          cb?.()
        }
      }
    }
    walking = !!(vx || vz || skate !== null)
    const { x, y, z, pitch, reach } = follow(dt)
    // 第三人称能看到角色迈步，镜头不再跟着起伏。
    const bob = !reduce && !reach && (vx || vz) ? Math.sin(time * 10) * 0.025 : 0
    setCamera(x, y + bob, z, heading, pitch, 65)
    let target = -1
    for (let i = 0; i < 6; i++) {
      const [x, z] = doorAt(i, town)
      if (Math.hypot(px - x, py - z) < 3) {
        target = i
        break
      }
    }
    if (target < 0 && Math.hypot(px, py) < 5.4) target = 6
    if (target !== near) {
      near = target
      onNear(near)
    }
  }
  // 独立场景复用同一画布、WebGL 上下文和帧循环，暂停街道模拟，返回时保留位置。
  let challenge = null
  function showChallenge(frame) {
    stop()
    halt()
    activity.stop?.()
    lastT = 0
    challenge = frame
    renderer.renderLists.dispose()
  }
  /**
   * 临时把山路挂到当前小镇。继续使用同一个镜头和小镇的实时灯光，不重建街区或另开渲染器。
   * @param {T.Group} excursion 仅本次观光存在的物体。
   * @param {Function} frame 观光控制器，绘制一帧后可立即读取画布拍照。
   * @returns {Function} 移除观光物件并恢复街道镜头。
   */
  function showSummit(excursion, frame) {
    w.scene.add(excursion)
    function paint(view, figure, dt, outside) {
      setCamera(...view)
      time += dt
      if (!reduce) {
        if (outside) flakes(dt, cam.position, time)
        w.animate(dt)
      }
      w.panorama.position.copy(cam.position)
      w.sky.position.copy(cam.position)
      if (figure) {
        figure.id = identity
        figure.look = ownLook()
        figure.alt = figure.y - w.heightAt(figure.x, figure.z)
      }
      people.draw(dt, reduce ? 1 : time, cam, figure)
      renderer.render(w.scene, cam)
    }
    showChallenge((renderer, dt, aspect) => frame(dt, paint, renderer.domElement, aspect))
    return () => {
      w.scene.remove(excursion)
      showChallenge(null)
      settle = true
    }
  }
  let elapsed = 0,
    frames = 0
  function render(ms) {
    requestAnimationFrame(render)
    if (document.hidden || (!challenge && !active())) {
      lastT = 0
      return
    }
    const diff = ms - lastT
    if (diff < (sky && !challenge ? 32 : 15)) return
    if (lastT && diff < 300) {
      frames++
      elapsed += diff
    }
    // 持续低帧率才降低像素比，避免切镇时的一次耗时误触发降级。
    if (elapsed > 2500) {
      if ((frames * 1000) / elapsed < 22 && res > 0.75) {
        res = Math.max(0.75, res - 0.25)
        resize()
      }
      elapsed = 0
      frames = 0
    }
    // 在小屋里也能更换视角，回到街上时按最新的选择显示。
    if (!lastT && third !== thirdPerson()) {
      third = thirdPerson()
      prepareCamera()
      settle = true
      paintView()
    }
    const dt = lastT ? Math.min(challenge ? 0.2 : race ? 0.12 : 0.055, diff / 1000) : 1 / 60
    lastT = ms
    if (challenge) {
      challenge(renderer, dt, cam.aspect)
      return
    }
    time += dt
    if (pendingLight && time >= pendingLight.at) {
      const i = Math.floor(pendingLight.id / 4)
      pendingLight = null
      relight([i])
    }
    step(dt)
    const handLit = skyShow()
    if (!reduce) {
      flakes(dt, cam.position, time)
      w.animate(dt)
    }
    w.panorama.position.copy(cam.position)
    w.sky.position.copy(cam.position)
    const figure = ownFigure(dt, handLit)
    people.draw(dt, reduce ? 1 : time, cam, figure, litRemote)
    activity.tick?.(dt, cam, figure)
    // 看得到自己时，呲呲花画在角色手里，否则画在镜头前。
    if (handLit && figure) litRemote.push(figure)
    sparks.tick(time, cam, handLit && !figure, litRemote, coats[ownLook()?.coat]?.[1])
    const next =
      !race && !sky && fly === null
        ? friends().find((p) => p.distance <= 5 && p.action !== 'ski' && nav.clear([px, py], [p.x, p.z]))
            ?.id || ''
        : ''
    if (next !== nearest) {
      nearest = next
      onNearby(nearest)
    }
    // 预览标签和越肩准星都必须使用本帧镜头，快速转身时不能迟一帧。
    cam.updateMatrixWorld()
    snow.tick(
      time,
      cam,
      !sky && fly === null && !race,
      throwing.aiming() ? { pitch: lift, keys: throwing.source() === 'Space' } : null,
      figure
    )
    renderer.render(w.scene, cam)
    labelPeople()
  }
  window.addEventListener('resize', resize)
  paintView()
  resize()
  regenerate()
  requestAnimationFrame(render)
  return {
    pose,
    streetPlan,
    meet,
    friends,
    somewhere,
    guideTo,
    talk,
    startRace,
    endRace,
    showChallenge,
    showSummit,
    whoami: () => identity,
    portraits(list) {
      for (const [index, canvas, yaw] of list) portrait(renderer, w, index, canvas, yaw)
      renderer.render(w.scene, cam)
    },
    snowEvent: (data) => snow.receive(data),
    resetPeople(id) {
      litHands.clear()
      throwing.cancel()
      snow.reset(id)
      people.remote.clear()
      if (id) identity = id
      nearest = ''
      onNearby('')
    },
    receive(data) {
      people.receive(data, identity)
      for (const key of data.gone || []) litHands.delete(key)
      for (const pose of data.up || []) if (pose[4] === 'ski') litHands.delete(pose[0])
    },
    view,
    enter,
    visit,
    stop,
    switchView,
    fire,
    fireEvent,
    celebrate,
    welcome,
    regenerate,
    relight,
    tour,
    explore,
    plaza: () =>
      tour(district.square, () => {
        heading = 0.08
        lift = 0.26
      }),
  }
}
