/** @file 从当前场景选择一首配乐。只解码当前曲目，换场时短暂保留上一首做淡出。 */

import { t as tr } from './i18n.js'

const preference = 'alpen.music.v1'
const normalVolume = 0.38
const fade = 1.4
const titles = {
  summit: tr(
    '钟楼初雪',
    'First Snow at the Tower',
    'Erster Schnee am Turm',
    'Première neige au clocher',
    'Prima neve al campanile'
  ),
  valley: tr('霞谷灯影', 'Valley Lights', 'Lichter im Tal', 'Lueurs de la vallée', 'Luci nella valle'),
  pines: tr(
    '松林月色',
    'Moonlit Pines',
    'Kiefern im Mondlicht',
    'Pins au clair de lune',
    'Pini al chiaro di luna'
  ),
  cabin: tr(
    '炉边可可',
    'Fireside Cocoa',
    'Kakao am Kamin',
    'Chocolat au coin du feu',
    'Cioccolata al camino'
  ),
  ski: tr('飞过雪脊', 'Over the Ridge', 'Über den Grat', 'Par-delà la crête', 'Oltre la cresta'),
  river: tr(
    '七桥逐灯',
    'Lanterns at Seven Bridges',
    'Lichter an sieben Brücken',
    'Lanternes des sept ponts',
    'Lanterne dei sette ponti'
  ),
  curl: tr('冰面弧线', 'Arcs on Ice', 'Kurven auf dem Eis', 'Courbes sur glace', 'Curve sul ghiaccio'),
}

// 低采样率可减少常驻内存。部分浏览器只接受输出设备的默认采样率。
function audioContext() {
  try {
    return new AudioContext({ sampleRate: 32000 })
  } catch (error) {
    if (error.name !== 'NotSupportedError') throw error
    return new AudioContext()
  }
}

/**
 * 同一时刻只能有一个主场景。重开比赛、查看地图和打开对话框不会重新起曲。
 * @param {object} state 当前小镇、室内、滑雪及冬季挑战状态。
 * @returns {string} 构建产物中的配乐键名。
 */
export function musicScene({ town, room, race, winter }) {
  if (room) return 'cabin'
  if (winter) return town === 1 ? 'river' : 'curl'
  if (race) return 'ski'
  return ['summit', 'valley', 'pines'][town]
}

/**
 * 管理音频上下文、切歌、音量和持久偏好。构造期间不请求音频，不尝试自动播放。
 * @param {object} options 资源地址、状态通知和可替换的浏览器接口。
 * @returns {object} 场景同步、手势解锁、静音和调节音量的方法。
 */
