/** @file 小屋编辑、访客留言、图片处理及样板间预览。 */
import { tr } from './room-copy.js'

import { drawWall } from './lumi-wall.js'
import { makeOrnaments, palettes } from './lumi-objects.js'
import {
  rooms,
  themes,
  buildingOf,
  interiors,
  recommended,
  welcome,
  furnish,
  limit,
  footprint,
  wallItems,
} from './room-layout.js'
import { openBakery, treatArt } from './treats.js'
import { openStroll, canStroll, HANGER } from './stroll.js'

const gold = '#ffe793',
  ice = '#fff7e9'
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`
const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const line = (d, c, w) =>
  `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`

const seed = (i) => Math.abs(Math.sin(i * 14.78 + 7.3) * 1256) % 1
const items = makeOrnaments(),
  catalog = new Map(items.map((o) => [o.id, o]))
const variants = [catalog]
function ornament(p) {
  const tone = p.tone || 0
  variants[tone] ??= new Map(makeOrnaments(tone).map((o) => [o.id, o]))
  return variants[tone].get(p.id).art
}
function swatches(p) {
  if (!p || !catalog.has(p.id)) return ''
  const chosen = p.tone || 0
  const buttons = palettes
    .map(({ name, inks }, index) => {
      const sample =
        '<svg width="25" height="25" viewBox="0 0 24 24" aria-hidden="true">' +
        dot(12, 12, 11, inks[0]) +
        '<path fill="' +
        inks[4] +
        '" d="M12 12L12 1A11 11 0 0 1 21.53 17Z"/><path fill="' +
        inks[14] +
        '" d="M12 12L21.53 17A11 11 0 0 1 2.47 17Z"/></svg>'
      return btn(
        sample,
        'tone:' + index,
        '',
        'aria-pressed="' + (index === chosen) + '" aria-label="' + name + '" title="' + name + '"'
      )
    })
    .join('')
  return (
    `<div class="pigments" role="group" aria-label="${tr('摆件配色')}">` +
    buttons +
    '<span>' +
    palettes[chosen].name +
    '</span></div>'
  )
}
const special = { photo: tr('照片相框'), sticker: tr('图片贴纸'), card: tr('手写贺卡') }
const label = (id) => catalog.get(id)?.name || special[id]
const valid = (i, n) => Number.isInteger(i) && i >= 0 && i < n

const categories = [...new Set(items.map((item) => item.cat))]
const q = (s = '') =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const slice = (s, n) =>
  Array.from(typeof s === 'string' ? s : '')
    .slice(0, n)
    .join('')

const btn = (name, cmd, cls = '', extra = '') =>
  `<button type="button" class="${cls}" data-do="${cmd}" ${extra}>${name}</button>`

const icon = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`

