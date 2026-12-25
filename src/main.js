/**
 * @file 浏览器入口。协调小镇、室内编辑器、弹窗和实时连接，保存当前页面的状态摘要。
 * 从 startup 看初始化，从 dispatch 看按钮动作，从 update 看状态如何反映到街景。
 */
import { guides, dialogue } from './activities/guides.js'
import { activities } from './activities/activities.js'
import { live } from './live.js'
import './style.css'
import './choice.css'
import './activities/winter.css'
import './activities/summit.css'
import { lodgeNotes } from './atlas/atlas-points.js'
import './room/room.css'
import './room/stroll.css'
import './room/telescope.css'
import './room/wardrobe.css'
import { districts } from './world/districts.js'
import { walk } from './world/walk.js'
import { ownLook } from './world/closet.js'
import { mountMusic } from './music.js'
const $ = (s) => document.getElementById(s)
const terrain = $('world'),
  room = $('room'),
  panel = $('panel')
/** 顺序与 districts、雪山全景和服务端的镇编号一致。每项依次为中文名、外文名、明信片文案。 */
const profiles = [
  ['雪峰镇', 'Schneespitz', '钟楼的灯火照亮木屋市集。'],
  ['霞谷镇', 'Abendtal', '七桥护灯 · 驾船穿越冰川急流'],
  ['松岭镇', 'Tannenhöhe', '月光冰壶 · 单人挑战或同屏对战'],
]
const houses = ['松针小屋', '鹿角旅店', '石泉木屋', '雪绒花舍', '林间旅舍', '雪橇小屋']
/**
 * 把镇内房号转换为玩家看到的门牌。每栋楼按二楼左、二楼右、一楼左、一楼右排列。
 * @param {number} i 从 0 开始的房号，最大为 23。
 * @returns {string} 楼名和三位门牌号。
 */
const address = (i) => houses[Math.floor(i / 4)] + ' · ' + (i % 4 < 2 ? '2' : '1') + '0' + ((i % 2) + 1)
let atlasRefresh,
  syncMusic,
  connected = false
let flat = false,
  town = 0,
  state,
  engine,
  target = -1,
  timer,
  busy = false,
  ready = false
const active = () => !busy && !panel.open && room.hidden && $('winter').hidden
function notify(text) {
  clearTimeout(timer)
  $('notify').hidden = false
  $('notify').textContent = text
  timer = setTimeout(() => ($('notify').hidden = true), 3700)
}
/**
 * 发送同源 JSON 请求。入住和保存只取摘要，避免每次把房间照片传回浏览器。
 * @param {string} path 以 /api/ 开头的站内路径。
 * @param {string} [method='GET'] HTTP 方法。
 * @param {object} [body] 请求体，缺省时不发送内容。
 * @returns {Promise<object|undefined>} 成功返回的 JSON 数据，HTTP 204 时没有返回体。
 * @throws {Error} 网络中断、超时或服务端拒绝操作。业务错误的 code 用于决定是否刷新余房。
 */
