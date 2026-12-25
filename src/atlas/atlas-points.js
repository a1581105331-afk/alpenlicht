/** @file 把小镇布局、点灯状态与实时旅人位置整理成导览目的地。 */

import { districts } from '../world/districts.js'
import { doorAt } from '../world/paths.js'
import { outings } from '../world/terrain.js'
import { guides } from '../activities/guides.js'
import { nickname } from '../world/visitors.js'

/**
 * 按住宅编号排列的外观与室内提示，地图和挑房界面共用。
 * @type {string[]}
 */
export const lodgeNotes = [
  '三角木屋 · 雪松山景',
  '铜顶角塔 · 鹿角金厅',
  '石砌城堡 · 泉水拱廊',
  '玻璃穹顶 · 冬日花房',
  '错层露台 · 林海全景',
  '姜饼糖屋 · 圆窗雪橇',
]

/**
 * 生成导览分组。pin 标注建筑或向导的位置，at 指向可以抵达的路面。
 *
 * @param {number} t 小镇索引，0 至 2。
 * @param {string[]} homes 按楼号排列的住宅名。
 * @param {Object|None} me 当前住户的 home 和 room，未入住时为空。
 * @param {number[]} lit 当前镇已点亮的房间编号，取值 0 至 23。
 * @returns {Object[][]} 依次为游览地标、住宅和雪人向导。
 */
export function destinations(t, homes, me, lit) {
  const d = districts[t]
  const spots = [
    {
      id: 'plaza',
      name: '钟楼广场',
      note: '走近钟楼，点钟面看烟花',
      at: d.square,
      icon: 'tower',
      label: [500, 305],
    },
    {
      id: 'explore',
      name: ['可可市集', '河灯石桥', '月光冰场'][t],
      note: ['尝一杯冒着热气的巧克力', '驾舟救灯，或在桥上放河灯', '挑战冰壶，或和企鹅一起滑冰'][t],
      at: d.spot,
      icon: ['cup', 'lamp', 'ice'][t],
      label: [
        [662, 483],
        [680, 482],
        [500, 574],
      ][t],
      verb: d.activity,
    },
    ...outings.map(({ name, desc, at }, i) => ({
      id: 'route:' + i,
      at,
      name,
      note: desc,
      icon: ['bread', 'fir', 'train', 'flag', 'mount', 'skis'][i],
      label: [
        [198, 418],
        [777, 632],
        [500, 690],
        [500, 235],
        [500, 51],
        [799, 422],
      ][i],
    })),
  ]
  const lodges = d.houses.map(([x, z], i) => {
    const count = lit.filter((k) => Math.floor(k / 4) === i).length
    const own = me?.home === t && Math.floor(me.room / 4) === i
    return {
      id: 'door:' + i,
      at: doorAt(i, t),
      pin: [x, z],
      name: homes[i],
      icon: 'home',
      own,
      note: lodgeNotes[i] + ' · 亮灯 ' + count + '/4',
      badge: own ? '我家' : count + '/4',
      verb: '走到门口',
    }
  })
  const snow = guides.map(({ x, z, name, role, at }, i) => ({
    id: 'guideTo:' + i,
    name,
    at,
    pin: [x, z],
    icon: 'snow',
    note: role + '雪人 · ' + ['小镇入口', '钟楼广场', '面包坊街', '雪岭车站', '雪场入口', '东巷花园'][i],
    verb: '去找' + name,
  }))
  return [spots, lodges, snow]
}

/**
 * 把同镇旅人转换为会面目标。滑雪中的旅人引导至看台，近距离旅人可直接赠礼。
 *
 * @param {Object[]} people 带位置、距离和动作的旅人列表。
 * @param {Function} meetSpot 按旅人位置寻找附近可达点。
 * @returns {Object[]} 旅人标记、会面坐标及对应的操作。
 */
export function travelers(people, meetSpot) {
  return people.map((p) => {
    const skiing = p.action === 'ski',
      id = p.id,
      close = !skiing && p.distance <= 5
    const at = skiing ? outings[4].at : meetSpot(p).at
    return {
      id: 'meet:' + id,
      name: nickname(id),
      at,
      pin: skiing && p.z < -112 ? [0, -112] : [p.x, p.z],
      icon: 'person',
      note: skiing ? '正在滑雪 · 前往山顶看台' : close ? '已经在附近，可以直接送礼' : '前往旅人最近的位置',
      verb: skiing ? '去看台' : close ? '送礼物' : '去碰面',
      cmd: close ? 'gift:' + id : 'meet:' + id,
    }
  })
}

/**
 * 累加水平路段长度，为步行路线预览提供距离。
 *
 * @param {number[]} from 起点 [x, z]。
 * @param {number[][]} path 按通行顺序排列的途经点 [x, z]。
 * @returns {number} 水平路径总长，单位为米，空路径返回 0。
 */
export function measure(from, path) {
  let distance = 0
  for (const p of path) {
    distance += Math.hypot(from[0] - p[0], from[1] - p[1])
    from = p
  }
  return distance
}
