/** @file 同镇公共聊天。只展示服务器回显，玩家文字始终以 textContent 写入。 */
import { locale } from './i18n.js'
import { tr } from './locales/entry.js'
import { nickname } from './world/visitors.js'

/**
 * 保持街景实时渲染，只在编辑消息时接管键盘。小屋和活动有各自的输入方式。
 * @param {Object} hooks 入口提供的可用状态、当前镇、停止移动和发送接口。
 * @returns {Object} 供实时连接调用的换镇、历史和广播回调。
 */
export function villageChat({ available, current, stop, send }) {
  const box = document.getElementById('townChat')
  const get = (selector) => box.querySelector(selector)
  const trigger = get('#openChat'),
    log = get('#chatHistory'),
    badge = get('#unreadChat'),
    form = get('form'),
    input = get('input'),
    error = get('.chatError'),
    submit = get('form button')
  input.placeholder = tr('公开发言')
  input.title = tr('全镇在线玩家都能看到消息，请勿透露隐私。')
  const format = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
  const seen = new Set()
  let town,
    me,
    tabbing = true,
    following = true,
    pending = false,
    unread = 0,
    generation = 0,
    composing = false

  function update() {
    const count = [...input.value].length
    submit.disabled = !me || pending || count > 120 || !input.value.trim()
    get('#chatCount').textContent = count + ' / 120'
  }
  function latest() {
    following = true
    log.scrollTop = log.scrollHeight
    unread = 0
    badge.hidden = true
  }
  // 上翻历史时不抢滚动位置。收起输入框或从活动返回时，有新消息才需要跟随到底部。
  log.addEventListener('scroll', () => {
    following = log.scrollHeight - log.clientHeight - log.scrollTop < 8
    if (following && unread) latest()
  })
  new ResizeObserver(() => {
    if (following) latest()
  }).observe(log)
  badge.addEventListener('click', latest)

  // 软键盘弹出时布局视口可能不变，用可见高度将输入框留在键盘上方。
  const viewport = window.visualViewport
  function fitKeyboard() {
    if (form.hidden || !viewport) return
    const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    box.style.setProperty('--keyboard', covered + 'px')
    box.style.setProperty('--visible-height', viewport.height + 'px')
  }
  viewport?.addEventListener('resize', fitKeyboard)
  viewport?.addEventListener('scroll', fitKeyboard)

  function edit(open) {
    if (open === !form.hidden || (open && !available())) return
    form.hidden = !open
    box.classList.toggle('editing', open)
    trigger.setAttribute('aria-expanded', String(open))
    trigger.setAttribute('aria-label', open ? tr('关闭') : tr('同镇聊天'))
    if (open) {
      stop()
      fitKeyboard()
      input.focus({ preventScroll: true })
    } else {
      composing = false
      if (box.contains(document.activeElement)) document.activeElement.blur()
    }
  }

  function connection(id) {
    me = id
    if (town !== current().town) {
      town = current().town
      generation++
      preview.hidden = true
      pending = false
      input.value = error.textContent = ''
      log.replaceChildren()
      seen.clear()
      latest()
      edit(false)
    }
    const status = me ? tr('已连接') + ' · ' + nickname(me) : tr('正在连接')
    trigger.title = current().name + ' · ' + status
    get('#chatStatus').textContent = me ? '' : status
    box.setAttribute('aria-label', current().name + ' · ' + tr('同镇聊天'))
    update()
  }

  // 比赛和室内界面占用左下角，短暂预览仍可见，回到街道后可在原处翻阅完整记录。
  const preview = document.createElement('div')
  preview.id = 'chatPreview'
  preview.hidden = true
  document.body.append(preview)
  let timer
  function append({ from, at, text }, replay = false) {
    const key = from + '-' + at
    if (seen.has(key)) return
    const mine = me === from
    const row = document.createElement('article')
    row.dataset.message = key
    if (mine) row.className = 'own'
    const sender = document.createElement('b'),
      time = document.createElement('time'),
      body = document.createElement('bdi')
    sender.textContent = mine ? tr('我') : nickname(from)
    time.dateTime = new Date(at).toISOString()
    time.textContent = format.format(at)
    body.textContent = text
    row.append(time, sender, body)
    const after = [...log.children].find((el) => el.querySelector('time').dateTime > time.dateTime)
    log.insertBefore(row, after || null)
    seen.add(key)
    if (log.childElementCount > 60) {
      seen.delete(log.firstElementChild.dataset.message)
      log.firstElementChild.remove()
    }
    if (following || mine) latest()
    else if (!replay) {
      unread = Math.min(60, unread + 1)
      badge.textContent = '↓ ' + tr('新消息') + ' ' + unread
      badge.hidden = false
    }
    if (!mine && !replay && !box.getClientRects().length) {
      preview.textContent = sender.textContent + '　' + text
      preview.hidden = false
      clearTimeout(timer)
      timer = setTimeout(() => {
        preview.hidden = true
      }, 4500)
    }
  }

  trigger.addEventListener('click', () => edit(form.hidden))
  document.addEventListener(
    'pointerdown',
    (e) => {
      tabbing = false
      if (!box.contains(e.target)) edit(false)
    },
    true
  )
  box.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !box.contains(e.relatedTarget)) edit(false)
  })
  // 键盘 Tab 选中的按钮保留原生回车操作。鼠标刚点过的街头按钮不再截获回车。
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab') tabbing = true
    },
    true
  )
  document.addEventListener('keydown', (e) => {
    if (
      e.key !== 'Enter' ||
      e.repeat ||
      e.defaultPrevented ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.shiftKey ||
      !available() ||
      e.target.isContentEditable ||
      e.target.closest('input, textarea, select, a, dialog') ||
      (tabbing && e.target.closest('button'))
    )
      return
    e.preventDefault()
    edit(true)
  })
  box.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (composing || e.isComposing || e.keyCode === 229) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (form.hidden) e.target.blur()
      else edit(false)
    } else if (e.key === 'Enter' && (e.target === input || e.target === log)) {
      e.preventDefault()
      if (e.repeat) return
      if (e.target === log) edit(true)
      else if (!input.value.trim()) edit(false)
      else if (!submit.disabled) form.requestSubmit()
    }
  })
  box.addEventListener('keyup', (e) => e.stopPropagation())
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
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (composing || submit.disabled) return
    const origin = generation,
      draft = input.value
    pending = true
    error.textContent = ''
    update()
    try {
      await send(draft.trim())
      if (origin === generation && draft === input.value) {
        input.value = ''
        edit(false)
      }
    } catch (e) {
      if (origin === generation) error.textContent = e.message
    } finally {
      if (origin === generation) {
        pending = false
        update()
      }
    }
  })
  return {
    connection,
    history: (list) => list.forEach((m) => append(m, true)),
    receive: (m) => append(m),
  }
}
