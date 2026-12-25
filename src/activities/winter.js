/** @file 两个小镇挑战共用的开局、暂停与结算界面。仅进入活动时加载。 */

import { t as tr } from '../i18n.js'

const button = (cmd, label, cls = '') =>
  `<button type="button" data-round="${cmd}" class="${cls}">${label}</button>`
const icons = {
  river: '<path d="M12 2v3m-5 0h10M8 5 5 10l2 8h10l2-8-3-5m-8 13-2 3h12l-2-3M5 10h14M12 10v8"/>',
  curl: '<path d="M4 12q0-4 8-4t8 4v4q0 4-8 4t-8-4zm0 1q8 4 16 0M10 9V5h7M7 6h2"/>',
}
const gameKeys = /^(Arrow(Up|Down|Left|Right)|Key[WASDQE]|Space|Shift(Left|Right))$/

/**
 * 在受限制的浏览器中存储不可用也允许游玩。每个难度只保留一个数值。
 * @param {string} id 活动和难度对应的记录名。
 * @param {number} [value] 非负整数，省略时只读。
 * @returns {number} 本机记录，首次进入时为零。
 */
export function record(id, value) {
  try {
    const key = 'alpen.winter.v1.' + id
    if (value !== undefined) localStorage.setItem(key, String(value))
    const n = Number(localStorage.getItem(key))
    return Number.isSafeInteger(n) && n >= 0 ? n : 0
  } catch {
    return 0
  }
}

/**
 * 进入挑战，接管漫游画布直至退出。模型、场景、按键状态和监听器均按局分配。
 * @param {object} engine 当前小镇的漫游控制器。
 * @param {object} module 按需加载的玩法模块，包含说明和开局工厂。
 * @param {Function} onExit 返回街头时恢复礼物队列。
 * @returns {void}
 */