async function api(path, method = 'GET', body) {
  if (path === '/api/state' || path === '/api/join' || (path === '/api/room' && method === 'PUT'))
    path += '?brief=1'
  const options = { method, credentials: 'same-origin', cache: 'no-store' }
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }
  const abort = new AbortController(),
    timeout = setTimeout(() => abort.abort(), 18000)
  try {
    const r = await fetch(path, { ...options, signal: abort.signal })
    if (r.status === 204) return
    const j = await r.json()
    if (!r.ok) {
      const err = new Error(j.message || '请求未完成')
      err.code = j.error
      throw err
    }
    return j
  } catch (e) {
    if (!e.code || e.name === 'AbortError') throw new Error('连接暂时中断，请检查网络后重试。')
    throw e
  } finally {
    clearTimeout(timeout)
  }
}
// 只有前六栋住宅按房号控制亮灯，公共建筑不占入住名额。
const lit = (i, k) => i >= 6 || state.towns[town].lit.includes(4 * i + k)
function info() {
  const townState = state.towns[town]
  $('name').textContent = profiles[town][0]
  $('explore').textContent = districts[town].activity
  if (flat && typeof POSTERS !== 'undefined')
    $('village').style.background = 'url(' + POSTERS[town] + ') center / cover'
  $('region').textContent = profiles[town][1] + '  /  SWISS ALPS'
  $('status').textContent = townState.lit.length + ' 盏窗灯　·　' + townState.busy.length + ' / 24 入住'
  $('home').disabled = false
  $('keychain').hidden = false
  $('keyLabel').textContent = state.me ? address(state.me.room) + ' · 钥匙' : '找回小屋'
  $('home').textContent = state.me
    ? state.me.home === town
      ? '我的小屋'
      : '回家'
    : townState.busy.length === 24
      ? '已满 · 换镇'
      : '入住'
}
/**
 * 合并服务器摘要。推送可能只有 towns，必须保留本地 me，再找出需要重绘的楼。
 * @param {{towns: Array<{lit: number[], busy: number[]}>, me?: object|null}} next 各镇摘要及可选住址。
 * @returns {void}
 */
function update(next) {
  const was = state?.towns[town]?.lit || []
  state = { ...state, ...next }
  info()
  const now = state.towns[town].lit
  const change = new Set(
    [...was, ...now].filter((k) => was.includes(k) !== now.includes(k)).map((k) => Math.floor(k / 4))
  )
  if (change.size && engine) engine.relight([...change])
  atlasRefresh?.()
}
/**
 * 复用同一弹窗，打开时停止街道操作并解绑上一张地图的刷新函数。
 * @param {string} title 模板构造的标题。
 * @param {string} body 受信任的界面 HTML，禁止直接拼入玩家提交的原始内容。
 * @returns {void}
 */
function popup(title, body) {
  atlasRefresh = null
  engine?.stop()
  panel.innerHTML =
    '<header><h2 id="dialogTitle">' +
    title +
    '</h2><button class="x" data-go="close" aria-label="关闭">×</button></header>' +
    body
  if (!panel.open) panel.showModal()
}
const tile = (a, s, c, dis = false) =>
  `<button class="tile" data-go="${c}" ${dis ? 'disabled' : ''}>${a}<span>${s}</span></button>`
const primary = (a, c, warn = false) =>
  `<button class="primary ${warn ? 'warn' : ''}" data-go="${c}">${a}</button>`
const minor = (a, c) => `<button class="minor" data-go="${c}">${a}</button>`
function towns() {
  const home = state.me?.home
  const posters = typeof POSTERS === 'undefined' ? [] : POSTERS
  const cards = profiles
    .map(([name, local, description], i) => {
      const count = state.towns[i].busy.length,
        here = i === town
      const tag = [here ? '当前' : '', home === i ? '我的家' : ''].filter(Boolean).join(' · ')
      return `<button type="button" class="postcard" data-go="town:${i}" aria-current="${here ? 'location' : 'false'}">
   ${posters[i] ? `<img src="${posters[i]}" alt="" decoding="async">` : ''}
   <span class="postmark">${local}</span>
   <span class="posttitle"><b>${name}</b>${tag ? `<small>${tag}</small>` : ''}</span>
   <span class="postnote">${description}</span>
   <span class="postcount">${count} / 24 ${count === 24 ? '已满' : '入住'}</span>
  </button>`
    })
    .join('')
  const footer =
    home == null
      ? ''
      : home === town
        ? minor('退房并删除内容', 'leave')
        : state.towns[town].busy.length < 24
          ? primary('搬到' + profiles[town][0], 'move')
          : ''
  popup(
    '去另一座小镇',
    '<div class="postcards">' +
      cards +
      '</div>' +
      (home == null
        ? ''
        : '<p class="tripnote">去别处逛逛，' + profiles[home][0] + '的房间会为你保留。</p>') +
      footer
  )
}
function available(i) {
  return 4 - state.towns[town].busy.filter((n) => Math.floor(n / 4) === i).length
}
function mine(i) {
  return state.me?.home === town && Math.floor(state.me.room / 4) === i
}
function model(i, interactive = false) {
  return (
    '<div class="pane"><canvas width="580" height="396" aria-label="' +
    houses[i] +
    '外观" data-model="' +
    i +
    '"' +
    (interactive ? ' class="turnHouse" tabindex="0"' : '') +
    '></canvas>' +
    (interactive ? '<figcaption>左右拖动看外观</figcaption><div class="insideModel" hidden></div>' : '') +
    '</div>'
  )
}
/**
 * 绘制选房或串门的六张楼栋卡片。这里展示的空位可能随其他玩家入住而变化。
 * @param {boolean} [visit=false] 为真时点卡片会走向楼门，否则进入选房预览。
 * @returns {void}
 */
