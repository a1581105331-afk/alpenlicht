/** @file 玩家自己选择的外观，记在浏览器本地，街上、滑雪和小屋共用。 */

import { isLook } from '../shared/look.js'

const KEY = 'alpenlicht-look'

// 没有选过衣服时为空，角色按旅人标识使用默认配色。
let look = null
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
 * 换上一套外观并记住选择，下一次上报时发给服务器。
 * @param {{coat: string, scarf: string, hat: string}} next 白名单内的外观编号。
 * @returns {void}
 */
export function wear(next) {
  if (!isLook(next)) return
  look = { coat: next.coat, scarf: next.scarf, hat: next.hat }
  try {
    localStorage.setItem(KEY, JSON.stringify(look))
  } catch {
    // 无法保存时仍在当前页面生效。
  }
}