export function createPlayer({
  tracks,
  notify,
  getStorage = () => localStorage,
  saveData = false,
  createContext = audioContext,
  request = fetch,
}) {
  let volume = normalVolume,
    enabled = !saveData
  try {
    const saved = JSON.parse(getStorage().getItem(preference))
    if (typeof saved?.enabled === 'boolean') enabled = saved.enabled
    if (Number.isFinite(saved?.volume) && saved.volume >= 0 && saved.volume <= 1) volume = saved.volume
    if (!volume) enabled = false
  } catch {
    // 无痕窗口或关闭站点存储后，偏好只在本页生效。
  }
  let scene,
    context,
    master,
    active,
    outgoing,
    pending,
    failed = false,
    hidden = false,
    quiet = false
  const positions = new Map()
  function status() {
    if (!enabled) return 'muted'
    if (hidden) return 'paused'
    if (failed) return 'error'
    if (context?.state !== 'running') return 'waiting'
    return active?.key === scene ? 'playing' : 'loading'
  }
  function publish() {
    notify({ scene, title: titles[scene], enabled, volume, status: status() })
  }
  function save() {
    try {
      getStorage().setItem(preference, JSON.stringify({ enabled, volume }))
    } catch {}
  }
  function cancelLoad() {
    pending?.abort()
    pending = null
  }
  function adjust() {
    if (!master) return
    const gain = enabled && !hidden ? volume * (quiet ? 0.28 : 1) : 0
    master.gain.setTargetAtTime(gain, context.currentTime, 0.035)
  }
  function retire() {
    if (!active) return
    if (outgoing) {
      outgoing.source.stop()
      outgoing.node.disconnect()
    }
    const old = active
    active = null
    outgoing = old
    const now = context.currentTime
    positions.set(old.key, (now - old.started + old.offset) % old.source.buffer.duration)
    // 快速往返时从当前淡入进度衔接，防止刚起的声音突然变大。
    const gain = old.node.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(Math.min(1, (now - old.started) / fade), now)
    gain.linearRampToValueAtTime(0, now + fade)
    old.source.onended = () => {
      old.source.disconnect()
      old.node.disconnect()
      if (outgoing === old) outgoing = null
    }
    old.source.stop(now + fade)
  }
  function start(key, buffer) {
    const source = context.createBufferSource()
    const node = context.createGain()
    source.buffer = buffer
    source.loop = true
    source.connect(node)
    node.connect(master)
    retire()
    const now = context.currentTime
    const offset = positions.get(key) || 0
    node.gain.setValueAtTime(0, now)
    node.gain.linearRampToValueAtTime(1, now + fade)
    source.start(now, offset)
    active = { key, source, node, started: now, offset }
  }
  async function load(key) {
    const job = new AbortController()
    pending = job
    try {
      const response = await request(tracks[key], { signal: job.signal })
      if (!response.ok)
        throw new Error(
          tr(
            '无法读取场景配乐',
            'Music unavailable',
            'Musik nicht verfügbar',
            'Musique indisponible',
            'Musica non disponibile'
          )
        )
      const bytes = await response.arrayBuffer()
      if (pending !== job) return
      const buffer = await context.decodeAudioData(bytes)
      // decodeAudioData 不能取消，切镇、静音或后台期间完成的旧解码一律丢弃。
      if (pending !== job) return
      start(key, buffer)
    } catch {
      if (pending !== job) return
      failed = true
      retire()
    } finally {
      if (pending === job) {
        pending = null
        publish()
      }
    }
  }
  function refresh() {
    if (enabled && !hidden && !failed && context?.state === 'running' && !pending && active?.key !== scene) {
      // 在淡出结束前返回原场景，复用已解码的缓冲区，避免重复请求同一首歌。
      if (outgoing?.key === scene) start(scene, outgoing.source.buffer)
      else void load(scene)
    }
    publish()
  }
  function resume() {
    if (!context || hidden || !enabled) return
    adjust()
    context.resume().then(refresh, refresh)
    refresh()
  }
  function unlock() {
    if (hidden || !enabled) return
    failed = false
    try {
      if (!context) {
        const ctx = createContext()
        master = ctx.createGain()
        master.gain.value = 0
        master.connect(ctx.destination)
        context = ctx
        context.onstatechange = refresh
      }
      resume()
    } catch {
      failed = true
      publish()
    }
  }
  function suspend() {
    cancelLoad()
    adjust()
    context?.suspend().catch(() => {})
    publish()
  }
  function setVolume(value) {
    if (!Number.isFinite(value)) return
    const wasMuted = !enabled
    volume = Math.max(0, Math.min(1, value))
    enabled = volume > 0
    save()
    if (!enabled) suspend()
    else if (wasMuted || status() === 'waiting' || status() === 'error') unlock()
    else {
      adjust()
      publish()
    }
  }
  function toggle() {
    if (enabled && (status() === 'playing' || status() === 'loading')) {
      enabled = false
      save()
      suspend()
    } else {
      enabled = true
      if (!volume) volume = normalVolume
      save()
      unlock()
    }
  }
  function sync(next, background = false, duck = false) {
    if (next !== scene) {
      cancelLoad()
      scene = next
      failed = false
    }
    const returning = hidden && !background
    hidden = background
    quiet = duck
    if (hidden) return suspend()
    if (returning && enabled && context) return resume()
    adjust()
    refresh()
  }
  return { sync, toggle, setVolume, unlock, status }
}
