/** @file 玻璃花房和姜饼屋的立面、钢架与节日装饰。 */

/**
 * 建造有独立窗灯的节日住宅，正立面朝局部 +Z。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {number} index 3 表示花房，5 表示姜饼屋。
 * @returns {import('three').Group} 局部坐标下的建筑组，由场景装配器定位。
 */
export function festiveHome(K, index) {
  const { THREE: T, town: t, material, lit } = K
  const g = new T.Group(),
    pi = Math.PI,
    tau = pi * 2,
    sides = [-1, 1]
  // 选择在冷色月光下仍能辨认的珐琅色。
  const enamel = (color, glow) => {
    const paint = material(color)
    paint.emissive?.setHex(glow)
    return paint
  }
  const snow = 'snow',
    gold = 'brass',
    light = 'glow',
    glass = 'glass',
    cream = 'plaster',
    wood = 'wood',
    dark = 'darkwood',
    green = 'fir',
    red = 'red'
  const b = (...args) => K.box(g, ...args)
  const halo = (...args) => K.halo(g, ...args)
  function add(geo, x, y, z, m) {
    const o = new T.Mesh(geo, material(m))
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  const orbGeo = new T.SphereGeometry(1, 6, 3)
  function jewel(x, y, z, r, m, sy = 1, sz = 1) {
    const o = add(orbGeo, x, y, z, m)
    o.scale.set(r, r * sy, r * sz)
    return o
  }
  function bar(a, p, w, m, d = w) {
    const end = new T.Vector3(...p),
      start = new T.Vector3(...a),
      mid = end.clone().lerp(start, 0.5)
    const o = b(mid.x, mid.y, mid.z, w, d, end.distanceTo(start) + 0.017, m)
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), end.sub(start).normalize())
  }
  function curve(points, w, m, n = 5) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    return add(new T.TubeGeometry(path, (points.length - 1) * 2, w, n, false), 0, 0, 0, m)
  }
  function slab(points, z, d, m) {
    const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    return add(new T.ExtrudeGeometry(outline, { depth: d, bevelEnabled: false }), 0, 0, z, m)
  }
  function round(x, y, z, r, m) {
    return add(new T.CircleGeometry(r, 26), x, y, z, m)
  }
  function hoop(x, y, z, r, thick, m, n = 24) {
    return add(new T.TorusGeometry(r, thick, 5, n), x, y, z, m)
  }
  function tower(x, z, bottom, top, r, R, m, n = 12) {
    return add(new T.CylinderGeometry(R, r, top - bottom, n, 1, false, pi / n), x, (top + bottom) / 2, z, m)
  }
  function star(x, y, z, r) {
    slab(
      Array.from({ length: 10 }, (_, j) => {
        const a = (pi * j) / 5,
          k = j % 2 ? 0.45 * r : r
        return [x + k * Math.sin(a), y + k * Math.cos(a)]
      }),
      z,
      0.11,
      light
    )
    halo(x, y, z + 0.12, 3.7 * r, 0.48)
  }
  function arched(x, y, z, r, h, m) {
    const arch = Array.from({ length: 13 }, (_, i) => [
      x - r * Math.cos((pi * i) / 12),
      y + h + r * Math.sin((pi * i) / 12),
    ])
    return slab([[x - r, y], ...arch, [x + r, y]], z, 0.065, m)
  }
  function frontDoor(x, z, trim) {
    arched(x, 0.1, z, 0.98, 1.83, trim)
    arched(x, 0.1, z + 0.078, 0.83, 1.83, dark)
    arched(x, 0.11, z + 0.154, 0.723, 1.83, trim)
    arched(x, 0.93, z + 0.223, 0.58, 0.9, glass)
    for (const s of sides) {
      b(x + s * 0.26, 1.52, z + 0.31, 0.052, 1.42, 0.07, dark)
      b(x + s * 0.32, 0.54, z + 0.235, 0.49, 0.53, 0.065, dark)
      b(x + s * 0.32, 0.54, z + 0.28, 0.395, 0.44, 0.04, trim)
    }
    b(x, 1.84, z + 0.32, 1.24, 0.069, 0.063, dark)
    jewel(x + 0.55, 0.95, z + 0.38, 0.066, gold)
    b(x, -0.13, z + 0.27, 2.02, 0.52, 0.83, 'stone')
    b(x, 0.145, z + 0.33, 1.61, 0.04, 0.58, red)
    halo(x, 1.38, z + 0.46, 2.01, 0.27)
  }
  function room(slot, x, y, z) {
    const on = lit(index, slot)
    if (on) halo(x, y, z + 0.24, 3.46, 0.38)
    return on ? glass : 'unlit'
  }
  if (index === 3) {
    // 八角玻璃亭旁设置半隐入口，冬季花园采用不对称坡顶。
    const mint = enamel([0x7bdcc5, 0x93e0d2, 0x91dbd9][t], 0x3b6358),
      ivy = 0x286657,
      rose = enamel(0xf93470, 0x82203f)
    const tile = [0x285e68, 0x6c7770, 0x365174][t],
      facade = [0xf5dbac, 0xffbea0, 0xa5cace][t]
    const cx = -2.17,
      base = 6.05,
      top = [9.57, 9.01, 9.95][t]
    slab(
      [
        [-4.32, -1.32],
        [-4.32, base],
        [cx, top],
        [0.07, base],
        [0.07, -1.32],
      ],
      -3.72,
      6.96,
      facade
    )
    b(0.08, 1.68, 0.02, 1.88, 5.97, 6.66, ivy)
    b(0.08, 4.77, 0.13, 2.12, 0.23, 6.81, gold)
    b(0.08, 4.94, 0.13, 2.14, 0.16, 6.87, snow)
    for (const s of sides) {
      const end = cx + s * 2.56,
        eave = top - ((top - base) * 2.56) / 2.15
      const length = Math.hypot(2.56, top - eave),
        angle = Math.atan2(eave - top, s * 2.56)
      const mid = (eave + top) / 2
      b((cx + end) / 2, mid, -0.24, length + 0.19, 0.29, 7.66, tile, 0, 0, angle)
      b((cx + end) / 2, mid + 0.21, -0.24, length + 0.25, 0.226, 7.7, snow, 0, 0, angle)
      bar([cx, top - 0.16, 3.64], [end, eave - 0.16, 3.64], 0.118, mint)
      for (let j = 1; j < 9; j++)
        jewel(cx + s * j * 0.29, top - 0.21 + (eave - top) * j * 0.113, 3.72, 0.051, light)
    }
    for (const z of [-2.54, -0.77, 1.06, 2.45]) {
      for (const y of [1.53, 4.37]) {
        b(-4.36, y, z, 0.09, 2.01, 1.17, ivy)
        b(-4.42, y, z, 0.04, 1.84, 0.99, glass)
        b(-4.47, y, z, 0.055, 1.96, 0.07, mint)
        b(-4.47, y + 0.24, z, 0.055, 0.061, 1.15, mint)
      }
    }
    b(-3.63, 6.81, -2.13, 0.63, 3.69, 0.7, 'stone')
    b(-3.63, 8.64, -2.13, 0.83, 0.27, 0.9, mint)
    b(-3.63, 8.86, -2.13, 0.91, 0.19, 0.96, snow)
    for (const h of [0.35, 3.06, 5.92]) {
      b(cx, h, -0.24, 4.51, 0.15, 7.18, ivy)
      b(cx, h + 0.095, -0.24, 4.55, 0.09, 7.22, mint)
    }
    star(0.1, 4.14, 3.66, 0.35)
    round(cx, 7.01, 3.29, 0.73, glass)
    hoop(cx, 7.01, 3.34, 0.77, 0.09, ivy)
    for (let j = 0; j < 8; j++) {
      const a = j * pi * 0.25
      const x = cx + 0.39 * Math.sin(a),
        y = 7.01 + 0.39 * Math.cos(a)
      const petal = hoop(x, y, 3.39, 0.185, 0.038, ivy, 9)
      petal.scale.y = 1.72
      petal.rotation.z = -a
    }
    jewel(cx, 7.01, 3.46, 0.14, light)
    halo(cx, 7.01, 3.48, 2.53, 0.37)
    // 铜绿屋脊下的长廊露出檩条。
    const x = 2.24,
      z = 1.43,
      rad = 2.17,
      n = t === 1 ? 8 : 12
    b(x, 2.23, -1.22, 4.16, 6.92, 4.77, mint)
    for (const y of [1.53, 4.23]) {
      b(4.34, y, -1.17, 0.1, 2.41, 4.54, glass)
      b(4.42, y, -1.17, 0.07, 0.068, 4.64, ivy)
      for (let i = 0; i < 7; i++) b(4.45, y, -3.37 + i * 0.73, 0.12, 2.62, 0.077, ivy)
      for (let i = 0; i < 5; i++) {
        b(0.52 + i * 0.83, y, -3.65, 0.67, 2.15, 0.093, glass)
        b(0.52 + i * 0.83, y, -3.72, 0.05, 2.27, 0.07, ivy)
      }
    }
    for (const s of sides) {
      b(x + s * 1.04, 6.18, -1.64, 2.42, 0.159, 4.48, tile, 0, 0, -s * 0.49)
      b(x + s * 1.04, 6.32, -1.64, 2.53, 0.125, 4.54, snow, 0, 0, -s * 0.49)
    }
    tower(x, z, -1.32, 0.57, rad, rad, 'stone', n)
    tower(x, z, 0.56, 5.76, rad, rad, glass, n)
    for (const h of [0.51, 1.94, 2.84, 3.13, 4.84, 5.78])
      tower(x, z, h - 0.056, h + 0.056, rad + 0.084, rad + 0.084, ivy, n)
    const crown = t === 2 ? 8.74 : t === 1 ? 7.58 : 8.13
    const section = [
      [5.66, rad],
      [5.87, rad + 0.12],
      [6.15, rad + 0.07],
      [crown - 0.83, rad * (t === 1 ? 0.63 : 0.78)],
      [crown - 0.29, 0.79],
      [crown, 0.24],
    ]
    for (let j = 1; j < section.length; j++) {
      const [a, r] = section[j - 1],
        [h, R] = section[j]
      tower(x, z, a, h, r, R, [ivy, mint, ivy, 0x5cacb4, 0x8ad1d3, snow][j], n)
    }
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + 0.5)) / n,
        s = Math.sin(a),
        c = Math.cos(a),
        u = x + s * rad,
        v = z + c * rad
      b(u, 3.02, v, 0.135, 5.65, 0.145, ivy, 0, a)
      b(u + 0.066 * s, 3.09, v + 0.066 * c, 0.061, 5.62, 0.048, mint, 0, a)
      for (let m = 1; m < section.length; m++) {
        const p = ([h, r]) => [x + s * (r + 0.026), h, z + c * (r + 0.026)]
        bar(p(section[m - 1]), p(section[m]), 0.097, mint)
      }
      jewel(u, 5.84, v, 0.094, light)
    }
    for (const h of [0.66, 3.02, 5.67]) tower(x, z, h, h + 0.11, rad + 0.095, rad + 0.092, mint, n)
    for (let j = -2; j <= 2; j++) {
      const a = (j * tau) / n
      const u = x + Math.sin(a) * (rad + 0.1),
        v = z + Math.cos(a) * (rad + 0.1)
      jewel(u, 6.05, v, 0.084, light)
      if (j % 2 === 0) halo(u, 6.04, v + 0.08, 1.05, 0.34)
    }
    tower(x, z, crown - 0.21, crown + 0.23, 0.42, 0.21, gold)
    jewel(x, crown + 0.37, z, 0.174, light)
    tower(x, z, crown + 0.41, crown + 1.04, 0.087, 0.013, gold, 7)
    function blooms(u, y, v, w) {
      b(u, y, v, w, 0.267, 0.4, ivy)
      b(u, y + 0.145, v, w + 0.13, 0.126, 0.49, mint)
      for (let j = 0; j < 7; j++) {
        const px = u + (j - 3) * w * 0.139,
          py = y + 0.19 + 0.073 * Math.sin(11 * j)
        jewel(px, py, v + 0.16, 0.181, green, 1.38)
        jewel(px + 0.056, py + 0.058, v + 0.266, 0.118, j % 3 === 1 ? cream : rose)
        jewel(px + 0.056, py + 0.067, v + 0.367, 0.044, gold)
      }
    }
    for (let k = 0; k < 4; k++) {
      const east = k % 2,
        u = east ? x : cx,
        y = k < 2 ? 4.54 : 1.66,
        v = east ? 3.64 : 3.31
      arched(u, y - 1.06, v, 1.11, 1.23, ivy)
      arched(u, y - 0.97, v + 0.07, 0.994, 1.16, mint)
      arched(u, y - 0.893, v + 0.145, 0.905, 1.09, room(k, u, y, v + 0.16))
      b(u, y + 0.19, v + 0.224, 1.92, 0.068, 0.066, ivy)
      b(u, y - 0.31, v + 0.224, 0.055, 1.12, 0.066, ivy)
      for (let j = 1; j < 6; j++) {
        const a = (j * pi) / 6
        bar(
          [u, y + 0.19, v + 0.22],
          [u + 0.915 * Math.cos(a), y + 0.19 + 0.915 * Math.sin(a), v + 0.22],
          0.043,
          ivy
        )
      }
      blooms(u, y - 0.98, v + 0.34, 2.27)
    }
    frontDoor(-0.015, 3.56, ivy)
    for (const s of sides) {
      b(s * 0.97, 1.71, 3.78, 0.153, 3.24, 0.25, mint)
      jewel(s * 0.97, 3.18, 3.78, 0.155, light)
      b(s * 0.49, 3.19, 3.75, 1.18, 0.17, 0.89, ivy, 0, 0, -s * 0.45)
      b(s * 0.49, 3.31, 3.75, 1.18, 0.12, 0.92, snow, 0, 0, -s * 0.45)
    }
    for (const u of [-4.04, -0.82]) {
      const path = []
      for (let j = 0; j < 15; j++) {
        const p = u + 0.169 * Math.sin(j * 1.13),
          h = 0.48 + j * 0.355
        path.push([p, h, 3.52])
        jewel(p, h, 3.51, 0.126, ivy, 1.42)
        if (j % 3 !== 0) jewel(p + 0.117 * Math.cos(j * 4), h, 3.61, 0.123, j % 4 ? rose : cream)
      }
      curve(path, 0.05, green)
    }
    blooms(-3.79, 0.3, 3.96, 1.06)
    blooms(3.68, 0.3, 3.82, 1.07)
  } else {
    ginger()
  }
  return g
  function ginger() {
    const jam = enamel([0xd92b3f, 0xe34a47, 0xd53068][t], 0x7a0814),
      biscuit = [0xd47c35, 0xe8a252, 0xcd7d49][t]
    const sweet = [jam, enamel(0x44b595, 0x0f633a), light, enamel(0xff92b7, 0x8e2844)]
    const icing = enamel(0xfdf5ee, 0x8d868b)
    const ridge = [9.42, 8.88, 9.83][t]
    const r = 4.28,
      z = 3.31
    const at = (a) => ridge - (ridge - 5.55) * (1 - Math.pow(1 - a, 1.49))
    // 姜饼外壳、糖霜层和波浪形檐口分开搭建。
    const roof = []
    for (let i = -12; i <= 12; i++) roof.push([(i * r) / 12, at(Math.abs(i / 12))])
    slab([[-r, -1.32], ...roof, [r, -1.32]], -3.47, 6.78, biscuit)
    const wave = []
    for (let j = 0; j <= 108; j++) {
      const a = j / 54 - 1
      wave.push([
        a * 4.68,
        at(Math.abs(a)) - 0.21 - (0.2 + 0.093 * Math.cos((j * pi) / 3)) * Math.sin((pi * j) / 6) ** 2,
      ])
    }
    const cover = wave.filter((_, j) => j % 6 === 0).map(([x, y]) => [x, y + 0.42])
    slab(cover.concat([...cover].reverse().map(([x, y]) => [x, y - 0.34])), -3.97, 7.9, jam)
    slab(cover.map(([x, y]) => [x, y + 0.16]).concat([...wave].reverse()), 3.91, 0.19, icing)
    for (let j = 0; j <= 20; j++) {
      const u = j / 10 - 1,
        v = at(Math.abs(u))
      jewel(u * 4.68, v + 0.074, 4.08, 0.29, icing, 1.48 + 0.51 * Math.cos(j * 3.14), 0.65)
      if (j % 2) jewel(u * 4.68, v + 0.024, 4.283, 0.113, sweet[(j + t) % 4], 1, 0.51)
    }
    for (const s of sides) {
      for (let j = 1; j < 12; j++) {
        const a = j / 12,
          h = at(a)
        jewel(s * a * 4.68, h + 0.433, 3.98, 0.123, sweet[j % 4])
        jewel(s * (a + 0.04) * 4.68, at(a + 0.04) - 0.53, 3.98, 0.059, light)
      }
      for (let j = 0; j < 10; j++) {
        jewel(s * 4.62, 5.71, -3.5 + 0.78 * j, 0.37, snow, 1.28, 1.19)
        if (j % 2 === 0) jewel(s * 4.62, 6.01, -3.5 + 0.78 * j, 0.18, sweet[j % 4])
      }
      for (const y of [1.68, 4.05])
        for (let j = -1; j <= 1; j++) {
          const v = j * 2.12
          b(s * 4.33, y, v, 0.117, 1.53, 1.3, dark)
          b(s * 4.4, y, v, 0.037, 1.34, 1.14, glass)
          b(s * 4.44, y, v, 0.046, 1.46, 0.068, jam)
          b(s * 4.44, y, v, 0.046, 0.068, 1.29, jam)
          b(s * 4.41, y - 0.78, v, 0.22, 0.127, 1.49, snow)
        }
    }
    for (let j = 0; j < 8; j++) {
      const v = -3.38 + j * 0.94
      jewel(0, ridge + 0.37, v, 0.48, snow, 1, 1.07)
      jewel(0, ridge + 0.79, v, 0.194, sweet[(j + t) % 4])
    }
    star(0, ridge + 0.58, 4.01, 0.61)
    for (const s of sides) {
      const x = s * 3.74
      if (t === 2) {
        b(x, 6.31, 0.93, 0.08, 1.12, 0.08, gold)
        star(x, 6.99, 0.98, 0.39)
      }
      if (t === 1) {
        b(x, 6.37, 2.41, 0.086, 1.26, 0.086, snow)
        peppermint(x, 7.16, 2.49, 0.53)
      }
    }
    b(0, 3.13, -0.04, 8.74, 0.24, 6.98, dark)
    b(0, 3.26, -0.04, 8.8, 0.16, 7.06, snow)
    b(0, 0.16, -0.04, 8.82, 0.38, 7.06, wood)
    function candy(x, y, z, h, r) {
      tower(x, z, y, y + h, r, r, icing, 10)
      const verts = [],
        idx = []
      const turns = Math.round(h / (3.9 * r)),
        N = turns * 11
      for (let j = 0; j <= N; j++) {
        const a = (tau * j) / 11,
          u = j / N
        for (let k = 0; k < 2; k++) {
          const v = h * u + k * r * 1.67
          verts.push(x + Math.cos(a) * (r + 0.009), y + v, z + Math.sin(a) * (r + 0.009))
        }
        if (j) idx.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2 - 1, j * 2 + 1, j * 2)
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      add(geo, 0, 0, 0, jam)
      for (const m of [y + 0.08, y + h + 0.06]) tower(x, z, m, m + 0.086, r * 1.14, r * 1.14, gold, 10)
    }
    for (const s of sides) candy(s * 4.11, 0.19, 3.43, 5.09, 0.194)
    // 歪烟囱和越过雪顶的拐杖糖。
    const sx = t === 1 ? -1 : 1
    b(2.79 * sx, 7.08, -0.46, 0.95, 3, 0.91, wood)
    for (let j = 0; j < 4; j++) b(2.79 * sx, 7.38 + j * 0.3, -0.46, 1, 0.068, 0.94, biscuit)
    b(2.79 * sx, 8.53, -0.46, 1.3, 0.26, 1.23, jam)
    for (let j = -1; j <= 1; j++) jewel(2.79 * sx + 0.42 * j, 8.66, 0.004, 0.305, snow, 0.73)
    candy(-2.8 * sx, 6.03, -1.02, 2.29, 0.23)
    for (let j = 0; j < 8; j++) {
      const o = add(
        new T.TorusGeometry(0.68, 0.232, 8, 3, pi / 8 + 0.03),
        -3.48 * sx,
        8.48,
        -1.02,
        j % 2 ? jam : snow
      )
      o.rotation.z = (j * pi) / 8
    }
    jewel(-4.16 * sx, 8.48, -1.02, 0.23, snow)
    function peppermint(x, y, z, r) {
      round(x, y, z, r, icing)
      for (let j = 0; j < 8; j++) {
        const pts = [[x, y]],
          a = (tau * j) / 8
        for (let k = 1; k < 5; k++)
          pts.push([x + r * k * 0.25 * Math.cos(a + k * 0.13), y + r * k * 0.25 * Math.sin(a + k * 0.13)])
        for (let k = 4; k > 0; k--)
          pts.push([
            x + r * k * 0.25 * Math.cos(a + k * 0.13 + 0.36),
            y + r * k * 0.25 * Math.sin(a + k * 0.13 + 0.36),
          ])
        slab(pts, z + 0.005, 0.032, jam)
      }
      hoop(x, y, z, r, 0.059, icing)
    }
    peppermint(0, 6.41, 3.44, 1.056)
    for (const s of sides) {
      for (let j = 0; j < 5; j++) jewel(s * 1.19, 5.6 + j * 0.326, 3.47, 0.086, light)
      for (let j = 0; j < 8; j++) {
        const u = (1 + j * 0.36) * s
        jewel(u, 3.15 - 0.199 * Math.sin((j * pi) / 7), 3.618, 0.139, sweet[(j + t) % 4])
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 2.38 : -2.38,
        y = i < 2 ? 4.53 : 1.63
      round(x, y, z + 0.03, 1.21, dark)
      round(x, y, z + 0.08, 1.01, room(i, x, y, z + 0.2))
      hoop(x, y, z + 0.138, 1.086, 0.144, cream)
      hoop(x, y, z + 0.196, 0.954, 0.052, jam)
      for (let j = 0; j < 10; j++) {
        const a = (j * tau) / 10
        jewel(x + 1.098 * Math.cos(a), y + 1.098 * Math.sin(a), z + 0.26, 0.102, sweet[(j + i) % 4])
      }
      b(x, y, z + 0.155, 0.083, 1.98, 0.059, dark)
      b(x, y + 0.059, z + 0.16, 1.96, 0.088, 0.074, dark)
      jewel(x, y + 0.059, z + 0.21, 0.092, gold)
    }
    frontDoor(0, 3.48, jam)
    for (const s of sides) candy(s * 0.971, 0.06, 3.86, 1.82, 0.147)
    add(new T.TorusGeometry(0.979, 0.16, 7, 19, pi), 0, 1.99, 3.87, snow)
    for (let j = 0; j < 9; j++)
      jewel(0.982 * Math.cos((pi * j) / 8), 1.99 + 0.982 * Math.sin((pi * j) / 8), 4.02, 0.088, sweet[j % 4])
    // 横放雪橇，让礼盒和金色滑轨同时可见。
    const dx = t === 2 ? 2.71 : -2.71
    for (const v of [4.04, 4.84]) {
      curve(
        [
          [-1.37, 0.42],
          [-1.25, 0.12],
          [0.85, 0.12],
          [1.21, 0.31],
          [1.29, 0.53],
          [1.1, 0.49],
        ].map(([x, y]) => [dx + x, y, v]),
        0.052,
        gold
      )
      for (const s of sides) b(dx + s * 0.82, 0.27, v, 0.087, 0.31, 0.085, gold)
      const hull = [
        [-1.24, 0.43],
        [-1.46, 1.13],
        [-1.11, 1.13],
        [-0.69, 0.807],
        [0.71, 0.772],
        [1.27, 1.014],
        [1.07, 0.43],
      ]
      slab(
        hull.map(([x, y]) => [dx + x, y]),
        v - 0.05,
        0.1,
        jam
      )
      curve(
        hull.slice(1, -1).map(([x, y]) => [dx + x, y, v]),
        0.051,
        gold
      )
    }
    b(dx, 0.49, 4.44, 2.29, 0.14, 0.88, jam)
    star(dx, 0.647, 4.907, 0.203)
    for (let j = 0; j < 3; j++) {
      const x = dx - 0.59 + j * 0.602,
        y = 0.92 + (j === 1 ? 0.17 : 0)
      b(x, y, 4.42, 0.57, 0.589, 0.583, [green, gold, red][j])
      b(x, y, 4.42, 0.106, 0.61, 0.61, cream)
      b(x, y, 4.42, 0.59, 0.081, 0.61, cream)
      for (const s of sides) jewel(x + 0.086 * s, y + 0.351, 4.42, 0.091, light, 0.66)
    }
  }
}