function cards(visit = false) {
  popup(
    profiles[town][0] + (visit ? ' · 去邻居家' : ' · 挑一栋小屋'),
    '<div class="homes' +
      (visit ? ' visiting' : '') +
      '">' +
      houses
        .map(
          (name, i) =>
            '<button data-go="' +
            (visit ? 'door:' : 'suite:') +
            i +
            '">' +
            model(i) +
            '<i data-free="' +
            i +
            '"></i><b>' +
            name +
            '</b><small>' +
            lodgeNotes[i] +
            '</small></button>'
        )
        .join('') +
      '</div>' +
      '<div class="homeEnd"><span>' +
      (visit
        ? '选择一栋小屋，沿雪路走到门口。'
        : state.me
          ? '先看房，确认搬家后再更换住址。'
          : '选一栋，系统为你随机分配空房。') +
      '</span>' +
      (!state.me && state.towns[town].busy.length < 24
        ? primary('随机入住', 'home')
        : primary('换小镇', 'towns')) +
      '</div>'
  )
  drawHomes()
  panel.scrollTop = 0
}
function drawHomes() {
  const views = [...panel.querySelectorAll('[data-model]')]
  if (!views.length) return
  for (const e of panel.querySelectorAll('[data-free]')) {
    const i = Number(e.dataset.free),
      n = available(i)
    e.textContent = mine(i) ? '我住这里' : n ? '余 ' + n + ' 间' : '已住满'
    e.classList.toggle('mine', mine(i))
  }
  if (engine) engine.portraits(views.map((c) => [Number(c.dataset.model), c, Number(c.dataset.yaw || 0.28)]))
  else
    import('./atlas/atlas-buildings.js').then(({ building }) => {
      for (const c of views) {
        const i = Number(c.dataset.model)
        const ctx = c.getContext('2d')
        ctx.clearRect(0, 0, 580, 396)
        building(
          ctx,
          'lodge',
          290,
          335,
          288,
          town,
          i,
          [0, 1, 2, 3].reduce((a, k) => a + (lit(i, k) ? 1 << k : 0), 0)
        )
      }
    })
}
/**
 * 展示一栋楼的四个房间。未点灯的预留房只允许住户本人继续编辑。
 * @param {number} i 当前镇的楼下标，范围为 0 到 5。
 * @returns {void}
 */
