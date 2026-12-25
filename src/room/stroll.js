/** @file 走进 3D 小屋的界面。按需加载 3D 模块，无法使用时留在平面小屋。 */
import { tr } from './room-copy.js'

/** 衣架图标，两处衣柜入口共用。 */
export const HANGER =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.6 6.2a2.4 2.4 0 1 1 3.4 2.2q-1 .5-1 1.6v.7L3.2 16.4q-1.7 1.4.3 2.1h17q2-.7.3-2.1L12 10.7"/></svg>'

// 本机打不开 3D 画面时，之后进屋直接显示平面小屋，玩家仍可手动重试。
let failed = false

/**
 * 查询进屋时是否直接显示 3D 房间。
 * @returns {boolean} 本次打开页面后没有失败过则为真。
 */
export const canStroll = () => !failed

/**
 * 临时隐藏平面小屋并走进 3D 房间，离开时恢复原有界面。
 * @param {Object} options 房间上下文。
 * @param {HTMLElement} options.root 已挂载的小屋根节点。
 * @param {string} options.title 已转义的门牌名称。
 * @param {boolean} options.owned 是否为房主，决定右上角按钮的名称。
 * @param {Object[]} options.pieces 摆件及其插画，字段见 room-cards.js 的 buildCards。
 * @param {number} options.theme 配色主题编号。
 * @param {number} options.building 楼栋编号。
 * @param {string} options.id 玩家的临时旅人标识。
 * @param {function(string):void} options.notify 展示操作提示。
 * @param {?Function} options.bake 房主在餐桌旁使用烘焙台。
 * @param {Function} options.onLeave 回到平面小屋后调用。
 * @returns {function():void} 停止 3D 房间并恢复平面小屋，可重复调用。
 */
export function openStroll({ root, title, owned, pieces, theme, building, id, notify, bake, onLeave }) {
  const parent = root.parentElement,
    scroll = parent.scrollTop
  const old = [...root.children].filter((node) => !node.hidden)
  const heading = root.getAttribute('aria-labelledby')
  const panel = document.createElement('section')
  panel.className = 'r-walk'
  // 让整块界面能够接收焦点，点画面或摇杆后方向键仍由它处理。
  panel.tabIndex = -1
  panel.innerHTML = `<div class="r-head">
   <button type="button" class="r-back" data-do="back">‹ ${tr('返回小镇')}</button>
   <h2 id="walk-heading">${title}</h2>
   <button type="button" class="r-primary" data-do="walk">${owned ? tr('布置小屋') : tr('看留言')}</button>
  </div>
  <div class="walk-space">
   <canvas aria-label="${tr('可以走动的 3D 小屋')}"></canvas>
   <button type="button" class="walk-view" aria-keyshortcuts="V" aria-pressed="false" aria-label="${tr('第三人称视角')}" title="${tr('切换第一人称和第三人称（V）')}">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5"/><path d="M5 20q0-7 7-7t7 7"/></svg><span>${tr('第三人称')}</span>
   </button>
   ${owned ? `<button type="button" class="walk-dress" data-do="dress" title="${tr('换外套、围巾和帽子')}">${HANGER}<span>${tr('衣柜')}</span></button>` : ''}
   <div class="walk-stick" aria-hidden="true"><span></span></div>
   <button type="button" class="walk-interact" aria-keyshortcuts="E" aria-expanded="false" aria-controls="walk-items" hidden>${tr('家具互动')}</button>
   <div class="walk-objects" id="walk-items" role="group" aria-label="${tr('家具互动')}" hidden></div>
   <div class="walk-story" hidden><strong>${tr('雪夜的红手套')}</strong><p aria-live="polite"></p><button type="button">${tr('下一页')}</button></div>
   <p class="walk-hint">${tr('拖动环顾，点地面走动，点家具互动')}</p>
   <div class="walk-cover" role="status">${tr('正在推开小屋的门…')}</div>
  </div>`
  for (const node of old) node.hidden = true
  root.prepend(panel)
  root.setAttribute('aria-labelledby', 'walk-heading')
  parent.scrollTop = 0
  panel.querySelector('.r-back').focus({ preventScroll: true })

  let stop = null,
    open = true
  function leave() {
    if (!open) return
    open = false
    stop?.()
    panel.remove()
    root.setAttribute('aria-labelledby', heading)
    for (const node of old) node.hidden = false
    parent.scrollTop = scroll
    onLeave()
  }
  function giveUp(message) {
    if (!open) return
    failed = true
    leave()
    notify(message)
  }
  async function start() {
    let module
    try {
      module = await import('./room3d.js')
    } catch {
      giveUp(tr('3D 小屋没能加载，先看平面小屋吧。'))
      return
    }
    if (!open) return
    try {
      const end = await module.walkRoom({
        stage: panel,
        pieces,
        theme,
        building,
        id,
        notify,
        bake,
        onBreak: giveUp,
      })
      if (!open) return end()
      stop = end
      failed = false
      panel.querySelector('.walk-cover').hidden = true
    } catch {
      giveUp(tr('这台设备暂时打不开 3D 画面，已换成平面小屋。'))
    }
  }
  start()
  return leave
}
