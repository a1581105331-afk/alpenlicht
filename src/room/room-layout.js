/** @file 房间的主题、预设家具和二维布局约束。横纵坐标分别按房间宽高的百分比存储。 */
import { tr } from './room-copy.js'

/**
 * 主题名，数组下标对应存档中的 theme。
 * @type {string[]}
 */
export const themes = [
  tr('焦糖暖木'),
  tr('冬青绒绿'),
  tr('蓝调雪夜'),
  tr('午夜星光'),
  tr('姜糖奶油'),
  tr('薄荷晨光'),
]

/**
 * 按楼栋编号索引的内景名称，换装时保留建筑外壳。
 * @type {string[]}
 */
export const interiors = [
  tr('雪松三角屋架'),
  tr('鹿角金厅'),
  tr('石泉拱廊'),
  tr('雪绒花温室'),
  tr('林间观景台'),
  tr('圆糖烘焙坊'),
]

/**
 * 楼栋到推荐主题编号的映射。
 * @type {number[]}
 */
export const recommended = [0, 1, 2, 5, 3, 4]

/**
 * 根据镇内房号定位楼栋，每栋四间。
 * @param {number} index 从 0 开始的镇内房号。
 * @returns {number} 楼栋编号 0 至 5，非法房号回退至首栋。
 */
export const buildingOf = (index) =>
  Number.isInteger(index) && index >= 0 && index < 24 ? Math.floor(index / 4) : 0

const aspect = (p) => (p.id === 'photo' ? 1.42 : p.id === 'card' ? 1.62 : 1)
const between = (n, min, max) => Math.min(max, Math.max(min, n))
const ratio = 760 / 442

/**
 * 计算旋转后的包围框。对角线超高时仅缩小显示尺寸，保留用户设定的宽度。
 * @param {{id:string,w:number,rot?:number}} p 摆件、宽度百分比与旋转角度。
 * @returns {{width:number,height:number,half:number,v:number}} 显示宽高和旋转后半宽、半高的百分比。
 */
export function footprint(p) {
  const a = ((p.rot || 0) * Math.PI) / 180,
    s = Math.abs(Math.sin(a)),
    c = Math.abs(Math.cos(a))
  const horizontal = c + s / aspect(p),
    vertical = (s + c / aspect(p)) * ratio
  const width = Math.min(p.w, 100 / vertical)
  return {
    width,
    height: (width * ratio) / aspect(p),
    half: (width * horizontal) / 2,
    v: (width * vertical) / 2,
  }
}

/**
 * 按旋转后的包围框将摆件约束在室内。
 * @param {Object} p 会被原地修正宽度和中心坐标的摆件。
 * @returns {Object} 传入的摆件本身。
 */
export function limit(p) {
  p.w = between(p.w, p.id === 'card' ? 22 : 7, 58)
  const { half, v } = footprint(p)
  p.x = between(p.x, half, 100 - half)
  p.y = between(p.y, v, 100 - v)
  return p
}

/**
 * 挂在墙上的摆件编号。新摆放时放在画面上方，3D 房间里贴在后墙，其余摆件落在地上。
 * @type {Set<string>}
 */
export const wallItems = new Set([
  'card',
  'photo',
  'sticker',
  'star',
  'wreath',
  'stocking',
  'clock',
  'bell',
  'moon',
  'cloud',
  'snowflake',
  'scarf',
  'hanging',
  'mittens',
  'fairy',
])

const pack = (name, theme, objects) => ({
  name,
  theme,
  objects: objects.map(([id, x, y, w, rot = 0, flip = false]) => limit({ id, x, y, w, rot, flip, text: '' })),
})

/**
 * 整屋搭配模板，编辑前须复制其中的摆件。
 * @type {Object[]}
 */
