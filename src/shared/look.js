/** @file 衣柜的外观白名单。浏览器用它画角色和选项，服务端用它校验玩家提交的选择。 */

/**
 * 外套颜色。编号会写入浏览器存储和实时消息，发布后只增加，不改名。
 * 前六种依次是没有选过衣服时按旅人标识分配的颜色，次序不能调整。
 */
export const coats = {
  berry: ['浆果红', 0xcf3134],
  pine: ['松针绿', 0x188877],
  tangerine: ['蜜柑橙', 0xf49a24],
  lake: ['湖水蓝', 0x3d70b6],
  plum: ['梅子红', 0xae4570],
  sprout: ['嫩芽绿', 0x89ae40],
  night: ['夜空蓝', 0x2b3c6b],
  lilac: ['丁香紫', 0x8d74c9],
  cocoa: ['可可棕', 0x8b5a3a],
  snow: ['奶油白', 0xefe4cf],
}
/** 围巾颜色，编号规则与外套相同。 */
export const scarves = {
  honey: ['蜂蜜黄', 0xffc34c],
  crimson: ['圣诞红', 0xa42623],
  cream: ['米白', 0xfff2d0],
  holly: ['冬青绿', 0x2f8a5b],
  ice: ['冰川蓝', 0x7cc8e6],
  rose: ['蔷薇粉', 0xf08ca0],
  violet: ['紫罗兰', 0x7b5cb8],
  pumpkin: ['南瓜橙', 0xee7d32],
  ash: ['烟灰', 0x8f99a8],
  ink: ['墨蓝', 0x2a3b5e],
}
/** 帽子样式。圣诞帽固定为红色，耳罩随围巾配色，其余随外套配色。 */
export const hats = {
  pompom: '绒球帽',
  santa: '圣诞帽',
  trapper: '护耳帽',
  beret: '贝雷帽',
  bear: '熊耳帽',
  muffs: '毛绒耳罩',
}
const parts = { coat: coats, scarf: scarves, hat: hats }
const listed = (list, value) => typeof value === 'string' && Object.hasOwn(list, value)

/**
 * 判断一套外观是否完整，且每一项都在白名单内。
 * @param {unknown} look 来自网络或本地存储的值。
 * @returns {boolean} 恰好包含 coat、scarf 和 hat 三项有效编号时为真。
 */
export const isLook = (look) =>
  !!look &&
  typeof look === 'object' &&
  Object.keys(look).length === 3 &&
  Object.entries(parts).every(([part, list]) => Object.hasOwn(look, part) && listed(list, look[part]))

/**
 * 补全一套外观。没有选过衣服的玩家、旧客户端和不认识的编号都按旅人标识取默认值。
 * @param {string} id 服务端分配的临时旅人标识，末两位决定默认配色。
 * @param {?{coat: string, scarf: string, hat: string}} [look] 玩家选择的外观。
 * @returns {{coat: string, scarf: string, hat: string}} 可以直接绘制的外观编号。
 */
export function dressed(id, look) {
  const n = parseInt(id.slice(-2), 16) % 6 || 0
  return {
    coat: listed(coats, look?.coat) ? look.coat : Object.keys(coats)[n],
    scarf: listed(scarves, look?.scarf) ? look.scarf : n % 3 === 2 ? 'crimson' : 'honey',
    hat: listed(hats, look?.hat) ? look.hat : 'pompom',
  }
}
