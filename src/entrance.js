/** @file 在首次渲染前翻译入口的静态控件。昵称、聊天、留言等玩家内容尚未挂载。 */
import { changeLanguage, locale, languages } from './i18n.js'
import { tr } from './locales/entry.js'

/** 初始化浏览器与读屏语言，并且仅处理原始 HTML。 */
export function localizeEntry(position) {
  document.documentElement.lang = locale
  document.documentElement.style.setProperty('--view-chalet', JSON.stringify(tr('看房 ›')))
  document.documentElement.style.setProperty('--visit-chalet', JSON.stringify(tr('去门口 ›')))
  if (locale !== 'zh-Hans') {
    document.title = 'Alpenlicht · ' + tr('瑞士阿尔卑斯山')
    const root = document.getElementById('world')
    const labels = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = labels.nextNode(); node; node = labels.nextNode()) {
      const word = node.data.trim()
      if (word) node.data = node.data.replace(word, () => tr(word))
    }
    for (const element of root.querySelectorAll('[aria-label],[title]')) {
      for (const attribute of ['aria-label', 'title']) {
        if (element.hasAttribute(attribute))
          element.setAttribute(attribute, tr(element.getAttribute(attribute)))
      }
    }
    root.querySelector('.brand span').textContent = tr('瑞士阿尔卑斯山').toUpperCase()
  }
  const select = document.getElementById('language')
  select.setAttribute('aria-label', tr('语言'))
  select.title = tr('语言') + ' · Language'
  for (const [code, name] of Object.entries(languages)) {
    const option = new Option(name, code)
    option.lang = code
    select.add(option)
  }
  select.value = locale
  document.getElementById('languageCode').textContent = locale === 'zh-Hans' ? '中文' : locale.toUpperCase()
  select.addEventListener('keydown', (e) => e.stopPropagation())
  select.addEventListener('change', () => {
    const { town, walking } = position()
    changeLanguage(select.value, town, walking)
  })
}