function doorstep(i) {
  const current = mine(i),
    vacant = available(i)
  const joinButton = current
    ? primary('回我的房间', 'home')
    : vacant
      ? primary(state.me ? '搬到这栋' : '入住这栋', 'choose:' + i)
      : '<p>已经住满，可以拜访亮灯的房间。</p>'
  const rooms = [0, 1, 2, 3]
    .map((k) => {
      const id = i * 4 + k,
        own = current && state.me.room === id,
        on = lit(i, k)
      return tile(
        address(id).split(' · ')[1] + ' 室',
        own ? '我的家' : on ? '拜访 →' : state.towns[town].busy.includes(id) ? '布置中' : '待入住',
        'room:' + id,
        !on && !own
      )
    })
    .join('')
  popup(
    houses[i],
    '<div class="suiteCard"><div>' +
      model(i, true) +
      '<div class="roomToggles"><button data-go="choices">‹ 全部小屋</button><button class="active" data-go="showFacade">外观</button><button data-go="showSuite:' +
      i +
      '">室内样板</button></div></div>' +
      '<div class="byWindow"><strong>' +
      lodgeNotes[i] +
      '</strong><p>这里有 4 间房，亮灯后可以拜访。</p><div class="doorList">' +
      rooms +
      '</div>' +
      joinButton +
      (engine ? minor('在街上看看', 'see:' + i) : '') +
      '</div></div>'
  )
  panel.scrollTop = 0
  drawHomes()
  const c = panel.querySelector('.turnHouse')
  if (!engine) {
    panel.querySelector('figcaption').hidden = true
    return
  }
  let start = 0,
    last = 0,
    yaw = 0.28
  const turn = (a) => {
    yaw = a
    c.dataset.yaw = yaw
    engine.portraits([[i, c, yaw]])
  }
  c.addEventListener('pointerdown', (e) => {
    start = e.clientX
    last = yaw
    c.setPointerCapture(e.pointerId)
  })
  c.addEventListener('pointermove', (e) => {
    if (c.hasPointerCapture(e.pointerId)) turn(last - (e.clientX - start) * 0.013)
  })
  c.addEventListener('keydown', (e) => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      turn(yaw + (e.key === 'ArrowRight' ? -0.31 : 0.31))
    }
  })
}
function toggleSample(inside) {
  const screen = panel.querySelector('.insideModel')
  screen.hidden = !inside
  panel.querySelector('.roomToggles [data-go="showFacade"]').classList.toggle('active', !inside)
  panel.querySelector('.roomToggles button:last-child').classList.toggle('active', inside)
}
/**
 * 申请入住或搬家。先等待服务端分配空房，再切换视图，避免并发入住时显示错误住址。
 * @param {number} [house] 指定楼下标，省略时从全镇空房中随机分配。
 * @param {boolean} [move=false] 玩家明确确认搬家时传入真值。
 * @returns {Promise<void>} 新住户进入编辑器，搬家后定位到新房。
 * @throws {Error} 已满、需要搬家确认或加载房间失败，由点击事件统一提示。
 */
async function checkIn(house, move = false) {
  const answer = await api('/api/join', 'POST', { town, house, move })
  update(answer)
  if (move) {
    panel.close()
    engine?.welcome(answer.me.room, false)
    notify('已搬到 ' + profiles[town][0] + ' · ' + address(answer.me.room))
    return
  }
  await open(answer.me.room, answer.me.lit ? undefined : answer.me)
  if (!answer.me.lit) notify('已入住 ' + address(answer.me.room) + '，请在 30 分钟内保存点灯。')
}
/**
 * 切换游览地点并重建街景与连接，不会改变住址。
 * @param {number} i 目标镇下标，范围为 0 到 2。
 * @returns {void}
 */
function selectTown(i) {
  panel.close()
  if (i === town) return
  town = i
  syncMusic?.()
  info()
  engine?.regenerate()
  link.connect()
}
function locate() {
  const me = state.me
  if (!me) return
  selectTown(me.home)
  engine?.welcome(me.room, false)
  notify('欢迎回家　' + profiles[me.home][0] + ' · ' + address(me.room))
}
async function keys() {
  if (!state.me) {
    popup(
      '找回小屋',
      '<p>在原来的浏览器打开小镇，可以直接回家。换了设备，请粘贴之前保存的小屋钥匙。</p>' +
        '<input class="keyInput" id="restoreKey" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="32 位小屋钥匙" aria-label="小屋钥匙">' +
        primary('回到我的小屋', 'recover')
    )
    $('restoreKey').focus()
    return
  }
  const { hasKey } = await api('/api/key')
  const tip = hasKey ? '你已生成过钥匙。若忘了保存，可以重新生成。' : '换设备或清理浏览器前，请先备份钥匙。'
  popup(
    profiles[state.me.home][0] + '的家',
    tile(address(state.me.room), '定位 →', 'locate') +
      '<p>无需注册，本浏览器会记住你。' +
      tip +
      '</p><p>拿到钥匙的人可以改动或删除小屋，请私下保管。</p>' +
      (state.me.lit
        ? primary(hasKey ? '重置小屋钥匙' : '备份小屋钥匙', hasKey ? 'resetKey' : 'issueKey')
        : '<p>请先保存布置并点灯，预留房间会在 30 分钟后过期。</p>' + primary('继续布置', 'home'))
  )
}
/**
 * 为已点灯的小屋生成找回钥匙，重新生成会使旧钥匙失效。
 * @returns {Promise<void>} 在当前弹窗中提供复制和下载入口。
 * @throws {Error} 未能签发钥匙，或返回的内容不符合预期格式。
 */
