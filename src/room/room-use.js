/** @file 小屋中的坐具、读书、灯火和望远镜。所有体验只影响本次漫游。 */
import { tr } from './room-copy.js'
import { roomLights } from './models/lights.js'
import { openTelescope } from './telescope.js'

// 座面高度与前缘到坐骨的余量取自对应模型。物件局部 +Z 是面朝的方向。
const chairs = {
  chair: [0.43, 0.19, tr('坐上沙发')],
  bench: [0.26, 0.105, tr('坐上长椅')],
  sled: [0.28, 0.075, tr('坐上雪橇')],
}
const lamps = {
  fire: [tr('点燃壁炉'), tr('熄灭壁炉')],
  tree: [tr('点亮圣诞树'), tr('关闭树灯')],
  lamp: [tr('打开落地灯'), tr('关掉落地灯')],
  lantern: [tr('点亮提灯'), tr('熄灭提灯')],
}
const story = [
  tr('平安夜，山口最后一班小火车停了。车厢里只剩一只落单的红手套。'),
  tr('一只松鼠把它挂在站台的树梢。风一吹，手套就像在向山谷里的人招手。'),
  tr('清早，树下多了一个小雪人。它戴着另一只手套，也朝树梢挥着手。'),
]

/**
 * 将模型上的座面转换到房间坐标。脚下的可行走位置由原寻路器保留，起身无需穿过椅子。
 * @param {Object} spot 已摆好的座椅。
 * @returns {Object|null} 坐骨位置、朝向、人物比例和下座前的站位目标。
 */
export function seatFor(spot) {
  const chair = chairs[spot.id]
  if (!chair) return null
  const [height, forward] = chair
  const c = Math.cos(spot.yaw),
    s = Math.sin(spot.yaw)
  const across = spot.id === 'bench' ? 0.19 * spot.unit : 0
  const x = spot.x + c * across + s * spot.unit * forward
  const z = spot.z - s * across + c * spot.unit * forward
  const y = spot.bottom + spot.vertical * height
  const scale = Math.min(1, Math.max(0.65, spot.unit * 0.65), (2.98 - y) / 1.58)
  const gap = spot.depth + 0.44
  return { spot, x, y, z, scale, yaw: spot.yaw + Math.PI, front: [x + s * gap, z + c * gap] }
}

// 椅面上已有玩偶时，暂时把它挪到扶手或另一侧，起身后恢复存档布置。
function makeSpace(group, seat) {
  const restore = []
  const { spot } = seat
  const c = Math.cos(spot.yaw),
    s = Math.sin(spot.yaw)
  for (const mesh of group.children) {
    const child = mesh.userData.spot
    if (!child || child.host !== spot.index) continue
    const old = mesh.position.clone()
    const side = spot.unit * (spot.id === 'chair' ? -0.4 : spot.id === 'bench' ? -0.26 : -0.34)
    const front = spot.unit * (spot.id === 'chair' ? 0.085 : 0)
    mesh.position.x += spot.x + side * c + front * s - child.x
    mesh.position.z += spot.z - side * s + front * c - child.z
    if (spot.id === 'chair') mesh.position.y += 0.198 * spot.unit
    restore.push(() => mesh.position.copy(old))
  }
  return () => restore.forEach((fn) => fn())
}

/**
 * 构建本次漫游可用的交互菜单，点击模型和按钮走同一条路径。
 * @param {Object} options 房间面板、物件集合、事件绑定和移动控制器。
 * @returns {Object} 当前坐姿、交互入口和退出时的资源清理函数。
 */
