/** @file 统一处理地图滚轮、触摸、鼠标和键盘操作。 */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/**
 * 绑定地图手势和键盘事件。以宽高比例保存视口中心，避免切换横竖屏后偏移。
 *
 * @param {HTMLElement} box 接收输入的可视窗口。
 * @param {HTMLElement} plane 与路线和标记同步缩放的图层。
 * @param {number[]} player 归一化的玩家位置 [u, v]。
 * @param {Function} tap 点按空白路面时接收逆变换后的归一化坐标。
 * @returns {function(number[]):void} 地图已放大时将指定归一化坐标移向视口中心。
 */
export function panAndZoom(box, plane, player, tap) {
  let zoom = 1,
    x = 0,
    y = 0,
    dragging = false,
    dragStart,
    original
  const pointers = new Map()
  const fraction = (e) => {
    const r = box.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  function move(k, dx, dy) {
    zoom = clamp(k, 1, 3.6)
    x = clamp(dx, 1 - zoom, 0)
    y = clamp(dy, 1 - zoom, 0)
    plane.style.transform = 'translate(' + x * 100 + '%,' + y * 100 + '%) scale(' + zoom + ')'
    plane.style.setProperty('--inv', 1 / zoom)
    box.classList.toggle('magnified', zoom > 1)
  }
  function scaleAt(k, [a, b] = [0.5, 0.5]) {
    const ratio = clamp(k, 1, 3.6) / zoom
    move(k, a - (a - x) * ratio, b - (b - y) * ratio)
  }
  function focusPoint([a, b], k = zoom) {
    move(k, 0.5 - a * k, 0.5 - b * k)
  }
  function command(type) {
    if (type === 'center') focusPoint(player, Math.max(1.9, zoom))
    if (type === 'fit') move(1, 0, 0)
    if (type === 'in' || type === 'out') scaleAt(zoom * (type === 'in' ? 1.5 : 1 / 1.5))
  }
  box.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      scaleAt(zoom * Math.exp(-clamp(e.deltaY, -100, 100) * 0.004), fraction(e))
    },
    { passive: false }
  )
  function gesture() {
    const [a, b = a] = pointers.values()
    return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], span: Math.hypot(a[0] - b[0], a[1] - b[1]) }
  }
  box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('[data-zoom]')) return
    if (!pointers.size) {
      dragging = false
      original = e.target.closest('button')
    } else dragging = true
    pointers.set(e.pointerId, fraction(e))
    dragStart = { ...gesture(), zoom, x, y }
    if (!original) box.setPointerCapture(e.pointerId)
  })
  box.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, fraction(e))
    const { at, span } = gesture(),
      g = dragStart
    if (!dragging && Math.hypot(...at.map((v, i) => v - g.at[i])) < 0.012) return
    dragging = true
    if (!box.hasPointerCapture(e.pointerId)) box.setPointerCapture(e.pointerId)
    const k = clamp(g.zoom * (g.span ? span / g.span : 1), 1, 3.6)
    move(k, at[0] - ((g.at[0] - g.x) * k) / g.zoom, at[1] - ((g.at[1] - g.y) * k) / g.zoom)
  })
  function up(e) {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size) {
      dragStart = { ...gesture(), zoom, x, y }
      return
    }
    if (!dragging && !original && e.type === 'pointerup') {
      const [a, b] = fraction(e)
      tap([(a - x) / zoom, (b - y) / zoom])
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(type, up)
  box.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('[data-zoom]')) {
        command(e.target.closest('[data-zoom]').dataset.zoom)
        return
      }
      if (dragging && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true
  )
  box.addEventListener('keydown', (e) => {
    const dx = (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'),
      dy = (e.key === 'ArrowDown') - (e.key === 'ArrowUp')
    if (dx || dy) {
      e.preventDefault()
      move(zoom, x - dx * 0.12, y - dy * 0.12)
    }
    if (['+', '=', '-', '0'].includes(e.key)) {
      e.preventDefault()
      command(e.key === '0' ? 'fit' : e.key === '-' ? 'out' : 'in')
    }
  })
  return (at) => {
    if (zoom > 1) focusPoint(at)
  }
}
