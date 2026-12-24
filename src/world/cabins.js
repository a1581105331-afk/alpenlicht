/** @file 将六个住宅地块映射到对应外观，保证每栋楼的四扇主窗与房号一致。 */

import { grandHome } from './grand-homes.js'
import { festiveHome } from './festive-homes.js'

/**
 * 根据住宅编号选择外观。局部 +Z 朝向街道，主窗按 201、202、101、102 排列。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {number} index 住宅编号，0 至 5。
 * @returns {import('three').Group} 局部坐标下的建筑组，由场景装配器定位。
 */
export function buildChalet(K, index) {
  if (index === 1 || index === 2) return grandHome(K, index)
  if (index === 3 || index === 5) return festiveHome(K, index)
  const T = K.THREE,
    g = new T.Group(),
    t = K.town,
    sign = [-1, 1],
    pi = Math.PI
  const b = (...a) => K.box(g, ...a),
    ball = (...a) => K.ball(g, ...a),
    halo = (...a) => K.halo(g, ...a)
  const snow = 'snow',
    wire = 'darkwood',
    log = 'wood',
    amber = 'glass',
    gold = 'brass',
    lamp = 'glow',
    slate = 'slate',
    cedar = 'pine',
    fir = 'fir',
    white = 'plaster'
  const face = (coords, from, to, m) => {
    const s = new T.Shape(coords.map(([x, y]) => new T.Vector2(x, y)))
    const obj = new T.Mesh(new T.ExtrudeGeometry(s, { depth: to - from, bevelEnabled: false }), K.material(m))
    obj.position.z = from
    g.add(obj)
    return obj
  }
  const beam = (x, y, u, v, z, h, d, m) =>
    b((x + u) / 2, (y + v) / 2, z, Math.hypot(u - x, v - y), h, d, m, 0, 0, Math.atan2(v - y, u - x))
  const lampAt = (x, y, z, size = 0.27) => {
    b(x, y, z, size, size * 1.6, size, lamp)
    for (const s of sign) b(x, y + size * 0.84 * s, z, size * 1.32, 0.069, size * 1.32, wire)
    halo(x, y, z + 0.2, 2.55, 0.55)
  }
  function lit(k) {
    return K.lit(index, k) ? amber : 'unlit'
  }
  function wreath(x, y, z, r) {
    const ring = new T.Mesh(new T.TorusGeometry(r, r * 0.29, 6, 20), K.material(fir))
    ring.position.set(x, y, z)
    g.add(ring)
    for (let j = 0; j < 11; j++)
      ball(
        x + r * Math.cos(j * 0.5712),
        y + r * Math.sin(j * 0.5712),
        z + r * 0.28,
        r * 0.135,
        j % 2 ? 'red' : lamp
      )
    for (const s of sign)
      b(x + 0.38 * s * r, y + r, z + r * 0.4, r * 0.75, r * 0.47, r * 0.31, 'red', 0, 0, s * 0.33)
  }
  function smallFir(x, z, y, h) {
    b(x, y + 0.21, z, 0.55, 0.47, 0.55, wire)
    for (let i = 0; i < 4; i++) {
      const a = h * (1 - i * 0.18),
        cy = y + 0.28 + i * h * 0.22
      for (const [k, v] of [
        [fir, 0],
        [snow, 0.115],
      ]) {
        const tip = new T.Mesh(new T.ConeGeometry((0.32 - v * 0.57) * a, h * 0.48, 9), K.material(k))
        tip.position.set(x, cy + h * (0.15 + v), z)
        g.add(tip)
      }
      for (let q = 0; q < 3; q++) {
        const angle = (q - 1) * 1.24 + 0.32 * Math.sin(i * 4)
        ball(
          x + Math.sin(angle) * a * 0.29,
          cy - h * 0.025,
          z + Math.cos(angle) * a * 0.29,
          0.052,
          q === 1 ? 'red' : lamp
        )
      }
    }
    ball(x, y + 0.28 + h * 1.15, z, 0.074, lamp)
  }
  if (index === 0) {
    // 三角屋的前后墙退到桁架内侧，连续坡顶一直延伸到露台。
    const high = [9.68, 10.12, 11.18][t],
      foot = 0.52,
      w = 4.36,
      m = (high - foot) / w
    const beamColor = [cedar, white, log][t],
      wood = [log, 0x814436, fir][t],
      ink = [0x26434b, 0x393347, 0x132741][t]
    const depth = [3.21, 3.32, 3.43][t]
    const wall = [
      [0, high],
      [-w, foot],
      [w, foot],
    ]
    b(0, -0.37, 0, 8.82, 1.85, 7.28, 'stone')
    face(wall, -depth, depth, wood)
    const reach = w + 0.14,
      top = high + 0.14
    for (const s of sign) {
      const angle = -s * Math.atan(m)
      for (const [off, size, material, span] of [
        [0, 0.36, wire, 8.54],
        [0.18, 0.12, slate, 8.58],
        [0.36, t === 2 ? 0.49 : 0.31, snow, 8.64],
      ]) {
        b(
          s * (reach * 0.5 + off * Math.sin(Math.atan(m))),
          top - reach * m * 0.5 + off * Math.cos(Math.atan(m)),
          0,
          reach * Math.hypot(1, m) + 0.24,
          size,
          span,
          material,
          0,
          0,
          angle
        )
      }
      beam(0, top, s * reach, top - m * reach, 4.32, 0.29, 0.18, beamColor)
      for (let j = 0; j < 20; j++) {
        const x = ((j + 0.5) * reach) / 20,
          y = top - m * x - 0.28
        ball(s * x, y, 4.408, 0.061, j % 4 ? lamp : 'red')
        if (j % 3 === 0) halo(s * x, y, 4.48, 0.7, 0.29)
      }
      // 层叠的檩条伸出积雪屋檐。
      for (let i = 1; i < 6; i++) {
        const x = (i * reach) / 6
        b(s * x, top - m * x - 0.36, 0, 0.215, 0.22, 8.82, log, 0, 0, angle)
      }
    }
    b(0, high + 0.19, 0, 0.58, 0.4, 8.66, snow)
    for (const back of [false, true]) {
      const z = (back ? -1 : 1) * depth
      function window(x1, x2, y1, y2, k) {
        const A = Math.min(x2, (high - y1) / m - 0.22),
          B = Math.min(x2, (high - y2) / m - 0.22),
          s = Math.sign((k % 2) - 0.5) * (back ? -1 : 1)
        const poly = [
          [s * x1, y1],
          [s * A, y1],
          [s * B, y2],
          [s * x1, y2],
        ]
        face(poly, back ? z - 0.072 : z + 0.01, back ? z - 0.006 : z + 0.083, lit(k))
        if (!back && lit(k) === amber) halo(s * (x1 + B) * 0.5, (y1 + y2) * 0.5, z + 0.14, 3.4, 0.22)
        const plane = z + (back ? -0.105 : 0.105)
        const span = (u, v, p, q, width, m) => beam(s * u, v, s * p, q, plane, width, 0.099, m)
        span(x1, y1, x1, y2, 0.142, beamColor)
        span(A, y1, B, y2, 0.16, beamColor)
        span(x1, y1, A, y1, 0.146, beamColor)
        span(x1, y2, B, y2, 0.146, beamColor)
        span((x1 + A) * 0.5, y1, (x1 + B) * 0.5, y2, 0.063, wire)
        span(x1, y1 * 0.27 + y2 * 0.73, A * 0.27 + B * 0.73, y1 * 0.27 + y2 * 0.73, 0.063, wire)
      }
      for (let k = 0; k < 2; k++) {
        window(0.16, 3.05, 3.46, 5.97, k)
        window(0.99, 4.21, 0.76, 3.08, k + 2)
      }
      const width = (high - 6.32) / m - 0.19
      face(
        [
          [0, high - 0.45],
          [-width, 6.32],
          [width, 6.32],
        ],
        z - 0.037,
        z + 0.057,
        amber
      )
      const p = z + (back ? -0.14 : 0.14)
      b(0, (high + 6.3) * 0.5, p, 0.148, high - 6.13, 0.16, wire)
      for (const s of sign) beam(0, 6.34, s * width * 0.58, high - (high - 6.32) * 0.58, p, 0.116, 0.14, wire)
      b(0, 3.25, p + 0.012, 5.92, 0.256, 0.34, beamColor)
      b(0, 6.18, p + 0.012, width * 2 + 0.27, 0.236, 0.34, beamColor)
      b(0, 4.64, p, 0.172, 2.91, 0.19, wire)
    }
    b(0, 1.77, depth + 0.05, 1.84, 2.63, 0.22, wire)
    for (let i = -5; i <= 5; i++) b(i * 0.144, 1.776, depth + 0.164, 0.137, 2.457, 0.051, ink)
    b(0, 2.7, depth + 0.195, 1.24, 0.423, 0.046, amber)
    for (let k = -1; k <= 1; k++) b(k * 0.33, 2.69, depth + 0.217, 0.052, 0.45, 0.05, gold)
    wreath(0, 1.92, depth + 0.24, 0.348)
    b(0.594, 1.346, depth + 0.254, 0.085, 0.396, 0.071, gold)
    for (const s of sign) {
      lampAt(s * 1.09, 2.42, 4.193, 0.225)
      b(s * 1.09, 2.956, 4.19, 0.034, 0.89, 0.034, wire)
      beam(0, 6.21, s * 2.62, 3.282, 4.06, 0.16, 0.198, beamColor)
    }
    b(0, 3.26, 3.75, 6, 0.199, 1.42, wire)
    b(0, 3.41, 3.82, 5.99, 0.13, 1.34, snow)
    for (let k = -11; k <= 11; k++) {
      const y = 3.16 - 0.26 * Math.abs(Math.sin((k * pi) / 11))
      ball(k * 0.25, y, 4.55, 0.118, fir)
      ball(k * 0.25, y - 0.045, 4.659, 0.059, k % 3 ? lamp : 'red')
    }
    b(0, 0.243, 4.01, 8.33, 0.53, 1.15, wire)
    for (let j = 0; j < 5; j++) b(0, 0.529, 3.53 + j * 0.228, 8.39, 0.085, 0.209, cedar)
    for (let i = 0; i < 3; i++)
      b(0, 0.442 - 0.159 * i, 4.637 + i * 0.235, 2.68 + i * 0.36, 0.166, 0.29, i === 2 ? snow : log)
    smallFir(2.968, 4.138, 0.585, 1.92)
    // 原木堆分开绘制树皮与圆形截面。
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 6 - row; k++) {
        const x = -2.43 + (k - (5 - row) / 2) * 0.275,
          y = 0.72 + row * 0.237
        for (const [z, r, h, a] of [
          [4, 0.143, 0.91, wire],
          [4.461, 0.114, 0.025, cedar],
        ]) {
          const cut = new T.Mesh(new T.CylinderGeometry(r, r, h, 10), K.material(a))
          cut.rotation.x = pi / 2
          cut.position.set(x, y, z)
          g.add(cut)
        }
      }
    const u = t === 1 ? 3.27 : -3.21
    b(u, 3.25, -0.9, 1.16, 7.43, 1.13, slate)
    for (let j = 0; j < 20; j++)
      for (const a of sign) {
        b(
          u + a * (j % 2 ? 0.391 : 0.212),
          j * 0.322 + 0.76,
          -0.321,
          j % 2 ? 0.39 : 0.43,
          0.294,
          0.118,
          j % 3 ? 'stone' : 0x766467
        )
      }
    b(u, 7.156, -0.9, 1.43, 0.227, 1.43, wire)
    b(u, 7.322, -0.9, 1.48, 0.17, 1.5, snow)
  } else {
    // 错层套房从两侧突出，中间后退的玻璃楼梯连接上下层。
    const wood = [cedar, 0xad643a, 0x9a6040][t],
      rib = [wire, 0x503333, 0x19342f][t]
    const trim = [0x243a48, 0x305451, 0x1c3342][t],
      glass = [0x54819a, 0x497671, 0x31506c][t]
    b(-0.256, -0.58, -0.31, 8.38, 1.822, 7.36, 'stone')
    const terrace = (x, y, z, width, depth) => {
      b(x, y, z, width, 0.225, depth, rib)
      b(x, y + 0.157, z, width + 0.076, 0.105, depth + 0.073, snow)
      b(x, y - 0.126, z + depth / 2 - 0.094, width - 0.15, 0.045, 0.051, lamp)
    }
    const upper = t === 2 ? 7.24 : 6.87
    for (const s of sign) {
      const x = s * 2.27
      const lowerZ = s < 0 ? 3.625 : 2.418,
        upperZ = s < 0 ? 2.656 : 4.04
      const base = s > 0 ? 3.474 : 3.117,
        top = s > 0 ? upper : upper - 0.86
      const win = (a, start, end, z, k) => {
        const y = (start + end) / 2,
          h = end - start
        b(x, y, z, a + 0.178, h + 0.143, 0.151, trim)
        b(x, y, z + 0.094, a, h, 0.076, lit(k))
        for (const off of [-0.292, 0.249]) b(x + a * off, y, z + 0.132, 0.069, h, 0.067, rib)
        for (const v of sign) {
          b(x + v * (a / 2 - 0.121), y, z + 0.145, 0.147, h, 0.035, white)
          b(x + v * (a / 2 + 0.11), y, z + 0.22, 0.2, h + 0.46, 0.444, wood)
        }
        b(x, start + 0.03, z + 0.21, a + 0.42, 0.119, 0.46, snow)
        b(x, end - 0.03, z + 0.179, a, 0.06, 0.14, lamp)
        if (lit(k) === amber) halo(x, y, z + 0.24, 3.8, 0.17)
      }
      for (const floor of [0, 1]) {
        const z = floor ? upperZ : lowerZ,
          a = floor ? base : 0.24,
          e = floor ? top : base - 0.17
        const width = floor && s > 0 ? 4.02 : 3.85
        b(x, (e + a) / 2, (z - 3.65) / 2, width, e - a, z + 3.65, floor ? wood : rib)
        for (let j = -8; j <= 8; j++) b(x + j * 0.226, (e + a) / 2, z + 0.036, 0.114, e - a, 0.1, wood)
        for (let j = 0; j < 26; j++)
          b(x + s * (width / 2 + 0.04), (e + a) / 2, -3.48 + j * 0.245, 0.116, e - a, 0.113, wood)
        const side = x + s * (width / 2 + 0.16)
        b(side, (a + e) / 2, -0.33, 0.108, e - a - 0.71, 2.86, trim)
        for (let j = -1; j <= 1; j++)
          b(
            side + s * 0.081,
            (a + e) / 2,
            -0.33 + j * 0.926,
            0.08,
            e - a - 0.88,
            0.826,
            j === -1 ? glass : amber
          )
        win(3.19, a + 0.269, e - 0.298, z + 0.067, (floor ? 0 : 2) + (s > 0 ? 1 : 0))
        terrace(x, e + 0.1, (z - 3.33) / 2, 4.46, z + 4.79)
      }
      // 栏杆两端折回，深色立柱露在积雪外。
      const z = s > 0 ? 4.62 : 4.17,
        y = s > 0 ? base : top + 0.14
      if (s < 0) terrace(x, top + 0.1, 3.654, 4.33, 1.163)
      for (let j = 0; j <= 12; j++) b(x - 2.038 + j * 0.34, y + 0.624, z, 0.046, 1.045, 0.049, trim)
      for (const a of [0, 1]) {
        b(x, y + 0.158 + a * 0.96, z, 4.2, 0.095, 0.117, a ? snow : trim)
        for (const k of sign) b(x + 2.04 * k, y + 0.158 + a * 0.96, z - 1.11, 0.111, 0.089, 2.22, trim)
      }
    }
    b(-0.22, 3.54, -0.277, 1.824, 6.886, 6.671, trim)
    b(-0.14, 4.943, 3.095, 1.56, 3.74, 0.092, amber)
    for (let j = 0; j < 12; j++) b(-0.14, 3.32 + 0.289 * j, 3.218, 1.692, 0.094, 0.168, rib)
    b(-0.109, 1.57, 3.329, 1.831, 2.861, 0.282, wood)
    b(-0.109, 1.61, 3.49, 1.494, 2.559, 0.105, trim)
    b(-0.109, 1.79, 3.561, 0.914, 1.912, 0.083, amber)
    wreath(-0.1, 1.967, 3.692, 0.364)
    for (let k = 0; k < 2; k++) b(-0.1, 0.091 + 0.145 * k, 4.074 - 0.181 * k, 2.182, 0.183, 1.01, wood)
    terrace(-0.14, 3.06, 3.77, 2.18, 1.68)
    for (const x of [1.26, 4.07]) {
      b(x, 1.64, 4.078, 0.167, 3.29, 0.157, trim)
      lampAt(x, 2.318, 4.22, 0.2)
    }
    // 顶层退台留出烟囱和常绿植栽的位置。
    const x = t === 1 ? -1.026 : 0.92,
      y = upper + 0.91
    b(x, y, -0.775, 5.517, 2.288, 4.772, trim)
    for (let j = -3; j <= 3; j++) {
      b(x + j * 0.729, y, 1.681, 0.671, 1.833, 0.17, j % 3 ? amber : glass)
      b(x + j * 0.729, y + 0.46, 1.783, 0.68, 0.075, 0.081, rib)
    }
    terrace(x, y + 1.161, -0.72, 6.192, 5.48)
    b(-3.326, 4.39, -2.423, 1.17, 10.14, 1.044, 'stone')
    b(-3.326, 9.58, -2.423, 1.56, 0.2, 1.36, snow)
    smallFir(-3.694, 3.517, upper - 0.55, 1.86)
    smallFir(-2.82, 3.568, upper - 0.55, 1.28)
    smallFir(3.005, 3.77, 0.15, 1.828)
    b(-2.512, 0.573, 4.279, 2.217, 0.145, 0.587, cedar)
    for (const s of sign) b(-2.512 + s * 0.883, 0.22, 4.26, 0.158, 0.672, 0.364, rib)
    for (let j = 0; j < 13; j++)
      ball(-4.095 + j * 0.282, 2.96 - 0.289 * Math.sin((j * pi) / 12), 4.289, 0.066, j % 2 ? lamp : 'red')
  }
  return g
}