async function issueKey() {
  const { key } = await api('/api/key', 'POST', {})
  if (!/^[0-9a-f]{32}$/i.test(key)) throw new Error('钥匙生成失败，请重试。')
  popup(
    '收好小屋钥匙',
    '<p>钥匙仅显示这一次。请复制到私人备忘录，或下载到自己的设备。换设备后点「找回小屋」即可使用。</p>' +
      '<textarea class="keyInput" aria-label="私人小屋钥匙" readonly rows="2" id="privateKey"></textarea>' +
      primary('复制钥匙', 'copyKey') +
      '<a class="keyDownload" download="雪岭之夜-私人钥匙.txt">下载钥匙文件</a>'
  )
  $('privateKey').value = key
  panel.querySelector('.keyDownload').href = 'data:text/plain;charset=utf-8,' + key
}
function showError(text) {
  if (!panel.open) {
    notify(text)
    return
  }
  let msg = panel.querySelector('.keyMsg')
  if (!msg) {
    msg = document.createElement('p')
    msg.className = 'keyMsg'
    msg.setAttribute('role', 'alert')
    panel.appendChild(msg)
  }
  msg.textContent = text
}
/**
 * 延迟加载室内编辑器。关门时若收到保存结果，再把亮灯状态同步给街景。
 * @param {number} id 当前镇内的房号。
 * @param {object} [initial] 首次入住时可直接使用的空房摘要，省略时读取室内详情。
 * @param {boolean} [flat] 是否直接打开平面小屋，不先进入 3D 房间。
 * @returns {Promise<void>} 编辑器或访客视图完成初始化。
 * @throws {Error} 房间不可访问，或编辑器资源未能加载。
 */
async function open(id, initial, flat) {
  const owned = state.me?.home === town && state.me.room === id
  const data = initial || (await api('/api/room/' + town + '/' + id))
  const { openRoom } = await import('./room/room.js')
  panel.close()
  engine?.stop()
  room.hidden = false
  terrain.inert = true
  openRoom({
    container: room,
    room: { ...data, lit: lit(Math.floor(id / 4), id % 4), town, room: id, name: address(id) },
    owned,
    api,
    notify,
    id: engine?.whoami(),
    flat,
    close(next) {
      room.hidden = true
      terrain.inert = false
      fun.nextParcel()
      if (next) {
        const before = state.me?.lit
        update(next)
        if (!before) engine?.welcome(next.me.room)
        notify(before ? '布置已保存' : address(next.me.room) + ' 的窗灯亮了，钟楼也亮起一盏灯。')
        if (!before && state.towns[town].lit.length === 24) engine?.celebrate()
      }
    },
  })
}
function chat(i) {
  const { name, role } = guides[i]
  popup(role + '雪人 · ' + name, dialogue(i, town, state.me, districts[town].activity, tile))
}
/**
 * 解析页面的 data-go 操作。房间、地图、换镇由这里处理，活动命令交给 activities。
 * @param {string} value 动作名及可选参数，以冒号分隔，例如 room:9。
 * @returns {Promise<void>} 当前操作完成，外层点击处理器可解除忙碌状态。
 * @throws {Error} 操作失败时原样传给外层处理器，由其刷新房态并提示原因。
 */
