/** @file 姜饼、拐杖糖和热可可的礼物插画及烘焙台交互。 */
import { tr } from './treats-copy.js'

import './treats.css'

const icing = [
  [tr('莓果红'), '#cf3439', '#8d1b2b', '#ff7661'],
  [tr('松针绿'), '#207959', '#114539', '#58b580'],
  [tr('蓝莓蓝'), '#4168b0', '#213d76', '#88b7eb'],
  [tr('蜂蜜金'), '#dc8829', '#924518', '#ffc759'],
  [tr('葡萄紫'), '#9562b4', '#613977', '#ce94df'],
]
const patterns = [tr('星星'), tr('爱心'), tr('雪花'), tr('小花')]
const types = [tr('姜饼人'), tr('拐杖糖'), tr('热可可')]
const validMark = (v) => typeof v === 'string' && /^[A-Za-z0-9\p{Unified_Ideograph}]?$/u.test(v)
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`
const path = (d, c) => `<path d="${d}" fill="${c}"/>`
const cream = '#fff8db',
  ink = '#5a251b'
const motif = (i, x, y, r, c) =>
  `<g transform="translate(${x} ${y}) scale(${r / 10})" stroke-linejoin="round" stroke-linecap="round">${
    [
      path('M0-10 3-3 10-3 5 2 6 9 0 6-6 9-5 2-10-3-3-3Z', c),
      path('M0 9C-3 6-11 2-10-5Q-8-13 0-6Q8-13 10-5C11 2 3 6 0 9Z', c),
      each(6, (i) => `<g transform="rotate(${i * 60})">${line('M0 0V-10M-3-7 0-5 3-7', c, 1.9)}</g>`),
      each(6, (i) => `<g transform="rotate(${i * 60})">${dot(0, -6, 4, c)}</g>`) + dot(0, 0, 3.1, '#ffc854'),
    ][i]
  }</g>`
let artID = 0

/**
 * 生成礼物插画。每份图案独立分配渐变 ID，印字只接受一个有效字符。
 * @param {Object} [options] 外观选项。
 * @param {number} [options.gift=0] 姜饼、拐杖糖、热可可分别为 0、1、2。
 * @param {number} [options.color=0] 糖霜色号。
 * @param {number} [options.pattern=0] 花纹编号。
 * @param {string} [options.mark] 印字，热可可忽略此项。
 * @returns {string} 完整 SVG 标签。
 */
export function treatArt({ gift = 0, color = 0, pattern = 0, mark = '' } = {}) {
  const pick = (n, list) => (Number.isInteger(n) && n >= 0 && n < list.length ? n : 0)
  const kind = pick(gift, types),
    style = pick(pattern, patterns)
  const [, base, dark, bright] = icing[pick(color, icing)]
  const stamp = kind !== 2 && validMark(mark) ? mark : ''
  const id = 'lumiTreat' + ++artID,
    url = (n) => 'url(#' + id + n + ')'
  const grad = (name, colors, xy = 'x2="0%" y2="100%"') =>
    `<linearGradient id="${id + name}" ${xy}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
  const defs =
    grad('syrup', [bright, base, dark]) +
    grad('glass', [dark, base, bright, base, dark], 'x2="100%" y2="0%"') +
    grad('cookie', ['#efac59', '#d9883b', '#b96029']) +
    grad('gold', ['#ffdf77', '#ec9f33', '#ab521b']) +
    `<pattern id="${id}crumb" width="21" height="15" patternUnits="userSpaceOnUse">${dot(3, 5, 0.94, '#72311759') + dot(4, 6, 0.73, '#ffe69980') + dot(17, 3, 0.8, '#fff6bf75') + dot(9, 14, 1, '#99411b4f')}</pattern>`
  const bow = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
  ${path('M0 0Q-55-41-41-5Q-51 27-8 11L-6 2 14 13Q52 26 41-4Q51-37 0 0Z', dark)}
  ${path('M0-4Q-51-41-40-7Q-49 26 0 6Q47 26 40-5Q50-42 0-4Z', url('syrup'))}
  ${line('M-12-5Q-23-11-33-10M11-5Q25-12 33-10', bright, 3)}
  ${path('M-10 0Q-28-6-32 1L-9 5M10 1Q29-7 33 0L9 5Z', dark)}
  <rect x="-11" y="-13" width="22" height="27" rx="8" fill="${url('gold')}" stroke="#9a4b20" stroke-width="2"/>
  ${line('M-6-5Q-7-10 3-9', cream, 2)}
 </g>`
  const medal = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 26})">
  ${dot(0, 2, 26, ink) + dot(0, 0, 26, url('gold')) + dot(0, 0, 22.8, dark) + dot(0, -1, 21.5, cream)}
  ${stamp ? `<text x="0" y="9" font-family="Georgia,PingFang SC,Microsoft YaHei,sans-serif" font-size="29" font-weight="bold" fill="${dark}" text-anchor="middle">${stamp}</text>` : motif(style, 0, -1, 16, base)}
 </g>`
  let body
  if (kind === 0) {
    const cookie =
      'M92 95C48 67 61 10 120 10C179 10 192 67 148 95L188 85C221 75 238 118 205 133L168 146L185 182C204 218 164 242 141 215L120 185L99 215C76 242 36 218 55 182L72 146L35 133C2 118 19 75 52 85Z'
    body = `<path d="${cookie}" fill="${ink}" stroke="${ink}" stroke-width="6" transform="translate(0 4)"/>
  <path d="${cookie}" fill="${url('cookie')}" stroke="#a55328" stroke-width="4"/>
  <path d="${cookie}" fill="${url('crumb')}" fill-opacity=".44" stroke="#ffc46b" stroke-width="2"/>
  ${line('M78 51Q87 19 119 22T163 49M82 44Q92 31 102 42T122 42T142 42T158 43', cream, 4)}
  ${each(
    2,
    (j) => `<g transform="translate(${240 * j} 0) scale(${j ? -1 : 1} 1)">
    ${dot(99, 60, 6.1, ink) + dot(100, 58, 2, cream)}
    <ellipse cx="85" cy="71" rx="8.8" ry="5.7" fill="#e97450"/>
    ${line('M63 98Q70 106 59 115Q52 123 55 133M75 181Q85 176 91 187Q95 194 102 196', base, 10)}
    ${line('M62 97Q69 106 58 114Q51 123 54 133M75 180Q85 175 91 186Q95 193 102 195', cream, 3.3)}
    ${motif(style, 41, 109, 12, cream) + motif(style, 72, 204, 11, cream)}
  </g>`
  )}
  ${line('M107 73Q120 89 133 73', ink, 4)}
  ${path('M79 130L92 155Q120 173 148 155L161 130Q120 141 79 130Z', url('syrup'))}
  ${line('M87 143L92 152M153 143L148 152', cream, 2.8)}
  ${bow(120, 111, 0.88) + medal(120, 155, 24)}`
  } else if (kind === 1) {
    const outline =
      'M57 205V82A69 69 0 0 1 195 82V94A21 21 0 0 1 153 94V82A27 27 0 0 0 99 82V205A21 21 0 0 1 57 205Z'
    const xy = (v, d) => {
      if (v < 123) return [78 + d, 205 - v]
      if (v > 123 + 48 * Math.PI) return [174 - d, 82 + v - 123 - 48 * Math.PI]
      const a = (v - 123) / 48
      return [126 - (48 - d) * Math.cos(a), 82 - (48 - d) * Math.sin(a)]
    }
    const stripe = (v, w, c) =>
      path(
        'M' +
          [xy(v - 8, -21), xy(v + 8, 21), xy(v + w + 8, 21), xy(v + w - 8, -21)]
            .map((p) => p.join(' '))
            .join('L') +
          'Z',
        c
      )
    body = `<g transform="rotate(13 120 120)">
   <clipPath id="${id}cane"><path d="${outline}"/></clipPath>
   <path d="${outline}" fill="${cream}" stroke="${dark}" stroke-width="6"/>
   <g clip-path="${url('cane')}">
    ${each(7, (j) => stripe(j * 46 - 13, 25, base) + stripe(j * 46 + 15, 3, bright) + motif(style, ...xy(j * 46 - 1, 0), 6.8, cream))}
    ${line('M93 209V82A33 33 0 0 1 159 82V94', '#50112535', 11)}
    ${line('M64 207V82A62 62 0 0 1 188 82V94', '#fff9df9e', 6)}
   </g>
   ${line(outline, dark, 2.2)}
   ${path('M81 129L44 175 65 170 67 190 88 151 115 175 116 160 135 161Z', url('syrup'))}
   ${line('M91 131Q138 122 143 164', ink, 4) + line('M91 131Q138 122 143 164', '#facc5a', 2)}
   ${bow(80, 126, 0.96)}
  </g>${medal(141, 176, 31)}`
  } else {
    body = `${line('M78 66C44 40 100 40 74 12M122 57C98 38 137 36 114 14', '#ffe7bd', 8)}
   ${line('M171 101Q227 81 221 133Q217 171 165 170', dark, 24)}
   ${line('M171 98Q224 81 218 133Q212 164 165 164', bright, 11)}
   <path d="M33 86H184L171 189Q168 217 110 217Q49 217 46 189Z" fill="${url('glass')}" stroke="${dark}" stroke-width="4"/>
   <ellipse cx="108" cy="86" rx="75" ry="23" fill="#69341d" stroke="${cream}" stroke-width="7"/>
   ${line('M142 84L173 31', ink, 17) + line('M140 83L171 30', '#bc632c', 10) + line('M139 82L170 29', '#ffb85b', 3)}
   ${each(4, (i) => `<rect x="${58 + 26 * i}" y="${i % 2 ? 69 : 53}" width="27" height="25" rx="7" fill="${cream}" stroke="#eac794" stroke-width="2" transform="rotate(${i % 2 ? -16 : 12} ${71 + 26 * i} 71)"/>`)}
   ${line('M41 119Q110 143 176 119M48 175Q109 197 169 175', cream, 4)}
   ${motif(2, 110, 156, 23, cream) + motif(2, 66, 149, 11, cream) + motif(2, 153, 149, 11, cream)}`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="100%" height="100%" role="img" aria-label="${types[kind]}${stamp ? ' · ' + stamp : ''}" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`
}

/**
 * 临时隐藏房间并打开烘焙台，返回小屋时恢复原有界面。
 * @param {Object} options 房间上下文。
 * @param {HTMLElement} options.root 已挂载的小屋根节点。
 * @param {Function} options.api 礼袋读取和制作请求。
 * @param {Function} [options.onTreats] 收到服务端库存后通知上层刷新。
 * @returns {Function} 退出 3D 房间时移除仍打开的烘焙台。
 */
export function openBakery({ root, api, onTreats }) {
  const parent = root.parentElement,
    scroll = parent.scrollTop
  const old = [...root.children].filter((o) => !o.hidden)
  const title = root.getAttribute('aria-labelledby')
  const draft = { gift: 0, color: 0, pattern: 0, mark: '' }
  const panel = document.createElement('section')
  panel.className = 'bake-panel'
  panel.innerHTML = `<div class="r-head">
   <button type="button" class="r-back bake-back">‹ ${tr('回小屋')}</button>
   <h2 id="bake-title">${tr('圣诞烘焙台')}</h2><span class="bake-qty">${tr('礼袋')}</span></div>
  <div class="bake-main">
   <div class="bake-table">
    <div class="bake-plate"><div class="bake-item"></div></div>
   </div>
   <div class="bake-recipe">
    <div class="bake-types" role="group" aria-label="${tr('选择点心')}">
     ${each(2, (i) => `<button type="button" data-bake="gift" data-i="${i}"><span aria-hidden="true">${treatArt({ gift: i })}</span>${types[i]}</button>`)}
    </div>
    <div class="bake-label">${tr('糖霜颜色')}<span class="bake-color"></span></div>
    <div class="bake-colors" role="group" aria-label="${tr('糖霜颜色')}">
     ${icing.map(([name, c], i) => `<button type="button" data-bake="color" data-i="${i}" aria-label="${name}"><span style="background:${c}"></span></button>`).join('')}
    </div>
    <div class="bake-label">${tr('糖霜花纹')}</div>
    <div class="bake-patterns" role="group" aria-label="${tr('糖霜花纹')}">
     ${patterns.map((name, i) => `<button type="button" data-bake="pattern" data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${motif(i, 12, 12, 10, 'currentColor')}</svg>${name}</button>`).join('')}
    </div>
    <label class="bake-mark">${tr('印上一个字')}<input autocomplete="off" maxlength="2" placeholder="${tr('汉字、字母或数字，可留空')}"></label>
    <button class="bake-pack" type="button" disabled>${tr('做好并放入礼袋')}</button>
    <div class="bake-info" role="status"></div>
    <button type="button" class="bake-retry" hidden>${tr('刷新礼袋')}</button>
   </div>
  </div>`
  for (const item of old) item.hidden = true
  root.appendChild(panel)
  root.setAttribute('aria-labelledby', 'bake-title')
  parent.scrollTop = 0

  const el = (s) => panel.querySelector(s)
  const mark = el('input'),
    back = el('.bake-back'),
    pack = el('.bake-pack')
  const status = el('.bake-info'),
    qty = el('.bake-qty'),
    retry = el('.bake-retry')
  const item = el('.bake-item')
  let count = null,
    saving = false,
    loading = false
  function leave() {
    if (saving) return
    panel.remove()
    root.setAttribute('aria-labelledby', title)
    for (const node of old) node.hidden = false
    parent.scrollTop = scroll
    root
      .querySelector('.r-walk:not([hidden]) .walk-interact, [data-do="bakery"]')
      ?.focus({ preventScroll: true })
  }
  function update(message = '') {
    const valid = validMark(mark.value.trim())
    const full = count >= 12
    mark.setAttribute('aria-invalid', String(!valid))
    pack.disabled = saving || loading || !valid || full || count === null
    pack.textContent = saving ? tr('正在装袋…') : full ? tr('礼袋已满') : tr('做好并放入礼袋')
    back.disabled = saving
    mark.readOnly = saving
    qty.textContent = tr('礼袋') + ' ' + (count ?? '…') + ' / 12'
    for (const button of panel.querySelectorAll('[data-bake]')) {
      const selected = draft[button.dataset.bake] === Number(button.dataset.i)
      button.setAttribute('aria-pressed', String(selected))
      button.disabled = saving
    }
    el('.bake-color').textContent = icing[draft.color][0]
    item.innerHTML = treatArt(draft)
    status.textContent = !valid
      ? tr('只印一个汉字、英文字母或数字。')
      : message ||
        (full ? tr('先回小镇送出一份礼物，就能继续做点心。') : tr('做好后，在小镇的礼袋里选一份送给朋友。'))
  }
  async function transfer(baking) {
    if (loading || saving || (baking && pack.disabled)) return
    if (baking) saving = true
    else loading = true
    retry.hidden = true
    update(baking ? tr('正在把点心放进礼袋…') : tr('正在查看礼袋…'))
    let response, error
    try {
      response = await api('/api/treats', baking ? 'POST' : 'GET', baking ? { ...draft } : undefined)
    } catch (e) {
      error = e.message || tr('无法读取礼袋，请稍后再试。')
    }
    saving = loading = false
    // 接口返回前玩家可能已离开小屋，旧请求不能修改新界面。
    if (panel.parentNode !== root || root.parentNode !== parent) return
    if (error || !Array.isArray(response?.treats)) {
      count = null
      retry.hidden = false
      update(error || tr('暂时无法读取礼袋。'))
      return
    }
    count = response.treats.length
    update(
      baking
        ? tr('{0}已放进礼袋。', types[draft.gift]) + (count >= 12 ? tr('礼袋满了，去送一份吧。') : '')
        : ''
    )
    if (baking) {
      item.classList.remove('bake-done')
      void item.offsetWidth
      item.classList.add('bake-done')
    }
    onTreats?.(response.treats)
  }
  panel.addEventListener('click', (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled || saving) return
    if (button === back) {
      leave()
      return
    }
    if (button === retry || button === pack) {
      transfer(button === pack)
      return
    }
    if (button.dataset.bake) {
      draft[button.dataset.bake] = Number(button.dataset.i)
      item.classList.remove('bake-done')
      update()
    }
  })
  function setMark() {
    const text = mark.value.trim()
    draft.mark = validMark(text) ? text : ''
    item.classList.remove('bake-done')
    update()
  }
  mark.addEventListener('input', (e) => {
    if (!e.isComposing) setMark()
  })
  mark.addEventListener('compositionend', setMark)
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') return
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      leave()
    }
    if (e.key === 'Enter' && e.target === mark && !pack.disabled) {
      e.preventDefault()
      transfer(true)
    }
  })
  back.focus({ preventScroll: true })
  transfer(false)
  return () => panel.remove()
}
