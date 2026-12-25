/** @file 松岭镇冰壶的瞄准、滑行擦冰和多局计分。电脑、单人及同屏对手共用一个局面。 */
import { tr } from './curl-copy.js'
import { createCurlGame, rink } from './curl-game.js'
import { curlView } from './curl-view.js'
import { record } from './winter.js'

/** 选择电脑难度或同屏轮流投壶，明确冰况和保护规则。 */
export const guide = {
  id: 'curl',
  title: tr('月光冰壶'),
  place: tr('松岭镇'),
  subtitle: tr('TANNENHÖHE'),
  levels: [tr('新手'), tr('棋手'), tr('大师'), tr('双人')],
  start: tr('开始对局'),
  stroll: tr('只去冰场滑冰'),
  intro: tr('三局累计得分，每局红蓝各四壶。离圆心最近的一方得分，圈内每一颗比对手最近壶更近的壶计 1 分。'),
  notes: [
    tr('你执红壶 · 对手偶尔会投偏'),
    tr('你执红壶 · 对手会绕过掩护、击出占位壶'),
    tr('你执红壶 · 大师只显示瞄准线，自己判断弧度和落点'),
    tr('同屏轮流投壶 · 看清红蓝回合再出手'),
  ],
  tips: tr(
    '<b>点冰面瞄准</b>，再调力度和旋向。除大师外，会预演未擦冰时的路线。<br><b>投出后按住擦冰</b>，早擦增距，晚擦减弧。<br>前三投不能打飞对方金圈守卫。得分方下一局先投，平分加赛。'
  ),
  best(level) {
    if (level === 3) return ''
    const n = record('curl.' + level)
    return n ? tr('本机战绩 · 已胜 {0} 场', n) : ''
  },
}
const teams = [tr('红方'), tr('蓝方')]
const adjust = (key, title, range, step, help) => `<label class="c-slider"><span>${title}</span>
  <input type="range" aria-label="${title}" name="${key}" min="${range[0]}" max="${range[1]}" step="${step}"/>
  <output></output><small>${help}</small></label>`
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const signed = (n) => (n > 0 ? '+' + n : String(n))

/**
 * 创建冰壶局面并绑定本场操作。旋向、力度和瞄点与物理预演保持一致。
 * @param {object} options HUD 根节点、对手级别、随机种子、输入、局末回调与撤销信号。
 * @returns {object} 场景绘制、出手、切局、暂停与资源回收接口。
 */
