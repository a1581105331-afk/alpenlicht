/** @file 观光索道与山脊摄影步道。沿用当前小镇，照片只在用户设备上生成。 */
import { Group, Mesh, CircleGeometry, MeshBasicMaterial, Float32BufferAttribute } from 'three'
import { summitRoute, footing, composed, postcard, EYE } from './summit-route.js'
import { createCar } from './summit-car.js'
import { createLine } from './summit-line.js'
import { createLens } from './summit-lens.js'
import { createChurch } from './summit-church.js'
import { createRailway } from './summit-railway.js'
import { createLake } from './summit-lake.js'
import { createTarn } from './summit-tarn.js'
import { createVillage } from './summit-village.js'
import { createTrail } from './summit-trail.js'

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const ease = (t) => t * t * (3 - 2 * t)
const rideSeconds = 32
const hometown = [
  '下车看采尔马特的蓝调夜景，再沿步道寻找齿轨列车和湖中倒影。',
  '下车看劳特布龙嫩的教堂与瀑布，再去找艾格峰和少女峰。',
  '从圣莫里茨湖出发，沿途看贝尔尼纳红色列车和日落时的湖群。',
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
 * @param {string} title 小镇中文名。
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
  const lens = createLens()
  let preview = 0
  let railway,
    seconds = 0
  const group = new Group()
  group.add(line.group)
  const key = 'alpen.summit.v1.' + town
  let mask = stamps(key),
    trail,
    rails,
    shade,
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
  const scene = title + ' · 雪山缆车'
  root.className = 'summit'
  root.setAttribute('aria-label', scene)
  root.dataset.phase = 'play'
  root.innerHTML = `
    <div class="s-window"></div>
    <div class="s-stick" aria-label="拖动摇杆沿步道行走" hidden><i></i></div>
    <div class="s-top">
      ${button('exit', icon('back') + '返回')}
      <div class="s-title"><strong></strong><small></small></div>
    </div>
    <div class="s-mode" hidden>
      ${button('actual', '实景')}${button('model', '步道')}
    </div>
    <div class="s-lens">
      ${button('switch', '全景')}
      ${button('zoomIn', '＋', 'aria-label="拉近"')}
      <output>1×</output>
      ${button('zoomOut', '－', 'aria-label="拉远"')}
      ${button('format', '全幅', 'hidden')}
      ${button('side', '换边', 'hidden')}
    </div>
    <div class="s-heading" hidden><span></span><div class="s-track"><i></i></div></div>
    <div class="s-tip" role="status"></div>
    <a class="s-credit" hidden target="_blank" rel="noopener noreferrer" href="/PHOTOGRAPHS.txt"></a>
    <div class="s-actions">
      ${button('prev', '暂停')}
      ${button('align', icon('aim') + '<span>看主峰</span>')}
      ${button('photo', icon('camera'), 'aria-label="拍照" title="拍照（P）"')}
      ${button('next', '下车徒步')}
    </div>
    <div class="s-print" hidden>
      <div role="dialog" aria-modal="true" aria-label="照片预览">
        <img alt="刚刚拍下的雪景">
        <div class="s-caption"><strong></strong><span></span></div>
        <a class="s-source" target="_blank" rel="noopener noreferrer" hidden></a>
        <div class="s-options">${button('return', '继续观景')}<a>保存照片 ↓</a></div>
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
  const mode = find('.s-mode'),
    credit = find('.s-credit'),
    source = find('.s-source')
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
    b.setAttribute('aria-label', '走到' + s.name)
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
    const progress = travel()
    const done = elapsed >= rideSeconds
    const moving = auto !== null
    const here = stops[stop]
    const target = stops.find((s) => s.d === auto) || next(along)
    const count = stops.filter((_, i) => mask & (1 << i)).length
    const real = preview > 0 ? null : lens.place
    if (!real) root.classList.remove('clean-lens')
    mode.hidden = riding || !here?.place || moving
    root.classList.toggle('with-lens', !!real)
    cmd('actual').setAttribute('aria-pressed', String(!!real))
    cmd('model').setAttribute('aria-pressed', String(!real))
    cmd('format').hidden = !real
    cmd('side').hidden = !real || !third
    label(cmd('format'), lens.whole ? '取景' : '全幅')
    credit.hidden = !real || !lens.ready
    if (real) label(credit, real.author + ' · ' + real.license + ' ↗')
    label(summary, riding ? scene : here && !moving ? title + ' · ' + here.name : '雪岭步道 · ' + title)
    label(
      sub,
      real
        ? real.local + '　·　已拍 ' + count + '/4'
        : riding
          ? done
            ? '抵达山顶 · 四处经典机位'
            : (paused ? '已停靠观景' : '上行') +
              '　' +
              Math.round(progress * 100) +
              '%　·　' +
              Math.ceil(rideSeconds - elapsed) +
              ' 秒'
          : (moving || !here) && target
            ? target.name + '　' + Math.ceil(Math.abs(target.d - d)) + ' 米　·　已拍 ' + count + '/4'
            : '机位 ' + (stop + 1) + ' / 4　·　已拍 ' + count + ' 处'
    )
    label(
      cmd('switch'),
      real
        ? third
          ? '纯景'
          : '合影'
        : riding
          ? outside
            ? '车内'
            : '全景'
          : third
            ? '第一人称'
            : '第三人称'
    )
    label(
      cmd('prev'),
      riding ? (done ? '再乘一次' : paused ? '继续' : '暂停') : next(-1) ? '上一处' : '坐缆车'
    )
    label(cmd('next'), riding ? '下车徒步' : moving ? '停下' : next(1) ? '走到下一处' : '结束行程')
    label(
      cmd('align').querySelector('span'),
      riding ? (guide ? '看小镇' : '看主峰') : here ? (stop === 3 ? '复刻开场' : '对准机位') : '看前方'
    )
    label(find('.s-lens output'), (real ? lens.zoom : 66 / fov).toFixed(1).replace('.0', '') + '×')
    cmd('zoomIn').disabled = real ? lens.zoom >= 3.5 : fov <= minFov()
    cmd('zoomOut').disabled = real ? lens.zoom <= 1 : fov >= 80
    cmd('photo').disabled = !!real && !lens.ready
    if (riding) {
      hint(
        done
          ? '已到山顶，点「下车徒步」去找四个机位。'
          : rideHint > 0
            ? hometown[town]
            : '拖动环顾　·　点快门拍照'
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
      if (!real)
        hint(
          preview > 0
            ? '即将切换实景　·　点「步道」留在这里'
            : matched
              ? mask & (1 << stop)
                ? count === 4
                  ? '四处机位已集齐，随时可以重拍。'
                  : '这处机位已收集，可以继续拍照。'
                : stop === 3
                  ? '开场构图已对齐，按快门留下小镇全景。'
                  : '已对齐「' + here.name + '」，按快门收集机位。'
              : third && here && !moving
                ? '和雪山合影　·　切回第一人称可收集机位'
                : moving
                  ? '拖动环顾　·　点「停下」自由取景'
                  : here
                    ? stop === 3
                      ? '点「复刻开场」，还原进镇前的第一眼。'
                      : '点「对准机位」取景，或拖动寻找自己的角度。'
                    : (matchMedia('(pointer: coarse)').matches ? '拖动摇杆徒步' : '按 W / S 徒步') +
                      '，或点上方路标前往机位。'
        )
    }
    if (real) {
      hint(
        !lens.ready
          ? '正在装入实景…'
          : third
            ? '合影时可换边，避开山峰'
            : matched
              ? real.subject + (mask & (1 << stop) ? '　·　已收集' : '　·　按快门收集')
              : '拖动取景　·　按「对准机位」恢复构图'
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
    lens.leave()
    lens.load(stops[0].place)
    riding = true
    line.group.visible = true
    if (trail) trail.visible = false
    elapsed = 0
    paused = outside = guide = followTown = look = matched = false
    yaw = -0.19
    pitch = -0.058
    fov = 66
    rideHint = 6
    stick.hidden = true
    find('.s-heading').hidden = true
    hud()
  }
  function align(i, real = true, arrival = false) {
    // 到达时先看眼前的地标，再对照同一主题的实拍。触碰控制可立即接管。
    preview = arrival && !reduce && stops[i].place ? 1.6 : 0
    if (real && stops[i].place) lens.enter(stops[i].place)
    else lens.leave()
    d = stops[i].d
    lateral = 0
    auto = null
    third = false
    look = true
    ;[, , , yaw, pitch, fov] = postcard(town, route, i)
  }
  function hike() {
    release()
    if (!trail) {
      trail = createTrail(town, route.samples, stops)
      group.add(trail)
      if (town === 1) trail.add(createChurch(stops[0]))
      else {
        if (town === 0) trail.add(createVillage(stops[0]), createTarn(stops[2]))
        else trail.add(createLake(stops[0]))
        railway = createRailway(town, stops)
        trail.add(railway.group)
      }
      rails = trail.getObjectByName('Trail furniture')
      shade = footprint()
      trail.add(shade)
    }
    riding = false
    line.group.visible = false
    trail.visible = true
    stick.hidden = false
    find('.s-heading').hidden = false
    along = 1
    align(0, true, true)
  }
  function face() {
    const foot = footing(route, d, lateral)
    yaw = foot.facing + (along === -1 ? Math.PI : 0)
    pitch = -0.19
    fov = 66
    look = false
  }
  function walkTo(stop) {
    if (!stop) return
    if (Math.abs(stop.d - d) < 1.5) return align(stops.indexOf(stop))
    lens.leave()
    lens.load(stop.place)
    along = Math.sign(stop.d - d)
    auto = stop.d
    third = true
    face()
  }
  const minFov = () => (!riding && third ? 42 : 18)
  function zoom(factor) {
    if (preview > 0) {
      preview = 0
      lens.leave()
    }
    if (lens.place) return lens.magnify(factor)
    fov = clamp(fov * factor, minFov(), 80)
    look = true
  }
  function capture(canvas, i) {
    shooting = false
    release()
    try {
      const image = lens.place ? lens.photo(canvas, third) : canvas.toDataURL('image/jpeg', 0.95)
      if (!image.startsWith('data:image/')) throw Error()
      const place = riding ? '雪山缆车' : i < 0 ? '山脊步道' : stops[i].name
      const name = title + ' · ' + place
      const filename = name + '-' + Date.now() + '.jpg'
      if (matched) mask = stamps(key, mask | (1 << i))
      photo = image
      print.querySelector('img').src = image
      const a = print.querySelector('.s-options a')
      a.download = filename
      a.href = image
      label(find('.s-caption strong'), name)
      label(
        find('.s-caption span'),
        matched ? (mask === 15 ? '四处机位已集齐' : '经典机位已收集') : '自由取景'
      )
      source.hidden = !lens.place
      if (lens.place) {
        source.href = lens.place.url
        label(source, lens.place.local + ' · ' + lens.place.author + ' · ' + lens.place.license + ' ↗')
      }
      print.hidden = false
      for (const node of root.children) if (node !== print) node.inert = true
      cmd('return').focus({ preventScroll: true })
    } catch {
      notify('此浏览器无法导出照片，可以使用系统截屏。')
    }
  }
  function resume() {
    print.hidden = true
    photo = null
    print.querySelector('img').removeAttribute('src')
    print.querySelector('.s-options a').removeAttribute('href')
    for (const node of root.children) node.inert = false
    root.focus({ preventScroll: true })
  }
  function close() {
    if (events.signal.aborted) return
    events.abort()
    if (photo) resume()
    detach?.()
    lens.release()
    dispose(lens.scene)
    dispose(group)
    root.hidden = true
    root.replaceChildren()
    root.setAttribute('aria-label', '小镇挑战')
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
    if (preview > 0) {
      if (id !== 'actual') lens.leave()
      preview = 0
    }
    if (id === 'photo' && (!lens.place || lens.ready)) {
      shooting = true
      root.classList.remove('clean-lens')
    }
    if (id === 'zoomIn') zoom(0.8)
    if (id === 'zoomOut') zoom(1.25)
    if (riding) {
      if (id === 'switch') outside = !outside
      if (id === 'prev') {
        if (elapsed >= rideSeconds) resetRide()
        else paused = !paused
      }
      if (id === 'next') hike()
      if (id === 'align') {
        guide = !guide
        followTown = !guide
        outside = true
        look = true
        if (guide) {
          // 缆车位于步道下方，这里只看山峰，不套用山顶同时纳入村庄的俯角。
          ;[yaw, pitch, fov] = [
            [0.14, 0.19, 33],
            [-0.62, 0.18, 31],
            [0.29, 0.16, 32],
          ][town]
        } else {
          yaw = Math.atan2(car.position.x, car.position.z)
          pitch = -0.22
          fov = 57
        }
      }
    } else {
      if (id === 'actual' && stops[i]?.place) align(i)
      if (id === 'model' && stops[i]?.place) align(i, false)
      if (id === 'format') lens.format()
      if (id === 'side') lens.swap()
      if (id === 'switch' && lens.place) third = !third
      else if (id === 'switch') {
        third = !third
        if (i >= 0 && auto === null) {
          if (third) {
            d = stops[i].d
            lateral = 0
            // 留出人物全身和上方雪峰，朝向镜头拍下穿着自己衣服的纪念照。
            fov = 54
            pitch = i === 3 ? -0.12 : -0.03
          } else align(i)
        } else if (third) fov = Math.max(fov, 60)
      }
      if (id === 'align') i >= 0 ? align(i, !!lens.place) : face()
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
    if (preview > 0) {
      preview = 0
      lens.leave()
    }
    if (lens.place)
      return lens.pan(dx / Math.max(1, screen.clientWidth), dy / Math.max(1, screen.clientHeight))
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
    if (e.button !== 0 || touches.size >= (lens.place ? 2 : 1)) return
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
      if (lens.place && type === 'pointerup' && drag?.travel < 5) root.classList.toggle('clean-lens')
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
    if (!paused) elapsed = Math.min(rideSeconds, elapsed + dt)
    const progress = travel()
    const { x, y, z } = line.update(progress).position
    car.visible = !outside
    if (!look) yaw = 0.48 * Math.atan2(x, z)
    else if (outside && !guide && followTown) yaw = Math.atan2(x, z)
    const sway = reduce ? 0 : 0.008 * Math.sin(elapsed * 1.4)
    paint([x, y + 1.5, z, yaw, pitch, fov, sway], null, dt, outside)
  }
  function hikeStep(dt, paint, renderer, aspect, id, ownLook) {
    const manual = down('KeyW') - down('KeyS') || forward
    const side = down('KeyD') - down('KeyA') || strafe
    if (manual || side) {
      preview = 0
      auto = null
      if (lens.place) {
        lens.leave()
        third = false
        face()
      }
    }
    seconds += dt
    const dir = Math.sign(auto === null ? manual : auto - d)
    const speed = auto !== null ? 4.5 : down('ShiftLeft') || down('ShiftRight') ? 5.2 : 3.15
    const start = d
    if (dir) {
      if (dir !== along) look = false
      along = dir
      d = clamp(d + speed * (manual || dir) * dt, 0, route.length)
    }
    lateral = clamp(lateral + side * dt * 1.9, -1.12, 1.12)
    if (auto !== null) lateral *= Math.exp(-4 * dt)
    if (auto !== null && (d - auto) * dir >= 0) {
      const i = stops.findIndex((s) => s.d === auto)
      align(i, true, true)
    } else if (manual && d !== start && !drag && !manualWalk) face()
    manualWalk = !!manual
    preview = Math.max(0, preview - dt)
    if (lens.place && preview === 0) {
      if (lens.failed) {
        lens.leave()
        notify('实景照片暂时无法加载，已切回步道。点「实景」可重试。')
      } else if (lens.ready) {
        const framed = lens.render(renderer, aspect, third, reduce ? 0 : dt, id, ownLook)
        matched = !third && framed
        return
      }
    }
    railway?.update(seconds)
    const foot = footing(route, d, lateral)
    if (!look) yaw = foot.facing + (along === -1 ? Math.PI : 0)
    const walking = d !== start || !!side
    const bob = reduce || !walking ? 0 : 0.022 * Math.sin(d * 3.4)
    let view = [foot.x, foot.y + EYE + bob, foot.z, yaw, pitch, fov]
    const i = now()
    let figure = null
    const portrait = third && i >= 0 && auto === null && !walking
    rails.visible = !portrait
    shade.visible = third
    if (third) {
      const a = route.at(d - 0.55),
        b = route.at(d + 0.55)
      const slope = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
      shade.position.set(foot.x, foot.y + 0.035, foot.z)
      shade.rotation.set(slope, foot.yaw, 0, 'YXZ')
      const back = portrait ? 4.55 : 3.55 * Math.cos(clamp(pitch, -0.65, 0.25))
      const y = foot.y + (portrait ? 1.52 : 1.27 + Math.max(0.62, -Math.sin(pitch) * 3.55))
      view = [
        foot.x + Math.sin(yaw) * back,
        y,
        foot.z + Math.cos(yaw) * back,
        yaw,
        portrait ? pitch : Math.min(-0.14, pitch),
        fov,
      ]
      figure = {
        ...foot,
        yaw: portrait ? yaw + Math.PI : foot.yaw + (along === -1 ? Math.PI : 0),
        action: walking ? 'walk' : 'idle',
      }
    }
    matched = !lens.place && !third && i >= 0 && composed(stops[i], view)
    // 复刻开场时取同一组相机参数并隐藏新增的取景台，避免地板边缘和护栏入镜。
    const original = matched && i === 3
    if (
      original &&
      d === route.length &&
      !lateral &&
      yaw === stops[3].yaw &&
      pitch === stops[3].pitch &&
      fov === stops[3].fov
    )
      view = postcard(town, route, i)
    trail.visible = !original
    paint(view, figure, dt, true)
  }
  function frame(dt, paint, renderer, aspect, id, ownLook) {
    if (photo) return
    try {
      const x = down('ArrowRight') - down('ArrowLeft'),
        y = down('ArrowDown') - down('ArrowUp')
      if (x || y) steer(x * dt * 330, y * dt * 330)
      if (riding) ride(dt, paint)
      else hikeStep(dt, paint, renderer, aspect, id, ownLook)
      hud()
      if (shooting && (!lens.place || lens.ready)) capture(renderer.domElement, now())
    } catch (error) {
      close()
      console.error(error)
      notify('雪山观光已中断，已回到小镇。')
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
