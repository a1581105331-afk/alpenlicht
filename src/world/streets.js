/** @file 街区道路纹理、店铺、路灯、车站和往返列车。 */

import { groundHeight } from './terrain.js'
import { shopDetails } from './shop-details.js'
import { outerRoads } from './districts.js'

/**
 * 对同一条外围道路多次描边，叠加雪边和车辙。
 *
 * @param {CanvasRenderingContext2D} c 已变换到街区坐标系的绘图上下文。
 * @param {number} t 小镇索引，0 至 2。
 * @returns {void} 将路面绘制到地形纹理。
 */
export function roadLines(c, t) {
  const roads = () => outerRoads(c, t)
  for (const [w, color] of [
    [5.22, '#cbdcef'],
    [4.74, '#8194af'],
    [4.32, '#bed2e7'],
    [4.03, ['#91a6c1', '#aaa9bb', '#90a9c3'][t]],
  ]) {
    roads()
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  for (let i = 0; i < 14; i++) {
    c.save()
    c.translate(1.8 * Math.cos(i * 8), 1.78 * Math.sin(i * 8))
    roads()
    c.lineWidth = 0.055
    c.strokeStyle = i % 2 ? '#d9e6fd55' : '#46608032'
    c.stroke()
    c.restore()
  }
}

/**
 * 搭建街区并登记地图使用的商铺与步行障碍，列车独立于静态批次更新。
 *
 * @param {Object} options 场景装配时传入的绘制与碰撞登记接口。
 * @param {Object} options.K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {import('three').Scene} options.scene 当前小镇的场景。
 * @param {Array} options.shops 追加 [x, z, 店名] 的商铺列表。
 * @param {import('three').Group} options.scenery 待合批的静态场景组。
 * @param {Function} options.batch 合并同材质静态模型。
 * @param {Function} options.obstacle 登记带朝向的矩形碰撞体。
 * @param {number[][]} options.lamps 路灯光斑的参数列表。
 * @param {number[][]} options.shade 地面阴影的参数列表。
 * @param {Function} options.canvasMap 将画布绘制结果封装为纹理。
 * @param {Array} options.trees 待种树木的坐标、高度和细节参数。
 * @param {Function} options.lamp 在指定位置放置路灯。
 * @param {function():number} options.rand 返回 [0, 1) 的伪随机数生成器。
 * @returns {function(number):void} 传入距上一帧的秒数，推进列车运行及停站周期。
 */
export function addStreets({
  K,
  scene,
  shops,
  scenery,
  batch,
  obstacle,
  lamps,
  shade,
  canvasMap,
  trees,
  lamp,
  rand,
}) {
  const { THREE: T, box, halo, ball, town: t, material } = K
  const half = Math.PI / 2
  const group = (x, z, rot = 0) => {
    const g = new T.Group()
    g.position.set(x, groundHeight(x, z, t), z)
    g.rotation.y = rot
    scenery.add(g)
    return g
  }
  const stationName = ['SCHNEESPITZ', 'ABENDTAL', 'TANNENHÖHE'][t]
  const { sign, display, panel } = shopDetails(K, canvasMap, stationName)
  // 主屋和老虎窗共用双坡顶。
  function gable(g, w, d, h, rise, over = 0.61, front = 0.82) {
    const a = Math.atan(rise / w)
    const profile = new T.Shape()
    profile.moveTo(-w, 0)
    profile.lineTo(0, rise)
    profile.lineTo(w, 0)
    profile.closePath()
    const roof = new T.Mesh(
      new T.ExtrudeGeometry(profile, { depth: 2 * d, bevelEnabled: false }),
      material('wood')
    )
    roof.position.set(0, h, -d)
    g.add(roof)
    const edge = w + over,
      depth = d + front
    for (const s of [-1, 1]) {
      const y = h + ((w - over) * 0.5 * rise) / w
      box(g, (s * edge) / 2, y, 0, edge / Math.cos(a) + 0.07, 0.235, 2 * depth, 'darkwood', 0, 0, -s * a)
      box(
        g,
        (s * edge) / 2,
        y + 0.27,
        0,
        edge / Math.cos(a) + 0.1,
        0.33,
        2 * depth + 0.095,
        'snow',
        0,
        0,
        -s * a
      )
      box(g, (s * edge) / 2, y - 0.114, depth, edge / Math.cos(a), 0.112, 0.11, 'pine', 0, 0, -s * a)
    }
  }
  function hip(g, w, d, h, rise) {
    const m = w * 0.44
    const pts = []
    for (const s of [-1, 1]) {
      const a = [-s * w, 0, s * d],
        b = [s * w, 0, s * d],
        c = [s * m, rise, 0],
        e = [-s * m, rise, 0]
      pts.push(...a, ...b, ...c, ...c, ...e, ...a, ...b, s * w, 0, -s * d, ...c)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.computeVertexNormals()
    const top = new T.Mesh(geo, material('snow'))
    top.position.y = h + 0.35
    g.add(top)
    box(g, 0, h - 0.04, 0, w * 2, 0.34, d * 2, 'darkwood')
    box(g, 0, h + 0.2, 0, w * 2 + 0.02, 0.31, d * 2 + 0.02, 'snow')
  }
  function dormer(g, x, z, h) {
    const bay = new T.Group()
    bay.position.set(x, h, z)
    g.add(bay)
    box(bay, 0, 0.55, 0, 1.64, 1.12, 1.39, 'wood')
    gable(bay, 0.82, 0.7, 1.1, 0.6, 0.17, 0.22)
    panel(bay, 0, 0.59, 0.71, 0.85, 0.97, 0, 4)
  }
  // 宽深均为从中心量起的半跨度。旅店有多层楼面，雪具店使用低矮的深挑檐。
  const types = {
    CONFISERIE: [3.67, 3.2, 3, 0, 2.67, 'red'],
    BOULANGERIE: [4.04, 3.24, 2, 1, 2.33, 'fir'],
    'CAFÉ DE NOËL': [3.68, 3.38, 2, 2, 2.05, 'red'],
    FROMAGERIE: [3.8, 3.23, 3, 2, 2.37, 'brass'],
    'SPORT ALPIN': [4.63, 3.47, 1, 0, 2.34, 'red'],
    FLEURS: [3.57, 2.73, 2, 1, 2.08, 'fir'],
    POSTE: [3.79, 3.56, 2, 2, 1.87, 'brass'],
    HÔTEL: [4.91, 3.92, 4, 1, 2.97, 'red'],
    CHALET: [4.12, 3.21, 2, 0, 2.35, 'fir'],
  }
  function chalet(x, z, yaw, txt) {
    shops.push([x, z, txt])
    const serial = shops.length,
      style = (serial + t) % 5
    const g = group(x, z, yaw)
    const spec = types[txt] || [
      3.15 + rand() * 0.73,
      2.95 + rand() * 0.57,
      style % 2 ? 2 : 3,
      (style + t) % 3,
      1.62 + rand() * 0.98,
      ['fir', 'red', 'wood', 'slate', 'brass'][style],
    ]
    let [w, d, floors, roof, rise, trim] = spec
    const sport = txt === 'SPORT ALPIN',
      hotel = txt === 'HÔTEL'
    const outer = Math.abs(x) > 52
    if (t === 1 && Math.abs(z + 9.7) < 0.4) w = Math.min(3.41, w)
    if (outer) d = Math.min(d, 2.91)
    if (txt === 'CHALET' && x > 0) {
      roof = (t + 1) % 3
      w = 3.48
      floors = 3
    }
    const h = floors * 2.56 + 0.92,
      porch = hotel || sport || txt === 'CHALET'
    const wall = hotel
      ? 'plaster'
      : [
          ['wood', 'plaster', 'pine', 'darkwood', 'wood'],
          ['plaster', 0xd69866, 'plaster', 0xe8cb97, 'stone'],
          ['darkwood', 'pine', 'fir', 'wood', 'plaster'],
        ][t][style]
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const world = (u, v) => [x + cos * u + sin * v, z - sin * u + cos * v]
    const level = (u, v) => groundHeight(...world(u, v), t) - g.position.y
    const block = (u, v, a, b) => obstacle(...world(u, v), a, b, yaw)
    // 四侧石基延伸至坡面以下，避免建筑下坡一侧悬空。
    box(g, 0, -1.08, 0, 2 * w + 0.22, 2.84, 2 * d + 0.23, 'stone')
    box(g, 0, h / 2, 0, 2 * w, h, 2 * d, wall)
    box(g, 0, 1.74, 0, 2 * w + 0.06, 2.88, 2 * d + 0.06, sport ? 'wood' : t === 2 ? 'stone' : 'plaster')
    box(g, 0, 3.12, 0, 2 * w + 0.21, 0.24, 2 * d + 0.17, 'darkwood')
    if (roof === 0) {
      gable(g, w, d, h, rise, sport ? 1.04 : 0.58, porch ? 1.72 : 0.93)
      if (rise > 1.94) {
        panel(g, 0, h + rise * 0.33, d + 0.01, 1.01, 0.98, 0, 4)
        for (const s of [-1, 1]) {
          box(g, s * 0.74, h + rise * 0.34, d + 0.05, 0.34, 1.02, 0.1, trim)
          box(g, s * w * 0.63, h + 0.27, d + 0.13, w * 0.49, 0.13, 0.16, 'pine', 0, 0, -s * 0.52)
        }
      }
    } else if (roof === 1) {
      const sideways = new T.Group()
      sideways.rotation.y = half
      g.add(sideways)
      gable(sideways, d, w, h, rise, 0.8, 0.57)
      if (txt || style === 2) {
        const count = hotel ? 3 : w > 3.6 ? 2 : 1
        for (let j = 0; j < count; j++)
          dormer(g, ((j - (count - 1) / 2) * w * 1.53) / count, d - 0.18, h + 0.13)
      }
    } else hip(g, w + 0.54, d + 0.69, h, rise)
    const chimney = rise * 0.63 + h
    box(g, -w * 0.52, chimney, -0.93, 0.67, 2.63, 0.78, 'stone')
    box(g, -w * 0.52, chimney + 1.23, -0.93, 0.85, 0.13, 0.93, 'slate')
    box(g, -w * 0.52, chimney + 1.39, -0.93, 0.91, 0.21, 0.98, 'snow')
    for (const s of [-1, 1]) {
      box(g, s * (w - 0.11), h * 0.5, d + 0.074, 0.2, h, 0.15, 'darkwood')
      if (porch) {
        const post = w - 0.25
        box(g, s * post, 1.48, d + 1.35, 0.23, 4.06, 0.23, 'wood')
        box(g, s * post, 2.86, d + 0.77, 0.15, 0.17, 1.56, 'pine', 0.72)
        box(g, s * (post - 0.46), 2.83, d + 1.35, 1.45, 0.15, 0.16, 'pine', 0, 0, -s * 0.82)
        block(s * post, d + 1.35, 0.115, 0.115)
      }
    }
    if (porch) {
      box(g, 0, 3.25, d + 1.35, w * 2, 0.21, 0.21, 'darkwood')
      if (!sport) {
        box(g, 0, 3.39, d + 0.8, 2 * w + 0.26, 0.17, 1.88, 'wood', 0.14)
        box(g, 0, 3.59, d + 0.8, 2 * w + 0.29, 0.23, 1.92, 'snow', 0.14)
      }
    }
    for (let k = 0; k < floors; k++) {
      const y = k ? 1.86 + k * 2.56 : 1.57
      for (const s of [-1, 1])
        for (let j = -1; j <= 1; j++) {
          const v = d * j * 0.617
          panel(g, s * (w + 0.043), y, v, 1.06, 1.38, rand() < 0.55 ? 0 : 1, 4, s * half)
          if (j || s === 1)
            panel(g, j * w * 0.61, y, -d - 0.04, 1.02, 1.36, rand() < 0.55 ? 0 : 1, 4, Math.PI)
        }
      if (!k && txt) continue
      const bays = hotel ? 4 : !k || w < 3.5 ? 2 : 3
      for (let j = 0; j < bays; j++) {
        const u = w * 1.67 * ((j + 0.5) / bays - 0.5)
        box(g, u, y, d + 0.065, 1.29, 1.59, 0.15, 'darkwood')
        panel(g, u, y, d + 0.145, 1.08, 1.38, rand() < 0.72 ? 0 : 1, 4)
        for (const s of [-1, 1]) box(g, u + s * 0.797, y, d + 0.08, 0.29, 1.56, 0.1, trim)
        box(g, u, y - 0.81, d + 0.15, 1.52, 0.097, 0.29, 'snow')
      }
      if (k && (hotel || txt === 'BOULANGERIE' || (style + k) % 3 === 0)) {
        const width = hotel && k === 2 ? w * 0.54 : w
        box(g, 0, y - 1.06, d + 0.47, width * 2 + 0.09, 0.2, 1.07, 'wood')
        box(g, 0, y - 0.28, d + 1.04, width * 2 + 0.12, 0.13, 0.14, 'darkwood')
        box(g, 0, y - 0.16, d + 1.04, width * 2 + 0.14, 0.12, 0.15, 'snow')
        const n = Math.round(width * 4)
        for (let j = 0; j <= n; j++)
          box(
            g,
            width * ((2 * j) / n - 1),
            y - 0.69,
            d + 1.04,
            hotel ? 0.084 : 0.24,
            0.75,
            0.09,
            hotel ? 'slate' : 'wood'
          )
      }
    }
    box(g, 0, 1.25, d + 0.102, 1.42, 2.56, 0.2, 'darkwood')
    box(g, 0, 1.22, d + 0.22, 1.18, 2.41, 0.061, trim)
    box(g, 0, 1.61, d + 0.26, 0.86, 1.18, 0.047, 'glass')
    box(g, 0, 1.78, d + 0.29, 0.88, 0.064, 0.045, 'darkwood')
    box(g, 0.41, 0.86, d + 0.32, 0.048, 0.29, 0.059, 'brass')
    const step = Math.max(0.14, 0.18 - level(0, d + 0.72))
    box(g, 0, 0.17 - step * 0.5, d + 0.5, 1.78, step, 0.91, 'stone')
    box(g, 0, 0.177, d + 0.6, 1.28, 0.024, 0.52, 'red')
    for (let j = 1; j < 6; j++) {
      const y = 0.17 - j * 0.175,
        v = d + 0.825 + j * 0.26,
        drop = y - level(0, v)
      if (drop < 0.045) break
      box(g, 0, y - drop / 2 - 0.067, v, 1.78 + j * 0.044, drop + 0.13, 0.28, 'stone')
      box(g, 0, y + 0.013, v, 1.79 + j * 0.044, 0.036, 0.27, 'snow')
    }
    if (txt) display(g, txt, w, d, trim, porch)
    if (txt) furniture(g, txt, w, d, block, level)
    const front = d + (txt ? 0.5 : 0.25)
    block(0, (front - d) * 0.5, w + 0.1, (d + front) * 0.5)
    shade.push([x, z, 7.5])
    lamps.push([...world(0, d + 0.94), txt ? 5.3 : 3.7, txt ? 0.84 : 0.58])
  }
  function furniture(g, txt, w, d, block, level) {
    const a = -w + 0.53
    box(g, a, 2.71, d + 0.58, 0.075, 0.075, 1.12, 'slate')
    box(g, a, 2.4, d + 1.08, 0.22, 0.41, 0.22, 'glow')
    for (const s of [-1, 1]) box(g, a, 2.4 + 0.225 * s, d + 1.08, 0.31, 0.075, 0.31, 'brass')
    halo(g, a, 2.4, d + 1.13, 1.64, 0.63)
    const v = d + 1.16
    if (txt === 'SPORT ALPIN') {
      const u = -2.46,
        y = level(u, v)
      box(g, u, y + 0.82, v, 2.9, 0.15, 0.18, 'darkwood')
      for (const s of [-1, 1]) box(g, u + s * 1.22, y + 0.42, v, 0.12, 1.01, 0.12, 'wood')
      for (let j = -1; j <= 1; j++)
        for (const s of [-1, 1]) {
          const x = u + j * 0.78 + s * 0.093
          box(g, x, y + 0.96, v + 0.14, 0.16, 1.96, 0.073, ['red', 'pine', 'slate'][j + 1], -0.13, 0, -0.2)
          box(g, x, y + 0.87, v + 0.27, 0.16, 0.36, 0.14, 'slate', -0.13, 0, -0.2)
          box(g, x + 0.147, y + 1.63, v + 0.116, 0.162, 0.12, 0.05, 'plaster', -0.13, 0, -0.2)
        }
      block(u, v, 1.44, 0.34)
    } else if (txt === 'CAFÉ DE NOËL') {
      const u = -2,
        y = level(u, v)
      for (const s of [-1, 1]) {
        box(g, u + s * 0.88, y + 0.43, v, 0.49, 0.13, 0.59, 'wood')
        box(g, u + s * 0.88, y + 0.2, v, 0.25, 0.49, 0.33, 'slate')
        box(g, u + s * 1.1, y + 0.69, v, 0.07, 0.55, 0.59, 'wood')
      }
      box(g, u, y + 0.82, v, 1.19, 0.14, 0.8, 'pine')
      for (const s of [-1, 1]) {
        box(g, u + s * 0.4, y + 0.44, v, 0.11, 0.83, 0.53, 'darkwood')
        box(g, u + s * 0.31, y + 0.985, v, 0.14, 0.18, 0.14, 'red')
      }
      block(u, v, 1.14, 0.49)
    } else if (txt === 'FLEURS') {
      for (const u of [-2.31, -1.52, 1.31, 2.16]) {
        const y = level(u, v)
        box(g, u, y + 0.21, v, 0.58, 0.58, 0.54, 'wood')
        for (let k = -1; k <= 1; k++) {
          ball(g, u + k * 0.19, y + 0.59, v, 0.212, 'fir')
          ball(g, u + k * 0.199, y + 0.78, v + 0.06, 0.126, k ? 'red' : 'plaster')
        }
        block(u, v, 0.33, 0.32)
      }
    } else if (txt === 'POSTE') {
      const y = level(1.6, v)
      box(g, 1.6, y + 0.45, v, 0.14, 1.12, 0.14, 'slate')
      box(g, 1.6, y + 1.11, v, 0.69, 0.65, 0.41, 0xf6b627)
      box(g, 1.6, y + 1.26, v + 0.21, 0.46, 0.083, 0.029, 'slate')
      box(g, 1.6, y + 1.48, v, 0.73, 0.105, 0.47, 'snow')
      block(1.6, v, 0.36, 0.26)
    } else if (txt === 'BOULANGERIE' || txt === 'FROMAGERIE' || txt === 'CONFISERIE') {
      const u = -1.97,
        y = level(u, v)
      box(g, u, y + 0.47, v, 1.35, 0.87, 0.6, 'wood')
      for (let j = 0; j < 4; j++) box(g, u, y + 0.28 + j * 0.18, v + 0.31, 1.4, 0.14, 0.05, 'pine')
      for (let j = -2; j <= 2; j++) {
        const m = txt === 'FROMAGERIE' ? 'brass' : txt === 'CONFISERIE' ? 'red' : 'pine'
        const goods = ball(g, u + j * 0.23, y + 0.97, v, 0.16, m)
        goods.scale.set(0.113, 0.125, 0.31)
        goods.rotation.x = 0.47
      }
      block(u, v, 0.7, 0.36)
    }
  }
  if (t === 0) {
    chalet(-10, 24, 1.31, 'FLEURS')
    chalet(9.8, 27, -1.72, 'POSTE')
  }
  for (const s of [-1, 1]) {
    const west = s < 0
    chalet((west ? 38.94 : 39.65) * s, -20, -half * s + 0.035, west ? 'CONFISERIE' : 'FROMAGERIE')
    chalet(
      (west ? 39.51 : 40.07) * s,
      t === 1 ? -9.66 : -8.15,
      -half * s - 0.043,
      west ? 'BOULANGERIE' : 'SPORT ALPIN'
    )
    if (west) {
      chalet(-39.82, 21.21, half - 0.065, 'CAFÉ DE NOËL')
      chalet(-38.72, 31.07, half + 0.04)
    }
    for (const z of [-19, -7, 20, 31]) {
      if (s > 0 && z === 20) chalet(55.42, z + 0.45, -half, 'FLEURS')
      else if (rand() > 0.26) chalet(55.31 * s, z, -half * s + 0.07 * (rand() - 0.5))
    }
    chalet(20 * s, -18, Math.PI + 0.04 * s)
    chalet(30 * s, -34, 0.04 * s, 'CHALET')
    chalet(42 * s, -34, -0.05 * s)
    chalet(21 * s, 29, -0.09 * s)
    chalet(39 * s, 44, Math.PI - 0.1 * s)
    chalet((west ? 10 : 10.89) * s, 44, -half * s, west ? 'POSTE' : 'HÔTEL')
    for (const [x, z] of [
      [27, -18],
      [27, -9],
      [27, 2],
      [27, 18],
      [27, 32],
      [33, -26],
      [45, -17],
      [46, 2],
      [46, 20],
      [45, 33],
      [15, 33],
      [3, 42],
      [16, 50],
      [3, -27],
      [12, -29],
      [4, -35],
    ])
      lamp(s * x, z, 3.23)
    for (const [x, z, h] of [
      [24, 5, 7],
      [24, -8, 8],
      [25, 24, 8],
      [24, 41, 8],
      [32, 44, 10],
      [17, 47, 6],
      [34, -1, 6],
      [44, -10, 8],
      [46, -23, 6],
      [46, 16, 8],
      [24, -35, 8],
      [15, -33, 7],
      [51, 43, 9],
      [7, 36, 5],
    ])
      trees.push([x * s, z, h, false, 2])
    for (let j = 0; j < 10; j++) {
      const x = s * (14 + rand() * 3),
        z = -44 - j * 7
      trees.push([x, z, 6 + rand() * 5, false, 2])
    }
    // 两端沿街错开，为店门留出空间。
    for (const z of [-20, 20, 38]) {
      const cable = (u) => {
        const x = 30 * s + u,
          p = z + (z === 38 ? 0 : z < 0 ? 3.35 : -2.78) * (u * s + 5) * 0.1
        return new T.Vector3(x, groundHeight(x, p, t) + 4.2 + u * u * 0.046, p)
      }
      for (const u of [-5, 5]) {
        const p = cable(u)
        box(scenery, p.x, p.y - 2.63, p.z, 0.14, 5.45, 0.14, 'wood')
        obstacle(p.x, p.z, 0.09, 0.09)
      }
      for (let j = 0; j < 16; j++) {
        const p = cable(j * 0.625 - 5),
          q = cable((j + 1) * 0.625 - 5),
          mid = p.clone().lerp(q, 0.5)
        box(scenery, mid.x, mid.y, mid.z, 0.035, 0.035, p.distanceTo(q) + 0.02, 'darkwood').lookAt(q)
        ball(scenery, p.x, p.y - 0.103, p.z, 0.068, 'glow')
        if (j % 2 === 0) halo(scenery, p.x, p.y - 0.12, p.z, 0.77, 0.63)
      }
    }
  }
  // 东侧步道花园。
  for (const z of [20, 32]) {
    for (let j = -1; j <= 1; j++) trees.push([40 + j * 3, z, 5 + rand() * 4, false, 2])
    const g = group(36, z, z < 25 ? 0 : Math.PI)
    for (const s of [-1, 1]) box(g, s, 0.29, 0, 0.18, 0.58, 0.56, 'slate')
    box(g, 0, 0.57, 0, 2.92, 0.15, 0.65, 'wood')
    box(g, 0, 0.94, -0.3, 2.92, 0.68, 0.12, 'wood')
    box(g, 0, 1.32, -0.3, 2.95, 0.09, 0.16, 'snow')
    obstacle(36, z, 1.5, 0.4)
  }
  for (const [x, z, size] of [
    [38, 26, 1.2],
    [40, 27, 0.84],
    [39, 24, 0.65],
  ]) {
    const g = group(x, z, -1.8)
    g.scale.setScalar(size)
    ball(g, 0, 0.65, 0, 0.72, 'snow')
    ball(g, 0, 1.57, 0, 0.5, 'snow')
    for (const s of [-1, 1]) {
      ball(g, 0.16 * s, 1.67, 0.46, 0.046, 'unlit')
      box(g, 0.85 * s, 1.08, 0, 0.87, 0.069, 0.069, 'wood', 0, 0, 0.55 * s)
    }
    box(g, 0, 1.18, 0, 0.91, 0.206, 0.87, 'red')
    box(g, 0, 1.53, 0.58, 0.094, 0.092, 0.29, 0xff8025)
    const hat = new T.Mesh(new T.CylinderGeometry(0.31, 0.39, 0.43, 12), K.material('slate'))
    hat.position.y = 2.16
    g.add(hat)
    ball(g, 0, 1.98, 0, 1, 'slate').scale.set(0.58, 0.065, 0.58)
    obstacle(x, z, 0.65 * size, 0.65 * size)
    shade.push([x, z, 1.7])
  }
  const station = group(0, 56, Math.PI)
  for (const s of [-1, 1]) {
    for (const x of [2.8, 8.7, 14.6]) {
      box(station, s * x, 2, 0, 0.27, 4, 0.27, 'darkwood')
      obstacle(s * x, 56, 0.17, 0.17)
      box(station, s * x, 3.62, 0.51, 0.68, 0.31, 0.43, 'glow')
      halo(station, s * x, 3.51, 0.6, 3, 0.7)
      lamps.push([s * x, 55, 4, 0.98])
    }
    box(station, 0, 4, s * 1.34, 31, 0.38, 2.87, 'wood', s * 0.21)
    box(station, 0, 4.23, s * 1.34, 31, 0.21, 2.87, 'snow', s * 0.21)
    box(scenery, 0, 0.085, 61.7 + s * 0.83, 148, 0.165, 0.13, 'slate')
  }
  sign(station, stationName, 3.21, 2.25, 5.23)
  const cars = new T.Group()
  for (let i = -1; i <= 1; i++) {
    const x = i * 10
    box(cars, x, 1.68, 0, 9.85, 2.82, 2.67, 'red')
    box(cars, x, 3.17, 0, 9.9, 0.26, 2.71, 'snow')
    for (const s of [-1, 1]) {
      box(cars, x, 0.83, s * 1.34, 9.76, 0.16, 0.07, 'plaster')
      for (let j = -3; j <= 3; j++) box(cars, x + j * 1.27, 2.08, s * 1.35, 1.05, 1.16, 0.05, 'glass')
    }
  }
  const train = batch(cars)
  scene.add(train)
  train.position.set(0, 0.04, 61.7)
  let clock = 11
  return (dt) => {
    clock = (clock + dt) % 36
    train.position.x = clock < 10 ? 0 : clock < 23 ? (clock - 10) ** 2 * 0.52 : -((36 - clock) ** 2) * 0.52
  }
}