export function createRound({ root, level, seed, keys, reduce, signal, finish }) {
  const local = level === 3
  const game = createCurlGame({ level, local, seed }),
    s = game.state
  const view = curlView(s, reduce)
  let plan = { aim: 0, power: 65, spin: 0 },
    path,
    overhead = false,
    drag,
    brush,
    skip = false,
    aiWait = 0.86,
    lastHint = '',
    hintTime = 0
  const history = []
  root.innerHTML = `
    <div class="c-surface" aria-label="${tr('在冰面上点按瞄准，拖动微调')}"></div>
    <div class="w-head c-score">
      <div><small class="c-end"></small><strong>${tr('红')} <b></b><span>:</span><b></b> ${tr('蓝')}</strong></div>
      <div class="c-situation"><span></span><small></small></div>
    </div>
    <div class="c-wind"><button type="button" aria-pressed="false">${tr('全场俯视')}</button><small></small></div>
    <div class="c-info">
      <span class="c-attempt"></span><div class="c-stocks"></div>
      <p class="c-status" role="status"></p>
    </div>
    <div class="c-dock">
      <div class="c-shot">${adjust('aim', tr('瞄点'), [-4, 4], 0.01, '← →')}${adjust('power', tr('力度'), [0, 100], 0.1, '↑ ↓')}${adjust('spin', tr('旋向'), [-1, 1], 0.05, 'Q / E')}</div>
      <div class="c-read"><b></b><small></small></div>
      <button class="c-release">${tr('投壶')}<small>${tr('空格')}</small></button>
      <button class="c-brush">${tr('按住擦冰')}<small>${tr('空格 · 1.2 秒')}</small><i></i></button>
      <button class="c-fast">${tr('快进对手回合')}</button>
    </div>`
  const get = (sel) => root.querySelector(sel)
  const field = get('.c-surface'),
    toggle = get('.c-wind button')
  const sliders = [...root.querySelectorAll('input')],
    aimPanel = get('.c-shot')
  const sweep = get('.c-brush'),
    launch = get('.c-release'),
    fast = get('.c-fast')
  const label = get('.c-read b'),
    sub = get('.c-read small')
  const progress = get('.c-brush i'),
    status = get('.c-status')
  const canAim = () => s.phase === 'aim' && !s.ai
  const canSweep = () => s.phase === 'moving' && !s.ai && s.sweep > 0
  function predict() {
    if (!canAim()) return
    for (const input of sliders) {
      const k = input.name,
        n = plan[k]
      input.value = n
      input.nextElementSibling.textContent =
        k === 'aim'
          ? signed(+n.toFixed(2)) + ' m'
          : k === 'power'
            ? String(+n.toFixed(1))
            : Math.abs(n) < 0.001
              ? tr('直线')
              : (n < 0 ? tr('左 ') : tr('右 ')) + Math.round(Math.abs(n) * 100)
    }
    if (level === 2) {
      // 大师局的虚线只给出出手方向，落点要根据本局冰况与旋向自行推断。
      const stop = { x: plan.aim, z: rink.tee }
      const points = Array.from({ length: 47 }, (_, i) => ({
        x: (i * plan.aim) / 46,
        z: rink.start + ((rink.tee - rink.start) * i) / 46,
      }))
      path = { stop, points }
      label.textContent = tr('大师 · 直线瞄准')
      sub.textContent = tr('虚线不含侧偏和弧线')
      return
    }
    path = game.preview(plan)
    const d = Math.hypot(path.stop.x, path.stop.z - rink.tee)
    const short = path.stop.z < rink.hog + rink.radius
    label.textContent = path.guard
      ? tr('将碰到守卫')
      : path.hit != null
        ? tr('预计撞壶')
        : short
          ? tr('力度不足')
          : path.out
            ? tr('可能出界')
            : d <= rink.house + rink.radius
              ? tr('预计进圈')
              : path.stop.z < rink.tee
                ? tr('前场守卫')
                : tr('落点偏远')
    sub.textContent = path.guard
      ? tr('打出界将被复位')
      : path.hit != null
        ? tr('增力击出 · 减力贴靠')
        : tr('距心 {0} m · 未擦冰', d.toFixed(2))
    label.classList.toggle('w-danger', path.guard || path.out || short)
  }
  function update() {
    const turn = teams[s.turn]
    const perEnd = s.limit === 1 ? tr('加赛决胜') : tr('第 {0} / 3 局', s.end)
    get('.c-end').textContent = perEnd + tr(' · 总分')
    root.querySelectorAll('.c-score b').forEach((b, i) => (b.textContent = s.scores[i]))
    get('.c-situation span').textContent = tr('本局 ') + s.count[0] + ' : ' + s.count[1]
    get('.c-situation small').textContent = tr('{0}后手', teams[s.hammer])
    get('.c-wind small').textContent =
      tr('冰速 ') +
      Math.round(s.ice * 100) +
      '%　' +
      (s.drift < 0 ? tr('← 左偏 ') : tr('右偏 → ')) +
      Math.round(Math.abs(s.drift) * 100) +
      ' cm'
    root.dataset.team = s.turn
    get('.c-attempt').textContent = tr(
      '{0}　第 {1} / {2} 壶',
      s.ai ? tr('蓝方 · ') + guide.levels[level] : turn,
      s.used[s.turn] + 1,
      s.limit
    )
    get('.c-stocks').innerHTML = Array.from(
      { length: s.limit },
      (_, i) => '<i class="' + (i < s.used[s.turn] ? 'used' : '') + '"></i>'
    ).join('')
    aimPanel.hidden = !canAim()
    launch.hidden = !canAim()
    sweep.hidden = s.phase !== 'moving' || s.ai
    sweep.disabled = !canSweep()
    progress.style.transform = 'scaleX(' + s.sweep + ')'
    sweep.classList.remove('held')
    fast.hidden = !s.ai
    field.classList.toggle('aim', canAim())
    status.textContent = s.last
    if (canAim()) predict()
    else {
      path = null
      label.classList.remove('w-danger')
      label.textContent = s.ai ? (s.phase === 'aim' ? tr('蓝方正在读冰') : tr('蓝方出手')) : tr('滑行中')
      sub.textContent = s.ai ? tr('观察对手的停点') : tr('早擦增距 · 晚擦减弧')
    }
  }
  function resetInput() {
    brush = drag = null
    skip = false
    keys.clear()
  }
  function throwNow() {
    if (!canAim() || !game.throwStone(plan)) return
    resetInput()
    update()
  }
  function key(code) {
    if (!canAim()) return
    if (code === 'Space') return throwNow()
    // 两帧之间完成的轻点也微调一次，避免低帧率时漏掉短按。
    if (code === 'ArrowLeft' || code === 'KeyA') plan.aim = clamp(plan.aim - 0.02, -4, 4)
    if (code === 'ArrowRight' || code === 'KeyD') plan.aim = clamp(plan.aim + 0.02, -4, 4)
    if (code === 'ArrowUp' || code === 'KeyW') plan.power = clamp(plan.power + 0.2, 0, 100)
    if (code === 'ArrowDown' || code === 'KeyS') plan.power = clamp(plan.power - 0.2, 0, 100)
    if (code === 'KeyQ' || code === 'KeyE')
      plan.spin = clamp(plan.spin + (code === 'KeyQ' ? -0.05 : 0.05), -1, 1)
    predict()
  }
  function brushDown(e) {
    if (!canSweep() || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    brush = e.pointerId
  }
  for (const input of sliders) {
    input.addEventListener(
      'input',
      () => {
        plan[input.name] = Number(input.value)
        predict()
      },
      { signal }
    )
    input.addEventListener('pointerup', () => input.blur(), { signal })
  }
  field.addEventListener(
    'pointerdown',
    (e) => {
      if (!canAim()) return brushDown(e)
      if (drag || e.button !== 0) return
      const b = field.getBoundingClientRect()
      const q = view.project((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
      if (Math.abs(q.x) > rink.half + 0.5) return
      e.currentTarget.setPointerCapture(e.pointerId)
      // 点按选择目标位置，继续拖动时降低灵敏度，便于把壶藏到守卫后面。
      plan.aim = clamp(q.x, -4, 4)
      const z = clamp(q.z, rink.hog - 0.12, rink.length)
      const speed = Math.sqrt((z - rink.start) / ((rink.tee - rink.start) * (level === 2 ? 1 : s.ice)))
      plan.power = clamp(((speed - 0.4) * 65) / 0.6, 0, 100)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, aim: plan.aim, power: plan.power }
      predict()
    },
    { signal }
  )
  field.addEventListener(
    'pointermove',
    (e) => {
      if (!canAim() || drag?.id !== e.pointerId) return
      const scale = clamp(620 / field.clientWidth, 0.6, 1.6)
      plan.aim = clamp(drag.aim + (e.clientX - drag.x) * 0.006 * scale, -4, 4)
      plan.power = clamp(drag.power + (drag.y - e.clientY) * 0.056 * scale, 0, 100)
      predict()
    },
    { signal }
  )
  sweep.addEventListener('pointerdown', brushDown, { signal })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    root.addEventListener(
      type,
      (e) => {
        if (brush === e.pointerId) brush = null
        if (drag?.id === e.pointerId) drag = null
      },
      { signal }
    )
  toggle.addEventListener(
    'click',
    () => {
      overhead = !overhead
      toggle.setAttribute('aria-pressed', String(overhead))
      toggle.textContent = overhead ? tr('看近景') : tr('全场俯视')
    },
    { signal }
  )
  launch.addEventListener('click', throwNow, { signal })
  fast.addEventListener(
    'click',
    () => {
      if (s.ai) skip = true
    },
    { signal }
  )
  function start() {
    resetInput()
    plan = { aim: 0, power: 65, spin: 0 }
    aiWait = 0.85
    hintTime = 0
    update()
  }
  function next() {
    if (s.phase === 'aim') {
      start()
      lastHint = s.last
      hintTime = 1.9
      return
    }
    history.push([...s.count])
    const done = s.phase === 'finished'
    const tied = !done && s.end >= 3
    const won = done && s.winner === 0
    const title = done
      ? local
        ? tr('{0}获胜', teams[s.winner])
        : won
          ? tr('赢下比赛')
          : tr('蓝方获胜')
      : tied
        ? tr('平分加赛')
        : tr('第 {0} 局结束', s.end)
    if (won && !local) record('curl.' + level, record('curl.' + level) + 1)
    const byEnd = history
      .map(
        ([a, b], i) =>
          '<span>' + (i > 2 ? tr('加赛') : tr('第 {0} 局', i + 1)) + '　' + a + ' : ' + b + '</span>'
      )
      .join('')
    const nextHammer = s.count[0] ? 1 : s.count[1] ? 0 : s.hammer
    const note = tied
      ? tr('双方各投一壶，过线后离圆心更近的一方获胜。')
      : done
        ? local
          ? tr('同屏双人 · 红方在左，蓝方在右')
          : guide.levels[level] + tr('对战 · ') + (guide.best(level) || tr('尝试用弧线绕过守卫。'))
        : tr('下一局{0}后手，注意冰速和侧偏的变化。', teams[nextHammer])
    finish({
      title,
      body: `<div class="w-result">${tr('红')} ${s.scores[0]} : ${s.scores[1]} ${tr('蓝')}</div>
      <p>${s.last}</p><div class="c-history">${byEnd}</div><div class="w-how">${note}</div>`,
      next: done ? '' : tied ? tr('投决胜壶') : tr('下一局'),
    })
  }
  const keyPair = (pos, neg) => Number(keys.has(pos)) - Number(keys.has(neg))
  function step(dt) {
    if (canAim()) {
      const x = keyPair('ArrowRight', 'ArrowLeft') || keyPair('KeyD', 'KeyA')
      const y = keyPair('ArrowUp', 'ArrowDown') || keyPair('KeyW', 'KeyS')
      const spin = keyPair('KeyE', 'KeyQ')
      if (x || y || spin) {
        plan.aim = clamp(plan.aim + dt * x * 1.8, -4, 4)
        plan.power = clamp(plan.power + dt * y * 15, 0, 100)
        plan.spin = clamp(plan.spin + dt * spin * 1.1, -1, 1)
        predict()
      }
      hintTime -= dt
      const hint =
        hintTime > 0
          ? lastHint
          : s.guards.length
            ? tr('金圈守卫受保护，打飞会复位')
            : tr('点冰面瞄准 · 拖动微调')
      if (status.textContent !== hint) status.textContent = hint
      return
    }
    if (s.phase === 'aim' && s.ai) {
      aiWait -= dt
      if (aiWait <= 0 || skip) {
        game.throwAI()
        update()
      }
      return
    }
    if (s.phase !== 'moving') return
    game.step(dt * (s.ai ? (skip ? 8 : 1.48) : 1), brush != null || keys.has('Space'))
    if (s.phase !== 'moving') {
      next()
      return
    }
    if (status.textContent !== s.last) status.textContent = s.last
    progress.style.transform = 'scaleX(' + s.sweep + ')'
    sweep.classList.toggle('held', s.sweeping)
    sweep.disabled = !canSweep()
    if (!s.ai) {
      label.textContent = s.hits
        ? tr('碰撞 {0} 次', s.hits)
        : s.sweeping
          ? tr('擦冰中')
          : s.sweep
            ? tr('滑行中')
            : tr('擦冰结束')
      sub.textContent = s.sweep
        ? tr('可擦 {0} 秒 · 早擦增距，晚擦减弧', (s.sweep * 1.2).toFixed(1))
        : tr('等待石壶停稳')
    }
  }
  return {
    step,
    key,
    start,
    advance() {
      game.nextEnd()
      start()
    },
    render(renderer, dt, aspect, mode) {
      view.render(renderer, dt, aspect, mode, path, overhead)
    },
    resetInput,
    dispose: view.dispose,
  }
}
