/** @file 装配单个小镇的场景、地形、建筑和碰撞数据，并管理图形资源的生命周期。 */

import { guides } from '../activities/guides.js'
import { groundHeight } from './terrain.js'
import { addHillside } from './hillside.js'
import { plantForest } from './forest.js'
import { addStreets, roadLines } from './streets.js'
import { buildPiste } from '../activities/piste.js'
import { course } from '../shared/ski.js'
import * as T from 'three'
import { buildChalet } from './cabins.js'
import { buildTower } from './tower.js'
import { addPeaks } from './peaks.js'
import { districts, centerline, centerRoads } from './districts.js'
import { addLandmarks } from './landmarks.js'
const PI = Math.PI,
  TAU = PI * 2,
  V = T.Vector3,
  C = T.Color
const boxGeo = new T.BoxGeometry(),
  ballGeo = new T.SphereGeometry(1, 7, 5)
const sq = (x) => x * x

/**
 * 为同一小镇重建可重复的街景细节。
 *
 * @param {number} seed 初始种子。
 * @returns {function():number} 每次调用返回大于等于 0 且小于 1 的伪随机数。
 */
export function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

/**
 * 在画布上同步绘图并建立 sRGB 纹理。
 *
 * @param {number} w 纹理宽度，单位为像素。
 * @param {number} h 纹理高度，单位为像素。
 * @param {Function} draw 接收二维上下文、宽度和高度的绘制函数。
 * @returns {import('three').CanvasTexture} 由对应场景负责释放的纹理。
 */
