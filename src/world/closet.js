/** @file 玩家自己选择的外观，记在浏览器本地，街上、滑雪和小屋共用。 */

import { isLook } from '../shared/look.js'

const KEY = 'alpenlicht-look'

// 没有选过衣服时为空，角色按旅人标识使用默认配色。
let look = null,
  temporary = false
try {
  const saved = JSON.parse(localStorage.getItem(KEY))
  if (isLook(saved)) look = saved
} catch {
  // 浏览器禁用本地存储或内容损坏时按默认外观开始。
}

/**
 * 查询自己选择的外观。
 * @returns {?{coat: string, scarf: string, hat: string}} 从未选过时为空。
 */
export const ownLook = () => look

/**
 * 重新打开衣柜时仍要提醒玩家上次写入失败。
 * @returns {boolean} 当前搭配是否只在本页生效。
 */
export const temporaryLook = () => temporary

/**
 * 换上一套外观并记住选择，下一次上报时发给服务器。
 * @param {{coat: string, scarf: string, hat: string}} next 白名单内的外观编号。
 * @returns {boolean} 选择合法且已保存到浏览器时为真。
 */
export function wear(next) {
  if (!isLook(next)) return false
  look = { coat: next.coat, scarf: next.scarf, hat: next.hat }
  try {
    localStorage.setItem(KEY, JSON.stringify(look))
    temporary = false
  } catch {
    // 无法保存时仍在当前页面生效。
    temporary = true
  }
  return !temporary
}
