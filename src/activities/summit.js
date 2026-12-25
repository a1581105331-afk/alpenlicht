/** @file 观光索道与山脊摄影步道。沿用当前小镇，照片只在用户设备上生成。 */
import { tr } from './summit-copy.js'
import { Group, Mesh, CircleGeometry, MeshBasicMaterial, Float32BufferAttribute } from 'three'
import { summitRoute, footing, composed, postcard, EYE } from './summit-route.js'
import { createCar } from './summit-car.js'
import { cableAt, createLine } from './summit-line.js'
import { summitCamera, approach, turn } from './summit-camera.js'
import { createVillage } from './summit-village.js'
import { createTarn } from './summit-tarn.js'
import { createChurch } from './summit-church.js'
import { createLake } from './summit-lake.js'
import { createRailway } from './summit-railway.js'
import { createOberland } from './summit-oberland.js'
import { createSpurs } from './summit-spurs.js'
import { createEngadin } from './summit-engadin.js'
import { createTrail } from './summit-trail.js'

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const ease = (t) => t * t * (3 - 2 * t)
const rideSeconds = 32
const hometown = [
  tr('沿灯火弯道找马特洪峰，再等红色齿轨列车驶过山腰。'),
  tr('顺着教堂尖顶看瀑布，山口旅馆背后是艾格峰。'),
  tr('从湖畔木屋出发，去石拱桥等贝尔尼纳列车。'),
]
const glyph = {
  camera: 'M2 8h4l2-3h8l2 3h4v12H2zM16 13.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  aim: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M9 12h6M12 9v6',
  peaks: 'M2 19 10 5l4.6 8L18 8l5 11zM7 11l3 2 2-2',
  back: 'M20 12H4m6-6-6 6 6 6',
}
function icon(id) {
  return (
    '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    glyph[id] +
    '"/></svg>'
  )
}
function button(action, label, attr = '') {
  return '<button type="button" data-trip="' + action + '" ' + attr + '>' + label + '</button>'
}

// 不保存照片本身。受限模式下仅保留本次的集章状态。
function stamps(key, mask) {
  try {
    if (mask !== undefined) localStorage.setItem(key, String(mask))
    else return Number(localStorage.getItem(key)) & 15
  } catch {}
  return mask || 0
}

// 地面上的软阴影贴随栈道的坡度，使靴底和木板有接触感。
function footprint() {
  const disk = new CircleGeometry(1, 24)
  const tint = new Float32Array(disk.attributes.position.count * 4)
  tint[3] = 0.53
  disk.setAttribute('color', new Float32BufferAttribute(tint, 4))
  const shade = new Mesh(
    disk.rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true })
  )
  shade.scale.set(0.54, 1, 0.44)
  return shade
}

function dispose(group) {
  const all = new Set()
  group.traverse((o) => {
    if (o.isInstancedMesh) all.add(o)
    if (o.geometry) all.add(o.geometry)
    if (o.material) {
      all.add(o.material)
      if (o.material.map) all.add(o.material.map)
    }
  })
  for (const part of all) part.dispose()
}

/**
 * 开始一次观光。街上其他玩家收到离场事件，返回时恢复原来的位置和朝向。
 * @param {Object} engine 小镇的漫游控制器。
 * @param {number} town 当前镇号。
 * @param {string} title 当前语言的小镇名称。
 * @param {Function} onExit 离开后恢复礼物通知。
 * @param {Function} notify 异常提示。
 * @returns {void}
 */