async function dispatch(value) {
  const [action, arg, extra] = value.split(':'),
    i = Number(arg)
  switch (action) {
    case 'snowman':
      engine.talk(i)
      break
    case 'guideTo':
      panel.close()
      engine.guideTo(i)
      break
    case 'guides':
      popup(
        '找一位雪人向导',
        guides
          .map(({ name, role }, k) =>
            tile(
              name + ' · ' + role,
              ['小镇入口', '钟楼广场', '面包坊街', '雪岭车站', '雪场入口', '东巷花园'][k] + ' →',
              'guideTo:' + k
            )
          )
          .join('')
      )
      break
    case 'bake':
      if (state.me?.lit) {
        selectTown(state.me.home)
        await open(state.me.room, undefined, true)
        room.querySelector('[data-do="bakery"]')?.click()
      }
      break
    case 'fire':
      panel.close()
      engine?.fire()
      break
    case 'third':
      engine?.switchView()
      break
    case 'key':
      await keys()
      break
    case 'locate':
      locate()
      break
    case 'issueKey':
      await issueKey()
      break
    case 'resetKey':
      popup(
        '重置小屋钥匙？',
        '<p>原钥匙将立即失效。已在用的浏览器仍可进入小屋。</p>' +
          primary('确认重置', 'issueKey') +
          minor('取消', 'close')
      )
      break
    case 'copyKey': {
      const field = $('privateKey')
      try {
        await navigator.clipboard.writeText(field.value)
        panel.querySelector('[data-go=copyKey]').textContent = '已复制'
      } catch {
        field.focus()
        field.select()
        showError('已选中钥匙，请手动复制。')
      }
      break
    }
    case 'recover': {
      const key = $('restoreKey').value.replace(/[\s-]/g, '').toLowerCase()
      if (!/^[0-9a-f]{32}$/.test(key)) {
        showError('请粘贴完整的 32 位小屋钥匙。')
        break
      }
      update(await api('/api/recover', 'POST', { key }))
      locate()
      break
    }
    case 'close':
      panel.close()
      break
    case 'towns':
      towns()
      break
    case 'town':
      selectTown(i)
      break
    case 'view':
      panel.close()
      engine?.view()
      break
    case 'summit': {
      if (!engine) return notify('雪山缆车需要支持 3D 的浏览器。')
      const { openSummit } = await import('./activities/summit.js')
      panel.close()
      $('notify').hidden = true
      openSummit(engine, town, profiles[town][0], fun.nextParcel, notify)
      break
    }
    case 'explore': {
      if (!town) {
        panel.close()
        engine?.explore()
        break
      }
      const [{ openWinter }, game] = await Promise.all([
        import('./activities/winter.js'),
        town === 1 ? import('./activities/river.js') : import('./activities/curl.js'),
      ])
      panel.close()
      $('notify').hidden = true
      openWinter(engine, game, fun.nextParcel)
      break
    }
    case 'begin':
      engine?.enter()
      break
    case 'map': {
      const { openAtlas } = await import('./atlas/atlas.js')
      atlasRefresh = openAtlas({
        engine,
        t: town,
        profile: profiles[town],
        houses,
        state: () => state,
        popup,
        panel,
        connected: () => connected,
      })
      break
    }
    case 'plaza':
      panel.close()
      engine?.plaza()
      break
    case 'near':
      if (target === 6) engine?.fire()
      else if (target >= 0) doorstep(target)
      break
    case 'door':
      panel.close()
      if (engine) engine.visit(i)
      else doorstep(i)
      break
    case 'room':
      await open(i)
      break
    case 'visit':
      cards(true)
      break
    case 'choices':
      cards()
      break
    case 'suite':
      doorstep(i)
      break
    case 'showFacade':
      toggleSample(false)
      break
    case 'showSuite': {
      const screen = panel.querySelector('.insideModel')
      const { sampleRoom } = await import('./room/room.js')
      if (!screen.isConnected) break
      screen.innerHTML = sampleRoom(i)
      toggleSample(true)
      break
    }
    case 'see':
      panel.close()
      engine.welcome(i * 4, false, true)
      break
    case 'choose':
      if (!state.me) await checkIn(i)
      else
        popup(
          '搬到' + houses[i] + '？',
          '<p>新家位于' +
            profiles[town][0] +
            '，系统会在这栋里随机分配一间空房。原来的房间会腾出。家具、照片、手作和留言都随你搬家，室内窗景跟随新家变化。</p>' +
            primary('确认搬家', 'pickMove:' + i) +
            minor('再看看', 'suite:' + i)
        )
      break
    case 'pickMove':
      await checkIn(i, true)
      break
    case 'help':
      popup(
        '在雪里散步',
        '<p>点「雪山缆车」或在地图里选「缆车」上山。下车后沿步道找四个机位，最后一个能拍到本镇开场全景。点「步入小镇」沿雪路下到钟楼广场。按住拖动可以环顾，点路面可以自动绕行，点木屋可以走到门口。</p><p>电脑用 WASD 走动，左右方向键转身。手机用左下角的摇杆移动。按 V 或点屏幕上方的「第三人称」，可以从身后看见自己，再按一次换回来。在镇上任意位置按 G 或点「点呲呲花」，手里的火花会持续 12 秒。同镇有 3 个人同时点着呲呲花，天空就会绽放烟花。参与的人越多，烟花越壮观。点会挥手的雪人，或在它面前按 E，就能问路。</p><p>雪峰镇有热可可。霞谷镇点「七桥护灯」可以驾舟送灯，松岭镇点「月光冰壶」可以挑战电脑或两个人轮流投壶。想轻松散步，也可以在活动介绍里选放河灯或自由滑冰。</p><p>按 M 或点「地图」，选择地标、小屋、雪人、同镇旅人或一处雪路，预览路线后出发。「特技滑雪」可参赛和查看本镇积分榜。</p><p>在街上按 F 团雪球，按 B 在身边滚底座，再按两次堆身体、装头和帽子。每一步都要 2 秒。走到别人没完成的雪人前按 B 或点它，一起堆出大雪人。</p><p>轻按空格快投，长按空格用鼠标或方向键瞄准，松开投出，按 Esc 取消。手机按住「投雪球」拖动瞄准，松开投出。也可以直接点自己或别人堆的雪人。击中玩家会减速 2.6 秒，堆出的雪人被击中 3 次会散开。向导会留下继续指路。</p><p>「同镇」能找到其他旅人。在小屋的烘焙台做一份点心，走到对方 5 米内就能送礼。离开街道或进入小屋后，其他旅人就看不到你了。</p><p>可以点「挑小屋」对比六栋住宅的外观和室内样板，也可以点「入住」由系统随机分房。30 分钟内保存点灯。房间和留言对来访者可见。下次用同一浏览器会自动回家。换设备或清除浏览器数据前，请先点左上方的「钥匙」备份。</p>' +
          primary('知道了', 'close')
      )
      break
    case 'home':
      if (!state.me) {
        if (state.towns[town].busy.length === 24) {
          towns()
          break
        }
        await checkIn()
      } else {
        selectTown(state.me.home)
        await open(state.me.room)
      }
      break
    case 'move':
      popup(
        '搬到' + profiles[town][0] + '？',
        '<p>保留房间布置和收到的留言，在这里随机分配新房间，原房间将腾空。</p>' +
          primary('确认搬家', 'moveNow')
      )
      break
    case 'moveNow':
      update(await api('/api/join', 'POST', { town, move: true }))
      panel.close()
      notify('已搬到' + address(state.me.room))
      break
    case 'leave':
      popup(
        '要退房吗？',
        '<p>这会删除你的布置、照片、收到和写下的留言，然后释放房间。删除后无法恢复。</p>' +
          primary('保留房间', 'close') +
          minor('确认退房并删除', 'erase')
      )
      break
    case 'erase':
      update(await api('/api/room', 'DELETE'))
      panel.close()
      notify('已退房')
      break
    case 'reload':
      location.reload()
      break
    default:
      await fun.action(action, arg, extra)
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-go]')
  if (!b || busy) return
  busy = true
  try {
    await dispatch(b.dataset.go)
  } catch (err) {
    if (err.code === 'house_full') {
      update(await api('/api/state'))
      cards()
    }
    if (['full', 'no_room', 'move_required', 'already_housed'].includes(err.code)) {
      panel.close()
      try {
        update(await api('/api/state'))
      } catch {}
    }
    showError(err.message)
  } finally {
    busy = false
  }
})
panel.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'restoreKey' && !e.isComposing)
    panel.querySelector('[data-go=recover]')?.click()
})
panel.addEventListener('close', () => {
  if (!panel.open) {
    atlasRefresh = null
    panel.replaceChildren()
  }
})
panel.addEventListener('click', (e) => {
  if (e.target === panel) {
    const b = panel.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) panel.close()
  }
})
const fun = activities({
  selectTown,
  engine: () => engine,
  town: () => town,
  api,
  popup,
  primary,
  minor,
  tile,
  notify,
  home: () => state.me,
  onlineGift: (...args) => link.send(...args),
})
const link = live({
  api,
  engine: () => engine,
  town: () => town,
  isOutside: () => room.hidden && $('winter').hidden,
  online(yes, n) {
    connected = yes
    fun.online(yes, n)
    atlasRefresh?.()
  },
  receive: fun.receive,
  look: ownLook,
  occupancy(towns) {
    if (!busy && room.hidden && state.me && !towns[state.me.home].busy.includes(state.me.room)) {
      api('/api/state')
        .then((data) => {
          if (!busy && room.hidden) update(data)
        })
        .catch(() => {})
    }
    const full = state.towns[town].lit.length < 24 && towns[town].lit.length === 24
    update({ towns })
    if (panel.open && panel.querySelector('.homes')) drawHomes()
    if (full) engine?.celebrate()
  },
})
document.addEventListener('visibilitychange', () => {
  if (!ready) return
  link.visibility()
  if (!document.hidden && room.hidden)
    api('/api/state')
      .then(update)
      .catch(() => {})
})
/**
 * 先恢复住户所在的小镇，再建立三维场景与实时连接。
 * 摘要读取失败时显示重试入口，WebGL 不可用时仍可用静态镇景入住和串门。
 * @returns {Promise<void>} 首屏进入就绪、降级或等待重试状态。
 */
