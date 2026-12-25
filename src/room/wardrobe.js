/** @file 自己屋里的衣柜。换外套、围巾和帽子，全部免费，点一下就换上并记住。 */
import { tr } from './room-copy.js'

import { coats, dressed, hats, scarves } from '../shared/look.js'
import { ownLook, temporaryLook, wear } from '../world/closet.js'
import { fitting } from './fitting.js'

const css = (n) => '#' + n.toString(16).padStart(6, '0')
const poses = { idle: tr('站着'), walk: tr('走路'), ski: tr('滑雪') }
const FUR = '#fff2d0'
const both = (half) => half + '<g transform="matrix(-1 0 0 1 64 0)">' + half + '</g>'
const crown = (c) => `<path d="M16 34Q16 14 32 14T48 34Z" fill="${c}"/>`
const brim = (c, y = 29) => `<rect x="13" y="${y}" width="38" height="8" rx="4" fill="${c}"/>`

// 帽子缩略图随当前配色变化，形状与 visitors.js 里的模型对应。
function hatArt(hat, coat, scarf) {
  const head =
    '<circle cx="32" cy="39" r="16" fill="#483132"/><ellipse cx="32" cy="42" rx="13" ry="13" fill="#ffc18d"/>'
  const face = both('<circle cx="27" cy="43" r="1.7" fill="#19283e"/>')
  const art = {
    pompom: () => crown(coat) + brim(FUR) + `<circle cx="32" cy="12" r="6" fill="${FUR}"/>`,
    santa: () =>
      `<path d="M16 34Q16 11 34 11 51 12 56 31L48 34Z" fill="#c9252c"/>` +
      `<circle cx="53" cy="32" r="5.5" fill="${FUR}"/>` +
      brim(FUR),
    trapper: () =>
      crown(coat) +
      `<rect x="21" y="19" width="22" height="13" rx="6" fill="${FUR}"/>` +
      brim(FUR) +
      both(
        `<path d="M12 33h8v15q-4 4-8 0Z" fill="${coat}"/><rect x="11.5" y="46" width="9" height="6" rx="3" fill="${FUR}"/>`
      ),
    beret: () =>
      `<rect x="16" y="27" width="32" height="8" rx="4" fill="${coat}"/>` +
      `<g transform="rotate(9 34 23)"><ellipse cx="34" cy="23" rx="22" ry="8" fill="${coat}"/><path d="M36 17l1-6" stroke="${coat}" stroke-width="3" stroke-linecap="round"/></g>`,
    bear: () =>
      both(`<circle cx="19" cy="17" r="7" fill="${coat}"/><circle cx="19" cy="17" r="4" fill="${FUR}"/>`) +
      crown(coat) +
      brim(coat),
    muffs: () =>
      `<path d="M15 40V36A17 17 0 0 1 49 36V40" fill="none" stroke="#182840" stroke-width="4"/>` +
      both(`<ellipse cx="14" cy="42" rx="6" ry="8" fill="${scarf}"/>`),
  }
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${head + face + art[hat]()}</svg>`
}

/**
 * 打开衣柜并暂时隐藏当前界面。平面小屋和 3D 房间都能打开，关闭后恢复原样。
 * @param {Object} options 房间上下文。
 * @param {HTMLElement} options.root 已挂载的小屋根节点。
 * @param {string} options.id 玩家的临时旅人标识，决定没有选过时的默认配色。
 * @param {function(): void} options.onLeave 衣柜关闭后调用。
 * @returns {function(): void} 关闭衣柜并释放预览，可重复调用。
 */
export function openWardrobe({ root, id, onLeave }) {
  const parent = root.parentElement,
    scroll = parent.scrollTop
  const old = [...root.children].filter((node) => !node.hidden)
  const heading = root.getAttribute('aria-labelledby')
  const panel = document.createElement('section')
  const dots = (part, list) =>
    Object.entries(list)
      .map(
        ([key, [name, color]]) =>
          `<button type="button" data-part="${part}" data-key="${key}" aria-label="${tr(name)}" title="${tr(name)}"><span style="background:${css(color)}"></span></button>`
      )
      .join('')
  const group = (part, title, cls, items) =>
    `<div class="closet-label" id="closet-${part}">${title}<span data-name="${part}"></span></div>
    <div class="${cls}" role="group" aria-labelledby="closet-${part}">${items}</div>`
  panel.className = 'r-closet'
  // 点到空白处时焦点留在衣柜内，Esc 仍由它处理。
  panel.tabIndex = -1
  panel.innerHTML = `<div class="r-head">
   <button type="button" class="r-back">‹ ${tr('回小屋')}</button>
   <h2 id="closet-title">${tr('衣柜')}</h2><span class="closet-free">${tr('全部免费')}</span>
  </div>
  <div class="closet-main">
   <div class="closet-mirror">
    <canvas tabindex="0" role="img" aria-label="${tr('当前搭配的预览，按左右方向键转动')}"></canvas>
    <p class="closet-blank" hidden>${tr('暂时无法显示预览，你仍然可以换装。')}</p>
    <div class="closet-poses" role="group" aria-label="${tr('预览姿态')}">
     ${Object.entries(poses)
       .map(
         ([key, name], i) =>
           `<button type="button" data-pose="${key}" aria-pressed="${i === 0}">${name}</button>`
       )
       .join('')}
    </div>
   </div>
   <div class="closet-choices">
    ${group('coat', tr('外套颜色'), 'closet-dots', dots('coat', coats))}
    ${group('scarf', tr('围巾颜色'), 'closet-dots', dots('scarf', scarves))}
    ${group(
      'hat',
      tr('帽子样式'),
      'closet-hats',
      Object.entries(hats)
        .map(
          ([key, name]) =>
            `<button type="button" data-part="hat" data-key="${key}"><span></span>${tr(name)}</button>`
        )
        .join('')
    )}
    <p class="closet-tip" role="status"></p>
   </div>
  </div>`
  for (const node of old) node.hidden = true
  root.appendChild(panel)
  root.setAttribute('aria-labelledby', 'closet-title')
  parent.scrollTop = 0

  const el = (s) => panel.querySelector(s)
  let look = dressed(id, ownLook()),
    mirror = null,
    open = true
  function paint() {
    el('.closet-tip').textContent = temporaryLook()
      ? tr('已换上，但浏览器未能保存。刷新后这次搭配会丢失。')
      : ownLook()
        ? tr('搭配已保存在这个浏览器里。同镇的旅人也能看到。')
        : tr('点一下就会换上。同镇的旅人也能看到。')
    mirror?.refresh()
    const names = { coat: coats[look.coat][0], scarf: scarves[look.scarf][0], hat: hats[look.hat] }
    for (const [part, name] of Object.entries(names)) el(`[data-name="${part}"]`).textContent = tr(name)
    for (const button of panel.querySelectorAll('[data-part]')) {
      const { part, key } = button.dataset
      button.setAttribute('aria-pressed', look[part] === key)
      if (part === 'hat')
        button.firstElementChild.innerHTML = hatArt(
          key,
          css(coats[look.coat][1]),
          css(scarves[look.scarf][1])
        )
    }
  }
  // 画不出预览时仍可以更换，只是看不到角色。
  function blank() {
    mirror?.stop()
    mirror = null
    el('canvas').hidden = true
    el('.closet-poses').hidden = true
    el('.closet-blank').hidden = false
  }
  function leave() {
    if (!open) return
    open = false
    mirror?.stop()
    panel.remove()
    for (const node of old) node.hidden = false
    // 3D 房间可能已经先退回平面小屋，此时标题和滚动位置都由它恢复过了。
    if (root.getAttribute('aria-labelledby') === 'closet-title') {
      root.setAttribute('aria-labelledby', heading)
      parent.scrollTop = scroll
    }
    root.querySelector('[data-do="dress"]')?.focus({ preventScroll: true })
    onLeave()
  }
  panel.addEventListener('click', (e) => {
    // 音乐按钮也会停靠在标题栏里，只处理衣柜自己的按钮。
    const button = e.target.closest('button')
    if (!button) return
    const { part, key, pose } = button.dataset
    if (pose) {
      mirror?.pose(pose)
      for (const b of panel.querySelectorAll('[data-pose]')) b.setAttribute('aria-pressed', b === button)
    } else if (part) {
      look = { ...look, [part]: key }
      wear(look)
      paint()
    } else if (button.matches('.r-back')) leave()
  })
  panel.addEventListener('keydown', (e) => {
    // Tab 仍由小屋处理焦点循环，其余按键不能传给底下的编辑器。
    if (e.key === 'Tab') return
    e.stopPropagation()
    if (e.key !== 'Escape') return
    e.preventDefault()
    leave()
  })
  paint()
  try {
    mirror = fitting({ canvas: el('canvas'), id, look: () => look, onBreak: blank })
  } catch {
    blank()
  }
  el('.r-back').focus({ preventScroll: true })
  return leave
}