export function openWinter(engine, { guide, createRound }, onExit) {
  const root = document.getElementById('winter')
  const world = document.getElementById('world')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const life = new AbortController()
  const keys = new Set()
  const river = guide.id === 'river'
  const day = new Date()
  const today = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate()
  const newSeed = () => Math.floor(Math.random() * 0x7fffffff) + 1
  let seed = river ? today : newSeed(),
    level = 1,
    round,
    listeners,
    mode,
    currentLevel,
    currentSeed
  root.className = guide.id
  root.innerHTML = `<div class="w-game"></div>
    <div class="w-nav">${button('pause', tr('<i></i>暂停', '<i></i>Pause', '<i></i>Pause', '<i></i>Pause', '<i></i>Pausa'))}${button('leave', tr('退出', 'Exit', 'Ende', 'Quitter', 'Esci'))}</div>
    <div class="w-cover"><div class="w-card" role="dialog" aria-labelledby="w-title"></div></div>`
  const game = root.querySelector('.w-game')
  const cover = root.querySelector('.w-cover')
  const card = root.querySelector('.w-card')
  const nav = root.querySelector('.w-nav')
  function clearControls() {
    keys.clear()
    round?.resetInput()
  }
  function layer(next) {
    clearControls()
    mode = next
    root.dataset.phase = mode
    cover.hidden = mode === 'play'
    game.inert = !cover.hidden
    nav.hidden = !cover.hidden
    // 弹窗只保留场地背景，收起上一投的操作和计分，避免在结算时显示过期回合。
    game.hidden = mode !== 'play'
    root.focus({ preventScroll: true })
  }
  function cardView(next, title, details, actions, small = '') {
    layer(next)
    card.innerHTML = `<div class="w-kicker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${icons[guide.id]}</svg>${guide.place} <i></i> ${guide.subtitle}</div>
      <h2 id="w-title">${title}</h2>${details}
      <div class="w-options">${actions}</div>${small}`
    card.scrollTop = 0
  }
  function lobby() {
    const choices = guide.levels
      .map(
        (name, i) =>
          `<button data-round="level" data-level="${i}" aria-pressed="${i === level}">${name}</button>`
      )
      .join('')
    const best = guide.best(level)
    cardView(
      'lobby',
      guide.title,
      `<p>${guide.intro}</p>
      <div class="w-levels">${choices}</div>
      <div class="w-challenge">${guide.notes[level]}</div>
      ${river ? `<div class="w-seed"><span>${seed === today ? tr('今日水路 · {0} 月 {1} 日', 'Today · {0}/{1}', 'Heute · {1}.{0}.', 'Jour · {1}/{0}', 'Oggi · {1}/{0}', day.getMonth() + 1, day.getDate()) : tr('随机水路 · ', 'Random · ', 'Zufällig · ', 'Aléatoire · ', 'Casuale · ') + String(seed).slice(-5)}</span>${button('seed', seed === today ? tr('换条水路 ↻', 'New course ↻', 'Neue Route ↻', 'Autre parcours ↻', 'Cambia rotta ↻') : tr('回到今日水路', 'Today’s course', 'Tagesroute', 'Parcours du jour', 'Percorso di oggi'))}</div>` : ''}
      ${best ? `<small class="w-best">${best}</small>` : ''}
      <div class="w-how">${guide.tips}</div>`,
      button('start', guide.start, 'w-primary'),
      `<div class="w-foot">${button('walk', guide.stroll)}${button('exit', tr('返回小镇', 'Back to town', 'Zurück zum Ort', 'Au village', 'Al paese'))}</div>`
    )
  }
  function pause(leaving = false) {
    if (mode !== 'play') return
    cardView(
      'pause',
      leaving
        ? tr(
            '要结束这一场吗？',
            'End this game?',
            'Spiel beenden?',
            'Quitter la partie ?',
            'Terminare la partita?'
          )
        : tr('暂停中', 'Paused', 'Pause', 'En pause', 'Pausa'),
      `<p>${leaving ? tr('本场进度不会保存。', 'This game won’t be saved.', 'Diese Runde wird nicht gespeichert.', 'Cette partie ne sera pas sauvegardée.', 'Questa partita non verrà salvata.') : guide.intro}</p><div class="w-how">${guide.tips}</div>`,
      button('resume', tr('继续', 'Resume', 'Weiter', 'Reprendre', 'Riprendi'), 'w-primary') +
        button('again', tr('重新开始', 'Restart', 'Neu starten', 'Recommencer', 'Ricomincia')) +
        button('exit', tr('返回小镇', 'Back to town', 'Zurück zum Ort', 'Au village', 'Al paese'))
    )
  }
  function finish({ title, body, next }) {
    cardView(
      next ? 'between' : 'finish',
      title,
      body,
      next
        ? button('advance', next, 'w-primary') +
            button('exit', tr('返回小镇', 'Back to town', 'Zurück zum Ort', 'Au village', 'Al paese'))
        : button(
            'again',
            river
              ? tr('同路再战', 'Retry this course', 'Route wiederholen', 'Même parcours', 'Stesso percorso')
              : tr('再来一场', 'Play again', 'Noch mal', 'Rejouer', 'Rigioca'),
            'w-primary'
          ) +
            button('settings', tr('选择难度', 'Difficulty', 'Stufe wählen', 'Difficulté', 'Difficoltà')) +
            button('exit', tr('返回小镇', 'Back to town', 'Zurück zum Ort', 'Au village', 'Al paese')),
      !next && river
        ? button(
            'random',
            tr(
              '换一条水路出发',
              'Start a new course',
              'Neue Route starten',
              'Nouveau parcours',
              'Parti su un nuovo percorso'
            ),
            'w-text'
          )
        : ''
    )
  }
  function disposeRound() {
    listeners?.abort()
    round?.dispose()
    round = null
    game.replaceChildren()
  }
  function prepare() {
    disposeRound()
    currentLevel = level
    currentSeed = seed
    listeners = new AbortController()
    round = createRound({ root: game, level, seed, reduce, keys, finish, signal: listeners.signal })
  }
  function begin(restart = false) {
    if (restart || level !== currentLevel || seed !== currentSeed) prepare()
    layer('play')
    round.start()
  }
  function close(walk) {
    clearControls()
    life.abort()
    engine.showChallenge(null)
    disposeRound()
    root.hidden = true
    root.replaceChildren()
    world.classList.remove('in-winter')
    if (walk) engine.explore()
    else document.getElementById('explore').focus({ preventScroll: true })
    onExit()
  }
  let lastMode, lastAspect, lastWidth
  function frame(renderer, dt, aspect) {
    // 漫游引擎可自动降低分辨率，画布清空后宽高比不变。暂停时也要补画这一帧。
    const width = renderer.domElement.width
    const idle = mode !== 'play' && mode !== 'lobby'
    if (idle && lastMode === mode && lastAspect === aspect && lastWidth === width) return
    lastMode = mode
    lastAspect = aspect
    lastWidth = width
    if (mode === 'play') round.step(dt)
    round.render(renderer, mode === 'play' || mode === 'lobby' ? dt : 0, aspect, mode)
  }
  function command(e) {
    const b = e.target.closest('[data-round]')
    if (!b) return
    switch (b.dataset.round) {
      case 'level':
        if (level === Number(b.dataset.level)) break
        level = Number(b.dataset.level)
        if (river) prepare()
        lobby()
        break
      case 'seed':
        seed = seed === today ? newSeed() : today
        prepare()
        lobby()
        break
      case 'start':
        begin()
        break
      case 'pause':
        pause()
        break
      case 'leave':
        pause(true)
        break
      case 'resume':
        layer('play')
        break
      case 'again':
        if (!river) seed = newSeed()
        begin(true)
        break
      case 'random':
        seed = newSeed()
        begin(true)
        break
      case 'advance':
        layer('play')
        round.advance()
        break
      case 'settings':
        prepare()
        lobby()
        break
      case 'walk':
        close(true)
        break
      case 'exit':
        close(false)
        break
    }
  }
  function keyDown(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const key = e.code
    if (key === 'Escape' || key === 'KeyP') {
      e.preventDefault()
      if (e.repeat) return
      if (mode === 'play') pause()
      else if (mode === 'pause') layer('play')
      else if (key === 'Escape') close(false)
      return
    }
    if (mode !== 'play' || !gameKeys.test(key)) return
    if (e.target.type === 'range' && key.startsWith('Arrow')) return
    e.preventDefault()
    if (!e.repeat) round.key?.(key)
    keys.add(key)
  }
  try {
    prepare()
    root.hidden = false
    world.classList.add('in-winter')
    engine.showChallenge(frame)
    lobby()
  } catch (err) {
    close(false)
    throw err
  }
  const options = { signal: life.signal }
  window.addEventListener(
    'resize',
    () => {
      lastAspect = null
    },
    options
  )
  root.addEventListener('click', command, options)
  root.addEventListener('contextmenu', (e) => e.preventDefault(), options)
  window.addEventListener('keydown', keyDown, options)
  window.addEventListener('keyup', (e) => keys.delete(e.code), options)
  window.addEventListener('blur', () => pause(), options)
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause()
    },
    options
  )
}
