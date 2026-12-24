/** @file 长按空格和触控投掷按钮共用的雪球瞄准手势。 */

/**
 * 每次启动漫游仅绑定一次，换镇时复用。只有发起手势的按键或指针松开时才会投掷。
 * @param {Object} options 输入控件及动作回调。
 * @param {HTMLElement} options.button 捕获指针的投掷按钮。
 * @param {Function} options.allowed 当前场景是否允许投掷。
 * @param {Function} options.prepare 检查余量并停止自动行走，返回是否就绪。
 * @param {Function} options.turn 更新偏航和俯仰，增量以弧度计。
 * @param {Function} options.fire 按是否进入精确瞄准模式执行投掷。
 * @param {Function} [options.now] 返回单调递增的毫秒时间。
 * @returns {Object} 按键处理、取消、手势状态和来源查询接口。
 */
export function throwControl({ button, allowed, prepare, turn, fire, now = () => performance.now() }) {
  let hold = null
  const aiming = () => !!hold && (hold.drag || now() - hold.start >= 175)
  function press(source, e) {
    if (hold || !allowed() || !prepare()) return
    hold = { source, start: now(), x: e?.clientX, y: e?.clientY, drag: false }
    if (e) button.setPointerCapture(e.pointerId)
  }
  function cancel() {
    if (!hold) return
    hold = null
    document.getElementById('snowSight').hidden = true
    document.getElementById('onFoot').classList.remove('aiming')
  }
  function release(source) {
    if (hold?.source !== source) return
    const precise = aiming()
    cancel()
    if (allowed()) fire(precise)
  }
  function key(e) {
    if (e.code === 'Escape' && hold) {
      cancel()
      e.preventDefault()
      return true
    }
    if (e.code !== 'Space') return false
    e.preventDefault()
    if (!e.repeat) press('Space')
    return true
  }
  const motion = (e) => {
    if (!hold || !allowed()) return
    const mouse = hold.source === 'Space'
    if (mouse ? e.pointerType !== 'mouse' : hold.source !== e.pointerId) return
    const dx = hold.x == null ? e.movementX || 0 : e.clientX - hold.x
    const dy = hold.y == null ? e.movementY || 0 : e.clientY - hold.y
    if (!aiming() && Math.hypot(dx, dy) < 5) {
      hold.x ??= e.clientX
      hold.y ??= e.clientY
      return
    }
    hold.drag = true
    hold.x = e.clientX
    hold.y = e.clientY
    const speed = e.pointerType === 'touch' ? 0.0056 : 0.0028
    turn(-dx * speed, -dy * speed)
  }
  window.addEventListener('pointermove', motion)
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') release('Space')
  })
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !allowed()) return
    e.preventDefault()
    press(e.pointerId, e)
  })
  button.addEventListener('pointerup', (e) => release(e.pointerId))
  for (const event of ['pointercancel', 'lostpointercapture']) {
    button.addEventListener(event, (e) => {
      if (hold?.source === e.pointerId) cancel()
    })
  }
  button.addEventListener('contextmenu', (e) => e.preventDefault())
  // 指针松开时已经投过一次。只给键盘和辅助设备合成的点击补一次触发。
  button.addEventListener('click', (e) => {
    if (!e.detail && !hold && allowed()) fire(false)
  })
  return { key, cancel, aiming, held: () => !!hold, source: () => hold?.source }
}
