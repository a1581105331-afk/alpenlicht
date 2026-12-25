/** @file 地图面板的目的地筛选、路线预览和实时旅人标记。 */

import { paintAtlas, project, unproject, W, H } from './atlas-art.js'
import { destinations, travelers, measure } from './atlas-points.js'
import { panAndZoom } from './atlas-controls.js'
import './atlas.css'

const icons = {
  gondola: 'M2 8 22 2M12 5v5M6 10h12l3 6v4l-2 2H5l-2-2v-4zM3 17h18M12 10v7',
  tower: 'M6 22V9h12v13M12 2l7 7H5L12 2M12 12a3 3 0 1 0 .01 0M12 13v2h1M10 22v-2h4v2',
  cup: 'M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V9m13 1h2a3 3 0 0 1 0 6h-2M8 6Q6 4 8 2m5 4q-2-2 0-4',
  lamp: 'M6 6h12l2 6-2 6H6l-2-6 2-6M9 6V3h6v3M9 10v4m6-4v4m-3 4v4',
  ice: 'M2 20h17l3-3M6 20v-4m10 4v-4M4 16V3h7l1 8 8 3v2H4m4-9h3m-3 4h4',
  bread: 'M3 15a9 9 0 1 1 18 0q1 4-4 4H7q-5 0-4-4m3-7 2 4m3-6 2 4m3-3 2 4',
  fir: 'M12 2 6 10h3l-5 8h16l-5-8h3L12 2m0 16v4',
  skis: 'M4 3L20 21M20 3L4 21M3 6L6 3M18 3L21 6M6 19Q4 22 2 19M18 19Q20 22 22 19',
  train: 'M5 17V6q0-3 3-3h8q3 0 3 3v11H5m0-6h14M9 17l-4 5m10-5 4 5M8 14h1m6 0h1M12 4v7',
  flag: 'M6 22V3c5 3 7-3 13 0v10c-6-3-8 3-13 0',
  mount: 'M2 19 10 5l4 7 3-5 6 12H2m5-8 3 2 2-3',
  home: 'M2 11 12 3l10 8M5 10v11h14V10M10 21v-6h4v6',
  snow: 'M12 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8m-4-1c-7 12 1 12 4 12s11 0 4-12m-10 5-4-3m16 3 4-3M7 6h10M12 14v.5m0 3v.5',
  person: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9M4 21a8 7 0 0 1 16 0',
  pin: 'M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0m-7-2.5a2.5 2.5 0 1 0 .01 0',
  aim: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v5m0 10v5M2 12h5m10 0h5m-10 0v.1',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  next: 'M4 12h16m-7-7 7 7-7 7',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  view: 'M2 12Q12-3 22 12 12 27 2 12zm10-3a3 3 0 1 0 .01 0',
}
const icon = (id) =>
  '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none" aria-hidden="true"><path d="' +
  icons[id] +
  '"/></svg>'
const tag = (at) => 'left:' + (at[0] * 100) / W + '%;top:' + (at[1] * 100) / H + '%'
const fraction = ([x, y]) => [x / W, y / H]
const clean = (a) => a.map((n) => +n.toFixed(2))
const tabs = ['游览', '小屋', '雪人', '旅人']
const landmarkPins = [
  [500, 393],
  [536, 457],
  [207, 353],
  [790, 571],
  [500, 757],
  [500, 194],
  [574, 95],
  [798, 362],
]

/**
 * 创建地图面板，按当前位置预览路线，并尽量保留选中项和键盘焦点。
 *
 * @param {Object} options 来自当前小镇页面的地图参数。
 * @param {Object} options.engine 提供街道布局、寻路和旅人位置的漫游控制器。
 * @param {number} options.t 小镇索引，0 至 2。
 * @param {string[]} options.profile 当前小镇的显示名称和地区信息。
 * @param {string[]} options.houses 按楼号排列的住宅名。
 * @param {Function} options.state 读取最新的入住和点灯状态。
 * @param {Function} options.popup 填充并显示对话框。
 * @param {HTMLDialogElement} options.panel 承载地图的对话框。
 * @param {function():boolean} options.connected 查询是否已连接同镇实时服务。
 * @returns {function():void} 接收状态变化后调用的刷新函数，面板关闭或被替换后停止更新。
 */
