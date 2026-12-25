/** @file 全镇公共聊天。只在收到服务器回显后展示发言，所有玩家文字都通过 textContent 写入。 */
import { locale } from './i18n.js'
import { tr } from './locales/entry.js'
import { nickname } from './world/visitors.js'

/**
 * 在入口和步行界面提供同一个公共频道。室内、小游戏和观景时仍接收消息。
 * @param {{current: Function, stop: Function, send: Function}} hooks 当前镇、停止移动和提交消息的接口。
 * @returns {Object} 供实时连接调用的换镇、历史和广播回调。
 */
export function villageChat({ current, stop, send }) {
  const trigger = document.getElementById('openChat')
  const badge = document.getElementById('unreadChat')
  const dialog = document.createElement('dialog')
  dialog.id = 'townChat'
  dialog.setAttribute('aria-labelledby', 'chatTitle')
  dialog.innerHTML = `
   <header><div><h2 id="chatTitle"></h2><span id="chatStatus"></span></div>
     <button type="button" aria-label="${tr('关闭')}">×</button></header>
   <p class="chatScope">${tr('全镇在线玩家都能看到消息，请勿透露隐私。')}</p>
   <div id="chatHistory" role="log" aria-live="polite" aria-label="${tr('同镇聊天')}" tabindex="0"></div>
   <p id="chatEmpty">${tr('还没有消息，和大家打声招呼吧。')}</p>
   <p class="chatError" role="status"></p>
   <form>
     <input type="text" maxlength="240" id="chatText" autocomplete="off" placeholder="${tr('公开发言')}" aria-label="${tr('公开发言')}" dir="auto" required>
     <button class="ivory" disabled>${tr('发送')}</button>
   </form>
   <footer><span>${tr('全镇公开 · 无私聊')}</span><span id="chatCount">0 / 120</span></footer>`
  document.body.append(dialog)
  const preview = document.createElement('button')
  preview.type = 'button'
  preview.id = 'chatPreview'
  preview.hidden = true
  document.body.append(preview)
  const get = (sel) => dialog.querySelector(sel)
  const log = get('#chatHistory'),
    input = get('input'),
    error = get('.chatError'),
    submit = get('form button')
  const format = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
  let town,
    me,
    timer,
    pending = false,
    unread = 0,
    generation = 0,
    composing = false
  const seen = new Set()
  const update = () => {
    const count = [...input.value].length
    submit.disabled = !me || pending || count > 120 || !input.value.trim()
    get('#chatCount').textContent = count + ' / 120'
    get('#chatStatus').textContent = me ? tr('已连接') + ' · ' + nickname(me) : tr('正在连接')
    get('#chatEmpty').hidden = !!log.childElementCount
    get('#chatTitle').textContent = current().name + ' · ' + tr('同镇聊天')
    badge.textContent = unread ? String(unread) : ''
    badge.hidden = !unread
    trigger.title = tr('同镇聊天')
    trigger.setAttribute('aria-label', tr('同镇聊天') + (unread ? ' · ' + tr('新消息') + ' ' + unread : ''))
  }
  function show() {
    if (dialog.open || document.querySelector('dialog[open]')) return
    stop()
    unread = 0
    preview.hidden = true
    update()
    dialog.showModal()
    log.scrollTop = log.scrollHeight
    input.focus({ preventScroll: true })
  }
  function connection(id) {
    me = id
    if (town !== current().town) {
      town = current().town
      generation++
      pending = false
      unread = 0
      input.value = error.textContent = ''
      preview.hidden = true
      log.replaceChildren()
      seen.clear()
      if (dialog.open) dialog.close()
    }
    update()
  }
  function append(message, replay = false) {
    const { from, at, text } = message
    const key = from + '-' + at
    if (seen.has(key)) return
    const mine = me === from
    const row = document.createElement('article')
    row.dataset.message = key
    if (mine) row.className = 'own'
    const sender = document.createElement('b'),
      time = document.createElement('time'),
      body = document.createElement('p')
    sender.textContent = mine ? tr('我') : nickname(from)
    time.dateTime = new Date(at).toISOString()
    time.textContent = format.format(at)
    body.textContent = text
    body.dir = 'auto'
    row.append(sender, time, body)
    const follow = mine || log.scrollTop + log.clientHeight >= log.scrollHeight - 32
    const after = [...log.children].find((el) => el.querySelector('time').dateTime > time.dateTime)
    log.insertBefore(row, after || null)
    seen.add(key)
    if (log.childElementCount > 60) {
      seen.delete(log.firstElementChild.dataset.message)
      log.firstElementChild.remove()
    }
    if (follow) log.scrollTop = log.scrollHeight
    if (!mine && !replay && !dialog.open) {
      unread = Math.min(60, unread + 1)
      preview.textContent = nickname(from) + '　' + text
      preview.hidden = false
      clearTimeout(timer)
      timer = setTimeout(() => {
        preview.hidden = true
      }, 4500)
    }
    update()
  }
  trigger.addEventListener('click', show)
  preview.addEventListener('click', show)
  get('header button').onclick = () => dialog.close()
  dialog.addEventListener('click', (e) => {
    const b = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    )
      dialog.close()
  })
  for (const key of ['keydown', 'keyup']) dialog.addEventListener(key, (e) => e.stopPropagation())
  input.addEventListener('compositionstart', () => {
    composing = true
  })
  input.addEventListener('compositionend', () => {
    composing = false
  })
  input.addEventListener('input', () => {
    error.textContent = [...input.value].length > 120 ? tr('消息最多 120 个字') : ''
    update()
  })
  get('form').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (composing || submit.disabled) return
    const origin = generation,
      draft = input.value
    pending = true
    error.textContent = ''
    update()
    try {
      await send(draft.trim())
      if (origin === generation && draft === input.value) input.value = ''
    } catch (e) {
      if (origin === generation) error.textContent = e.message
    } finally {
      if (origin === generation) {
        pending = false
        update()
        if (dialog.open) input.focus({ preventScroll: true })
      }
    }
  })
  return {
    connection,
    open: () => dialog.open,
    history: (list) => list.forEach((m) => append(m, true)),
    receive: (m) => append(m),
  }
}