export const rooms = [
  pack(tr('壁炉前夜'), 0, [
    ['wreath', 14, 34, 14],
    ['star', 32, 24, 10],
    ['bell', 67, 26, 10],
    ['tree', 82, 50, 34],
    ['fire', 50, 61, 30],
    ['stocking', 41, 53, 9],
    ['stocking', 58, 53, 9, 0, true],
    ['chair', 17, 67, 25],
    ['bear', 18, 62, 10],
    ['gift', 76, 79, 16],
    ['ginger', 87, 80, 12],
    ['cat', 33, 81, 13],
  ]),
  pack(tr('冬青书房'), 1, [
    ['clock', 50, 27, 14],
    ['hanging', 60, 18, 10],
    ['books', 83, 54, 31],
    ['lamp', 36, 51, 26],
    ['chair', 23, 67, 24],
    ['bunny', 23, 62, 11],
    ['fern', 67, 68, 17],
    ['table', 47, 65, 31],
    ['cocoa', 39, 52, 10],
    ['cake', 54, 51, 12],
    ['gift', 84, 81, 14],
  ]),
  pack(tr('雪场归来'), 2, [
    ['snowflake', 38, 24, 14],
    ['snowflake', 55, 28, 10],
    ['snowflake', 69, 18, 12],
    ['skis', 84, 50, 33, 10],
    ['scarf', 27, 31, 12],
    ['mittens', 94, 24, 10],
    ['sled', 21, 69, 28],
    ['penguin', 20, 55, 13],
    ['snowman', 62, 63, 26],
    ['skates', 42, 76, 15],
    ['lantern', 78, 75, 15],
  ]),
  pack(tr('流星来信'), 3, [
    ['cloud', 31, 33, 16],
    ['moon', 70, 34, 16],
    ['star', 58, 24, 10],
    ['telescope', 47, 57, 28],
    ['books', 15, 61, 23],
    ['globe', 15, 38, 11],
    ['chair', 81, 66, 24],
    ['fairy', 81, 60, 11],
    ['lantern', 64, 71, 15],
    ['cat', 34, 78, 15],
  ]),
  pack(tr('糖霜工坊'), 4, [
    ['clock', 42, 24, 14],
    ['cane', 53, 27, 10, 15],
    ['wreath', 61, 19, 9],
    ['table', 46, 60, 44],
    ['mixer', 33, 42, 16],
    ['pie', 47, 47, 13],
    ['jar', 59, 46, 11],
    ['tree', 88, 58, 25],
    ['tray', 49, 81, 17, -7],
    ['ginger', 71, 71, 18],
    ['bear', 19, 78, 16],
  ]),
  pack(tr('冬日暖房'), 5, [
    ['hanging', 23, 19, 19],
    ['hanging', 76, 15, 15],
    ['bell', 52, 19, 11],
    ['bench', 48, 60, 38],
    ['bunny', 39, 51, 13],
    ['poinsettia', 19, 63, 22],
    ['fern', 78, 62, 24],
    ['fairy', 58, 39, 9],
    ['watering', 63, 78, 16, 0, true],
    ['deer', 31, 79, 17],
    ['lantern', 86, 79, 13],
  ]),
]

/**
 * 重建旧版的初始陈设，用于识别旧存档中的默认位置。
 * @param {number} [n=0] 样板序号，每四组循环一次。
 * @returns {Object[]} 独立的摆件列表。
 */
export function sample(n = 0) {
  const set = [
    ['chair', 'cat', 'gift', 'wreath'],
    ['books', 'bear', 'cake', 'clock'],
    ['chair', 'bunny', 'ginger', 'bell'],
    ['lamp', 'deer', 'cocoa', 'stocking'],
  ][n % 4]
  return pack('', 0, [
    ['photo', 50, 26, 23],
    [set[3], 32, 26, 12],
    ['tree', 81, 52, 35],
    ['fire', 50, 63, 30],
    [set[0], 17, 69, 25],
    ['stocking', 40, 61, 8],
    ['gift', 88, 80, 13],
    [set[2], 76, 80, 12],
    [set[1], 31, 81, 14],
  ]).objects
}

/**
 * 为尚未保存的房间生成稳定的初始布置。
 * @param {number} [town=0] 预留的小镇编号，当前只按楼栋选择主题。
 * @param {number} [index=0] 镇内房号。
 * @returns {{theme:number,objects:Object[]}} 主题与可编辑的摆件副本。
 */
export function welcome(town = 0, index = 0) {
  const theme = recommended[buildingOf(index)]
  return { theme, objects: rooms[theme].objects.map((p) => ({ ...p })) }
}

const signature = (p) => [p.id, p.x.toFixed(3), p.y.toFixed(3), p.w, p.rot || 0, !!p.flip].join('/')
// 兼容旧版窗户位置。离开默认位置的摆件会被识别为个人布置。
const starters = [0, 1, 2, 3].flatMap(sample).concat(
  pack('', 0, [
    ['wreath', 50, 26, 18],
    ['clock', 48, 24, 16],
    ['hanging', 68, 20, 14],
    ['wreath', 67, 25, 10],
    ['mittens', 79, 29, 11],
    ['clock', 42, 24, 15],
    ['cane', 55, 27, 12, 15],
  ]).objects
)
const slots = new Set(
  rooms
    .flatMap((r) => r.objects)
    .concat(starters)
    .map(signature)
)

/**
 * 套用模板时保留照片、留言、用户修改过的摆件以及重复件。每个默认位置只替换一次。
 * @param {{objects:Object[]}} template 待应用的整屋搭配。
 * @param {Object[]} objects 当前房间中的摆件。
 * @returns {Object[]|null} 模板副本和保留的原摆件，超过 35 件则返回 null。
 */
export function furnish(template, objects) {
  const replaced = new Set()
  const kept = objects.filter((p) => {
    if (p.custom || p.tone || p.src || p.text || p.id === 'card' || p.id === 'sticker') return true
    const key = signature(p)
    if (!slots.has(key) || replaced.has(key)) return true
    replaced.add(key)
    return false
  })
  if (kept.length + template.objects.length > 35) return null
  return [...template.objects.map((p) => ({ ...p })), ...kept]
}
