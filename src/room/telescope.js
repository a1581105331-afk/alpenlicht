/** @file 小屋望远镜。星座为冬季夜空的示意图，星云、远山与星点在本机绘制。 */
import { tr } from './room-copy.js'

const turn = Math.PI * 2
const clamp = (v, low, high) => Math.min(high, Math.max(low, v))

// 以最低倍率的视野半径为单位。星点的第三项标记暖色亮星，连线按星点序号绘制。
const charts = [
  {
    name: tr('猎户座'),
    x: 0,
    y: 0,
    stars: [
      [-0.04, -0.54],
      [-0.28, -0.39, 1],
      [0.22, -0.43],
      [-0.115, 0.03],
      [0, -0.02],
      [0.115, -0.07],
      [-0.21, 0.39],
      [0.29, 0.45],
    ],
    paths: [
      [0, 1, 3, 4, 5, 2, 0],
      [3, 6, 7, 5],
    ],
  },
  {
    name: tr('金牛座'),
    x: 1.04,
    y: -0.49,
    stars: [
      [-0.37, -0.28],
      [-0.2, -0.46],
      [-0.09, 0.08, 1],
      [0.11, -0.07],
      [0.16, 0.12],
      [0.23, 0.23],
      [0.42, 0.18],
      [0.36, 0.39],
    ],
    paths: [
      [0, 2, 5, 4, 3, 1],
      [5, 6],
      [5, 7],
    ],
  },
  {
    name: tr('御夫座'),
    x: 0.14,
    y: -1.27,
    stars: [
      [-0.25, -0.17],
      [0.11, -0.33, 1],
      [0.36, -0.06],
      [0.21, 0.33],
      [-0.22, 0.23],
      [-0.34, 0.04],
    ],
    paths: [[0, 1, 2, 3, 4, 5, 0]],
  },
  {
    name: tr('双子座'),
    x: -1.05,
    y: -0.71,
    stars: [
      [-0.33, -0.14, 1],
      [-0.14, -0.34],
      [-0.2, 0],
      [0, -0.21],
      [-0.41, 0.05],
      [0.23, -0.21],
      [0.01, 0.21],
      [0.22, 0.04],
      [-0.04, 0.42],
      [0.21, 0.37],
      [0.42, 0.09],
    ],
    paths: [
      [0, 2, 6, 8],
      [6, 9],
      [4, 2, 3, 5],
      [1, 3, 7, 10],
    ],
  },
]

function glow(c, x, y, r, ink) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, ink)
  g.addColorStop(1, ink.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// 只生成一张小型底图，平移时取景，不逐帧重画数千颗远星。
function winterSky() {
  const sky = document.createElement('canvas')
  sky.width = 1500
  sky.height = 1200
  const c = sky.getContext('2d')
  let seed = 1225
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const dusk = c.createLinearGradient(0, 0, 0, 900)
  for (const [t, color] of [
    [0, '#040618'],
    [0.67, '#08122f'],
    [0.86, '#14325d'],
    [0.96, '#536395'],
    [1, '#fab692'],
  ])
    dusk.addColorStop(t, color)
  c.fillStyle = dusk
  c.fillRect(0, 0, 1500, 1200)
  c.globalCompositeOperation = 'lighter'
  // 成带的薄雾与疏密不一的碎星共用一条弧线。
  const band = (x) => 735 - (x - 750) * 0.56 + 40 * Math.sin(x / 95)
  for (let i = 0; i < 280; i++) {
    const x = rand() * 1500
    glow(c, x, band(x) + (rand() - rand()) * 156, 18 + rand() * 97, i % 3 ? '#4275da0d' : '#e276c819')
  }
  for (let i = 0; i < 6800; i++) {
    const x = rand() * 1500,
      y = i % 3 ? rand() * 920 : band(x) + (rand() - rand()) * 123
    const size = 0.45 + rand() ** 6 * 1.45
    c.fillStyle = i % 7 ? '#cae7ff9b' : '#ffd2aaca'
    c.fillRect(x, y, size, size)
    if (size > 1.75) glow(c, x, y, 4, '#79b5ff66')
  }
  c.globalCompositeOperation = 'source-over'
  // 用两层山脊、雪线和近处的杉林围住山谷。
  for (const layer of [0, 1]) {
    let y = 880
    for (let x = 0; x < 1500; x += 35) {
      const next = 874 + layer * 56 - 65 * rand() + 19 * Math.sin(x / 44)
      c.fillStyle = layer ? '#101b36' : '#485b82'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 35, next)
      c.lineTo(x + 35, 1200)
      c.lineTo(x, 1200)
      c.fill()
      c.strokeStyle = layer ? '#293955' : '#97aac8'
      c.lineWidth = layer ? 2 : 4
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + 35, next)
      c.stroke()
      y = next
    }
  }
  c.fillStyle = '#070e20'
  for (let x = 0; x < 1500; x += 5) {
    const y = 916 + 21 * Math.sin(x / 63) - rand() * 32
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 12, y + 66)
    c.lineTo(x - 12, y + 66)
    c.fill()
    c.fillRect(x - 5, y + 58, 10, 300)
  }
  return sky
}