export function openSummit(engine, town, title, onExit, notify) {
  const root = document.getElementById('winter')
  const world = document.getElementById('world')
  const previous = document.activeElement
  const events = new AbortController()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const on = (node, type, fn, opts = {}) =>
    node.addEventListener(type, fn, { signal: events.signal, ...opts })
  const route = summitRoute(town),
    { stops } = route
  const car = createCar(town),
    line = createLine(town, car)
  const group = new Group()
  // 上山、下车和徒步使用同一批常驻网格。列车在取景前后持续运行。
  const trail = createTrail(town, route.samples, stops)
  const railway = town === 1 ? null : createRailway(town, stops)
  if (town === 0) group.add(createVillage(stops[0]), createTarn(stops[2]))
  if (town === 1) group.add(createChurch(stops[0]), createOberland(stops))
  if (town === 2) group.add(createLake(stops[0]), createEngadin(stops[2]))
  if (railway) group.add(railway.group)
  const shade = footprint()
  shade.visible = false
  const rails = trail.getObjectByName('Trail furniture')
  group.add(line.group, trail, shade, createSpurs(town))
  const camera = summitCamera(reduce)
  let seconds = 0,
    fast = null,
    offset = 0,
    sideSign = 1,
    retreat = 0
  const key = 'alpen.summit.v1.' + town
  let mask = stamps(key),
    detach
  let riding = true,
    elapsed = 0,
    paused = false,
    outside = false
  let d = 0,
    lateral = 0,
    auto = null,
    third = false,
    along = 1
  let yaw = 0,
    pitch = 0,
    fov = 66,
    guide = false,
    followTown = false,
    look = false
  let shooting = false,
    photo,
    drag,
    rideHint = 6,
    matched = false
  const keys = new Set()
  const now = () => stops.findIndex((s) => Math.abs(s.d - d) < 1.5)
  const next = (dir) => (dir > 0 ? stops.find((s) => s.d > d + 1.5) : stops.findLast((s) => s.d < d - 1.5))
  const scene = title + ' · ' + tr('雪山缆车')
  root.className = 'summit'
  root.setAttribute('aria-label', scene)
  root.dataset.phase = 'play'
  root.innerHTML = `
    <div class="s-window"></div>
    <div class="s-stick" aria-label="${tr('拖动摇杆沿步道行走')}" hidden><i></i></div>
    <div class="s-top">
      ${button('exit', icon('back') + tr('返回'))}
      <div class="s-title"><strong></strong><small></small></div>
    </div>
    <div class="s-lens">
      ${button('switch', tr('全景'))}
      ${button('zoomIn', '＋', `aria-label="${tr('拉近')}"`)}
      <output>1×</output>
      ${button('zoomOut', '－', `aria-label="${tr('拉远')}"`)}
      ${button('side', tr('换边'), 'hidden')}
    </div>
    <div class="s-heading" hidden><span></span><div class="s-track"><i></i></div></div>
    <div class="s-tip" role="status"></div>
    <div class="s-actions">
      ${button('prev', tr('暂停'))}
      ${button('align', icon('aim') + '<span>' + tr('看主峰') + '</span>')}
      ${button('photo', icon('camera'), `aria-label="${tr('拍照')}" title="${tr('拍照（P）')}"`)}
      ${button('next', tr('下车徒步'))}
    </div>
    <div class="s-print" hidden>
      <div role="dialog" aria-modal="true" aria-label="${tr('照片预览')}">
        <img alt="${tr('刚刚拍下的雪景')}">
        <div class="s-caption"><strong></strong><span></span></div>
        <div class="s-options">${button('return', tr('继续观景'))}<a>${tr('保存照片 ↓')}</a></div>
      </div>
    </div>`
  const find = (s) => root.querySelector(s)
  const cmd = (id) => find('[data-trip="' + id + '"]')
  const screen = find('.s-window'),
    tip = find('.s-tip'),
    summary = find('.s-title strong'),
    sub = find('.s-title small')
  const print = find('.s-print'),
    track = find('.s-track'),
    bar = track.querySelector('i')
  const stick = find('.s-stick')
  let held = null,
    forward = 0,
    strafe = 0,
    manualWalk = false
  const dots = stops.map((s, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.trip = 'walk' + i
    b.style.left = (100 * s.d) / route.length + '%'
    b.setAttribute('aria-label', tr('走到{0}', s.name))
    track.append(b)
    return b
  })
  function hint(text) {
    if (tip.textContent !== text) tip.textContent = text
    if (tip.hidden !== !text) tip.hidden = !text
  }
  function label(node, text) {
    if (node.textContent !== text) node.textContent = text
  }
  // 起步与停车减速，中段近似匀速。
  const travel = () => 0.72 * (elapsed / rideSeconds) + 0.28 * ease(elapsed / rideSeconds)
  function hud() {
    const stop = now()
    const progress = fast ? approach(fast.start, fast.time) : travel()
    const done = elapsed >= rideSeconds
    const moving = auto !== null
    const here = stops[stop]
    const target = stops.find((s) => s.d === auto) || next(along)
    const count = stops.filter((_, i) => mask & (1 << i)).length
    label(summary, riding ? scene : here && !moving ? title + ' · ' + here.name : tr('雪岭步道 · ') + title)
    root.classList.toggle('framing', !riding && !!here && !moving)
    cmd('side').hidden = riding || !third || !here || moving
    label(
      sub,
      riding
        ? done
          ? tr('抵达山顶 · 四处经典机位')
          : (fast ? tr('前往山顶') : paused ? tr('已停靠观景') : tr('上行')) +
            '　' +
            Math.round(progress * 100) +
            '%　·　' +
            Math.ceil(
              fast ? Math.min(4.2, 0.42 + (1 - fast.start) * 5.2) - fast.time : rideSeconds - elapsed
            ) +
            tr(' 秒')
        : (moving || !here) && target
          ? tr('{0}　{1} 米　·　已拍 {2}/4', target.name, Math.ceil(Math.abs(target.d - d)), count)
          : tr('机位 {0} / 4　·　已拍 {1} 处', stop + 1, count)
    )
    label(
      cmd('switch'),
      riding
        ? outside
          ? tr('车内')
          : tr('全景')
        : here && !moving
          ? third
            ? tr('纯景')
            : tr('合影')
          : third
            ? tr('第一人称')
            : tr('第三人称')
    )
    label(
      cmd('prev'),
      riding
        ? done
          ? tr('再乘一次')
          : paused
            ? tr('继续')
            : tr('暂停')
        : next(-1)
          ? tr('上一处')
          : tr('坐缆车')
    )
    cmd('next').disabled = !!fast
    cmd('prev').disabled = !!fast
    label(
      cmd('next'),
      riding
        ? fast
          ? tr('即将抵达')
          : tr('下车徒步')
        : moving
          ? tr('停下')
          : next(1)
            ? tr('走到下一处')
            : tr('结束行程')
    )
    label(
      cmd('align').querySelector('span'),
      riding
        ? guide
          ? tr('看小镇')
          : tr('看主峰')
        : here
          ? stop === 3
            ? tr('复刻开场')
            : tr('对准机位')
          : tr('看前方')
    )
    label(find('.s-lens output'), (66 / fov).toFixed(1).replace('.0', '') + '×')
    cmd('zoomIn').disabled = fov <= minFov()
    cmd('zoomOut').disabled = fov >= 80
    if (riding) {
      hint(
        done
          ? tr('已到山顶，点「下车徒步」去找四个机位。')
          : rideHint > 0
            ? hometown[town]
            : tr('拖动环顾　·　轻点画面收起操作栏')
      )
    } else {
      const at = Math.round((1000 * d) / route.length) / 10 + '%'
      if (bar.style.width !== at) bar.style.width = at
      label(find('.s-heading span'), Math.round(d) + ' / ' + Math.round(route.length) + ' m')
      dots.forEach((b, i) => {
        b.classList.toggle('s-here', i === stop)
        const taken = !!(mask & (1 << i))
        b.classList.toggle('s-taken', taken)
        label(b, taken ? '✓' : String(i + 1))
      })
      hint(
        camera.active && !moving
          ? ''
          : matched
            ? mask & (1 << stop)
              ? count === 4
                ? tr('四处机位已集齐，随时可以重拍。')
                : tr('这处机位已收集，可以继续拍照。')
              : stop === 3
                ? tr('开场构图已对齐，按快门留下小镇全景。')
                : tr('已对齐「{0}」，按快门收集机位。', here.name)
            : third && here && !moving
              ? tr('点「换边」调整站位，切回纯景可打卡')
              : moving
                ? tr('拖动环顾　·　点「停下」自由取景')
                : here
                  ? stop === 3
                    ? tr('点「复刻开场」，还原进镇前的第一眼。')
                    : tr('点「对准机位」取景，或拖动寻找自己的角度。')
                  : (matchMedia('(pointer: coarse)').matches ? tr('拖动摇杆徒步') : tr('按 W / S 徒步')) +
                    tr('，或点上方路标前往机位。')
      )
    }
    cmd('photo').classList.toggle('s-ready', matched)
  }
  function stopStick() {
    held = null
    forward = strafe = 0
    stick.firstElementChild.style.transform = ''
  }
  function drive(e) {
    if (e.pointerId !== held) return
    const rect = stick.getBoundingClientRect()
    const x = e.clientX - rect.left - rect.width / 2
    const y = e.clientY - rect.top - rect.height / 2
    const factor = Math.max(28, Math.hypot(x, y))
    forward = Math.abs(y) < 5 ? 0 : -y / factor
    strafe = Math.abs(x) < 6 ? 0 : x / factor
    stick.firstElementChild.style.transform = 'translate(' + strafe * 24 + 'px,' + -forward * 24 + 'px)'
  }
  on(stick, 'pointerdown', (e) => {
    if (e.button !== 0 || held !== null) return
    held = e.pointerId
    stick.setPointerCapture(held)
    drive(e)
  })
  on(stick, 'pointermove', drive)
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(stick, type, (e) => {
      if (held === e.pointerId) stopStick()
    })
  function release() {
    stopStick()
    manualWalk = false
    drag = null
    touches.clear()
    keys.clear()
  }
  function resetRide() {
    release()
    fast = null
    riding = true
    rails.visible = true
    shade.visible = false
    camera.stop()
    third = false
    offset = retreat = elapsed = 0
    paused = outside = guide = followTown = look = matched = false
    yaw = Math.PI / 2
    pitch = -0.15
    fov = 66
    rideHint = 6
    stick.hidden = true
    find('.s-heading').hidden = true
    hud()
  }
  function align(i) {
    const stop = stops[i]
    camera.begin(0.6 + Math.abs(turn(yaw, stop.yaw)) * 0.26)
    d = stop.d
    lateral = 0
    auto = null
    third = false
    look = true
    sideSign = (town === 1 && i === 0) || (town === 2 && i === 2) ? -1 : 1
    ;[, , , yaw, pitch, fov] = postcard(town, route, i)
  }
  function hike() {
    release()
    fast = null
    riding = false
    car.visible = false
    stick.hidden = false
    find('.s-heading').hidden = false
    along = 1
    d = lateral = 0
    walkTo(stops[0])
  }
  function takeControl() {
    if (!camera.active) return
    ;[yaw, pitch, fov] = camera.stop()
    look = true
  }
  function face() {
    const foot = footing(route, d, lateral)
    camera.begin(0.82)
    yaw = foot.facing + (along === -1 ? Math.PI : 0)
    pitch = -0.19
    fov = 66
    look = false
  }
  function walkTo(stop) {
    if (!stop) return
    if (Math.abs(stop.d - d) < 1.5) return align(stops.indexOf(stop))
    along = Math.sign(stop.d - d)
    auto = stop.d
    face()
  }
  const minFov = () => (!riding && third ? 42 : 18)
  function zoom(factor) {
    takeControl()
    fov = clamp(fov * factor, minFov(), 80)
    look = true
  }
  function capture(canvas, i) {
    shooting = false
    release()
    try {
      const image = canvas.toDataURL('image/jpeg', 0.95)
      if (!image.startsWith('data:image/')) throw Error()
      const place = riding ? tr('雪山缆车') : i < 0 ? tr('山脊步道') : stops[i].name
      const name = title + ' · ' + place
      const filename = name + '-' + Date.now() + '.jpg'
      if (matched) mask = stamps(key, mask | (1 << i))
      photo = image
      print.querySelector('img').src = image
      const a = print.querySelector('a')
      a.download = filename
      a.href = image
      label(find('.s-caption strong'), name)
      label(
        find('.s-caption span'),
        matched ? (mask === 15 ? tr('四处机位已集齐') : tr('经典机位已收集')) : tr('自由取景')
      )
      print.hidden = false
      for (const node of root.children) if (node !== print) node.inert = true
      cmd('return').focus({ preventScroll: true })
    } catch {
      notify(tr('此浏览器无法导出照片，可以使用系统截屏。'))
    }
  }
  function resume() {
    print.hidden = true
    photo = null
    print.querySelector('img').removeAttribute('src')
    print.querySelector('a').removeAttribute('href')
    for (const node of root.children) node.inert = false
    root.focus({ preventScroll: true })
  }
  function close() {
    if (events.signal.aborted) return
    events.abort()
    if (photo) resume()
    detach?.()
    dispose(group)
    root.hidden = true
    root.replaceChildren()
    root.setAttribute('aria-label', tr('小镇挑战'))
    world.classList.remove('in-winter')
    if (previous?.isConnected) previous.focus({ preventScroll: true })
    onExit()
  }
  function act(id) {
    if (photo) {
      if (id === 'return') resume()
      return
    }
    const i = now()
    if (id === 'exit') return close()
    if (id === 'photo') {
      shooting = true
      root.classList.remove('clean-lens')
    }
    if (id === 'zoomIn') zoom(0.8)
    if (id === 'zoomOut') zoom(1.25)
    if (riding) {
      if (id === 'switch') outside = !outside
      if (id === 'prev' && !fast) {
        if (elapsed >= rideSeconds) resetRide()
        else paused = !paused
      }
      if (id === 'next' && !fast) {
        if (elapsed >= rideSeconds || reduce) {
          line.update(1)
          hike()
        } else {
          fast = { start: travel(), time: 0 }
          paused = false
        }
      }
      if (id === 'align') {
        camera.begin(0.89)
        guide = !guide
        followTown = !guide
        outside = true
        look = true
        if (guide) {
          ;[yaw, pitch, fov] = [
            [0.14, 0.19, 33],
            [-0.62, 0.18, 31],
            [0.29, 0.16, 32],
          ][town]
        } else {
          yaw = Math.atan2(cableAt(travel()).x, cableAt(travel()).z)
          pitch = -0.22
          fov = 57
        }
      }
    } else {
      if (id === 'side') sideSign = -sideSign
      if (id === 'switch') {
        camera.begin(0.6)
        third = !third
        if (i >= 0 && auto === null) {
          if (third) {
            d = stops[i].d
            lateral = 0
            // 留出人物全身和上方雪峰，朝向镜头拍下穿着自己衣服的纪念照。
            fov = Math.max(54, stops[i].fov)
            pitch = i === 3 ? -0.12 : Math.min(0.04, stops[i].pitch)
          } else align(i)
        } else if (third) fov = Math.max(fov, 60)
      }
      if (id === 'align') i >= 0 ? align(i) : face()
      if (id === 'prev') next(-1) ? walkTo(next(-1)) : resetRide()
      if (id === 'next') {
        if (auto !== null) auto = null
        else if (next(1)) walkTo(next(1))
        else return close()
      }
      if (id.startsWith('walk')) walkTo(stops[Number(id.slice(-1))])
    }
    if (!photo) root.focus({ preventScroll: true })
  }
  function steer(dx, dy) {
    takeControl()
    followTown = false
    yaw -= (dx * 0.004 * fov) / 66
    pitch = clamp(pitch - (dy * 0.0037 * fov) / 66, -1.12, 1.12)
    look = true
  }
  on(root, 'click', (e) => {
    const b = e.target.closest('[data-trip]')
    if (b) act(b.dataset.trip)
  })
  // 取景时轻点画面收起按键。双指缩放结束后，剩下的一指不会误触发显隐。
  const touches = new Map()
  const span = () => {
    const [a, b] = touches.values()
    return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y))
  }
  on(screen, 'pointerdown', (e) => {
    if (e.button !== 0 || touches.size >= 2) return
    screen.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!drag) drag = { travel: 0 }
    else drag.travel = Infinity
    root.focus({ preventScroll: true })
  })
  on(screen, 'pointermove', (e) => {
    const point = touches.get(e.pointerId)
    if (!point || !drag) return
    const delta = touches.size === 2 ? span() : 0
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y
    point.x = e.clientX
    point.y = e.clientY
    drag.travel += Math.hypot(dx, dy)
    if (delta) zoom(delta / span())
    else if (drag.travel > 3) steer(dx, dy)
  })
  for (const type of ['pointercancel', 'lostpointercapture', 'pointerup'])
    on(screen, type, (e) => {
      if (!touches.delete(e.pointerId) || touches.size) return
      if (type === 'pointerup' && drag?.travel < 5) root.classList.toggle('clean-lens')
      drag = null
    })
  on(
    screen,
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return
      e.preventDefault()
      zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 16 : 1) * 0.0016, -0.27, 0.27)))
    },
    { passive: false }
  )
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.target.closest?.('#music')) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (root.classList.contains('clean-lens') && !photo) {
        root.classList.remove('clean-lens')
        return
      }
      if (!e.repeat) photo ? resume() : close()
      return
    }
    if (photo) return
    const key = e.code
    const id = { KeyP: 'photo', KeyV: 'switch', KeyE: 'align', Space: riding ? 'prev' : 'next' }[key]
    if (id) {
      if (key === 'Space' && e.target.closest?.('button')) return
      e.preventDefault()
      if (!e.repeat) act(id)
    } else if (/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(key)) {
      e.preventDefault()
      if (!e.repeat) keys.add(key)
    }
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(window, 'blur', release)
  on(document, 'visibilitychange', release)
  const down = (k) => Number(keys.has(k))
  function ride(dt, paint) {
    rideHint -= dt
    if (fast) fast.time += dt
    else if (!paused) elapsed = Math.min(rideSeconds, elapsed + dt)
    const progress = fast ? approach(fast.start, fast.time) : travel()
    line.update(progress)
    const { x, y, z } = cableAt(progress)
    car.visible = !outside
    if (!look) yaw = 1.67 - progress * 0.74
    else if (outside && !guide && followTown) yaw = Math.atan2(x, z)
    const sway = reduce ? 0 : 0.008 * Math.sin(elapsed * 1.4)
    paint([x, y + 1.5, z, ...camera.sample(dt, yaw, pitch, fov), sway], null, dt, outside)
    if (fast && progress >= 1) hike()
  }
  function hikeStep(dt, paint, aspect) {
    const manual = down('KeyW') - down('KeyS') || forward
    const side = down('KeyD') - down('KeyA') || strafe
    if (manual || side) auto = null
    const dir = Math.sign(auto === null ? manual : auto - d)
    const speed = auto !== null ? 4.5 : down('ShiftLeft') || down('ShiftRight') ? 5.2 : 3.15
    const start = d
    if (dir) {
      if (dir !== along) {
        camera.begin(0.75)
        look = false
      }
      along = dir
      d = clamp(d + speed * (manual || dir) * dt, 0, route.length)
    }
    lateral = clamp(lateral + side * dt * 1.9, -1.12, 1.12)
    if (auto !== null) lateral *= Math.exp(-4 * dt)
    if (auto !== null && (d - auto) * dir >= 0) {
      const i = stops.findIndex((s) => s.d === auto)
      // 玩家已手动拖动、变焦时，保留他选的方向，走到路标只停步。
      if (look || drag) auto = null
      else align(i)
    } else if (manual && d !== start && !drag && !manualWalk) face()
    manualWalk = !!manual
    const foot = footing(route, d, lateral)
    if (!look) {
      const target = foot.facing + (along === -1 ? Math.PI : 0)
      yaw += turn(yaw, target) * (reduce ? 1 : 1 - Math.exp(-7 * dt))
    }
    const walking = d !== start || !!side
    const bob = reduce || !walking ? 0 : 0.022 * Math.sin(d * 3.4)
    const i = now()
    const portrait = third && i >= 0 && auto === null && !walking
    const [heading, tilt, field] = camera.sample(dt, yaw, pitch, fov)
    const blend = reduce ? 1 : 1 - Math.exp(-9 * dt)
    // 合影时相机沿镜头右轴平移，让出峰尖。人物保留在真实脚下位置，遮挡关系随视点改变。
    const back = portrait ? 4.55 : 3.55 * Math.cos(clamp(tilt, -0.65, 0.25))
    const shift = portrait ? sideSign * Math.min(1.28, aspect * 0.98) : 0
    offset += (shift - offset) * blend
    retreat += ((third ? back : 0) - retreat) * blend
    if (!third && retreat < 0.04) {
      retreat = offset = 0
    }
    const lift = portrait ? 1.58 : 1.27 + Math.max(0.62, -Math.sin(tilt) * 3.55)
    const weight = Math.min(1, retreat / back)
    const view = [
      foot.x + Math.sin(heading) * retreat + Math.cos(heading) * offset,
      foot.y + EYE + bob + (lift - EYE) * weight,
      foot.z + Math.cos(heading) * retreat - Math.sin(heading) * offset,
      heading,
      third && !portrait ? Math.min(-0.14, tilt) : tilt,
      field,
    ]
    let figure = null
    rails.visible = !portrait
    shade.visible = third && retreat > 1
    if (shade.visible) {
      const a = route.at(d - 0.55),
        b = route.at(d + 0.55)
      shade.position.set(foot.x, foot.y + 0.035, foot.z)
      shade.rotation.set(Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), foot.yaw, 0, 'YXZ')
      figure = {
        ...foot,
        yaw: portrait
          ? heading + Math.PI + Math.atan2(offset, retreat)
          : foot.yaw + (along === -1 ? Math.PI : 0),
        action: walking ? 'walk' : 'idle',
      }
    }
    matched =
      !third &&
      !camera.active &&
      retreat === 0 &&
      i >= 0 &&
      !walking &&
      auto === null &&
      composed(stops[i], view)
    paint(view, figure, dt, true)
  }
  function frame(dt, paint, canvas, aspect) {
    if (photo) return
    try {
      const x = down('ArrowRight') - down('ArrowLeft'),
        y = down('ArrowDown') - down('ArrowUp')
      if (x || y) steer(x * dt * 330, y * dt * 330)
      seconds += dt
      railway?.update(seconds)
      if (riding) ride(dt, paint)
      else hikeStep(dt, paint, aspect)
      hud()
      if (shooting) capture(canvas, now())
    } catch (error) {
      close()
      console.error(error)
      notify(tr('雪山观光已中断，已回到小镇。'))
    }
  }
  try {
    resetRide()
    root.hidden = false
    world.classList.add('in-winter')
    detach = engine.showSummit(group, frame)
    root.focus({ preventScroll: true })
  } catch (error) {
    close()
    throw error
  }
}
