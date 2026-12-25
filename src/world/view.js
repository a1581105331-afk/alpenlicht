/** @file 街上和小屋共用的第一、第三人称选择，记在浏览器本地。 */

const KEY = 'alpenlicht-view'

// 浏览器禁用本地存储时，选择只在当前页面有效。
let third = false
try {
  third = localStorage.getItem(KEY) === 'third'
} catch {
  // 读不到时按默认的第一人称开始。
}

/**
 * 查询当前选择的视角。
 * @returns {boolean} 选择第三人称时为真，默认为第一人称。
 */
export const thirdPerson = () => third

/**
 * 更换视角并记住选择，街上和小屋随后都按它显示。
 * @param {boolean} next 是否使用第三人称。
 * @returns {boolean} 更换后的选择。
 */
export function chooseView(next) {
  third = next
  try {
    localStorage.setItem(KEY, third ? 'third' : 'first')
  } catch {
    // 无法保存时仍切换本次视角。
  }
  return third
}