export function canvasMap(w, h, draw) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function circle(c, x, y, r, inner, outer) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, inner)
  g.addColorStop(1, outer)
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function createKit(lit) {
  const rand = seeded(452),
    store = new Map()
  const noise = (wood) =>
    canvasMap(384, 256, (c, w, h) => {
      c.fillStyle = '#e9e3df'
      c.fillRect(0, 0, w, h)
      if (wood)
        for (let i = 0; i < 1400; i++) {
          c.fillStyle = 'rgba(50,24,19,' + rand() * 0.28 + ')'
          c.fillRect(rand() * 550 - 170, rand() * h, 12 + rand() * 170, 0.2 + rand() * 1.5)
        }
      const img = c.getImageData(0, 0, w, h)
      for (let i = 0; i < img.data.length; i += 4) {
        const v = rand() * 30 - 13
        for (let j = 0; j < 3; j++) img.data[i + j] += v
      }
      c.putImageData(img, 0, 0)
    })
  const grain = noise(true),
    rough = noise(false)
  const mat = (name, color, map, emit = false) => {
    const m = emit
      ? new T.MeshBasicMaterial({ color, map: map || null })
      : new T.MeshLambertMaterial({ color, map: map || null, side: T.DoubleSide })
    m.name = name
    store.set(name, m)
    return m
  }
  mat('wood', 0x955030, grain)
  mat('pine', 0xca8a52, grain)
  mat('darkwood', 0x502c22, grain)
  mat('stone', 0x8e8790, rough)
  mat('plaster', 0xffe6c1, rough)
  mat('snow', 0xf3f7ff, rough)
  mat('slate', 0x334053)
  mat('fir', 0x113332)
  mat('brass', 0xbd803b)
  mat('red', 0xa51d1c)
  mat('glow', 0xffe59f, null, true)
  mat('unlit', 0x172941)
  const panes = canvasMap(64, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    for (const [t, k] of [
      [0, '#ffae56'],
      [0.38, '#ffedaf'],
      [0.72, '#ffd18a'],
      [1, '#ff973a'],
    ])
      g.addColorStop(t, k)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  mat('glass', 0xffffff, panes, true)
  const material = (k) => (k?.isMaterial ? k : store.get(k) || mat(k, k))
  const haloTex = canvasMap(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    for (const [a, v] of [
      [0, 1],
      [0.11, 0.72],
      [0.29, 0.33],
      [0.55, 0.13],
      [1, 0],
    ])
      g.addColorStop(a, 'rgba(255,171,69,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  const halos = new Map()
  function halo(g, x, y, z, d, o) {
    if (!halos.has(o))
      halos.set(
        o,
        new T.SpriteMaterial({
          map: haloTex,
          opacity: o,
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          fog: false,
        })
      )
    const ob = new T.Sprite(halos.get(o))
    ob.position.set(x, y, z)
    ob.scale.setScalar(d)
    g.add(ob)
    return ob
  }
  function box(g, x, y, z, w, h, d, m, rx = 0, ry = 0, rz = 0) {
    if (!Number.isFinite(x + y + z + w + h + d + rx + ry + rz)) throw Error([m, x, y, z, w, h, d, rx, ry, rz])
    const ob = new T.Mesh(boxGeo, material(m))
    ob.scale.set(w, h, d)
    ob.position.set(x, y, z)
    ob.rotation.set(rx, ry, rz)
    g.add(ob)
    return ob
  }
  function ball(g, x, y, z, r, m) {
    const ob = new T.Mesh(ballGeo, material(m))
    ob.scale.setScalar(r)
    ob.position.set(x, y, z)
    g.add(ob)
    return ob
  }
  return { THREE: T, lit, box, ball, material, halo }
}
// 固定几何体只合批一次。六栋住宅分别保留，点灯时仅重建变化的住宅和钟楼。
function batch(group) {
  group.updateMatrixWorld(true)
  const byMat = new Map(),
    out = new T.Group()
  group.traverse((ob) => {
    if (ob.isSprite) {
      const n = ob.clone()
      ob.matrixWorld.decompose(n.position, n.quaternion, n.scale)
      out.add(n)
      return
    }
    if (!ob.isMesh) return
    const m = ob.material
    if (!byMat.has(m)) byMat.set(m, { list: [], nv: 0, ni: 0 })
    const set = byMat.get(m),
      g = ob.geometry
    set.list.push(ob)
    set.nv += g.attributes.position.count
    set.ni += g.index?.count ?? g.attributes.position.count
  })
  for (const [m, { list, nv, ni }] of byMat) {
    const pos = new Float32Array(nv * 3),
      norm = new Float32Array(nv * 3),
      uv = new Float32Array(nv * 2)
    const indices = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
    let v = 0,
      i = 0
    const mx = new T.Matrix3(),
      p = new V()
    for (const o of list) {
      const g = o.geometry,
        a = g.attributes,
        N = a.position.count,
        L = g.index?.count ?? N
      mx.getNormalMatrix(o.matrixWorld)
      for (let j = 0; j < N; j++) {
        p.fromBufferAttribute(a.position, j)
          .applyMatrix4(o.matrixWorld)
          .toArray(pos, (v + j) * 3)
        if (a.normal)
          p.fromBufferAttribute(a.normal, j)
            .applyMatrix3(mx)
            .normalize()
            .toArray(norm, (v + j) * 3)
        if (a.uv) {
          uv[(v + j) * 2] = a.uv.getX(j)
          uv[(v + j) * 2 + 1] = a.uv.getY(j)
        }
      }
      for (let j = 0; j < L; j++) indices[i++] = v + (g.index ? g.index.getX(j) : j)
      v += N
    }
    const geo = new T.BufferGeometry()
    geo.setIndex(new T.BufferAttribute(indices, 1))
    for (const [k, array, s] of [
      ['position', pos, 3],
      ['normal', norm, 3],
      ['uv', uv, 2],
    ])
      geo.setAttribute(k, new T.BufferAttribute(array, s))
    out.add(new T.Mesh(geo, m))
  }
  return out
}

/**
 * 复用街区布局中的道路中心线，供场景外部计算相同的道路位置。
 * @type {function(number):number}
 */
export { centerline } from './districts.js'
function surface(t, lamps, shade, rand) {
  const tex = canvasMap(2048, 2048, (c, w, h) => {
    c.fillStyle = ['#94b0d4', '#adbede', '#889fc2'][t]
    c.fillRect(0, 0, w, h)
    c.translate(w * 0.5, h * 0.5)
    c.scale(16, 16)
    c.lineCap = 'round'
    for (let i = 0; i < 4000; i++)
      circle(
        c,
        rand() * 128 - 64,
        rand() * 128 - 64,
        0.2 + rand() * 2,
        rand() < 0.5 ? '#40628538' : '#effaff47',
        '#ffffff00'
      )
    const path = (offset) => centerRoads(c, t, offset)
    for (const [wide, color] of t === 2
      ? [
          [4, '#879ebc'],
          [3.4, '#b0c7db'],
          [2.9, '#7d9bb4'],
        ]
      : [
          [6.1, '#bccce2'],
          [5.2, '#8197b3'],
          [4.6, '#74859c'],
          [4.3, t === 1 ? '#8a8597' : '#687d9a'],
        ]) {
      path()
      c.lineWidth = wide
      c.strokeStyle = color
      c.stroke()
    }
    for (let i = 0; i < 42; i++) {
      path((rand() - 0.5) * 4.3)
      c.lineWidth = 0.012 + rand() * 0.1
      c.strokeStyle = '#b2c4d820'
      c.stroke()
    }
    roadLines(c, t)
    for (const [x, z, size] of shade) circle(c, x, z, size, '#111f3bde', '#1a2c5000')
    for (const [x, z, r, force] of lamps) {
      circle(c, x, z, r, 'rgba(255,157,55,' + force + ')', '#ff962400')
      circle(c, x, z, r * 0.36, 'rgba(255,218,131,' + force + ')', '#ffbd6800')
    }
    for (let i = 0; i < 46000; i++) {
      c.fillStyle = rand() < 0.46 ? '#20304e18' : '#ffffff1e'
      c.fillRect(rand() * 128 - 64, rand() * 128 - 64, 0.06 + rand() * 0.15, 0.04)
    }
    const img = c.getImageData(0, 0, w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      const a = (rand() - 0.5) * 17
      for (let q = 0; q < 3; q++) img.data[i + q] += a
    }
    c.putImageData(img, 0, 0)
  })
  const base = new T.PlaneGeometry(416, 416, 208, 208)
  base.rotateX(-PI / 2)
  const attr = base.attributes.position
  for (let i = 0; i < attr.count; i++) attr.setY(i, groundHeight(attr.getX(i), attr.getZ(i), t) - 0.105)
  base.computeVertexNormals()
  const mesh = new T.Mesh(base, new T.MeshLambertMaterial({ color: 0xbad4eb }))
  const patch = new T.PlaneGeometry(128, 128, 128, 128)
  patch.rotateX(-PI / 2)
  const pts = patch.attributes.position
  for (let i = 0; i < pts.count; i++) pts.setY(i, groundHeight(pts.getX(i), pts.getZ(i), t))
  const road = new T.Mesh(patch, new T.MeshBasicMaterial({ map: tex }))
  mesh.add(road)
  return mesh
}

/**
 * 按镇号装配场景。构建脚本也会调用此函数，导出服务端雪球碰撞需要的相同障碍物。
 *
 * @param {number} t 小镇索引，0 至 2。
 * @param {function(number,number):boolean} lit 按住宅编号和窗序号查询灯光。
 * @param {HTMLImageElement|HTMLCanvasElement} [panorama] 预加载的雪山全景图。
 * @returns {Object} 包含场景、碰撞体、取景与更新接口的小镇对象。切换小镇时须调用 dispose。
 */
export function makeWorld(t, lit, panorama) {
  const layout = districts[t].houses
  const K = createKit(lit),
    { box, ball, halo, material } = K
  K.town = t
  const scene = new T.Scene(),
    scenery = new T.Group(),
    colliders = [],
    lamps = [],
    shade = []
  const rand = seeded(199 + 71 * t)
  // 从山顶看对岸旅馆约 180 米。此处保留八成窗灯和木纹对比度，雪道比赛单独设雾。
  scene.fog = new T.FogExp2([0x243c62, 0x665a74, 0x1c3558][t], 0.0025)
  scene.background = new C(0x6487af)
  const skyMap = canvasMap(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    const pal = [
      ['#06132e', '#103675', '#4477ba', '#efbebb'],
      ['#151937', '#444a72', '#9e85a0', '#ffbf99'],
      ['#010715', '#041329', '#122b46', '#6691ae'],
    ][t]
    ;[0, 0.28, 0.405, 0.5].forEach((x, i) => g.addColorStop(x, pal[i]))
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      c.fillStyle = 'rgba(255,255,239,' + rand() * 0.68 + ')'
      c.fillRect(rand() * w, rand() * 182, 0.3 + rand(), 0.9)
    }
  })
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 52, 32),
    new T.MeshBasicMaterial({ map: skyMap, side: T.BackSide, fog: false })
  )
  scene.add(sky)
  const mountains = addPeaks(T, scene, t, panorama)
  scene.add(new T.HemisphereLight([0x83afff, 0xffe8d5, 0x9bbfff][t], 0xb47760, [1.15, 1.21, 0.88][t]))
  const dl = new T.DirectionalLight([0x80afff, 0xb1acff, 0x82c2ff][t], 1.0)
  dl.position.set(-12, 18, -12)
  scene.add(dl)
  const soft = new T.DirectionalLight([0xffb06f, 0xff8a5a, 0x8ab9ff][t], [0.51, 0.63, 0.45][t])
  soft.position.set(5, 3, 12)
  scene.add(soft)
  const parties = new Map()
  function obstacle(x, z, rx, rz, rot = 0) {
    colliders.push({ x, z, rx, rz, cs: Math.cos(rot), sn: Math.sin(rot) })
  }
  const locate = (g, x, z, rot = 0, y = 0) => {
    g.position.set(x, y, z)
    g.rotation.y = rot
    return g
  }
  // 槽位 0 至 5 是住宅，6 是钟楼。替换旧批次时仅释放几何体，材质由全镇共享。
  function install(i) {
    const a = i < 6 ? layout[i] : [0, 0, 0],
      g = i < 6 ? buildChalet(K, i) : buildTower(K)
    locate(g, ...a, groundHeight(a[0], a[1], t))
    const u = batch(g)
    u.userData.slot = i
    scene.add(u)
    const old = parties.get(i)
    if (old) {
      scene.remove(old)
      old.traverse((o) => {
        if (o.isMesh) o.geometry.dispose()
      })
    }
    parties.set(i, u)
  }
  const tower = 6
  for (let i = 0; i < 7; i++) install(i)
  obstacle(0, 0, 2.55, 2.55)
  shade.push([0, 0, 6])
  lamps.push([0, 2.95, 4, 0.87], [0, -3, 4, 0.7])
  for (const [x, z, ang] of layout) {
    shade.push([x, z, 8.6])
    obstacle(x, z, 4.6, 4.12, ang)
    const u = Math.sin(ang),
      v = Math.cos(ang)
    obstacle(x + u * 4.53, z + v * 4.53, 4.27, 0.51, ang)
    lamps.push([x + u * 4.9, z + v * 4.9, 4.5, 0.92])
  }
  const occupied = addHillside(K, scenery, seeded(8193 + t), groundHeight)
  const trees = []
  function fir(x, z, h, deco = false) {
    trees.push([x, z, h, deco, 3])
    if (Math.hypot(x, z) < 36) {
      shade.push([x, z, 3.8])
      obstacle(x, z, h * 0.18, h * 0.18)
    }
  }
  if (t === 0) {
    fir(-4.75, 3.6, 8.1, true)
    lamps.push([-4.75, 3.6, 4, 0.82])
    for (const [x, z, h] of [
      [4, -3.4, 4],
      [-2.65, -9.8, 4.9],
      [5.2, 16, 5],
      [-6.4, 18.6, 6],
      [5.5, 19, 3.3],
      [2.65, -9.8, 6],
      [21, 14, 7],
      [21, 8, 6],
      [-20, 18, 6],
      [-18, -11, 6],
      [-7, 29, 5.5],
      [6, 32, 6],
    ])
      fir(x, z, h)
  } else if (t === 1) {
    fir(-5.6, 2.55, 6.5, true)
    for (const tree of [
      [5.6, -2.9, 4],
      [-5, 15.5, 3.6],
      [7.5, 15, 5],
      [18, 16, 5],
      [-18, 16.8, 4.1],
      [17.5, -8.6, 6.4],
      [-20, -8, 4.5],
      [-3.6, -13, 4],
      [4.3, 23, 4.8],
    ])
      fir(...tree)
  } else {
    fir(6, -0.45, 9.8, true)
    for (const tree of [
      [-6, 0.6, 8.3],
      [-8, 2.3, 4.2],
      [11, 7, 7],
      [-12, 8.2, 5],
      [-9.8, 18.4, 9],
      [10.5, 19.2, 7.2],
      [11.4, -9.8, 7.5],
      [-12.5, -11, 8],
      [-7.7, 21, 4.7],
      [7, 24, 7],
      [-11, 20, 3.8],
      [8.7, 21, 4.5],
      [-9, 26, 8],
    ])
      fir(...tree)
  }
  const lamp = (x, z, h) => {
    const base = locate(new T.Group(), 0, 0, 0, groundHeight(x, z, t))
    scenery.add(base)
    box(base, x, h * 0.48, z, 0.096, h, 0.096, 'slate')
    box(base, x, 0.29, z, 0.25, 0.58, 0.25, 'darkwood')
    box(base, x, h, z, 0.34, 0.52, 0.34, 'glow')
    box(base, x, h + 0.31, z, 0.53, 0.13, 0.53, 'slate')
    box(base, x, h + 0.41, z, 0.51, 0.1, 0.51, 'snow')
    for (let i of [-1, 1])
      for (let j of [-1, 1]) box(base, x + i * 0.175, h, z + j * 0.175, 0.035, 0.57, 0.035, 'darkwood')
    halo(base, x, h, z + 0.23, 2.75, 0.7)
    lamps.push([x, z, 4.55, 0.93])
    obstacle(x, z, 0.17, 0.17)
  }
  if (t === 0) {
    for (let k = 0; k < 8; k++) {
      const a = (TAU * (k + 0.5)) / 8
      lamp(Math.sin(a) * 9.5, 9.5 * Math.cos(a), 3.32)
    }
    for (const z of [13.5, 20, 26.4, 33.3])
      for (const j of [-1, 1]) {
        lamp(centerline(z) + j * 2.95, z, 3.22)
      }
    for (const z of [12, 19.3, 26.2]) {
      for (let i = 0; i <= 24; i++) {
        const x = (i / 24) * 10 - 5,
          h = 4.1 + sq(x) * 0.066
        box(scenery, x + centerline(z), h, z, 0.43, 0.02, 0.024, 'darkwood', 0, 0, Math.atan(0.132 * x))
        ball(scenery, x + centerline(z), h - 0.058, z, 0.055, 'glow')
        if (i % 2 === 0) halo(scenery, x + centerline(z), h - 0.06, z + 0.06, 0.52, 0.53)
      }
    }
    for (let k = 0; k < 106; k++) {
      const z = 10 + rand() * 25,
        x = centerline(z) + (k % 2 ? 1 : -1) * (3.31 + rand() * 0.9)
      const pile = ball(scenery, x, -0.1, z, 0.7, 'snow')
      pile.scale.set(0.53 + rand() * 0.6, 0.25 + rand() * 0.28, 0.9 + rand() * 0.7)
    }
  } else if (t === 1) {
    for (const k of [-1, 1]) {
      for (const z of [-5, 5.6, 15.8, 23.8, 31.6]) lamp(3.4 * k, z, 2.85)
      lamp(10.8 * k, -5.7, 2.92)
      lamp(10.5 * k, 4.9, 2.8)
    }
  } else {
    for (const k of [-1, 1]) {
      lamp(k * 4.2, 3.05, 3.5)
      lamp(k * 9, 8.8, 3.7)
      lamp(k * 4.35, 19.4, 3.3)
      lamp(k * 3.8, 26, 3.34)
      lamp(11 * k, -5.2, 3.18)
      lamp(3.7 * k, -7, 3.2)
    }
  }
  // 带雨棚的高山市集。
  const fair = (x, z, turn, word) => {
    const g = locate(new T.Group(), x, z, turn)
    const wood = 'darkwood'
    box(g, 0, 0.45, 0, 3.36, 0.9, 1.88, 'wood')
    for (let j = 0; j < 20; j++)
      box(g, -1.57 + j * 0.165, 0.45, 1, 0.149, 0.89, 0.14, j % 3 ? 'wood' : 'pine')
    box(g, 0, 0.99, 0.84, 3.6, 0.115, 0.78, wood)
    box(g, 0, 1.62, -0.8, 3.38, 1.55, 0.13, 'wood')
    for (const i of [-1, 1]) {
      box(g, 1.58 * i, 1.56, 0.87, 0.14, 1.72, 0.14, wood)
      box(g, 0.86 * i, 2.59, 0, 2, 0.22, 2.66, wood, 0, 0, -0.32 * i)
      box(g, 0.86 * i, 2.735, 0, 2, 0.16, 2.73, 'snow', 0, 0, -0.32 * i)
    }
    const map = canvasMap(384, 72, (c, w, h) => {
      c.fillStyle = '#521f18'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#d99f5d'
      c.lineWidth = 3
      c.strokeRect(3, 3, 378, 66)
      c.font = 'bold 37px Georgia, serif'
      c.textAlign = 'center'
      c.fillStyle = '#ffe7bb'
      c.fillText(word, 192, 48)
    })
    box(g, 0, 2.34, 1.35, 2.45, 0.45, 0.09, new T.MeshBasicMaterial({ map }))
    for (let j = 0; j < 12; j++) {
      const x = -1.48 + j * 0.27,
        h = 0.14 + 0.16 * rand()
      if (word === 'CHOCOLAT' && j % 2 === 0) {
        const mug = new T.Mesh(
          new T.CylinderGeometry(0.108, 0.084, 0.18, 12),
          material(['red', 'plaster', 'fir'][(j / 2) % 3])
        )
        mug.position.set(x, 1.135, 0.96)
        g.add(mug)
        const hook = new T.Mesh(new T.TorusGeometry(0.052, 0.012, 5, 12), mug.material)
        hook.position.set(x + 0.112, 1.14, 0.96)
        g.add(hook)
        const cocoa = new T.Mesh(new T.CylinderGeometry(0.094, 0.094, 0.012, 12), material('darkwood'))
        cocoa.position.set(x, 1.226, 0.96)
        g.add(cocoa)
        for (let n = 0; n < 3; n++)
          box(
            g,
            x + 0.047 * Math.cos(n * 2),
            1.241,
            0.96 + 0.035 * Math.sin(n * 2),
            0.037,
            0.029,
            0.04,
            'plaster',
            0,
            n,
            0
          )
      } else {
        box(g, x, 1.05 + h * 0.5, 0.79, 0.19, h, 0.19, ['pine', 'fir', 'red'][j % 3])
        box(g, x, 1.05 + h * 0.5, 0.79, 0.035, h + 0.003, 0.196, 'brass')
        box(g, x, 1.05 + h * 0.6, 0.79, 0.2, 0.036, 0.2, 'brass')
      }
      ball(g, x, 2.01 + 0.086 * Math.cos(x * 2), 1.1, 0.046, 'glow')
      if (j % 3 === 0) halo(g, x, 1.96, 1.14, 0.7, 0.55)
    }
    if (word === 'CHOCOLAT') {
      const art = canvasMap(512, 256, (c) => {
        c.fillStyle = '#193731'
        c.fillRect(0, 0, 512, 256)
        c.strokeStyle = '#eed097'
        c.lineWidth = 4
        c.strokeRect(9, 9, 494, 238)
        c.fillStyle = '#fff4d8'
        c.textAlign = 'center'
        c.font = 'italic bold 48px Georgia,serif'
        c.fillText('Chocolat chaud', 256, 95)
        c.fillStyle = '#fcd384'
        c.font = '28px Georgia,serif'
        c.fillText('✦  JOYEUX NOËL  ✦', 256, 168)
        c.fillRect(212, 205, 88, 3)
      })
      box(g, 0, 1.637, -0.71, 1.91, 0.993, 0.12, 'pine')
      const board = new T.Mesh(new T.PlaneGeometry(1.84, 0.92), new T.MeshBasicMaterial({ map: art }))
      board.position.set(0, 1.637, -0.643)
      g.add(board)
      for (const s of [-1, 1]) {
        for (let n = 0; n < 4; n++) {
          const h = 0.275 - n * 0.025
          const green = new T.Mesh(new T.ConeGeometry(0.274 - n * 0.044, h + 0.086, 8), material('fir'))
          green.position.set(s * 1.255, 1.186 + n * 0.166, -0.36)
          g.add(green)
          ball(g, s * 1.255 + 0.08 * Math.cos(n * 3), 1.153 + n * 0.166, -0.117 - n * 0.04, 0.048, 'glow')
        }
        ball(g, s * 1.255, 1.91, -0.36, 0.065, 'glow')
      }
    }
    lamps.push([x, z + 1.5, 3.6, 0.9])
    obstacle(x, z, 1.84, 1.26, turn)
    scenery.add(g)
  }
  if (t === 0) {
    fair(5.85, 3.48, -0.67, 'CHOCOLAT')
    fair(-5.48, -3.12, 2.16, 'RACLETTE')
    fair(-10, 20.2, 0.96, 'LEBKUCHEN')
    fair(10.6, 19.8, -0.96, 'MARRONI')
  }
  // 入口处的雪板与木制支架。
  if (t === 2)
    for (let j = 0; j < 6; j++) {
      const g = locate(new T.Group(), ...layout[j], groundHeight(layout[j][0], layout[j][1], t))
      for (const s of [-1, 1]) {
        box(g, 1.73 + s * 0.092, 1.06, 4.33, 0.135, 2.01, 0.065, s > 0 ? 'red' : 'pine', -0.15, 0, -0.16)
        box(g, 1.73 + s * 0.092, 1.05, 4.41, 0.155, 0.29, 0.08, 'slate', -0.15, 0, -0.16)
        box(g, 1.86 + s * 0.092, 1.83, 4.24, 0.141, 0.12, 0.073, 'plaster', -0.15, 0, -0.16)
      }
      box(g, 1.68, 0.69, 4.34, 1.09, 0.14, 0.24, 'wood')
      for (let k = 0; k < 2; k++) box(g, 1.28 + 0.8 * k, 0.42, 4.34, 0.091, 0.81, 0.14, 'wood')
      scenery.add(g)
    }
  // 缆车沿索道按固定水平速度移动。
  const cableY = (x) => 15.5 + x * x * 0.00188
  const cabins = []
  if (t !== 1) {
    for (let j = 0; j < 44; j++) {
      const x = (j - 21.5) * 4
      box(scenery, x, cableY(x), -30, 4.3, 0.048, 0.05, 'slate', 0, 0, Math.atan(0.00376 * x))
    }
    for (let j = 0; j < 4; j++) {
      const g = new T.Group()
      box(g, 0, -0.67, 0, 0.11, 1.35, 0.11, 'slate')
      box(g, 0, -2.11, 0, 2, 1.9, 1.6, 'red')
      box(g, 0, -1.87, 0, 2.02, 0.86, 1.625, 'unlit')
      box(g, 0, -1.2, 0, 2.1, 0.16, 1.74, 'snow')
      for (let u of [-1, 1]) box(g, u * 0.58, -1.87, 0, 0.07, 0.89, 1.65, 'red')
      g.position.set(-54 + j * 38, cableY(-54 + j * 38), -30)
      scene.add(g)
      cabins.push(g)
    }
  }
  const landmarkTick = addLandmarks({ K, scene, scenery, obstacle, lamps, shade, canvasMap, rand })
  const shops = []
  const tickTrain = addStreets({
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
    rand: seeded(3399 + t),
  })
  const route = course(t)
  const heightAt = (x, z) =>
    z < -111 && Math.abs(x - route.center(z)) < 12 ? route.height(z) : groundHeight(x, z, t)
  const forest = plantForest({
    K,
    scene,
    occupied,
    scenery,
    trees,
    obstacle,
    shade,
    rand: seeded(343 + t),
    heightAt,
  })
  const piste = buildPiste({ K, scene, scenery, batch, canvasMap, rand: seeded(1700 + t) })
  for (const { x, z } of guides) {
    obstacle(x, z, 0.36, 0.36)
    shade.push([x, z, 1.5])
    lamps.push([x, z, 1.9, 0.38])
  }
  const terrain = surface(t, lamps, shade, rand)
  const streets = batch(scenery)
  streets.name = 'Village and lower piste'
  scene.add(terrain, streets)
  const pickables = () => [...parties.values()]
  return {
    town: t,
    scene,
    shops,
    piste,
    road: terrain.children[0],
    heightAt,
    colliders,
    pickables,
    // 静止且有体积的模型。列车、缆车和人物会移动，由使用方另行处理。
    solids: () => [...parties.values(), streets, ...forest],
    sky,
    panorama: mountains,
    update(changes) {
      for (const i of changes) install(i)
      install(tower)
    },
    animate(dt) {
      tickTrain(dt)
      landmarkTick?.(dt)
      for (const g of cabins) {
        const x = g.position.x + dt * 2.3
        g.position.set(x > 81 ? -81 : x, cableY(x), -30)
      }
    },
    dispose() {
      mountains.detach?.()
      const objects = new Set()
      scene.traverse((o) => {
        if (o.isInstancedMesh) objects.add(o)
        if (o.geometry) objects.add(o.geometry)
        if (o.material) {
          objects.add(o.material)
          if (o.material.map) objects.add(o.material.map)
        }
      })
      objects.forEach((k) => k.dispose())
      buildTower.dial = null
    },
  }
}