async function startup() {
  try {
    const initial = await api('/api/state')
    town = initial.me?.home ?? 0
    update(initial)
    ready = true
  } catch (e) {
    $('loading').innerHTML = '<p>暂时连不上小镇</p>' + primary('重试', 'reload')
    return
  }
  try {
    engine = walk({
      sendFire: link.fire,
      sendSnow: (data) => link.snow(data),
      canvas: $('village'),
      stick: $('stick'),
      getTown: () => town,
      lit,
      active,
      notify,
      onGuide: chat,
      onRace: fun.onRace,
      onFinish: fun.onFinish,
      onNearby: fun.onNearby,
      onGift: (id) => fun.action('gift', id).catch((e) => showError(e.message)),
      onDoor: doorstep,
      onNear: (n) => {
        target = n
        $('near').hidden = n < 0
        $('near').textContent = n === 6 ? '点呲呲花' : n < 0 ? '' : '进入' + houses[n]
      },
      onMode: (sky) => {
        terrain.classList.toggle('walking', !sky)
        $('overlook').hidden = !sky
        $('onFoot').hidden = sky
      },
    })
  } catch (e) {
    console.error(e)
    flat = true
    if (typeof POSTERS !== 'undefined')
      $('village').style.background = 'url(' + POSTERS[town] + ') center / cover'
    $('scenicRide').hidden = true
    const enter = document.querySelector('.enter')
    enter.innerHTML = '拜访邻居 →'
    enter.dataset.go = 'visit'
    notify('设备暂时无法开启 3D 漫游，仍可入住和拜访。')
  }
  if (engine) $('village').style.background = ''
  $('loading').hidden = true
  syncMusic = mountMusic(() => town)
  link.connect()
  if (state.me) locate()
}
startup()
