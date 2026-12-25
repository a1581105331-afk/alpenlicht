/** @file 霞谷镇的河道挑战。航线预报与画面共用同一批桥洞及移动障碍。 */
import { tr } from './river-copy.js'
import { createRiver } from './river-game.js'
import { riverView } from './river-view.js'
import { record } from './winter.js'

/** 难度页列出每条水路的送灯目标、船体耐久和时限。 */
export const guide = {
  id: 'river',
  title: tr('七桥护灯'),
  place: tr('霞谷镇'),
  subtitle: tr('ABENDTAL'),
  start: tr('推舟出发'),
  stroll: tr('只去桥边放河灯'),
  levels: [tr('轻舟'), tr('风雪'), tr('极夜')],
  intro: tr('划船捞起漂灯，带着灯穿过七座桥。青色宽洞可以修船，金色窄洞能拿双倍分。'),
  notes: [
    tr('送达 7 盏 · 6 格耐久 · 3 分 35 秒'),
    tr('送达 11 盏 · 4 格耐久 · 2 分 45 秒'),
    tr('送达 15 盏 · 3 格耐久 · 2 分 12 秒'),
  ],
  tips: tr(
    '<b>方向键 / 摇杆</b> 左右转向，上推加速，下拉倒划。<br><b>按住空格 / 冲刺</b> 逃出漩涡，松开恢复体力。<br><b>Q / 护航</b> 烧掉一盏灯，2.5 秒内挡一次撞击。<br>最多载 3 盏。撞击会掉灯，连续交灯有加成。'
  ),
  best(level) {
    const n = record('river.' + level)
    return n ? tr('本机最佳 · {0} 分', n) : ''
  },
}
const timeText = (seconds) => {
  const n = Math.max(0, Math.ceil(seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function radar(canvas, course, s) {
  const c = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  // 雷达上方为下游。弯道延伸至船外约 70 米，横向随河床移动，避免下一个桥洞移出图边。
  const x = (a, z) => w / 2 + ((a - course.center(z)) * w) / (2 * course.half(z) + 5)
  const y = (z) => h - 28 - (z - s.z) * ((h - 36) / 70)
  c.clearRect(0, 0, w, h)
  c.fillStyle = '#4688a96b'
  c.fillRect(w * 0.09, 0, w * 0.82, h)
  c.lineWidth = 2
  c.strokeStyle = '#b4e7ed77'
  for (const u of [0.09, 0.91]) {
    c.beginPath()
    c.moveTo(w * u, 0)
    c.lineTo(w * u, h)
    c.stroke()
  }
  for (const item of course.items) {
    const v = y(item.z)
    if (item.active === false || v < 0 || v > h) continue
    c.fillStyle = { lamp: '#ffca5a', ice: '#e2faff', rock: '#ff7869', whirl: '#c099ff' }[item.type]
    c.beginPath()
    c.arc(x(item.x, item.z), v, item.type === 'lamp' ? 6 : Math.max(5, item.r * 6), 0, 2 * Math.PI)
    if (item.type === 'whirl') {
      c.lineWidth = 4
      c.strokeStyle = c.fillStyle
      c.stroke()
    } else c.fill()
  }
  for (const b of course.bridges) {
    const v = y(b.z)
    if (v < 0 || v > h) continue
    c.fillStyle = '#ed8171'
    c.fillRect(0, v - 4, w, 8)
    for (const g of b.gates) {
      c.fillStyle = g.risky ? '#ffc755' : '#67ffe1'
      c.fillRect(x(g.x - g.half, b.z), v - 6, x(g.x + g.half, b.z) - x(g.x - g.half, b.z), 12)
    }
  }
  c.save()
  c.translate(x(s.x, s.z), y(s.z))
  c.rotate(s.angle)
  c.fillStyle = '#fff'
  c.strokeStyle = '#0d2a44'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(0, -15)
  c.lineTo(10, 10)
  c.lineTo(0, 6)
  c.lineTo(-10, 10)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}
/**
 * 创建一条可按同一套规则重玩的固定水路，限定本局输入监听的生命周期。
 * @param {object} options 场地、难度、日期种子、共享按键和结算回调。
 * @returns {object} 帧循环和退出时的资源释放接口。
 */
export function createRound({ root, level, seed, keys, reduce, signal, finish }) {
  const game = createRiver({ level, seed })
  const { state: s, course } = game
  const view = riverView({ course, state: s, reduce, level })
  root.innerHTML = `<div class="w-head r-head">
      <div class="r-score"><b data-ui="score">${tr('{0} 分', 0)}</b><small data-ui="sent"></small></div>
      <div class="r-boat"><div data-ui="hp"></div><div data-ui="cargo"></div></div>
    </div>
    <div class="r-route">
      <div><span data-ui="bridge"></span><strong data-ui="time"></strong></div>
      <div class="r-line"><i></i>${course.bridges.map((b) => '<em style="left:' + (100 * b.z) / course.length + '%"></em>').join('')}</div>
    </div>
    <canvas class="r-radar" width="168" height="260" aria-label="${tr('前方河道，黄点为灯，红点为礁石，白点为冰')}"></canvas>
    <button class="r-ward" data-ui="ward" disabled>${tr('护航 Q')}<small data-ui="cost"></small></button>
    <div class="r-feedback" role="status" data-ui="feedback" hidden></div>
    <div class="r-advice" data-ui="hint"></div>
    <div class="r-controls">
      <button class="r-helm" aria-label="${tr('拖动操纵船头，向下倒划')}"><i></i><b>${tr('前划')}</b><b>${tr('倒划')}</b></button>
      <div class="r-boosts"><button data-hold="brake">${tr('倒划')} <small>S</small></button>
      <button data-hold="boost"><strong>${tr('冲刺')}</strong><small>${tr('按住 / 空格')}</small><i></i></button></div>
    </div>
    <div class="r-count"></div>`
  const el = Object.fromEntries([...root.querySelectorAll('[data-ui]')].map((n) => [n.dataset.ui, n]))
  const meter = root.querySelector('.r-line i'),
    marks = root.querySelectorAll('.r-line em')
  const map = root.querySelector('canvas'),
    count = root.querySelector('.r-count')
  const fuel = root.querySelector('[data-hold=boost] i')
  const helm = root.querySelector('.r-helm'),
    knob = helm.querySelector('i')
  let stick,
    dx = 0,
    dy = 0,
    remaining = 2.6,
    message = 0,
    last = s.alertId,
    tick = 0
  const hold = new Map()
  el.ward.addEventListener('click', game.ward, { signal })
  function resetInput() {
    stick = null
    dx = dy = 0
    hold.clear()
    knob.style.transform = ''
    for (const b of root.querySelectorAll('[data-hold]')) b.classList.remove('held')
  }
  function steer(e) {
    if (e.pointerId !== stick) return
    const box = helm.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2
    const r = Math.max(box.width * 0.34, Math.hypot(x, y))
    dx = x / r
    dy = -y / r
    knob.style.transform = `translate(${dx * box.width * 0.31}px,${-dy * box.width * 0.31}px)`
  }
  helm.addEventListener(
    'pointerdown',
    (e) => {
      if (stick != null) return
      stick = e.pointerId
      helm.setPointerCapture(stick)
      steer(e)
    },
    { signal }
  )
  helm.addEventListener('pointermove', steer, { signal })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    helm.addEventListener(
      type,
      (e) => {
        if (stick === e.pointerId) {
          stick = null
          dx = dy = 0
          knob.style.transform = ''
        }
      },
      { signal }
    )
  for (const b of root.querySelectorAll('[data-hold]')) {
    const k = b.dataset.hold
    b.addEventListener(
      'pointerdown',
      (e) => {
        b.setPointerCapture(e.pointerId)
        hold.set(k, e.pointerId)
        b.classList.add('held')
      },
      { signal }
    )
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(
        type,
        (e) => {
          if (hold.get(k) === e.pointerId) {
            hold.delete(k)
            b.classList.remove('held')
          }
        },
        { signal }
      )
  }
  const pressed = (...k) => Number(k.some((code) => keys.has(code)))
  // 左右箭头相对于船身。弯道里两个桥洞可能都在同一侧，不能把左右洞当成左右舵。
  function gateTip(gate) {
    const dx = gate.x - s.x
    const action = gate.risky ? tr('金洞双分') : tr('青洞修船')
    if (Math.abs(dx) <= gate.clearance) return action + ' ✓'
    return action + (dx < 0 ? ' ← ' : ' → ') + Math.abs(dx).toFixed(1) + 'm'
  }
  function hud() {
    const bridge = course.bridges[s.passed]
    const distance = bridge ? Math.max(0, Math.ceil(bridge.z - s.z)) : 0
    el.score.textContent = tr('{0} 分', s.score) + (s.combo > 1 ? ' · ' + tr('{0}连', s.combo) : '')
    el.ward.disabled = s.spent || s.shield > 0 || !s.cargo
    el.ward.classList.toggle('active', s.ward > 0)
    el.cost.textContent =
      s.ward > 0 ? s.ward.toFixed(1) + tr(' 秒') : s.spent ? tr('过桥恢复') : tr('用 1 盏灯')
    el.sent.textContent = tr('已送 {0} / {1} 盏', s.delivered, s.goal)
    el.hp.textContent = tr('船体 ') + '◆'.repeat(s.hp) + '◇'.repeat(s.maxHp - s.hp)
    el.cargo.textContent = tr('载灯 ') + '●'.repeat(s.cargo) + '○'.repeat(s.capacity - s.cargo)
    el.time.textContent = timeText(s.timeLeft)
    el.time.classList.toggle('w-danger', s.timeLeft < 20)
    el.bridge.textContent = bridge ? tr('第 {0} / 7 桥　{1} m', s.passed + 1, distance) : tr('终点')
    meter.style.transform = 'scaleX(' + Math.min(1, Math.max(0, s.z / course.length)) + ')'
    for (let i = 0; i < marks.length; i++)
      marks[i].className = i >= s.passed ? '' : course.bridges[i].lit >= 0 ? 'lit' : 'missed'
    fuel.style.transform = 'scaleX(' + s.energy + ')'
    radar(map, course, s)
    const futureSlots = (course.bridges.length - s.passed - 1) * s.capacity
    const shortage = bridge ? s.goal - s.delivered - futureSlots - s.cargo : 0
    const urgent = shortage > 0 && distance <= 40
    const collision = course.items.find(
      (a) =>
        a.active !== false &&
        (a.type === 'ice' || a.type === 'rock') &&
        a.z > s.z &&
        a.z - s.z < 13 &&
        Math.abs(a.x - s.x - (s.vx * (a.z - s.z)) / Math.max(3, s.vz)) < a.r + 1.1
    )
    const tip = s.vortex
      ? tr('漩涡吸力 · 向外转舵，冲刺脱身')
      : collision
        ? (collision.type === 'ice' ? tr('浮冰横移') : tr('前方礁石')) + tr(' · 侧划避让')
        : urgent
          ? tr('过桥前还需 {0} 盏 · 可倒划补灯', shortage)
          : distance < 28 && bridge
            ? s.cargo
              ? bridge.gates.map(gateTip).join('　')
              : tr('空船过桥会断连 · 可以倒划捞灯')
            : s.cargo === s.capacity
              ? tr('灯舱已满 · 再捞可补体力')
              : s.elapsed < 12
                ? tr('划进漂灯光圈 · 下拉可倒划')
                : s.timeLeft < (course.length - s.z) / 5
                  ? tr('时间紧迫 · 向前划，加速赶路')
                  : s.hp <= 2
                    ? tr('带灯穿青色桥洞，修复船体')
                    : tr('连续交灯可加分 · 谨防浮冰')
    el.hint.textContent = tip
    el.hint.classList.toggle('w-danger', !!(collision || s.vortex || urgent))
  }
  function step(dt) {
    if (remaining > 0) {
      remaining -= dt
      count.textContent = remaining > 0 ? Math.ceil(remaining) : tr('出发')
      return
    }
    if (s.elapsed > 0.5) count.hidden = true
    game.step(dt, {
      steer: pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') || dx,
      thrust: hold.has('brake') ? -1 : pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown') || dy,
      boost: hold.has('boost') || !!pressed('Space', 'ShiftLeft', 'ShiftRight'),
    })
    if (last !== s.alertId) {
      last = s.alertId
      message = s.elapsed + 1.36
      el.feedback.textContent = s.latest
      el.feedback.classList.toggle('w-danger', !!s.bad)
    }
    el.feedback.hidden = message <= s.elapsed
    tick -= dt
    if (tick <= 0 || s.done) {
      hud()
      tick = 0.08
    }
    if (!s.done) return
    const id = 'river.' + level,
      best = record(id)
    const improved = s.won && s.score > best
    if (improved) record(id, s.score)
    const rank = s.won
      ? s.lit === 7 && s.gold >= 3 && s.hits === 0
        ? tr('金桥领航员')
        : s.lit === 7
          ? tr('七桥守灯人')
          : tr('河谷信使')
      : tr('未能送达')
    const tip = s.won
      ? tr('试试点亮七座桥、走三次金洞并全程无撞击。')
      : s.hp <= 0
        ? tr('多走青色宽洞。带灯通过才会修船。')
        : tr('捞到灯以后再过桥，错过时下拉倒划。')
    finish({
      title: rank,
      body: `<div class="w-result">${tr('{0} 分', s.score)} <small>${improved ? tr('本机新最佳') : guide.levels[level]}</small></div>
      <p>${s.reason}</p><p>${tr('送灯 {0} / {1}　点亮 {2} 座桥　金洞 {3} 次', s.delivered, s.goal, s.lit, s.gold)}<br>${tr('碰撞 {0} 次　护航抵挡 {1} 次　用时 {2}', s.hits, s.saves, timeText(s.elapsed))}</p>
      <div class="w-how">${tip}</div>`,
    })
  }
  return {
    step,
    key(code) {
      if (code === 'KeyQ') game.ward()
    },
    start() {
      hud()
      count.textContent = '3'
    },
    render: view.render,
    resetInput,
    dispose: view.dispose,
  }
}
