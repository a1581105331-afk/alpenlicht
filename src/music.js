/** @file 将街景、小屋和比赛的实际可见性同步到播放器。 */
import { createPlayer, musicScene } from './music-player.js'
import { mountMusicControls } from './music-controls.js'

/**
 * 页面初始化时绑定一次音乐控件，后续切镇只更新曲目。
 * @param {Function} getTown 取得当前游览镇的下标。
 * @returns {Function} 切镇完成后同步场景的函数。
 */
export function mountMusic(getTown) {
  const room = document.getElementById('room')
  const race = document.getElementById('race')
  const winter = document.getElementById('winter')
  let notify
  const player = createPlayer({
    tracks: MUSIC_TRACKS,
    notify: (state) => notify(state),
    saveData: navigator.connection?.saveData,
  })
  notify = mountMusicControls({
    toggle: player.toggle,
    setVolume: player.setVolume,
    onInteract: player.unlock,
  })
  function gesture(e) {
    if (e.target.closest?.('#music') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (player.status() === 'waiting') player.unlock()
  }
  // 在真实手势的同步调用栈内解锁。浏览器暂时限制播放时，下一次手势可再次尝试。
  for (const event of ['click', 'keydown', 'pointerup']) window.addEventListener(event, gesture, true)
  let away = false
  function sync() {
    const scene = musicScene({
      town: getTown(),
      room: !room.hidden,
      race: !race.hidden,
      winter: !winter.hidden && !winter.classList.contains('summit'),
    })
    player.sync(scene, away || document.hidden, !winter.hidden && winter.dataset.phase === 'pause')
  }
  // 只监听固定容器的显隐。比赛每帧改分、房间拖拽以及街头互动都不会触发解码。
  const observer = new MutationObserver(sync)
  for (const el of [room, race, winter]) observer.observe(el, { attributeFilter: ['hidden', 'data-phase'] })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', () => {
    away = true
    sync()
  })
  window.addEventListener('pageshow', () => {
    away = false
    sync()
  })
  sync()
  return sync
}
