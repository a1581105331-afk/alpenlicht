/** @file 场景配乐的静音开关、曲名与音量控制。播放状态由播放器统一维护。 */

import { t as tr } from './i18n.js'
import './music-controls.css'

const labels = {
  waiting: tr('轻触播放', 'Tap to play', 'Zum Start tippen', 'Toucher pour écouter', 'Tocca per ascoltare'),
  loading: tr('正在加载', 'Loading', 'Lädt', 'Chargement', 'Caricamento'),
  playing: tr('正在播放', 'Playing', 'Wiedergabe', 'En écoute', 'In riproduzione'),
  paused: tr('已暂停', 'Paused', 'Pause', 'En pause', 'In pausa'),
  muted: tr('已静音', 'Muted', 'Stumm', 'Son coupé', 'Audio disattivato'),
  error: tr(
    '加载失败，请重试',
    'Failed · Retry',
    'Fehler · Neu laden',
    'Échec · Réessayer',
    'Errore · Riprova'
  ),
}

/**
 * 在各场景共用同一组音乐控件，进入小屋时随标题栏参与键盘焦点循环。
 * @param {object} options 播放器提供的回调。
 * @param {Function} options.toggle 切换静音、开始播放或重试加载。
 * @param {Function} options.setVolume 设置 0 到 1 的音量。
 * @param {Function} options.onInteract 在用户展开音量面板时解锁音频。
 * @returns {Function} 由播放器在曲目、播放状态或音量变化后调用的界面更新函数。
 */
export function mountMusicControls({ toggle, setVolume, onInteract }) {
  const root = document.createElement('div')
  root.id = 'music'
  root.hidden = true
  root.setAttribute('role', 'group')
  root.setAttribute(
    'aria-label',
    tr('背景音乐', 'Background music', 'Hintergrundmusik', 'Musique de fond', 'Musica di sottofondo')
  )
  root.innerHTML = `
    <button type="button" id="musicToggle">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3Z"/>
        <path class="music-wave" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>
        <path class="music-cross" d="m16 9.5 5 5m0-5-5 5"/>
        <path class="music-play" d="m16.5 8.5 5 3.5-5 3.5Z"/>
      </svg><span></span>
    </button>
    <button type="button" id="musicSettings" aria-expanded="false" aria-controls="musicPanel"
      title="${tr('曲目与音量', 'Track and volume', 'Titel und Lautstärke', 'Morceau et volume', 'Brano e volume')}" aria-label="${tr('曲目与音量', 'Track and volume', 'Titel und Lautstärke', 'Morceau et volume', 'Brano e volume')}">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </button>
    <div id="musicPanel" hidden>
      <div class="music-line" role="status"><b id="musicTitle"></b><span id="musicState"></span></div>
      <label class="music-line" for="musicVolume">${tr('音量', 'Volume', 'Lautstärke', 'Volume', 'Volume')}
        <input type="range" id="musicVolume" min="0" max="100" step="1" aria-label="${tr('背景音乐音量', 'Music volume', 'Musiklautstärke', 'Volume de la musique', 'Volume della musica')}"/>
        <span id="musicLevel" aria-hidden="true"></span>
      </label>
    </div>`
  const get = (id) => root.querySelector(id)
  const mute = get('#musicToggle'),
    settings = get('#musicSettings'),
    panel = get('#musicPanel'),
    volume = get('#musicVolume')
  function expand(show) {
    panel.hidden = !show
    settings.setAttribute('aria-expanded', String(show))
  }

  // 烘焙台会隐藏小屋标题栏，挑战结算会重建卡片。只观察容器切换，不监听每帧更新的比分。
  const room = document.getElementById('room')
  const winter = document.getElementById('winter')
  const header = new MutationObserver(dock)
  function dock() {
    header.disconnect()
    const cabin = room.querySelector('.lumi-room')
    if (cabin) header.observe(cabin, { attributeFilter: ['aria-labelledby'] })
    let host = document.body
    // 从漫游切到衣柜时，隐藏的是整个漫游面板，其标题栏自身没有 hidden。
    if (!room.hidden && cabin)
      host = [...cabin.querySelectorAll('.r-head')].find((bar) => !bar.closest('[hidden]'))
    else if (!winter.hidden) host = winter.dataset.phase === 'play' ? winter : winter.querySelector('.w-card')
    if (!host || root.parentNode === host) return
    expand(false)
    if (host.classList.contains('w-card')) host.prepend(root)
    else host.append(root)
  }
  const layout = new MutationObserver(dock)
  layout.observe(room, { childList: true, attributeFilter: ['hidden'] })
  layout.observe(winter, { childList: true, attributeFilter: ['hidden', 'data-phase'] })
  dock()

  mute.addEventListener('click', (e) => {
    toggle()
    if (e.detail) mute.blur()
  })
  settings.addEventListener('click', (e) => {
    expand(panel.hidden)
    if (!panel.hidden) {
      onInteract()
      if (!e.detail) volume.focus({ preventScroll: true })
    }
    if (e.detail) settings.blur()
  })
  volume.addEventListener('input', () => setVolume(volume.valueAsNumber / 100))
  volume.addEventListener('pointerup', () => volume.blur())
  root.addEventListener('keydown', (e) => {
    // 保留小屋的 Tab 焦点循环和游戏的 keyup，避免滑杆方向键或空格同时触发游戏动作。
    if (e.key !== 'Tab' && e.key !== 'Escape') e.stopPropagation()
  })
  // 指针调音结束后焦点已交还给游戏，此时 Esc 应仅关闭音量面板。
  document.addEventListener(
    'keydown',
    (e) => {
      if (panel.hidden || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      const keyboard = root.contains(document.activeElement)
      expand(false)
      if (keyboard) settings.focus({ preventScroll: true })
    },
    true
  )
  function outside(e) {
    if (!panel.hidden && !root.contains(e.target)) expand(false)
  }
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('focusin', outside, true)

  return ({ enabled, volume: value, scene, title, status }) => {
    const off = !enabled || status === 'muted'
    const retry = status === 'error'
    const action = off
      ? tr('开启', 'Enable music', 'Musik einschalten', 'Activer la musique', 'Attiva la musica')
      : retry
        ? tr('重试', 'Retry', 'Erneut', 'Réessayer', 'Riprova')
        : status === 'waiting'
          ? tr('播放', 'Play music', 'Musik spielen', 'Écouter la musique', 'Riproduci musica')
          : tr('静音', 'Mute music', 'Musik stummschalten', 'Couper la musique', 'Disattiva la musica')
    root.dataset.scene = scene
    root.dataset.status = off ? 'muted' : status
    get('#musicTitle').textContent = title
    get('#musicState').textContent = labels[root.dataset.status]
    mute.title = tr('{0}背景音乐 · {1}', '{0} · {1}', '{0} · {1}', '{0} · {1}', '{0} · {1}', action, title)
    mute.setAttribute('aria-label', mute.title)
    mute.querySelector('span').textContent = off
      ? tr('静音', 'Muted', 'Stumm', 'Muet', 'Muto')
      : retry
        ? tr('重试', 'Retry', 'Erneut', 'Réessayer', 'Riprova')
        : tr('音乐', 'Music', 'Musik', 'Musique', 'Musica')
    const level = Math.round(value * 100)
    volume.value = level
    volume.setAttribute('aria-valuetext', level + '%')
    get('#musicLevel').textContent = level + '%'
    root.hidden = false
  }
}
