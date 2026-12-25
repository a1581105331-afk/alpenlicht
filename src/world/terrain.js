/** @file 地面高程、步行边界和导览路线的共享定义。 */

import { t as tr } from '../i18n.js'

import { course } from '../shared/ski.js'
const ease = (v) => {
  const k = Math.max(0, Math.min(1, v))
  return k * k * (3 - 2 * k)
}

/**
 * 结合山坡、街道与雪道剖面计算高程，建筑基座和人物脚底使用同一基准。
 *
 * @param {number} x 东西向坐标，单位为米。
 * @param {number} z 南北向坐标，单位为米，向南递增。
 * @param {number} t 小镇索引，0 至 2。
 * @returns {number} 该点的世界坐标 y，单位为米。
 */
export function groundHeight(x, z, t) {
  const a = Math.abs(x)
  // 桥面、冰场、雪道与铁轨保持横向平坦，住宅区两侧按各镇的坡度抬升。
  const slope = z < -111 ? course(t).height(z) : Math.max(0, -z - 41) * 0.295
  const north = ease((-z - 4) / 42),
    west = t === 0 ? x < 0 : t === 1 ? x > 0 : x < 0
  const bank = t === 1 ? ease((Math.abs(z - 10) - 3.5) / 24) : 1
  const terrace = ease((a - 11) / 34) * (1.7 + 1.8 * north) + ease((a - 33) / 32) * (1.35 + 1.8 * north)
  const main =
    (terrace * (west ? 1.2 : 0.88) + ease((a - 4) / 20) * north * 1.86) * bank * ease((53 - z) / 21)
  const shoulder = Math.max(a - 55, -z - 37)
  const bench = ease(shoulder / 21) * 6 + ease((shoulder - 18) / 23) * 10 + ease((shoulder - 36) / 32) * 13
  const broken =
    ease(shoulder / 29) *
    (2 * Math.sin(0.145 * x + t) + 1.45 * Math.cos(z * 0.17) + 2 * Math.cos(0.07 * x + 0.095 * z))
  const hill =
    (bench * (west ? 1.12 : 0.82) + broken) * ease((Math.abs(z - 62) - 3) / 23) + ease((z - 66) / 34) * 8
  // 雪道中心贴合滑雪物理高度，向山侧平滑过渡到起伏地形。
  const offset = z < -111 ? Math.abs(x - course(t).center(z)) : a
  const ridge = ease((offset - 12) / 21)
  const low = main * (1 - ease((-z - 25) / 16) * (1 - ease((offset - 12) / 10)))
  return slope * (1 - ridge) * (1 - ease((-z - 169) / 36)) + low + ridge * hill
}

/**
 * 检查街区和山顶步道的外边界，建筑碰撞由寻路模块单独检查。
 *
 * @param {number} x 东西向坐标，单位为米。
 * @param {number} z 南北向坐标，单位为米，向南递增。
 * @returns {boolean} 位于可步行范围时返回 true。
 */
export function districtBounds(x, z) {
  if (z < -40) return z >= -112 && Math.abs(x) <= 11.65 && (z >= -41 || z <= -109 || Math.abs(x) > 8.65)
  return Math.abs(x) <= 56 && z <= 59
}

/**
 * 跨镇共用的导览目的地。at 为停靠点 [x, z]，yaw 和可选的 pitch 为到达后的镜头角度，单位为弧度。
 * @type {Object[]}
 */
export const outings = [
  {
    name: tr('面包坊街', 'Baker Street', 'Bäckergasse', 'Rue du Four', 'Via del forno'),
    at: [-29, -13],
    yaw: 1.92,
    pitch: 0.155,
    desc: tr(
      '西街 · 木屋橱窗',
      'West · Chalet windows',
      'Westen · Schaufenster',
      'Ouest · Vitrines des chalets',
      'Ovest · Vetrine degli chalet'
    ),
  },
  {
    name: tr('东巷花园', 'East Garden', 'Ostgarten', 'Jardin de l’Est', 'Giardino est'),
    at: [30, 27],
    yaw: -1.57,
    desc: tr(
      '东街 · 雪人和长椅',
      'East · Snowman and bench',
      'Osten · Schneemann und Bank',
      'Est · Bonhomme de neige et banc',
      'Est · Pupazzo e panchina'
    ),
  },
  {
    name: tr('雪岭车站', 'Alpine station', 'Bergbahnhof', 'Gare alpine', 'Stazione alpina'),
    at: [0, 52],
    yaw: Math.PI,
    desc: tr(
      '南站 · 等一班红色列车',
      'South · Wait for the red train',
      'Süden · Auf den roten Zug warten',
      'Sud · Attends le train rouge',
      'Sud · Aspetta il treno rosso'
    ),
  },
  {
    name: tr('雪场入口', 'Ski area', 'Skigebiet', 'Pistes', 'Piste'),
    at: [0, -36],
    yaw: 0,
    pitch: 0.18,
    desc: tr(
      '北街 · 看跳台赛道',
      'North · See the ski jumps',
      'Norden · Blick auf die Schanzen',
      'Nord · Vue sur les tremplins',
      'Nord · Vista sui trampolini'
    ),
  },
  {
    name: tr('山顶看台', 'Summit lookout', 'Bergtribüne', 'Belvédère', 'Belvedere'),
    at: [10, -106],
    yaw: 2.98,
    pitch: -0.29,
    desc: tr(
      '沿栈道上山，俯瞰整个镇子',
      'Hike up for a view over town',
      'Auf dem Steg zum Panoramablick',
      'Monte par la passerelle pour admirer le village',
      'Sali sulla passerella per ammirare il paese'
    ),
  },
  {
    name: tr('雪具店', 'Ski shop', 'Skiladen', 'Ski-shop', 'Negozio di sci'),
    at: [28, -1],
    yaw: -0.7,
    pitch: 0.22,
    desc: tr(
      '东街 · 从橱窗望向山腰旅店',
      'East · Hillside hotels seen from the shop',
      'Osten · Blick vom Laden auf die Berghotels',
      'Est · Vue sur les hôtels depuis la boutique',
      'Est · Vista sugli alberghi dal negozio'
    ),
  },
]