export function openAtlas({ engine, t, profile, houses, state, popup, panel, connected }) {
  const { from, heading, route, shops, meetSpot } = engine.streetPlan()
  const player = project(from)
  const zooms = [
    ['center', '定位自己', 'aim'],
    ['in', '放大', 'plus'],
    ['out', '缩小', 'minus'],
    ['fit', '全图', 'fit'],
  ]
  const local = state().me?.home === t
  popup(
    '小镇地图',
    `<div class="atlas">
  <div class="a-window" tabindex="0" aria-label="小镇导览图，点地标或雪路选目的地，放大后可拖动">
   <div class="a-sheet">
    <canvas role="img" aria-label="${profile[0]}的雪山、街巷、商铺和木屋"></canvas>
    <svg class="a-path" viewBox="0 0 1000 840" aria-hidden="true"></svg>
    <div class="a-labels"></div><div class="a-people"></div>
    <div class="a-you" style="${tag(player)}" aria-label="我的位置"><i style="transform:rotate(${-heading}rad)"></i></div>
   </div>
   <div class="a-town"><small>${profile[1]}</small><strong>${profile[0]}</strong></div>
   <div class="a-compass" aria-hidden="true">N<svg width="32" height="39" viewBox="0 0 32 39"><path d="M16 1 29 35 16 26 3 35Z" fill="#ffefd2" stroke="#27394d" stroke-width="1.6"/><path d="M16 3v22L5 32Z" fill="#be382e"/></svg></div>
   <div class="a-zooms">${zooms.map(([key, name, g]) => `<button type="button" data-zoom="${key}" aria-label="${name}" title="${name}">${icon(g)}</button>`).join('')}</div>
   <div class="a-key"><i></i>我在这里<span></span>步行路线</div>
  </div>
  <div class="a-aside">
    <div class="a-live"></div>
    <div class="a-tabs" role="group" aria-label="显示地图图层">${tabs.map((label, i) => `<button data-layer="${i}">${label}</button>`).join('')}</div>
    <div class="a-index"></div>
    <div class="a-card" aria-live="polite"></div>
    <div class="a-links"><button data-go="view">${icon('view')}观景台</button><button data-go="summit">${icon('gondola')}缆车</button><button data-go="ski">${icon('mount')}滑雪</button><button data-go="home">${icon('home')}${state().me ? (local ? '我的小屋' : '回家') : '入住'}</button></div>
  </div>
 </div>`
  )
  const root = panel.querySelector('.atlas'),
    q = (s) => root.querySelector(s)
  const canvas = q('canvas'),
    ctx = canvas.getContext('2d')
  const scale = (window.innerWidth || 1000) < 650 ? 1.35 : 1.7
  canvas.width = W * scale
  canvas.height = H * scale
  ctx.scale(scale, scale)
  let group = 0,
    selected = 'plaza',
    groups,
    custom,
    lights = '',
    others = '',
    friendIds = '',
    drawn = false,
    stale = false
  const list = q('.a-index'),
    card = q('.a-card'),
    people = q('.a-people')
  const rows = () => groups.flat()
  const lookup = (id) => (id === custom?.id ? custom : rows().find((p) => p.id === id))
  const center = panAndZoom(q('.a-window'), q('.a-sheet'), fraction(player), pickStreet)
  function pickStreet([u, v]) {
    const point = [u * W, v * H]
    const homes = groups[1].find((p) => {
      const [x, y] = project(p.pin)
      return Math.abs(x - point[0]) < 37 && point[1] > y - 48 && point[1] < y + 22
    })
    if (homes) {
      choose(homes.id)
      return
    }
    const landmark = landmarkPins.findIndex(
      ([x, y], i) => Math.hypot(x - point[0], y - point[1]) < (i === 4 ? 45 : 30)
    )
    if (landmark >= 0) {
      choose(groups[0][landmark].id)
      return
    }
    const at = clean(unproject(point))
    if (!route(at).length) {
      const notice = q('.a-key')
      notice.textContent = '这里走不到，试试旁边的雪路'
      clearTimeout(notice.timer)
      notice.timer = setTimeout(() => {
        notice.innerHTML = '<i></i>我在这里<span></span>步行路线'
      }, 2350)
      return
    }
    custom = { id: 'point', name: '自选落点', at, note: '沿雪路走到标记处', icon: 'pin' }
    choose('point')
  }
  function choose(id, focus = false) {
    const target = lookup(id)
    if (!target) return
    const i = groups.findIndex((row) => row.includes(target))
    if (i >= 0 && i !== group) {
      group = i
      list.scrollTop = 0
      list.scrollLeft = 0
    }
    selected = id
    showLayer()
    if (focus) center(fraction(project(target.pin || target.at)))
  }
  function pathFor(p) {
    const planned = route(p.at)
    const length = measure(from, planned)
    const points = [from, ...planned].map((a) => clean(project(a)))
    const last = points.at(-1)
    q('.a-path').innerHTML = planned.length
      ? `<polyline points="${points.join(' ')}" stroke="#fffcea" stroke-width="9"/><polyline points="${points.join(' ')}" stroke="#c24831" stroke-width="5.5" stroke-dasharray="8 10"/><circle cx="${last[0]}" cy="${last[1]}" r="8" fill="#bb3f2c" stroke="#fffcef" stroke-width="3"/>`
      : ''
    return planned.length
      ? length < 1
        ? '就在附近'
        : Math.round(length) + ' 米 · 约 ' + Math.ceil(length / 5.35) + ' 秒'
      : '暂时无法抵达'
  }
  function updateCard(p) {
    if (!p) {
      q('.a-path').replaceChildren()
      card.innerHTML =
        '<div><strong>相约雪夜</strong><small>旅人走上街道后会出现在这里</small></div><button data-go="bag">我的礼袋</button>'
      return
    }
    const detail = pathFor(p)
    const action = p.id === 'point' ? 'data-hike="true"' : 'data-go="' + (p.cmd || p.id) + '"'
    if (
      card.dataset.place !== p.id ||
      card.dataset.verb !== (p.verb || '') ||
      !card.querySelector('small[data-meters]')
    ) {
      card.innerHTML = `<div><strong>${p.name}</strong><small data-meters></small></div><button ${action}>${p.verb || '出发'} ${icon('next')}</button>`
      card.dataset.place = p.id
      card.dataset.verb = p.verb || ''
    }
    q('[data-meters]').textContent = detail
  }
  function drawLabels() {
    const litHome = groups[1].find((p) => p.own)
    q('.a-labels').innerHTML =
      group === 3
        ? ''
        : groups[group]
            .map((p, i) => {
              const [x, y] = project(p.pin || p.at)
              const point = p.label || (group === 1 ? [x, y + 24] : [x, y - 40])
              const label = group === 1 || group === 2 ? '<em>' + (i + 1) + '</em>' : icon(p.icon)
              return `<button class="a-label ${group ? 'a-short' : ''}" data-place="${p.id}" style="${tag(point)}" aria-pressed="${selected === p.id}">${label}<span>${p.name}</span></button>`
            })
            .join('')
    if (litHome) {
      const [x, y] = project(litHome.pin)
      q('.a-labels').insertAdjacentHTML(
        'beforeend',
        `<button class="a-mine" aria-label="在地图上找我的小屋" title="我的小屋" data-place="${litHome.id}" style="${tag([x - 18, y - 41])}">${icon('home')}</button>`
      )
    }
  }
  function drawPeople() {
    const active = new Set()
    for (const p of groups[3]) {
      const id = p.id
      active.add(id)
      let b = people.querySelector('[data-place="' + id + '"]')
      if (!b) {
        b = document.createElement('button')
        b.className = 'a-person'
        b.dataset.place = id
        b.setAttribute('aria-label', p.name)
        b.title = p.name
        b.innerHTML = icon('person')
        people.appendChild(b)
      }
      b.setAttribute('aria-pressed', String(p.id === selected))
      b.style.cssText = tag(project(p.pin))
    }
    for (const el of [...people.children]) if (!active.has(el.dataset.place)) el.remove()
  }
  function showLayer() {
    const top = list.scrollTop,
      x = list.scrollLeft
    root
      .querySelectorAll('[data-layer]')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(i === group)))
    list.innerHTML =
      groups[group]
        .map(
          (p) => `<div class="a-row" data-current="${selected === p.id}">
   <button data-place="${p.id}" aria-pressed="${selected === p.id}">${icon(p.icon)}<span><b>${p.name}${p.own ? '<em>我的家</em>' : ''}</b><small>${p.note}</small></span></button>
   <button data-go="${p.cmd || p.id}" aria-label="${p.verb || '前往'} · ${p.name}" title="${p.verb || '前往'}">${icon('next')}</button></div>`
        )
        .join('') || '<div class="a-empty">街上还没有其他旅人。<br>约朋友来同一个小镇散步吧。</div>'
    list.scrollTop = top
    list.scrollLeft = x
    drawLabels()
    drawPeople()
    updateCard(lookup(selected))
  }
  function engage(e) {
    const b = e.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-hike') && custom) {
      panel.close()
      engine.tour(custom.at)
      return
    }
    if (b.hasAttribute('data-layer')) {
      group = Number(b.dataset.layer)
      selected = groups[group][0]?.id || ''
      list.scrollTop = 0
      list.scrollLeft = 0
      showLayer()
      return
    }
    if (b.dataset.place) {
      const fromList = list.contains(b)
      choose(b.dataset.place, fromList)
      const active = list.querySelector('[data-current=true]')
      if (!fromList && active) {
        if (
          active.offsetTop < list.scrollTop ||
          active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight
        )
          list.scrollTop = active.offsetTop
        if (
          active.offsetLeft < list.scrollLeft ||
          active.offsetLeft + active.offsetWidth > list.scrollLeft + list.clientWidth
        )
          list.scrollLeft = active.offsetLeft
      }
      if (e.detail === 0)
        (fromList ? active?.firstElementChild : q('.a-label[aria-pressed=true]'))?.focus({
          preventScroll: true,
        })
    }
  }
  root.addEventListener('click', engage)
  panel.scrollTop = 0
  function refresh() {
    if (!root.isConnected || !panel.open) {
      stale = true
      return
    }
    const lit = state().towns[t].lit,
      me = state().me
    const label = lit.join(',') + '/' + me?.home + '/' + me?.room
    const friends = engine.friends(),
      stamp = friends.map((p) => [p.id, p.x, p.z, p.action].join(',')).join('|')
    q('.a-live').textContent =
      lit.length + ' / 24 盏窗灯　·　' + (connected() ? '同镇 ' + (friends.length + 1) + ' 人' : '正在重连')
    if (label === lights && stamp === others) return
    const change = label !== lights
    if (change) {
      if (!drawn || label.split('/')[0] !== lights.split('/')[0]) paintAtlas(ctx, t, shops, lit)
      lights = label
      groups = destinations(t, houses, me, lit)
      drawn = true
    }
    others = stamp
    // 保留上次的旅人顺序，避免他人走动改变列表位置和焦点。
    const travelersHere = travelers(friends, meetSpot)
    const order = new Map((groups[3] || []).map((p, i) => [p.id, i]))
    groups[3] = travelersHere.sort((a, b) => (order.get(a.id) ?? 100) - (order.get(b.id) ?? 100))
    const ids = groups[3].map((p) => p.id + p.verb).join()
    if (!lookup(selected)) selected = groups[group][0]?.id || ''
    if (change || (group === 3 && ids !== friendIds)) showLayer()
    else {
      drawPeople()
      if (group === 3 && selected) updateCard(lookup(selected))
    }
    friendIds = ids
  }
  refresh()
  return () => {
    if (!stale) refresh()
  }
}
