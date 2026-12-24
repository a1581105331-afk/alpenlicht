/** @file 三镇的钟楼模型与反映全镇点灯进度的钟面。 */

/**
 * 根据镇号搭建钟楼，以 24 个房间的亮灯状态更新四面共享的表盘。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @returns {import('three').Group} 局部坐标下的建筑组，由场景装配器定位。
 */
export function buildTower(K) {
  const T = K.THREE,
    M = K.material,
    root = new T.Group(),
    PI = Math.PI
  const add = (g, geo, mat, x, y, z) => {
    const obj = new T.Mesh(geo, typeof mat === 'string' ? M(mat) : mat)
    obj.position.set(x, y, z)
    g.add(obj)
    return obj
  }
  const box = (g, x, y, z, w, h, d, m) => K.box(g, x, y, z, w, h, d, M(m))
  const bar = (g, a, b, r, m, segments = 6) => {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      mid = p.clone().lerp(q, 0.5)
    const obj = add(g, new T.CylinderGeometry(r, r, p.distanceTo(q), segments), m, ...mid.toArray())
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize())
    return obj
  }
  const drum = (y, rt, rb, h, m, n = 4) => {
    const ob = add(root, new T.CylinderGeometry(rt, rb, h, n), m, 0, y, 0)
    ob.rotation.y = PI / n
    return ob
  }
  let face = buildTower.dial
  if (!face && typeof document !== 'undefined') {
    const can = document.createElement('canvas')
    can.width = can.height = 512
    const ctx = can.getContext?.('2d')
    if (ctx) {
      ctx.translate(256, 256)
      const glaze = ctx.createRadialGradient(0, -47, 14, 0, 0, 252)
      glaze.addColorStop(0, '#fff9ce')
      glaze.addColorStop(0.78, '#ffdb88')
      glaze.addColorStop(1, '#e29142')
      ctx.fillStyle = glaze
      ctx.fillRect(-256, -256, 512, 512)
      ctx.strokeStyle = '#502917'
      ctx.fillStyle = '#361e18'
      for (const r of [249, 220, 165, 155, 24]) {
        ctx.beginPath()
        ctx.lineWidth = r === 220 ? 4 : 2
        ctx.arc(0, 0, r, 0, 2 * PI)
        ctx.stroke()
      }
      ctx.font = 'bold 45px Georgia,serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
      for (let i = 0; i < 60; i++) {
        ctx.save()
        ctx.rotate((i * PI) / 30)
        ctx.fillRect(i % 5 ? -1.5 : -3, -246, i % 5 ? 3 : 6, i % 5 ? 13 : 23)
        if (i % 5 === 0) ctx.fillText(roman[i / 5], 0, -192)
        ctx.restore()
      }
      const hands = (angle, length, width) => {
        ctx.save()
        ctx.rotate(angle)
        ctx.beginPath()
        ctx.moveTo(0, -length)
        ctx.lineTo(width, -length * 0.73)
        ctx.lineTo(width * 0.42, -length * 0.5)
        ctx.lineTo(width * 0.65, 36)
        ctx.lineTo(0, 50)
        ctx.lineTo(-width * 0.65, 36)
        ctx.lineTo(-width * 0.42, -length * 0.5)
        ctx.lineTo(-width, -length * 0.73)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      const now = new Date(),
        min = now.getMinutes()
      hands(((now.getHours() + min / 60) * PI) / 6, 148, 14)
      hands((min * PI) / 30, 211, 10)
      ctx.beginPath()
      ctx.arc(0, 0, 15, 0, PI * 2)
      ctx.fill()
      const tex = new T.CanvasTexture(can)
      tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = 4
      face = buildTower.dial = new T.MeshBasicMaterial({ map: tex, toneMapped: false })
    }
  }
  face = face || M('glass')
  function clock(g, side, y, z, trim) {
    add(g, new T.CircleGeometry(1.592, 60), trim, 0, y, z)
    add(g, new T.CircleGeometry(1.526, 60), 'slate', 0, y, z + 0.023)
    add(g, new T.TorusGeometry(1.334, 0.045, 6, 64), 'brass', 0, y, z + 0.059)
    add(g, new T.CircleGeometry(1.31, 72), face, 0, y, z + 0.068)
    for (let k = 0; k < 24; k++) {
      const a = (k * PI) / 12,
        l = K.lit(k >> 2, k % 4)
      const x = 1.437 * Math.sin(a),
        h = y + 1.437 * Math.cos(a)
      add(g, new T.IcosahedronGeometry(0.056, 0), l ? 'glow' : 'brass', x, h, z + 0.072)
      if (l && side === 0) K.halo(g, x, h, z + 0.118, 0.33, 0.56)
    }
  }
  // 四面共享同一张表盘贴图和点灯记录。
  function sides(draw) {
    for (let i = 0; i < 4; i++) {
      const g = new T.Group()
      g.rotation.y = (i * PI) / 2
      root.add(g)
      draw(g, i)
    }
  }
  const ledge = (y, width, h, m) => box(root, 0, y, 0, width, h, width, m)
  function lantern(g, x, y, z, scale = 1) {
    const b = (yy, w, h, d, m) => box(g, x, y + yy * scale, z, w * scale, h * scale, d * scale, m)
    b(0, 0.22, 0.42, 0.22, 'glass')
    b(0.24, 0.34, 0.067, 0.34, 'darkwood')
    b(-0.23, 0.28, 0.055, 0.28, 'darkwood')
    for (const s of [-1, 1])
      box(g, x + s * 0.106 * scale, y, z + 0.106 * scale, 0.025 * scale, 0.44 * scale, 0.025 * scale, 'brass')
    K.halo(g, x, y, z + 0.16 * scale, 1.48 * scale, 0.75)
  }
  function turn(profile, mat, n = 24) {
    return add(
      root,
      new T.LatheGeometry(
        profile.map(([y, r]) => new T.Vector2(r, y)),
        n
      ),
      mat,
      0,
      0,
      0
    )
  }
  if (K.town === 1) {
    // 石塔顶部依次搭建双层钟亭、铜制洋葱顶与尖饰。
    const copper = M(0xc45e38),
      lime = M(0xe3be97),
      rim = M(0xaa7655)
    function arcade(g, x, y, z, r, h) {
      const top = y + h
      box(g, x, y + h * 0.5, z, r * 2, h, 0.085, 'unlit')
      add(g, new T.CircleGeometry(r, 24, 0, PI), 'unlit', x, top, z + 0.044)
      const light = r * 0.76
      box(g, x, y + h * 0.5, z + 0.05, light * 2, h - 0.074, 0.076, 'glass')
      add(g, new T.CircleGeometry(light, 24, 0, PI), 'glass', x, top - 0.04, z + 0.09)
      box(g, x, y + h * 0.5, z + 0.11, 0.055, h + 0.04, 0.07, 'darkwood')
      for (let j = 0; j < 3; j++) box(g, x, y + h * (j + 1) * 0.25, z + 0.105, light * 2, 0.042, 0.05, 'wood')
      const count = r > 0.7 ? 15 : 9
      for (let j = 0; j < count; j++) {
        const a = ((j + 0.5) * PI) / count,
          rs = r + 0.092,
          center = j === (count - 1) / 2
        const stone = box(
          g,
          x + Math.cos(a) * rs,
          top + Math.sin(a) * rs,
          z + 0.084,
          center ? 0.28 : 0.19,
          ((rs * PI) / count) * 0.95,
          0.19,
          center ? 'brass' : j % 2 ? lime : 'plaster'
        )
        stone.rotation.z = a
      }
      for (const s of [-1, 1]) {
        const u = x + s * (r + 0.094)
        const post = new T.CylinderGeometry(0.096, 0.113, h, 10)
        add(g, post, 'plaster', u, y + h * 0.5, z + 0.067)
        for (const j of [y, top]) box(g, u, j, z + 0.062, 0.265, 0.114, 0.24, lime)
      }
    }
    ledge(5.56, 4.06, 11.1, 'plaster')
    for (const [y, w, h, m] of [
      [0.19, 4.82, 0.38, 'stone'],
      [0.51, 4.57, 0.26, lime],
      [0.69, 4.67, 0.1, 'snow'],
      [4.07, 4.45, 0.22, lime],
      [4.235, 4.61, 0.115, 'snow'],
      [8.02, 4.47, 0.21, lime],
      [8.19, 4.68, 0.125, 'snow'],
      [10.94, 4.58, 0.21, lime],
      [11.17, 4.83, 0.24, rim],
      [11.36, 4.98, 0.14, 'snow'],
    ])
      ledge(y, w, h, m)
    sides((g, i) => {
      for (const s of [-1, 1]) {
        box(g, 1.87 * s, 5.64, 2.06, 0.38, 10.42, 0.18, lime)
        for (let j = 0; j < 12; j++)
          box(g, 1.856 * s, 1.08 + j * 0.815, 2.13, j % 2 ? 0.405 : 0.51, 0.24, 0.112, 'plaster')
        const x = s * 1.454
        box(g, x, 2.56, 2.229, 0.08, 0.055, 0.41, 'brass')
        lantern(g, x, 2.28, 2.351)
        arcade(g, s * 0.743, 8.57, 2.135, 0.568, 1.304)
      }
      arcade(g, 0, 0.29, 2.105, 1.06, 2.321)
      if (i === 0 || i === 2) {
        box(g, 0, 1.414, 2.242, 1.892, 2.302, 0.088, 'darkwood')
        box(g, 0, 1.44, 2.397, 0.071, 2.32, 0.08, 'darkwood')
        for (const s of [-1, 1]) {
          box(g, s * 0.462, 1.416, 2.291, 0.852, 2.126, 0.053, 'wood')
          for (let j = 0; j < 3; j++)
            box(g, s * 0.462, 0.72 + j * 0.684, 2.338, 0.702, 0.566, 0.054, 'darkwood')
          K.ball(g, s * 0.12, 1.33, 2.425, 0.055, M('brass'))
        }
      }
      for (let j = 0; j < 8; j++) box(g, j * 0.514 - 1.8, 10.735, 2.15, 0.22, 0.22, 0.2, lime)
      clock(g, i, 6.14, 2.08, rim)
      for (const s of [-1, 1])
        for (const y of [4.71, 7.56]) {
          const inset = box(g, 1.42 * s, y, 2.07, 0.211, 0.211, 0.067, 'brass')
          inset.rotation.z = PI * 0.25
        }
    })
    drum(11.722, 1.912, 3.518, 0.59, copper)
    drum(11.94, 1.855, 2.2, 0.187, 'snow')
    const bulb = [
      [11.96, 1.78],
      [12.21, 2.005],
      [12.54, 2.215],
      [12.94, 2.302],
      [13.27, 2.26],
      [13.63, 2.072],
      [13.98, 1.69],
      [14.34, 1.2],
      [14.61, 0.74],
      [14.91, 0.49],
      [15.26, 0.4],
    ]
    turn(bulb, copper, 32)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      const vec = ([h, r]) => [Math.sin(a) * (r + 0.025), h, Math.cos(a) * (r + 0.025)]
      for (let k = 1; k < bulb.length; k++)
        bar(root, vec(bulb[k - 1]), vec(bulb[k]), k > 4 ? 0.046 : 0.035, k > 4 ? 'snow' : 'brass', 5)
    }
    drum(15.29, 0.52, 0.54, 0.12, 'brass', 12)
    drum(15.65, 0.365, 0.365, 0.67, 'glass', 12)
    for (let i = 0; i < 8; i++)
      bar(
        root,
        [Math.cos((i * PI) / 4) * 0.38, 15.3, Math.sin((i * PI) / 4) * 0.38],
        [Math.cos((i * PI) / 4) * 0.38, 16, Math.sin((i * PI) / 4) * 0.38],
        0.042,
        'brass'
      )
    drum(16.37, 0.048, 0.6, 0.85, copper, 12)
    K.ball(root, 0, 16.853, 0, 0.158, M('brass'))
    bar(root, [0, 16.8, 0], [0, 17.67, 0], 0.036, 'brass')
    bar(root, [-0.25, 17.395, 0], [0.25, 17.395, 0], 0.034, 'brass')
    K.halo(root, 0, 15.64, 0.425, 2, 0.57)
    return root
  }
  if (K.town === 2) {
    // 冰场钟亭以木构拱廊、透光钟室和出挑坡顶为主。
    for (const [y, w, h, m] of [
      [0.18, 4.77, 0.36, 'stone'],
      [0.44, 4.41, 0.16, 'wood'],
      [0.565, 4.53, 0.09, 'snow'],
      [3.84, 4.65, 0.29, 'wood'],
      [4.028, 4.94, 0.112, 'snow'],
      [8.23, 4.86, 0.31, 'darkwood'],
      [9.17, 3.815, 0.17, 'wood'],
      [12.29, 3.79, 0.23, 'darkwood'],
    ])
      ledge(y, w, h, m)
    ledge(2.175, 3.19, 3.29, 'darkwood')
    ledge(6.13, 4.04, 4, 'darkwood')
    drum(8.598, 2.43, 4.69, 0.623, 'slate')
    drum(8.743, 2.412, 4.717, 0.614, 'snow')
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        box(root, 1.99 * sx, 2.192, 1.99 * sz, 0.382, 3.39, 0.382, 'wood')
        box(root, 1.985 * sx, 0.835, 1.985 * sz, 0.51, 0.563, 0.51, 'stone')
        box(root, 1.985 * sx, 3.56, 1.985 * sz, 0.534, 0.252, 0.534, 'pine')
        box(root, 1.49 * sx, 10.73, 1.49 * sz, 0.288, 3.03, 0.288, 'wood')
        bar(root, [3.28 * sx, 8.432, 3.28 * sz], [1.7 * sx, 9.04, 1.7 * sz], 0.082, 'snow')
      }
    sides((g, i) => {
      for (let j = 0; j < 13; j++)
        box(g, 0, 4.258 + 0.31 * j, 2.023, 3.97, 0.277, 0.1, j % 3 ? 'wood' : 'darkwood')
      for (const s of [-1, 1]) {
        box(g, s * 1.862, 6.173, 2.103, 0.238, 4.012, 0.205, 'darkwood')
        for (const dir of [-1, 1]) {
          bar(
            g,
            [s * 0.67, 6.07 + 1.883 * dir, 2.131],
            [s * 1.832, 6.07 + 0.756 * dir, 2.131],
            0.099,
            'pine',
            4
          )
        }
        bar(g, [s * 1.991, 2.55, 1.997], [s * 0.87, 3.733, 1.997], 0.142, 'wood', 4)
        bar(g, [s * 1.499, 11.17, 1.493], [s * 0.43, 12.223, 1.493], 0.108, 'pine', 4)
        box(g, s * 1.348, 3.196, 2.175, 0.044, 0.884, 0.055, 'brass')
        lantern(g, s * 1.348, 2.484, 2.175, 1.1)
        box(g, s * 0.711, 2.125, 1.612, 1.187, 2.16, 0.102, 'wood')
        box(g, s * 0.711, 2.15, 1.689, 0.986, 1.917, 0.089, 'glass')
        for (let j = 0; j < 4; j++) box(g, s * 0.711, 1.44 + j * 0.48, 1.76, 0.986, 0.055, 0.07, 'darkwood')
        box(g, s * 0.711, 2.15, 1.76, 0.061, 1.978, 0.075, 'darkwood')
      }
      for (let j = 0; j < 16; j++) {
        const u = j / 15 - 0.5
        add(g, new T.IcosahedronGeometry(0.057, 0), 'glow', u * 6.392, 8.302, 3.25)
      }
      clock(g, i, 6.103, 2.155, 'pine')
    })
    // 钟体和钟锤位于承重柱之间。
    turn(
      [
        [9.81, 0.967],
        [9.909, 1],
        [10.015, 0.826],
        [10.331, 0.69],
        [11.04, 0.568],
        [11.29, 0.49],
        [11.47, 0.152],
      ],
      'brass'
    )
    drum(9.828, 0.981, 0.989, 0.047, 'darkwood', 24)
    drum(10.062, 0.859, 0.869, 0.065, 'glow', 24)
    drum(11.815, 0.114, 0.097, 0.71, 'darkwood', 10)
    K.ball(root, 0, 9.724, 0, 0.223, M('brass'))
    K.halo(root, 0, 10.1, 1.001, 2.57, 0.44)
    for (const s of [-1, 1]) {
      box(root, s * 1.39, 13.455, 0, 3.846, 0.245, 5.36, 'darkwood').rotation.z = -s * 0.745
      box(root, s * 1.41, 13.752, 0, 3.92, 0.377, 5.45, 'snow').rotation.z = -s * 0.745
      box(root, s * 1.58, 12.05, 0, 0.216, 0.274, 5.33, 'pine')
      const g = new T.Group()
      g.rotation.y = s < 0 ? PI : 0
      root.add(g)
      box(g, 0, 12.345, 2.45, 4.81, 0.218, 0.216, 'wood')
      box(g, 0, 13.56, 2.39, 0.154, 2.54, 0.183, 'pine')
      for (const side of [-1, 1]) {
        bar(g, [0, 12.313, 2.422], [side * 1.439, 13.4, 2.422], 0.104, 'wood', 4)
        for (let j = 1; j < 11; j++) {
          const x = j * 0.257
          add(g, new T.IcosahedronGeometry(0.065, 0), 'glow', side * x, 14.622 - x * 0.92, 2.683)
        }
      }
    }
    bar(root, [0, 15.074, 0], [0, 16.48, 0], 0.097, 'brass')
    const star = new T.Shape()
    for (let j = 0; j < 16; j++) {
      const r = j % 2 ? 0.245 : j % 4 ? 0.543 : 0.877,
        a = (j * PI) / 8
      star[j ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
    }
    star.closePath()
    for (let i = 0; i < 2; i++) {
      const mesh = add(
        root,
        new T.ExtrudeGeometry(star, { depth: 0.094, bevelEnabled: false }),
        'glow',
        0,
        16.63,
        0
      )
      mesh.rotation.y = i * PI * 0.5
    }
    K.halo(root, 0, 16.63, 0.14, 4.65, 0.785)
    return root
  }
  box(root, 0, 5.13, 0, 4.17, 10.24, 4.17, 'plaster')
  for (const [y, s, h, m] of [
    [0.18, 4.64, 0.36, 'stone'],
    [0.49, 4.47, 0.28, 'stone'],
    [0.665, 4.49, 0.07, 'snow'],
    [4.18, 4.39, 0.14, 'stone'],
    [4.28, 4.45, 0.08, 'snow'],
    [7.98, 4.36, 0.18, 'stone'],
    [8.11, 4.46, 0.1, 'snow'],
    [10.15, 4.45, 0.21, 'darkwood'],
    [10.32, 4.71, 0.18, 'wood'],
  ])
    box(root, 0, y, 0, s, h, s, m)
  for (let i = 0; i < 4; i++) {
    const g = new T.Group()
    g.rotation.y = (i * PI) / 2
    root.add(g)
    const arch = (x, y, z, w, h, m) => {
      const r = w / 2
      box(g, x, y + (h - r) / 2, z, w, h - r, 0.062, m)
      add(g, new T.CircleGeometry(r, 20, 0, PI), m, x, y + h - r, z + 0.031)
    }
    for (const s of [-1, 1]) {
      box(g, 1.934 * s, 5.35, 2.09, 0.3, 9.52, 0.09, 'stone')
      for (let j = 0; j < 14; j++)
        box(g, 1.912 * s, 0.96 + j * 0.667, 2.115, j % 2 ? 0.37 : 0.46, 0.295, 0.073, 'stone')
      const x = s * 0.51
      arch(x, 8.21, 2.14, 0.95, 1.8, 'stone')
      arch(x, 8.28, 2.185, 0.73, 1.63, 'glass')
      for (let j = 0; j < 7; j++) box(g, x, 8.39 + j * 0.171, 2.253, 0.738, 0.121, 0.098, 'darkwood')
      box(g, x, 8.995, 2.278, 0.039, 1.42, 0.04, 'darkwood')
      box(g, s * 1.57, 9.1, 2.154, 0.128, 1.85, 0.135, 'darkwood')
    }
    clock(g, i, 6.22, 2.102, 'stone')
    if (i === 0) {
      arch(0, 0.12, 2.161, 2.05, 3.41, 'stone')
      arch(0, 0.13, 2.208, 1.74, 3.23, 'darkwood')
      arch(0, 0.15, 2.26, 1.54, 3.04, 'glass')
      box(g, 0, 1.286, 2.32, 1.6, 2.26, 0.072, 'wood')
      for (let k = -4; k <= 4; k++) box(g, k * 0.187, 1.286, 2.365, 0.015, 2.24, 0.026, 'darkwood')
      box(g, 0, 0.078, 2.314, 2.36, 0.155, 0.31, 'stone')
      for (const s of [-1, 1]) {
        for (const y of [0.57, 2]) box(g, 0.44 * s, y, 2.389, 0.61, 0.072, 0.031, 'darkwood')
        K.ball(g, s * 0.109, 1.25, 2.405, 0.049, M('brass'))
        bar(g, [0, 2.42, 2.315], [s * 0.52, 2.976, 2.313], 0.026, 'darkwood')
      }
      box(g, 0, 2.785, 2.307, 0.051, 0.79, 0.045, 'darkwood')
      for (let k = 0; k < 23; k++) {
        const a = ((k + 0.5) * PI) / 23
        K.ball(g, 1.05 * Math.cos(a), 2.49 + 1.05 * Math.sin(a), 2.283, 0.121, M('fir'))
        if (k % 2 === 0) K.ball(g, 1.04 * Math.cos(a), 2.49 + 1.04 * Math.sin(a), 2.396, 0.032, M('glow'))
      }
    } else {
      for (const s of [-1, 1]) {
        arch(0.66 * s, 1.5, 2.123, 0.83, 1.97, 'stone')
        arch(0.66 * s, 1.62, 2.165, 0.59, 1.71, 'glass')
        box(g, 0.66 * s, 2.45, 2.22, 0.042, 1.7, 0.05, 'wood')
        for (const y of [2.11, 2.84]) box(g, 0.66 * s, y, 2.223, 0.62, 0.044, 0.052, 'wood')
      }
    }
    for (const s of [-1, 1]) {
      const x = 1.42 * s
      box(g, x, 2.735, 2.28, 0.08, 0.065, 0.38, 'darkwood')
      box(g, x, 2.5, 2.38, 0.192, 0.31, 0.16, 'glass')
      for (const y of [2.32, 2.68]) box(g, x, y, 2.38, 0.242, 0.053, 0.22, 'darkwood')
      K.halo(g, x, 2.5, 2.55, 1.75, 0.77)
    }
  }
  drum(10.58, 2.37, 3.508, 0.42, 'slate')
  drum(10.62, 2.33, 3.473, 0.35, 'snow')
  drum(12.528, 0.095, 2.43, 3.61, 'slate')
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      bar(root, [sx * 1.699, 10.79, sz * 1.699], [sx * 0.075, 14.321, sz * 0.075], 0.072, 'snow')
      bar(root, [sx * 2.415, 10.415, sz * 2.415], [sx * 1.7, 10.802, sz * 1.7], 0.09, 'snow')
    }
  bar(root, [0, 14.27, 0], [0, 14.987, 0], 0.039, 'brass')
  K.ball(root, 0, 14.4, 0, 0.159, M('brass'))
  K.ball(root, 0, 14.927, 0, 0.069, M('glow'))
  K.halo(root, 0, 14.96, 0, 1.1, 0.52)
  return root
}
