/** @file 客户端语言选择与文案插值。Node 构建、游戏数据和服务端校验始终以简体中文为基准。 */
export const languages = {
  'zh-Hans': '简体中文',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
}
const supported = Object.keys(languages)
const preferenceKey = 'alpen.language.v1'

function normalize(tag) {
  const code = String(tag || '')
    .split(/[-_]/)[0]
    .toLowerCase()
  if (code === 'zh') return 'zh-Hans'
  return supported.includes(code) ? code : null
}
/** 链接和主动选择优先；多语地区先匹配浏览器。未命中网段时使用浏览器语言。 */
export function chooseLanguage(query, saved, preferred = [], region = []) {
  const choices = region.filter((code) => supported.includes(code))
  const browser = preferred.map(normalize).filter(Boolean)
  return (
    normalize(query) ||
    normalize(saved) ||
    browser.find((code) => choices.includes(code)) ||
    choices[0] ||
    browser[0] ||
    'en'
  )
}
async function current() {
  if (typeof window === 'undefined' || !window.navigator || !window.location) return 'zh-Hans'
  let saved
  try {
    saved = window.localStorage.getItem(preferenceKey)
  } catch {
    // 浏览器可能禁用站点存储，链接指定的语言仍然有效。
  }
  const nav = window.navigator
  const query = new URLSearchParams(window.location.search).get('lang')
  const preferred = nav.languages?.length ? nav.languages : [nav.language]
  let region = []
  if (!normalize(query) && !normalize(saved)) {
    try {
      const response = await fetch('/api/language', {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(1800),
      })
      const result = response.ok && (await response.json())
      if (Array.isArray(result.languages)) region = result.languages
    } catch {
      // 无网络、旧后端和不支持超时信号的浏览器仍可进入。
    }
  }
  return chooseLanguage(query, saved, preferred, region)
}
export const locale = await current()
const column = supported.indexOf(locale)
const fill = (text, values) =>
  values.length ? text.replace(/\{(\d+)\}/g, (token, n) => String(values[n] ?? token)) : text

/** 五列始终按简中、英、德、法、意排列。插值仅替换一次，不解读玩家自己输入的占位符。 */
export function t(zh, en, de, fr, it, ...values) {
  return fill([zh, en, de, fr, it][column] ?? zh, values)
}

/**
 * 为模块局部的静态文案创建字典。只翻译明确传入的消息键，不扫描玩家内容。
 * @param {string[][]} rows 每行依次为简中、英、德、法、意。
 * @returns {Function} 根据中文键取文案，后续参数依次替换 {0}、{1} 等占位符。
 */
export function messages(rows) {
  const words = new Map(rows.map((row) => [row[0], row[column] ?? row[0]]))
  return (key, ...values) => fill(words.get(key) ?? key, values)
}

/** 只在用户主动选择语言时保存偏好。切换后以新语言初始化所有延迟加载的场景。 */
export function changeLanguage(next, town, walking) {
  if (next === locale || !supported.includes(next)) return
  const url = new URL(window.location.href)
  url.searchParams.set('lang', next)
  try {
    window.localStorage.setItem(preferenceKey, next)
  } catch {
    // 仅本标签页保留 URL 参数。
  }
  try {
    window.sessionStorage.setItem('alpen.resumeLanguage', JSON.stringify({ town, walking, next }))
  } catch {
    // 无法记录镇号时沿用游戏常规的回家逻辑。
  }
  window.location.replace(url)
}

/** 一次性恢复切换语言前所在的小镇，不改变玩家的住址或其余标签页的视角。 */
export function resumeLanguage() {
  try {
    const key = 'alpen.resumeLanguage'
    const saved = JSON.parse(window.sessionStorage.getItem(key))
    window.sessionStorage.removeItem(key)
    if (saved?.next === locale && [0, 1, 2].includes(saved.town)) return saved
  } catch {
    // 存储被禁用或内容损坏时无需恢复。
  }
  return null
}