function checkedPic(src) {
  return (
    typeof src === 'string' &&
    src.length <= 163870 &&
    /^data:image\/webp;base64,[a-zA-Z0-9+/]+={0,2}$/.test(src)
  )
}
function picture(p, empty) {
  const snow = `<path d="M6 5H136V94H6Z" fill="#36517a"/>${dot(103, 25, 12, '#fff0b6')}<path d="M5 80L45 32L65 51L82 38L138 84V95H5" fill="#8ea8c6"/><path d="M8 76L46 33L64 51L47 43L42 52L36 49Z" fill="#f2f1e5"/><path d="M6 76Q64 47 136 78V94H6Z" fill="#edf5ff"/>${seq(9, (i) => `<path d="M${14 + 14 * i} ${49 + Math.sin(i * 3.5) * 14}l-10 24h20Z" fill="#225447"/>`)}${seq(13, (i) => dot(12 + seed(i) * 117, 10 + seed(i + 50) * 42, 1.4, ice))}${rect(58, 62, 29, 20, '#93573e')}<path d="M51 62L72 46L95 62Z" fill="#af2e2c"/>${rect(63, 67, 6, 8, gold)}${rect(77, 67, 6, 8, gold)}`
  const inside = empty
    ? ''
    : checkedPic(p.src)
      ? `<image x="7" y="7" width="128" height="86" preserveAspectRatio="xMidYMid slice" href="${p.src}"/>`
      : snow
  return `<svg viewBox="0 0 142 100" aria-hidden="true">${inside}${line('M4 4H138V96H4Z', '#743719', 8)}${line('M4 4H138V96H4Z', '#f1b769', 4)}${line('M8 8H134V92H8Z', '#fff1c3', 3)}</svg>`
}
function pieceArt(p) {
  if (p.id === 'photo') return picture(p)
  if (p.id === 'card') {
    const a = Array.from(p.text || tr('圣诞快乐')),
      lines =
        !p.text && a.includes(' ')
          ? a.join('').split(' ')
          : Array.from({ length: Math.ceil(a.length / 9) }, (_, i) => a.slice(i * 9, i * 9 + 9).join(''))
    return `<svg viewBox="0 0 162 100" aria-hidden="true">${rect(2, 7, 158, 92, '#fff3d4', 5)}<rect x="6" y="11" width="150" height="84" rx="4" fill="none" stroke="#b34232" stroke-dasharray="5 4" stroke-width="2"/>${rect(62, 1, 38, 13, '#d7bc7f', 2)}${dot(81, 8, 5, '#ad302d')}<text text-anchor="middle" font-family="PingFang SC, sans-serif" fill="#692e24" font-weight="600" font-size="${lines.length === 1 && a.length <= 6 ? 20 : 14}">${lines.map((s, i) => `<tspan x="81" y="${58 + 17 * (i - (lines.length - 1) / 2)}">${q(s)}</tspan>`).join('')}</text></svg>`
  }
  if (p.id === 'sticker')
    return checkedPic(p.src)
      ? `<img alt="" draggable="false" style="width:100%;height:100%;object-fit:contain" src="${p.src}">`
      : `<svg viewBox="0 0 100 100">${rect(0, 0, 100, 100, '#ffe6bd', 8)}${line('M19 52L41 31L64 52M41 31V79M57 75H85M71 61V89', '#aa5531', 5)}</svg>`
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' + ornament(p) + '</svg>'
}
// 供 3D 小屋绘制的摆件。照片与插画分开传，相框只留边框。
function roomPiece(p) {
  const base = { ...p, hung: wallItems.has(p.id) }
  if (catalog.has(p.id) && p.id !== 'rug') return base
  if (!checkedPic(p.src)) return { ...base, art: pieceArt(p) }
  return p.id === 'photo'
    ? {
        ...base,
        art: picture(p, true),
        shot: { src: p.src, cover: true, box: [7 / 142, 0.07, 128 / 142, 0.86] },
      }
    : { ...base, shot: { src: p.src, cover: false, box: [0, 0, 1, 1] } }
}
function pos(p) {
  const { width, height } = footprint(p)
  return `left:${p.x}%;top:${p.y}%;width:${width}%;height:${height}%;transform:translate(-50%,-50%) rotate(${p.rot || 0}deg) scaleX(${p.flip ? -1 : 1})`
}
// 预览图独立封装为 SVG，避免多个缩略图与当前墙面共用渐变 ID。
const previewCache = new Map()
function preview(theme, furnished, building) {
  const key = building + ':' + theme + ':' + furnished
  if (!previewCache.has(key)) {
    const parts = furnished
      ? rooms[theme].objects
          .map((p) => {
            const { width } = footprint(p)
            return `<g transform="translate(${p.x * 7.6} ${p.y * 4.42}) rotate(${p.rot}) scale(${width * 0.076 * (p.flip ? -1 : 1)} ${width * 0.076}) translate(-50 -50)">${catalog.get(p.id).art}</g>`
          })
          .join('')
      : ''
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="258" height="150" viewBox="0 0 760 442">${drawWall(theme, building)}${parts}</svg>`
    if (previewCache.size >= rooms.length * 2) previewCache.delete(previewCache.keys().next().value)
    previewCache.set(
      key,
      '<img alt="" draggable="false" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">'
    )
  }
  return previewCache.get(key)
}

/**
 * 在浏览器内逐级降低图片尺寸和质量，退出时释放原文件的临时地址。
 * @param {File} file 用户选择的原图。
 * @returns {Promise<string>} 可保存的 WebP 数据地址。
 * @throws {Error} 文件不符合要求、无法解码或压缩后仍超限。
 */
async function webp(file) {
  if (
    !['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  ) {
    throw new Error(tr('请选择 12 MB 以内的 JPG、PNG、WebP、GIF 或 AVIF 图片。'))
  }
  const url = URL.createObjectURL(file)
  const img = new Image()
  try {
    img.src = url
    try {
      await img.decode()
    } catch {
      throw new Error(tr('无法识别这张图片，请更换图片。'))
    }
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(tr('无法处理图片，请换用其他浏览器。'))
    let fallback
    for (const size of [512, 400, 320, 224, 160]) {
      const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.89, 0.74, 0.58]) {
        let src = ''
        if (!fallback) {
          try {
            src = canvas.toDataURL('image/webp', quality)
          } catch {}
        }
        if (!src.startsWith('data:image/webp;base64,')) {
          try {
            fallback ??= (await import('./encode.js')).encode
            src = await fallback(ctx.getImageData(0, 0, canvas.width, canvas.height), quality)
          } catch {
            throw new Error(tr('照片压缩失败，请检查网络或换张图片。'))
          }
        }
        if (checkedPic(src) && src.length - 23 <= 65536) return src
      }
    }
    throw new Error(tr('这张图片过大，请换一张。'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * 挂载房间界面，根据房主身份开放编辑和访客操作。
 * @param {Object} options 当前房间与页面回调。
 * @param {HTMLElement} options.container 房间界面的挂载容器。
 * @param {Object} options.room 含镇号、房号和布置的房间快照。
 * @param {boolean} options.owned 是否拥有该房间。
 * @param {Function} options.api 同源接口请求函数。
 * @param {Function} options.close 退出时向小镇回传更新后的状态。
 * @param {Function} options.notify 展示操作提示。
 * @param {Function} [options.onTreats] 用户制作点心后更新礼袋。
 * @param {string} [options.id] 玩家的临时旅人标识，3D 小屋按它选择与街上相同的外套颜色。
 * @param {boolean} [options.flat] 是否先打开平面小屋，例如直接去烘焙台时。
 * @returns {void}
 */
export function openRoom({ container, room, owned, api, close, notify, onTreats, id = '0a', flat }) {
  const previous = document.activeElement
  const lit = room.lit ?? Array.isArray(room.objects)
  const building = buildingOf(room.room),
    suggested = recommended[building]
  const mode = owned ? 'edit' : 'visit'
  const root = document.createElement('section')
  root.className = 'lumi-room'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-labelledby', 'lumi-heading')
  root.innerHTML = `<div class="r-head">
   ${btn('‹ ' + tr('返回小镇'), 'back', 'r-back')}
   <h2 id="lumi-heading">${q(room.name)}</h2>
   ${owned ? btn(lit ? tr('保存布置') : tr('保存并点亮'), 'save', 'r-primary') : `<span class="r-guest">${tr('串门中')}</span>`}
 </div>
 <div class="r-cancel" hidden>${tr('放弃还没保存的布置？')}${btn(tr('继续布置'), 'stay') + btn(tr('放弃修改'), 'leave', 'r-remove')}</div>
 <div class="r-main">
   <div class="r-stage">
     <div class="interior"><div class="wall"></div><div class="furnish"></div></div>
     ${owned ? '<div class="tools"></div>' : ''}
   </div>
   <div class="r-aside">
    ${btn(`<span aria-hidden="true">${icon('M5 21V4.5L14 3v18M14 5h5v16M2.5 21h19M10.5 11.5v2')}</span><span><strong>${tr('走进 3D 房间')}</strong><small>${owned ? tr('用现在的布置走一走') : tr('在邻居家里走一走')}</small></span><b aria-hidden="true">›</b>`, 'walk', 'bake-entry walk-entry')}
    ${owned ? btn(`<span aria-hidden="true">${treatArt({ gift: 0 })}</span><span><strong>${tr('圣诞烘焙台')}</strong><small>${lit ? tr('做一份点心，送给邻居') : tr('先保存并点亮小屋，再回来做点心')}</small></span><b aria-hidden="true">›</b>`, 'bakery', 'bake-entry') : ''}
    ${owned ? btn(`<span aria-hidden="true">${HANGER}</span><span><strong>${tr('衣柜')}</strong><small>${tr('换外套、围巾和帽子')}</small></span><b aria-hidden="true">›</b>`, 'dress', 'bake-entry walk-entry') : ''}
    ${owned ? '<div class="tray"></div><input type="file" hidden accept="image/jpeg,image/png,image/webp,image/avif,image/gif">' : ''}
    <div class="r-board">
      <h3>${tr('窗边留言')}</h3>
      <div class="r-notes" aria-live="polite"></div>
      ${owned ? '' : `<label class="note"><input class="reply" maxlength="42" aria-label="${tr('给邻居留言')}" placeholder="${tr('给邻居留句话，最多 42 字')}">` + btn(tr('贴上'), 'reply', 'r-primary') + `</label><small>${tr('房主和来访的邻居都可以看到留言。')}</small>`}
    </div>
   </div>
 </div>`
  container.replaceChildren(root)
  container.scrollTop = 0
  const el = (s) => root.querySelector(s)
  const wall = el('.wall'),
    layers = el('.furnish'),
    tray = el('.tray'),
    chooser = el('input[type=file]')
  const initial =
    !lit && !room.objects?.length
      ? welcome(valid(room.town, 3) ? room.town : 0, valid(room.room, 24) ? room.room : 0)
      : null
  const objects =
    initial?.objects ||
    (Array.isArray(room.objects) ? room.objects : [])
      .slice(0, 35)
      .filter(
        (p) =>
          p && [p.w, p.x, p.y].every(Number.isFinite) && (catalog.has(p.id) || Object.hasOwn(special, p.id))
      )
      .map((p) =>
        limit({
          id: p.id,
          x: p.x,
          y: p.y,
          w: p.w,
          text: slice(p.text, 36),
          rot: Number.isInteger(p.rot) && Math.abs(p.rot) <= 180 ? p.rot : 0,
          flip: p.flip === true,
          tone: valid(p.tone, palettes.length) ? p.tone : 0,
          ...(['photo', 'sticker'].includes(p.id) && checkedPic(p.src) ? { src: p.src } : {}),
        })
      )
  if (!owned) {
    const cards = objects.filter((p) => p.id === 'card' && p.text.trim())
    if (cards.length)
      el('.r-board').insertAdjacentHTML(
        'beforebegin',
        `<div class="r-reading" aria-label="${tr('屋主的贺卡')}">` +
          cards.map((p) => '<p>' + q(p.text) + '</p>').join('') +
          '</div>'
      )
  }
  const data = { objects, theme: initial?.theme ?? (valid(room.theme, themes.length) ? room.theme : 0) }
  let selected = -1,
    pane = initial ? 'suite' : 'items',
    cat = 0,
    drag = null,
    photoTask = null,
    busy = false,
    dirty = false
  const undo = []
  let endWalk = null,
    endDress = null
  const tell = (msg) => notify(msg)
  const photoCount = () => data.objects.filter((p) => !!p.src).length
  function snapshot() {
    undo.push({ theme: data.theme, objects: data.objects.map((p) => ({ ...p })), dirty, selected })
    if (undo.length > 20) undo.shift()
    dirty = true
  }
  function exit(state) {
    if (root.parentNode !== container) return
    endDress?.()
    endWalk?.()
    container.replaceChildren()
    close(state)
    previous?.focus?.({ preventScroll: true })
  }
  function askLeave() {
    if (!owned || !dirty) return exit()
    endWalk?.()
    el('.r-cancel').hidden = false
    el('[data-do=stay]').focus()
  }
  // 未保存的布置也能走进去看，离开 3D 房间后继续编辑。
  function stroll() {
    let stopBaking
    endWalk = openStroll({
      root,
      title: q(room.name),
      owned,
      pieces: data.objects.map(roomPiece),
      bake:
        owned && lit
          ? () => {
              stopBaking = openBakery({ root, api, onTreats })
            }
          : null,
      theme: data.theme,
      building,
      id,
      notify,
      onLeave() {
        // 渲染中断时一起收起子面板。
        stopBaking?.()
        endDress?.()
        endWalk = null
        el('[data-do="walk"]').focus({ preventScroll: true })
      },
    })
  }
  // 衣柜按需加载，平面小屋和 3D 房间都能打开。加载时离开当前界面就不再弹出。
  async function dress() {
    if (endDress) return
    const onLeave = () => (endDress = null)
    let open = true
    endDress = () => {
      open = false
      onLeave()
    }
    try {
      const { openWardrobe } = await import('./wardrobe.js')
      if (open) endDress = openWardrobe({ root, id, onLeave })
    } catch {
      if (!open) return
      onLeave()
      tell(tr('衣柜没能打开，请检查网络后再试一次。'))
    }
  }
  function notes(rows = []) {
    el('.r-notes').innerHTML = rows.length
      ? rows
          .map(
            (text, i) =>
              '<div class="r-note"><span>' +
              q(text) +
              '</span>' +
              (owned
                ? btn(
                    tr('移除'),
                    'del:' + i,
                    'r-remove',
                    'aria-label="' + tr('移除第 {0} 条留言', i + 1) + '"'
                  )
                : '') +
              '</div>'
          )
          .join('')
      : `<small>${tr('窗台上还没有留言。')}</small>`
  }
  async function pending(fn) {
    busy = true
    root.setAttribute('aria-busy', 'true')
    try {
      await fn()
    } catch (e) {
      tell(e.message || tr('操作失败，请稍后再试。'))
    } finally {
      busy = false
      root.removeAttribute('aria-busy')
    }
  }
  function place(objects = data.objects) {
    layers.innerHTML = objects
      .map((p, i) => {
        const a = pieceArt(p)
        return mode === 'edit'
          ? `<button class="piece" type="button" data-slot="${i}" aria-label="${label(p.id)}" aria-pressed="${i === selected}" style="${pos(p)}">${a}</button>`
          : `<div class="piece" role="img" aria-label="${q(p.id === 'card' ? p.text || tr('圣诞快乐') : label(p.id))}" style="cursor:default;${pos(p)}">${a}</div>`
      })
      .join('')
  }

  function tools() {
    const p = data.objects[selected]
    const photo = p && ['photo', 'sticker'].includes(p.id)
    const choice = data.objects
      .map(
        (item, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === selected ? 'selected' : '') +
          '>' +
          (i + 1) +
          ' · ' +
          label(item.id) +
          '</option>'
      )
      .reverse()
      .join('')
    const controls =
      btn(tr('缩小'), 'shrink') +
      btn(tr('放大'), 'grow') +
      btn(tr('左旋'), 'rotate:-15', '', `aria-label="${tr('左旋 15 度')}"`) +
      btn(tr('右旋'), 'rotate:15', '', `aria-label="${tr('右旋 15 度')}"`) +
      btn(tr('翻转'), 'flip', '', 'aria-pressed="' + !!p?.flip + '"') +
      btn(tr('复制'), 'duplicate') +
      btn(tr('后移'), 'lower', '', selected <= 0 ? 'disabled' : '') +
      btn(tr('前移'), 'raise', '', selected === data.objects.length - 1 ? 'disabled' : '') +
      btn(tr('置顶'), 'front', '', selected === data.objects.length - 1 ? 'disabled' : '') +
      btn(tr('移除'), 'remove')
    const card =
      p?.id === 'card'
        ? `<label class="note">${tr('卡片留言')}<input maxlength="36" class="wish" value="${q(p.text)}" placeholder="${tr('写一句祝福，最多 36 字')}"></label>`
        : ''
    el('.tools').innerHTML =
      `<div class="r-toolhead"><select aria-label="${tr('选择图层，最上方是前景')}" class="r-layers"><option value="-1">${tr('图层')} · ` +
      data.objects.length +
      '/35</option>' +
      choice +
      '</select>' +
      (p
        ? '<span class="r-angle">' + (p.rot || 0) + '°</span>'
        : `<span class="assist">${tr('选中后拖动或按方向键')}</span>`) +
      (photo ? btn(tr('换图'), 'changePhoto') : '') +
      btn(tr('撤销'), 'undo', '', undo.length ? '' : 'disabled') +
      '</div>' +
      (p ? '<div class="r-actions">' + controls + '</div>' : '') +
      swatches(p) +
      card
  }
  let trayVersion = ''
  function decorate() {
    tools()
    const version = [pane, cat, pane === 'walls' ? data.theme : '', photoCount()].join(':')
    if (trayVersion === version) return
    trayVersion = version
    const tabs = [
      ['items', tr('小物件')],
      ['suite', tr('整屋搭配')],
      ['walls', tr('房间主题')],
    ]
    const nav =
      '<div class="r-panels">' +
      tabs
        .map(([key, title]) => btn(title, 'pane:' + key, '', 'aria-pressed="' + (pane === key) + '"'))
        .join('') +
      '</div>'
    let grid
    if (pane === 'items') {
      grid =
        '<div class="cats">' +
        categories.map((c, i) => btn(c, 'cat:' + i, '', 'aria-pressed="' + (i === cat) + '"')).join('') +
        '</div>' +
        '<div class="shelf">' +
        items
          .filter((o) => o.cat === categories[cat])
          .map((o) =>
            btn('<svg viewBox="0 0 100 100" aria-hidden="true">' + o.art + '</svg>' + o.name, 'add:' + o.id)
          )
          .join('') +
        '</div>'
    } else if (pane === 'suite') {
      grid =
        '<small>' +
        tr(
          '{0}推荐「{1}」。更换搭配会保留照片、贺卡和改过的摆件，可撤销。',
          interiors[building],
          rooms[suggested].name
        ) +
        '</small>' +
        '<div class="picks">' +
        rooms
          .map((r, i) =>
            btn(preview(i, true, building) + (suggested === i ? tr('推荐 · ') : '') + r.name, 'suite:' + i)
          )
          .join('') +
        '</div>'
    } else {
      grid =
        '<small>' +
        tr('切换{0}的色调和光景，保留所有摆件。', interiors[building]) +
        '</small><div class="picks">' +
        themes
          .map((n, i) =>
            btn(
              preview(i, false, building) + n,
              'theme:' + i,
              '',
              'aria-pressed="' + (i === data.theme) + '"'
            )
          )
          .join('') +
        '</div>'
    }
    tray.innerHTML =
      nav +
      grid +
      '<div class="uploads">' +
      btn(icon('M3 3h18v18H3zM3 17l7-7 11 11M14 14l3-3 4 4M15 7h1') + tr('照片入框'), 'photo') +
      btn(
        icon('M5 3h14q2 0 2 2v9l-7 7H5q-2 0-2-2V5q0-2 2-2M14 21v-7h7M7 9h6M10 6v6') + tr('图片贴纸'),
        'sticker'
      ) +
      btn(icon('M3 5h18v14H3ZM3 6l9 7 9-7') + tr('留言卡'), 'add:card') +
      '</div>' +
      '<small>' +
      tr('图片仅在保存时上传（{0}/3）。保存后，邻居能看到装饰、照片和贺卡。', photoCount()) +
      '</small>'
  }

  let lastTheme = -1
  function redraw() {
    if (lastTheme !== data.theme) {
      wall.innerHTML = `<svg role="img" aria-label="${interiors[building]} · ${themes[data.theme]}" viewBox="0 0 760 442">${drawWall(data.theme, building)}</svg>`
      lastTheme = data.theme
    }
    place()
    if (owned) decorate()
  }
  function pick(index) {
    selected = index
    layers.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', index === i))
    tools()
  }
  function appendItem(id, pic) {
    if (data.objects.length >= 35) {
      tell(tr('小屋里已有 35 件装饰，先收起一件吧。'))
      return
    }
    snapshot()
    const k = data.objects.length
    const p = limit({
      id,
      w: catalog.get(id)?.w || (id === 'card' ? 34 : 24),
      x: 45 + (k % 4) * 4,
      y: wallItems.has(id) ? 31 + (k % 3) * 5 : 66 + (k % 3) * 5,
      text: '',
      src: pic,
      rot: 0,
      flip: false,
      custom: true,
    })
    data.objects.push(p)
    selected = data.objects.length - 1
    place()
    decorate()
    if (id === 'card') el('.wish')?.focus()
  }

  const endpoint = '/api/room/' + room.town + '/' + room.room + '/notes'
  function command(cmd) {
    if (busy || drag) return
    const [action, s] = cmd.split(':'),
      i = Number(s),
      p = data.objects[selected]
    // 导入衣柜时仍可操作小屋。新命令优先，迟到的资源不能覆盖烘焙台或离开确认框。
    if (action !== 'dress') endDress?.()
    if (action === 'back') return askLeave()
    if (action === 'stay') {
      el('.r-cancel').hidden = true
      el('.r-back').focus({ preventScroll: true })
      return
    }
    if (action === 'leave') return exit()
    el('.r-cancel').hidden = true
    if (action === 'walk') {
      if (!endWalk) return stroll()
      endWalk()
      // 串门时「看留言」应直接露出留言栏，不主动弹出手机键盘。
      if (!owned) el('.r-board').scrollIntoView({ block: 'nearest' })
      return
    }
    if (action === 'reply' && !owned) {
      const input = el('.reply'),
        text = slice(input.value.trim(), 42)
      if (!text) {
        input.focus()
        tell(tr('先写下一句祝福吧。'))
        return
      }
      return pending(async () => {
        const result = await api(endpoint, 'POST', { text })
        notes(result.notes)
        if (input.value.trim() === text) input.value = ''
      })
    }
    if (!owned) return
    if (action === 'dress') return void dress()
    if (action === 'bakery') {
      if (!lit) {
        el('[data-do=save]').focus({ preventScroll: true })
        tell(tr('点「保存并点亮」，再回小屋就能做点心。'))
        return
      }
      openBakery({ root, api, onTreats })
      return
    }
    if (action === 'del')
      return pending(async () => {
        const result = await api(endpoint + '/' + i, 'DELETE')
        notes(result.notes)
      })
    if (action === 'save') {
      return pending(async () => {
        const objects = data.objects.map(({ id, x, y, w, text, src, rot, flip, tone }) => ({
          id,
          x: +x.toFixed(3),
          y: +y.toFixed(3),
          w,
          text,
          ...(src ? { src } : {}),
          ...(rot ? { rot } : {}),
          ...(flip ? { flip: true } : {}),
          ...(tone ? { tone } : {}),
        }))
        const state = await api('/api/room', 'PUT', { theme: data.theme, objects, lit: true })
        exit(state)
      })
    }
    if (action === 'pane') {
      pane = s
      decorate()
      return
    }
    if (action === 'cat') {
      cat = i
      decorate()
      return
    }
    if (action === 'add') {
      appendItem(s)
      return
    }
    if (['photo', 'sticker', 'changePhoto'].includes(action)) {
      const target =
        action === 'changePhoto'
          ? p
          : action === 'photo'
            ? data.objects.find((x) => x.id === 'photo' && !x.src)
            : null
      if (!target?.src && photoCount() >= 3) {
        tell(tr('每间房最多放 3 张图片。点选一张已有的图片就能换图。'))
        return
      }
      if (!target && data.objects.length >= 35) {
        tell(tr('小屋里已有 35 件装饰，先收起一件吧。'))
        return
      }
      photoTask = { id: target?.id || action, target }
      chooser.value = ''
      chooser.click()
      return
    }
    if (action === 'undo') {
      if (!undo.length) return
      const last = undo.pop()
      dirty = last.dirty
      data.theme = last.theme
      data.objects = last.objects
      selected = last.selected
    } else if (action === 'theme') {
      if (i === data.theme) return
      snapshot()
      data.theme = i
    } else if (action === 'suite') {
      const template = rooms[i],
        next = furnish(template, data.objects)
      if (!next) {
        tell(tr('保留原有摆件后会超过 35 件。请先移除几件，或单独更换背景。'))
        return
      }
      snapshot()
      data.theme = template.theme
      data.objects = next
      selected = -1
    } else if (action === 'tone' && p && catalog.has(p.id)) {
      if (!valid(i, palettes.length) || i === (p.tone || 0)) return
      snapshot()
      p.tone = i
      p.custom = true
    } else if (action === 'duplicate' && p) {
      if (data.objects.length >= 35) {
        tell(tr('小屋里已有 35 件装饰，先收起一件吧。'))
        return
      }
      if (p.src && photoCount() >= 3) {
        tell(tr('每间房最多放 3 张图片，包括复制的图片。'))
        return
      }
      snapshot()
      const offset = p.w * 0.3
      data.objects.push(
        limit({ ...p, x: p.x + (p.x < 50 ? offset : -offset), y: p.y + (p.y < 50 ? 5 : -5), custom: true })
      )
      selected = data.objects.length - 1
    } else if (p) {
      if (!['grow', 'shrink', 'remove', 'rotate', 'flip', 'front', 'lower', 'raise'].includes(action)) return
      snapshot()
      p.custom = true
      if (action === 'grow' || action === 'shrink')
        limit(Object.assign(p, { w: p.w + (action === 'grow' ? 3 : -3) }))
      if (action === 'rotate') {
        p.rot = (((p.rot || 0) + i + 540) % 360) - 180
        limit(p)
      }
      if (action === 'flip') p.flip = !p.flip
      if (action === 'remove') {
        data.objects.splice(selected, 1)
        selected = -1
      }
      if (['lower', 'raise', 'front'].includes(action)) {
        const next = action === 'front' ? data.objects.length - 1 : selected + (action === 'lower' ? -1 : 1)
        data.objects.splice(selected, 1)
        selected = Math.max(0, Math.min(next, data.objects.length))
        data.objects.splice(selected, 0, p)
      }
    } else return
    redraw()
  }
  el('.tools')?.addEventListener('change', (e) => {
    if (!e.target.matches('.r-layers') || busy || drag) return
    pick(Number(e.target.value))
    el('.r-layers').focus({ preventScroll: true })
  })
  chooser?.addEventListener('change', () => {
    const f = chooser.files[0],
      task = photoTask
    if (busy || !task || !f) return
    pending(async () => {
      const src = await webp(f)
      if (task.target) {
        if (!data.objects.includes(task.target)) return
        snapshot()
        task.target.src = src
        selected = data.objects.indexOf(task.target)
        place()
        decorate()
      } else appendItem(task.id, src)
    })
  })
  function onMove(e) {
    if (!drag || drag.pid !== e.pointerId) return
    const { p, b, x, y, sx, sy, w, h } = drag
    const dx = e.clientX - sx,
      dy = e.clientY - sy
    if (!drag.moved && Math.hypot(dx, dy) < 3) return
    if (!drag.moved) {
      snapshot()
      drag.moved = true
      p.custom = true
    }
    p.x = x + (dx * 100) / w
    p.y = y + (dy * 100) / h
    limit(p)
    b.style.cssText = pos(p)
  }
  layers.addEventListener('pointerdown', (e) => {
    if (busy || mode !== 'edit' || e.button !== 0 || drag) return
    const b = e.target.closest('button[data-slot]')
    // 手指按下时还无法区分点选与滚动，等浏览器确认 click 再改变选中项和工具栏高度。
    if (!b || (e.pointerType === 'touch' && b.getAttribute('aria-pressed') !== 'true')) return
    const i = Number(b.dataset.slot),
      p = data.objects[i]
    const box = layers.getBoundingClientRect()
    drag = {
      p,
      b,
      x: p.x,
      y: p.y,
      sx: e.clientX,
      sy: e.clientY,
      pid: e.pointerId,
      w: box.width,
      h: box.height,
      moved: false,
    }
    b.setPointerCapture(e.pointerId)
    pick(i)
  })
  layers.addEventListener('pointermove', onMove)
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    layers.addEventListener(type, (e) => {
      if (!drag || e.pointerId !== drag.pid) return
      if (drag.moved) {
        tools()
      }
      drag = null
    })
  layers.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-slot]'),
      v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (busy || !b || mode !== 'edit' || !v) return
    e.preventDefault()
    pick(+b.dataset.slot)
    const p = data.objects[selected]
    if (!e.repeat) snapshot()
    p.custom = true
    p.x += v[0]
    p.y += v[1]
    limit(p)
    b.style.cssText = pos(p)
    el('[data-do="undo"]').disabled = false
  })

  root.addEventListener('click', (e) => {
    if (busy) return
    const node = e.target.closest('[data-do]')
    if (node) {
      const key = node.dataset.do
      command(key)
      if (e.detail === 0 && root.isConnected && !node.isConnected && !el('.wish:focus')) {
        const next = el('[data-do="' + key + '"]') || el('.tray button') || el('.r-back')
        ;(next.disabled ? el('.r-back') : next).focus({ preventScroll: true })
      }
    } else if (owned) {
      const piece = e.target.closest('[data-slot]')
      if (piece && selected !== Number(piece.dataset.slot)) pick(Number(piece.dataset.slot))
      else if (e.target === layers && selected !== -1) pick(-1)
    }
  })
  root.addEventListener('focusin', (e) => {
    if (e.target.matches('.wish')) e.target.dataset.fresh = 'yes'
  })
  root.addEventListener('input', (e) => {
    if (!e.target.matches('.wish') || !owned) return
    const p = data.objects[selected]
    if (!p || p.id !== 'card') return
    if (e.target.dataset.fresh) {
      snapshot()
      delete e.target.dataset.fresh
    }
    p.text = slice(e.target.value, 36)
    layers.children[selected].innerHTML = pieceArt(p)
    el('[data-do="undo"]').disabled = false
  })
  root.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      command(el('.r-cancel').hidden ? 'back' : 'stay')
    } else if (e.key === 'Tab') {
      const nodes = [
        ...root.querySelectorAll(
          'button:not(:disabled),input:not([type=file]):not(:disabled),select:not(:disabled),canvas[tabindex="0"]'
        ),
      ].filter((n) => !n.closest('[hidden],[inert]'))
      const edge = e.shiftKey ? nodes[0] : nodes.at(-1)
      if (e.target === edge) {
        e.preventDefault()
        ;(e.shiftKey ? nodes.at(-1) : nodes[0]).focus()
      }
    } else if (endWalk || endDress) {
      // 资源加载期间，尚未绑定子面板的快捷键，避免撤销或删除背后的布置。
      return
    } else if (e.target.matches('.reply') && e.key === 'Enter') command('reply')
    else if (owned && !e.target.matches('input')) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        command('undo')
        el('.r-back').focus({ preventScroll: true })
      }
      if (['Delete', 'Backspace'].includes(e.key) && e.target.matches('[data-slot]')) {
        e.preventDefault()
        pick(Number(e.target.dataset.slot))
        command('remove')
        el('[data-do=undo]').focus({ preventScroll: true })
      }
    }
  })
  notes(room.notes || [])
  redraw()
  el('.r-back').focus({ preventScroll: true })
  // 首次入住要先布置和点灯，因此从平面小屋开始。
  if (lit && !flat && canStroll()) stroll()
}

/**
 * 为挑选住宅生成样板间缩略图，仅使用默认陈设，避免读取住户照片和留言。
 * @param {number} building 楼栋编号 0 至 5。
 * @returns {string} 可嵌入卡片的图片标签。
 */
export function sampleRoom(building) {
  return preview(recommended[building], true, building)
}