export function roomActions({ stage, cards, on, goTo, stop, sit, stand, lookAt, notify, bake }) {
  const space = stage.querySelector('.walk-space')
  const buttons = stage.querySelector('.walk-objects')
  const open = stage.querySelector('.walk-interact')
  const hint = stage.querySelector('.walk-hint')
  const book = stage.querySelector('.walk-story')
  const text = book.querySelector('p')
  const pageButton = book.querySelector('button')
  const lights = roomLights(cards.group)
  const meshes = new Map(
    cards.group.children.filter((m) => m.userData.spot).map((m) => [m.userData.spot.index, m])
  )
  const spots = new Map(cards.spots.map((o) => [o.index, o]))
  const seating = cards.spots.filter((o) => chairs[o.id])
  let current = null,
    restore = null,
    page = -1,
    scope = null
  function label(o) {
    if (chairs[o.id]) return chairs[o.id][2]
    if (lamps[o.id]) return lamps[o.id][Number(lights.lit(meshes.get(o.index)))]
    if (o.id === 'telescope') return tr('用望远镜观星')
    if (o.id === 'books') return tr('翻开故事书')
    if (bake && o.id === 'table') return tr('做圣诞点心')
    if (bake && o.id === 'mixer') return tr('用厨师机做点心')
    return ''
  }
  const available = cards.spots.filter((o) => label(o))
  open.hidden = !available.length
  function expand(show) {
    buttons.hidden = !show
    open.setAttribute('aria-expanded', String(show))
    if (show) {
      buttons.replaceChildren()
      for (const o of available) {
        const b = document.createElement('button')
        b.type = 'button'
        b.dataset.object = o.index
        b.textContent = label(o)
        buttons.appendChild(b)
      }
    }
  }
  function closeBook() {
    book.hidden = true
    page = -1
    if (current) current.reading = false
  }
  function turn() {
    if (++page >= story.length) {
      closeBook()
      open.focus({ preventScroll: true })
      return
    }
    book.hidden = false
    if (current) current.reading = true
    text.textContent = story[page]
    pageButton.textContent = page === story.length - 1 ? tr('合上书') : tr('下一页')
  }
  function leave() {
    if (!current && page < 0 && buttons.hidden) return
    expand(false)
    closeBook()
    if (!current) return
    restore()
    restore = null
    current = null
    open.textContent = tr('家具互动')
    stand()
  }
  function toggle() {
    if (current || page >= 0) {
      leave()
      return
    }
    expand(buttons.hidden)
    if (!buttons.hidden) buttons.querySelector('button')?.focus({ preventScroll: true })
    else open.focus({ preventScroll: true })
  }
  function use(target) {
    if (!target) return false
    const host = spots.get(target.host)
    const o = label(target) ? target : host && chairs[host.id] ? host : null
    if (!o) return false
    if (lamps[o.id]) {
      // 坐在壁炉边也能调灯，不打断阅读或改变视角。
      expand(false)
      hint.classList.add('gone')
      const lit = lights.toggle(meshes.get(o.index))
      const name = { fire: tr('壁炉'), tree: tr('树灯'), lamp: tr('落地灯'), lantern: tr('提灯') }[o.id]
      notify(tr(lit ? '{0}已点亮' : '{0}已熄灭', name))
      return true
    }
    if (o.id === 'books' && current) {
      if (page < 0) turn()
      return true
    }
    const same = current?.spot === o
    leave()
    stop()
    hint.classList.add('gone')
    if (same) return true
    const reading = o.id === 'books'
    const seat = reading
      ? seating.slice().sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0]
      : o
    const pose = seat && seatFor(seat)
    if (pose) {
      goTo(...pose.front, () => {
        current = pose
        restore = makeSpace(cards.group, pose)
        open.textContent = tr('起身')
        sit(pose)
        if (reading) turn()
      })
      return true
    }
    goTo(o.x, o.z + o.depth + 0.94, () => {
      lookAt(o)
      if (reading) turn()
      else if (o.id === 'telescope') {
        stop()
        scope = openTelescope(space, () => {
          scope = null
          stage.focus({ preventScroll: true })
        })
      } else bake?.()
    })
    return true
  }
  on(open, 'click', toggle)
  on(pageButton, 'click', turn)
  on(buttons, 'click', (e) => {
    const b = e.target.closest('[data-object]')
    if (!b) return
    stage.focus({ preventScroll: true })
    use(spots.get(Number(b.dataset.object)))
  })
  on(
    stage,
    'pointerdown',
    (e) => {
      if (!open.contains(e.target) && !buttons.contains(e.target)) expand(false)
    },
    { capture: true }
  )
  function key(e) {
    if (scope) {
      if (e.key === 'Escape') {
        scope()
        scope = null
        stage.focus({ preventScroll: true })
      }
      return e.key !== 'Enter' && e.code !== 'Space'
    }
    if (e.code === 'KeyE' && !e.repeat && !open.hidden) {
      toggle()
      return true
    }
    if (e.key === 'Escape' && (!buttons.hidden || current || page >= 0)) {
      leave()
      stage.focus({ preventScroll: true })
      return true
    }
    return false
  }
  return {
    use,
    leave,
    key,
    update: lights.update,
    get seat() {
      return current
    },
    get watching() {
      return !!scope
    },
    dispose() {
      scope?.()
      scope = null
      restore?.()
    },
  }
}