/**
 * 在房间画面上方架起望远镜，保留房间原有的标题栏。
 * @param {HTMLElement} space 3D 小屋的画面容器。
 * @param {Function} onClose 玩家主动收起望远镜后通知上层。
 * @returns {Function} 房间退出时可主动清理，多次调用安全，不触发 onClose。
 */
export function openTelescope(space, onClose) {
  const panel = document.createElement('section')
  panel.className = 'telescope'
  panel.tabIndex = -1
  panel.setAttribute('aria-label', tr('冬夜观星，方向键移动，按加减键变焦，按 Esc 收起'))
  panel.innerHTML = `<div class="scope-lens"><canvas aria-label="${tr('拖动星空，点选亮星查看星座')}"></canvas></div>
    <div class="scope-title">${tr('冬夜观星')}<span>${tr('拖动星空 · 点选亮星')}</span></div>
    <button type="button" class="scope-close" aria-keyshortcuts="Escape">${tr('收起望远镜')}</button>
    <div class="scope-nav">
      <button type="button" aria-label="${tr('上一个星座')}">‹</button>
      <button type="button" class="scope-name" title="${tr('对准这个星座')}" aria-live="polite"></button>
      <button type="button" aria-label="${tr('下一个星座')}">›</button>
    </div>
    <div class="scope-zoom">
      <button type="button" aria-label="${tr('缩小')}">−</button><output></output>
      <button type="button" aria-label="${tr('放大')}">＋</button>
    </div>`
  const canvas = panel.querySelector('canvas'),
    c = canvas.getContext('2d'),
    sky = winterSky()
  const controls = [...panel.querySelectorAll('button')],
    output = panel.querySelector('output')
  const previous = document.activeElement
  const siblings = [...space.children].filter((node) => !node.inert)
  for (const node of siblings) node.inert = true
  space.appendChild(panel)
  const events = new AbortController(),
    { signal } = events
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let x = 0,
    y = 0,
    zoom = 1,
    selected = 0,
    drag = null,
    target = null,
    frame = null

  // 只在操作、切换星座和窗口变化时绘制，静止观星不占用动画帧。
  function refresh() {
    if (!signal.aborted && frame === null) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    frame = null
    if (target) {
      const t = clamp((now - target.start) / 430, 0, 1)
      x = target.x + (charts[selected].x - target.x) * t * t * (3 - 2 * t)
      y = target.y + (charts[selected].y - target.y) * t * t * (3 - 2 * t)
      if (t < 1) refresh()
      else target = null
    }
    const size = Math.min(1400, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)))
    if (!size) return
    if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size
    const r = size / 2
    c.setTransform(r, 0, 0, r, r, r)
    c.drawImage(sky, (-3 - x) * zoom, (-2.8 - y) * zoom, 6 * zoom, 4.8 * zoom)
    for (const [i, chart] of charts.entries()) {
      const points = chart.stars.map(([a, b, warm]) => [
        (chart.x + a - x) * zoom,
        (chart.y + b - y) * zoom,
        warm,
      ])
      if (i === selected) {
        c.lineWidth = 0.004
        c.strokeStyle = '#92d9ff82'
        c.beginPath()
        for (const path of chart.paths) {
          c.moveTo(points[path[0]][0], points[path[0]][1])
          for (const n of path.slice(1)) c.lineTo(points[n][0], points[n][1])
        }
        c.stroke()
      }
      for (const [a, b, warm] of points) {
        if (Math.hypot(a, b) > 1.1) continue
        const color = warm ? '#ffb164' : '#9cdcff'
        glow(c, a, b, 0.103, color + '55')
        glow(c, a, b, 0.038, color + 'dd')
        c.fillStyle = warm ? '#fff1be' : '#ffffff'
        c.beginPath()
        c.arc(a, b, warm ? 0.014 : 0.01, 0, turn)
        c.fill()
        c.fillRect(a - 0.038, b - 0.002, 0.076, 0.004)
        c.fillRect(a - 0.002, b - 0.038, 0.004, 0.076)
      }
    }
    c.strokeStyle = '#ffe7ada8'
    c.lineWidth = 0.003
    c.beginPath()
    for (let i = 0; i < 72; i++) {
      c.moveTo(0, 0.986)
      c.lineTo(0, i % 9 === 0 ? 0.922 : 0.961)
      c.rotate(turn / 72)
    }
    c.stroke()
  }
  function aim(index) {
    selected = (index + charts.length) % charts.length
    controls[2].textContent = charts[selected].name
    if (reduce) {
      x = charts[selected].x
      y = charts[selected].y
    } else target = { x, y, start: performance.now() }
    refresh()
  }
  function pan(u, v) {
    target = null
    x = clamp(x + u / zoom, -1.65, 1.65)
    y = clamp(y + v / zoom, -1.65, 0.5)
    refresh()
  }
  function magnify(delta) {
    zoom = clamp(zoom + delta, 1, 3)
    const focused = document.activeElement
    controls[4].disabled = zoom === 1
    controls[5].disabled = zoom === 3
    // 按钮变为不可用时，将焦点留在目镜内，避免方向键与 Esc 落到小屋上。
    if (focused?.disabled && panel.contains(focused)) panel.focus({ preventScroll: true })
    output.textContent = zoom + '×'
    refresh()
  }

  function cleanup() {
    if (signal.aborted) return
    events.abort()
    observer?.disconnect()
    if (frame !== null) cancelAnimationFrame(frame)
    panel.remove()
    for (const node of siblings) node.inert = false
    if (previous?.isConnected) previous.focus({ preventScroll: true })
  }
  function close() {
    cleanup()
    onClose()
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh)
  observer?.observe(canvas)
  window.addEventListener('resize', refresh, { signal })
  const actions = [
    close,
    () => aim(selected - 1),
    () => aim(selected),
    () => aim(selected + 1),
    () => magnify(-0.5),
    () => magnify(0.5),
  ]
  panel.addEventListener(
    'click',
    (e) => {
      e.stopPropagation()
      const i = controls.indexOf(e.target)
      if (i >= 0) actions[i]()
    },
    { signal }
  )
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keyup'])
    panel.addEventListener(type, (e) => e.stopPropagation(), { signal })
  panel.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab') return
      e.stopPropagation()
      const key = e.key,
        d = 0.091
      if (key === 'Escape') close()
      else if (key === 'ArrowLeft') pan(-d, 0)
      else if (key === 'ArrowRight') pan(d, 0)
      else if (key === 'ArrowUp') pan(0, -d)
      else if (key === 'ArrowDown') pan(0, d)
      else if (key === '+' || key === '=') magnify(0.5)
      else if (key === '-') magnify(-0.5)
      else return
      e.preventDefault()
    },
    { signal }
  )
  let wheel = 0
  panel.addEventListener(
    'wheel',
    (e) => {
      e.stopPropagation()
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      if (wheel * e.deltaY < 0) wheel = 0
      wheel += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1)
      if (Math.abs(wheel) >= 45) {
        magnify(-Math.sign(wheel) * 0.5)
        wheel = 0
      }
    },
    { signal, passive: false }
  )
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (drag || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      panel.focus({ preventScroll: true })
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
      target = null
    },
    { signal }
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id !== e.pointerId) return
      const dx = drag.x - e.clientX,
        dy = drag.y - e.clientY,
        r = canvas.clientWidth / 2
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      drag.moved = true
      drag.x = e.clientX
      drag.y = e.clientY
      pan(dx / r, dy / r)
    },
    { signal }
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (drag?.id !== e.pointerId) return
      if (!drag.moved) {
        const box = canvas.getBoundingClientRect(),
          r = box.width / 2
        const u = x + ((e.clientX - box.left) / r - 1) / zoom,
          v = y + ((e.clientY - box.top) / r - 1) / zoom
        let nearest = Infinity,
          index = selected
        charts.forEach((chart, i) => {
          for (const [a, b] of chart.stars) {
            const dist = Math.hypot(chart.x + a - u, chart.y + b - v)
            if (dist < nearest) {
              nearest = dist
              index = i
            }
          }
        })
        if (nearest * zoom < 0.185) aim(index)
      }
      drag = null
    },
    { signal }
  )
  for (const type of ['pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      type,
      (e) => {
        if (drag?.id === e.pointerId) drag = null
      },
      { signal }
    )
  controls[2].textContent = charts[selected].name
  magnify(0)
  panel.focus({ preventScroll: true })
  return cleanup
}
