/** @file 角塔旅店与石砌浴场的分层建筑模型。 */

/**
 * 构建带角塔的多层住宅，仅正立面四扇主窗响应入住状态。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {number} index 1 表示旅店，2 表示浴场。
 * @returns {import('three').Group} 局部坐标下的建筑组，由场景装配器定位。
 */
export function grandHome(K, index) {
  const T = K.THREE,
    t = K.town,
    g = new T.Group(),
    pi = Math.PI,
    signs = [-1, 1]
  const B = 'brass',
    S = 'slate',
    C = 'stone',
    D = 'darkwood',
    L = 'plaster',
    A = 'glass',
    N = 'snow',
    F = 'fir',
    R = 'red',
    Y = 'glow'
  const cream = 0xffedbe,
    copper = [0x247e74, 0x328478, 0x2c635f][t],
    ash = [0xc3b9b4, 0xe2b991, 0xadb5c1][t]
  const b = (...a) => K.box(g, ...a),
    dot = (...a) => K.ball(g, ...a),
    glow = (...a) => K.halo(g, ...a)
  const mesh = (geo, m, x, y, z) => {
    const p = new T.Mesh(geo, K.material(m))
    p.position.set(x, y, z)
    g.add(p)
    return p
  }
  function drum(x, z, y, h, bottom, top, m, k = 8) {
    const p = mesh(new T.CylinderGeometry(top, bottom, h, k), m, x, y, z)
    p.rotation.y = pi / k
    return p
  }
  function face(x, z, a) {
    const f = new T.Group()
    g.add(f)
    f.position.set(x, 0, z)
    f.rotation.y = a
    return f
  }
  function beam(x, y, u, v, z, w, m, d = w) {
    b((x + u) * 0.5, (y + v) * 0.5, z, Math.hypot(x - u, y - v), w, d, m, 0, 0, Math.atan2(v - y, u - x))
  }
  function slab(pts, z, d, m) {
    const outline = new T.Shape(pts.map((p) => new T.Vector2(...p)))
    return mesh(new T.ExtrudeGeometry(outline, { depth: d, bevelEnabled: false }), m, 0, 0, z)
  }
  function arc(x, y, z, r, m, edge, fan = false) {
    const xy = (i, a) => [x + a * Math.cos((i * pi) / 11), y + a * Math.sin((i * pi) / 11)]
    if (fan) {
      slab(
        Array.from({ length: 12 }, (_, j) => xy(j, r)),
        z - 0.046,
        0.063,
        A
      )
      for (let i = 1; i < 6; i++) beam(x, y, ...xy((i * 11) / 6, r), z + 0.048, 0.042, D)
      b(x, y, z + 0.045, r * 2, 0.07, 0.068, D)
    }
    for (let j = 0; j < 11; j++) {
      const outer = r + (j === 5 ? edge * 1.47 : edge)
      slab(
        [xy(j, r), xy(j + 1, r), xy(j + 1, outer), xy(j, outer)],
        z,
        j === 5 ? 0.222 : 0.16,
        j === 5 ? m : j % 2 && index === 2 ? ash : m
      )
    }
  }
  // 非住宅楼层的小窗保持常亮。
  function small(f, x, y, w = 0.72, h = 1.02) {
    const k = (z, a, d, e, m) => K.box(f, x, y, z, a, d, e, m)
    k(0.038, w + 0.185, h + 0.214, 0.125, D)
    k(0.115, w, h, 0.073, A)
    k(0.169, 0.056, h, 0.044, D)
    K.box(f, x, y + h * 0.14, 0.171, w, 0.054, 0.049, D)
    K.box(f, x, y - h * 0.5 - 0.126, 0.113, w + 0.32, 0.115, 0.228, N)
  }
  function room(x, y, z, slot, w, h, mat) {
    const on = K.lit(index, slot)
    b(x, y, z, w + 0.346, h + 0.338, 0.156, mat)
    b(x, y, z + 0.096, w + 0.17, h + 0.15, 0.114, D)
    b(x, y, z + 0.175, w, h, 0.062, on ? A : 'unlit')
    for (const s of signs) {
      b(x + s * w * 0.222, y, z + 0.219, 0.052, h, 0.066, mat)
      if (on) b(x + s * (w * 0.5 - 0.093), y, z + 0.224, 0.092, h * 0.97, 0.016, L, 0, 0, -s * 0.071)
    }
    b(x, y + h * 0.211, z + 0.223, w, 0.066, 0.065, mat)
    b(x, y - h * 0.5 - 0.155, z + 0.107, w + 0.57, 0.164, 0.326, S)
    b(x, y - h * 0.5 - 0.035, z + 0.179, w + 0.56, 0.089, 0.267, N)
    if (on) glow(x, y, z + 0.324, 2.91, 0.194)
  }
  function festoon(x, y, z, len) {
    for (let i = -6; i <= 6; i++) {
      const p = i / 6
      b(
        x + (p * len) / 2,
        y + 0.227 * p * p,
        z,
        len / 12 + 0.053,
        0.129,
        0.124,
        F,
        0,
        0,
        Math.atan((0.908 * p) / len)
      )
      dot(x + (p * len) / 2, y + 0.227 * p * p - 0.056, z + 0.078, i % 3 ? 0.044 : 0.078, i % 3 ? Y : R)
    }
  }
  function lamp(x, y, z) {
    b(x, y + 0.267, z - 0.101, 0.084, 0.078, 0.344, D)
    b(x, y, z, 0.217, 0.376, 0.224, Y)
    for (const s of signs) b(x, y + 0.213 * s, z, 0.311, 0.076, 0.315, S)
    glow(x, y, z + 0.172, 1.691, 0.63)
  }
  function entry(z, m) {
    b(0, 0.062, z + 0.311, 2.146, 0.159, 1.139, C)
    b(0, 0.188, z + 0.253, 1.971, 0.132, 0.823, ash)
    b(0, 1.243, z, 1.758, 2.112, 0.227, D)
    for (const s of signs) {
      const x = 0.39 * s
      b(x, 1.202, z + 0.131, 0.728, 1.916, 0.083, m)
      b(x, 1.498, z + 0.188, 0.556, 1.012, 0.055, A)
      b(x, 1.542, z + 0.241, 0.576, 0.055, 0.042, D)
      b(x, 1.495, z + 0.236, 0.041, 1.015, 0.034, D)
      b(x, 0.698, z + 0.197, 0.552, 0.411, 0.06, D)
      dot(0.123 * s, 1.144, z + 0.263, 0.066, B)
    }
    mesh(new T.TorusGeometry(0.263, 0.075, 5, 16), F, 0, 1.515, z + 0.285)
    for (const s of signs) b(0.095 * s, 1.742, z + 0.339, 0.177, 0.121, 0.102, R, 0, 0, -0.487 * s)
  }
  // 屋面跟随矩形或切角墙体轮廓。
  function hip(x, z, y, w, d, rise, topW, topD, mat) {
    const pts = []
    const ring = (w, d, y) => [
      [-w, y, -d],
      [w, y, -d],
      [w, y, d],
      [-w, y, d],
    ]
    const base = ring(w, d, 0),
      top = ring(topW, topD, rise)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      pts.push(...base[i], ...top[i], ...base[j], ...top[i], ...top[j], ...base[j])
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    geo.computeVertexNormals()
    mesh(geo, mat, x, y, z)
    b(x, y + rise, z, topW * 2, 0.094, topD * 2, N)
  }
  if (index === 1) {
    // 两翼围绕入口错开，八角观景塔从独立基础升起。
    const facade = [0xffd389, 0xffae78, 0xf4c388][t],
      main = 8.312 + t * 0.127
    const top = main + [1.922, 1.567, 2.432][t],
      cx = -2.568,
      cz = 2.19,
      r = 1.851
    b(0, 3.424, -1.434, 8.396, 9.55, 4.726, facade)
    b(1.214, 3.482, 1.552, 5.968, 9.668, 2.824, facade)
    for (const [y, h, m] of [
      [-0.398, 1.891, C],
      [2.984, 0.243, cream],
      [5.943, 0.252, cream],
      [main - 0.294, 0.18, B],
      [main - 0.06, 0.349, cream],
    ]) {
      b(0, y, -1.424, 8.567, h, 4.916, m)
      b(1.221, y, 1.722, 6.108, h, 2.627, m)
    }
    // 折线坡顶与覆雪老虎窗。
    b(0, main + 0.044, -0.399, 8.945, 0.234, 7.347, D)
    hip(0, -0.399, main + 0.131, 4.455, 3.653, top - main, 3.425, 2.333, copper)
    b(0, top + 0.21, -0.399, 7.159, 0.226, 5.036, N)
    for (const x of [-0.529, 1.318, 3.154]) {
      const a = main + 0.769
      b(x, a, 2.804, 1.127, 1.386, 0.97, cream)
      small(face(x, 3.276, 0), 0, a, 0.624, 0.864)
      slab(
        [
          [x - 0.646, a + 0.612],
          [x + 0.646, a + 0.612],
          [x, a + 1.101],
        ],
        2.298,
        1.016,
        cream
      )
      for (const s of signs) {
        b(x + s * 0.351, a + 0.868, 2.896, 0.909, 0.125, 1.231, copper, 0, 0, -s * 0.624)
        b(x + s * 0.351, a + 1.002, 2.896, 0.931, 0.171, 1.247, N, 0, 0, -s * 0.624)
      }
    }
    for (const s of signs) {
      b(2.622 * s, top - 0.142, -2.135, 0.795, 1.936, 0.778, facade)
      b(2.622 * s, top + 0.901, -2.135, 0.952, 0.142, 0.941, N)
      b(2.622 * s, top + 1.091, -2.135, 0.501, 0.285, 0.487, S)
      const f = face(s * 4.197, 0, (s * pi) / 2)
      for (const y of [1.706, 4.583, 7.198]) {
        for (const z of [-2.666, -0.714, ...(s === 1 ? [1.698] : [])]) small(f, -z * s, y, 0.924, 1.432)
      }
      for (const z of [-3.666, 0.276, ...(s === 1 ? [2.848] : [])])
        b(s * 4.202, 4.3, z, 0.154, 7.704, 0.201, cream)
    }
    const back = face(0, -3.788, pi)
    for (let j = -2; j <= 2; j++)
      for (const y of [1.689, 4.578, 7.073]) small(back, j * 1.607, y, 0.777, 1.297)
    const crown = 10.274 + t * 0.163
    const tier = (y, h, a, m, k = a) => drum(cx, cz, y, h, a, k, m)
    tier((crown - 1.3) / 2, crown + 1.3, r, cream)
    for (const y of [0, 2.964, 5.918, 8.021, crown]) {
      tier(y, 0.274, r + 0.088, B)
      tier(y + 0.146, 0.155, r + 0.106, N)
    }
    tier(crown - 0.224, 0.251, r, facade, r + 0.211)
    for (let j = -4; j <= 1; j++) {
      const a = (j * pi) / 4,
        f = face(cx + Math.sin(a) * r * 0.924, cz + Math.cos(a) * r * 0.924, a)
      K.box(f, -0.68, 5.245, 0.051, 0.149, 9.967, 0.113, B)
      if (j !== 0 && j !== 1) for (const y of [1.667, 4.578]) small(f, 0, y, 0.732, 1.375)
      small(f, 0, 7.083, 0.661, 1.255)
      small(f, 0, 9.088, 0.722, 1.179)
    }
    tier(crown + 0.221, 0.249, 2.069, copper, 1.867)
    tier(crown + 0.414, 0.17, 1.947, N, 1.847)
    const spire = crown + [2.939, 2.551, 3.379][t]
    tier((crown + 0.451 + spire) / 2, spire - crown - 0.451, 1.819, copper, 0.139)
    for (let j = 0; j < 8; j++) {
      const a = (pi * (j + 0.5)) / 4,
        f = face(cx, cz, a)
      K.box(
        f,
        0,
        (spire + crown + 0.452) / 2,
        0.979,
        0.099,
        Math.hypot(spire - crown - 0.452, 1.694),
        0.092,
        N,
        -Math.atan2(1.694, spire - crown - 0.452)
      )
      K.ball(f, 0, crown - 0.154, 1.993, 0.085, Y)
    }
    b(cx, spire + 0.361, cz, 0.091, 0.945, 0.091, B)
    dot(cx, spire + 0.153, cz, 0.234, B)
    b(cx + 0.393, spire + 0.714, cz, 0.759, 0.36, 0.036, R)
    b(cx + 0.393, spire + 0.714, cz + 0.024, 0.212, 0.072, 0.047, N)
    b(cx + 0.393, spire + 0.714, cz + 0.024, 0.065, 0.226, 0.043, N)
    // 东侧凸窗使用切角侧壁。
    for (const s of signs) {
      const x = 2.534 + 1.109 * s
      b(x, 2.985, 3.379, 0.174, 6.192, 1.162, cream, 0, -s * 0.437)
      b(x - s * 0.238, 2.958, 3.872, 0.151, 5.938, 0.161, B)
      for (const y of [1.662, 4.532]) small(face(x, 3.387, s * 0.994), 0, y, 0.571, 1.301)
    }
    b(2.534, 2.966, 3.362, 1.739, 6.38, 0.942, facade)
    for (const y of [0.478, 2.983, 5.957]) {
      b(2.534, y, 3.563, 2.163, 0.237, 0.822, B)
      b(2.534, y + 0.173, 3.563, 2.229, 0.101, 0.858, N)
    }
    for (const [y, j] of [
      [1.731, 2],
      [4.537, 0],
    ]) {
      room(cx, y, 3.916, j, 1.433, 1.707, B)
      room(2.534, y, 3.862, j + 1, 1.571, 1.713, B)
    }
    for (const a of [cx, 2.534]) {
      festoon(a, 3.071, 4.173, 1.853)
      for (const s of signs) {
        b(a + 0.928 * s, 4.591, 4.018, 0.089, 2.342, 0.132, cream)
        b(a + 0.928 * s, 1.66, 4.018, 0.089, 2.307, 0.132, cream)
      }
    }
    const front = face(0, 2.962, 0)
    for (const x of [-0.387, 0.871, 2.166, 3.454]) small(front, x, 7.076, 0.681, 1.194)
    for (const x of [0.31, 2.809]) festoon(x, 6.049, 3.155, 2.28)
    // 门廊上方的鹿角徽章与铜框玻璃雨棚。
    entry(3.004, copper)
    arc(0, 2.243, 3.096, 0.86, B, 0.146, true)
    mesh(new T.CircleGeometry(0.831, 24), F, 0, 4.633, 3.038)
    mesh(new T.TorusGeometry(0.831, 0.047, 4, 24), B, 0, 4.633, 3.055)
    for (const s of signs) {
      b(s * 0.982, 1.245, 4.141, 0.121, 2.49, 0.126, B)
      b(s * 0.982, 0.272, 4.141, 0.224, 0.584, 0.23, C)
      lamp(s * 0.977, 2.118, 4.216)
      beam(0.406 * s, 4.495, 0.828 * s, 4.956, 3.119, 0.119, cream)
      beam(0.828 * s, 4.956, 0.842 * s, 5.426, 3.119, 0.104, cream)
      beam(0.588 * s, 4.688, 0.467 * s, 5.225, 3.119, 0.094, cream)
      beam(0.758 * s, 4.906, 1.053 * s, 5.146, 3.119, 0.093, cream)
      beam(0, 4.195, 0.417 * s, 4.531, 3.119, 0.143, cream)
      beam(0, 4.529, 0.336 * s, 4.756, 3.181, 0.119, cream)
      dot(s * 0.092, 4.434, 3.25, 0.044, Y)
    }
    slab(
      [
        [-0.233, 4.674],
        [0.233, 4.674],
        [0.148, 4.087],
        [0, 3.923],
        [-0.148, 4.087],
      ],
      3.086,
      0.129,
      B
    )
    for (let i = 0; i < 15; i++) {
      const a = ((i + 0.5) * pi) / 15,
        x = Math.cos(a),
        y = Math.sin(a)
      b(
        x * 1.239,
        2.518 + y * 0.641,
        3.72,
        0.289,
        0.136,
        1.653,
        i % 2 ? R : copper,
        0,
        0,
        Math.atan2(0.641 * x, -1.239 * y)
      )
      b(x * 1.239, 2.518 + y * 0.641, 4.548, 0.289, 0.202, 0.134, B, 0, 0, Math.atan2(0.641 * x, -1.239 * y))
      dot(x * 1.241, 2.398 + y * 0.646, 4.615, 0.061, Y)
    }
    b(0, 0.035, 4.286, 1.712, 0.076, 1.574, R)
    // 行李车和三只绑带箱。
    for (const s of signs) {
      b(3.572 + s * 0.556, 0.727, 4.349, 0.058, 1.157, 0.058, B)
      dot(3.572 + s * 0.423, 0.126, 4.571, 0.131, S)
      beam(3.572 + s * 0.556, 1.283, 3.572 + s * 0.369, 1.521, 4.349, 0.065, B)
    }
    b(3.572, 1.526, 4.349, 0.777, 0.069, 0.074, B)
    dot(3.572, 1.624, 4.349, 0.077, B)
    b(3.572, 0.316, 4.349, 1.227, 0.15, 0.601, B)
    for (let j = 0; j < 3; j++) {
      b(3.572, 0.527 + j * 0.27, 4.35, 0.986 - j * 0.116, 0.232, 0.494, [D, R, F][j])
      for (const s of signs) b(3.572 + s * 0.213, 0.527 + j * 0.27, 4.601, 0.061, 0.241, 0.042, B)
    }
  } else {
    // 浴场以 L 形回廊连接阶梯山墙和东侧圆塔。
    const block = [0x727886, 0x937b72, 0x63708a][t],
      ridge = [7.831, 7.552, 8.282][t]
    b(-0.883, 2.377, -0.449, 6.947, 7.38, 6.861, block)
    b(3.437, 2.172, -1.696, 1.746, 6.964, 4.337, ash)
    hip(-0.889, -0.394, 5.964, 3.592, 3.515, ridge - 5.964, 1.004, 2.726, N)
    b(3.517, 5.682, -1.7, 2.064, 0.267, 4.554, N)
    // 石块接缝逐层错开。
    for (const s of signs) {
      const front = s === 1
      const z = front ? 2.998 : -3.872
      for (let j = 0; j < 13; j++) {
        const h = 0.435 + j * 0.446
        for (let i = 0; i < 6; i++) {
          const x = -3.85 + i * 1.12 + (j % 2) * 0.138
          b(x, h, z, 1.084, 0.416, 0.126, (j * 5 + i * 3) % 7 < 2 ? block : C)
        }
      }
      b(-0.882, 3.171, z, 7.164, 0.235, 0.259, ash)
      b(-0.882, 3.339, z, 7.253, 0.12, 0.298, N)
      const side = face(s < 0 ? -4.336 : 4.281, 0, (s * pi) / 2)
      for (const y of [1.552, 4.557]) {
        for (const x of s < 0 ? [-2.47, -0.81, 0.88, 2.296] : [1.14, 2.663]) small(side, x, y, 0.639, 1.09)
      }
      for (const y of [0.386, 3.159, 5.771])
        b(s < 0 ? -4.343 : 4.262, y, s < 0 ? -0.484 : -1.762, 0.25, 0.219, s < 0 ? 7.06 : 4.3, ash)
      for (let j = 0; j < 12; j++)
        b(-4.259, 0.528 + j * 0.454, z - s * 0.053, 0.408, 0.446, 0.373, j % 2 ? ash : C)
    }
    const back = face(0, -3.871, pi)
    for (let j = -2; j <= 2; j++) for (const y of [1.612, 4.681]) small(back, j * 1.52, y, 0.859, 0.991)
    const steps = t === 1 ? 3 : 4
    for (let j = -steps; j <= steps; j++) {
      const width = 5.496 / (2 * steps + 1)
      const x = -1.733 + j * width
      const y = ridge + 0.329 - ((ridge - 6.06) * Math.abs(j)) / steps
      b(x, (5.776 + y) / 2, 3.104, width + 0.002, y - 5.776, 0.518, j % 2 ? C : block)
      b(x, y, 3.101, width + 0.136, 0.147, 0.616, ash)
      b(x, y + 0.127, 3.114, width + 0.167, 0.129, 0.634, N)
      if (Math.abs(j) > 1) b(x, y - 0.357, 3.401, 0.186, 0.187, 0.067, ash, 0, 0, pi / 4)
    }
    b(-1.753, 5.896, 3.196, 5.628, 0.175, 0.585, ash)
    for (let j = -1; j <= 1; j++) small(face(-1.738, 3.353, 0), j * 0.684, 6.659, 0.352, 0.637)
    // 圆塔使用锥形屋顶与突出的石质腰线，区别于旅店金属肋架。
    const x = 2.551,
      z = 2.193,
      r = 1.755,
      cap = 7.412 + t * 0.289
    const round = (y, h, a, m, k = a) => drum(x, z, y, h, a, k, m, 20)
    round((cap - 1.33) / 2, cap + 1.33, r, C)
    for (const y of [0.431, 3.028, 5.916, cap - 0.152]) {
      round(y, 0.316, r + 0.105, ash)
      round(y + 0.181, 0.112, r + 0.123, N)
    }
    for (let j = 0; j < 15; j++) {
      const y = 0.748 + 0.438 * j
      for (let i = -2; i <= 6; i++) {
        const a = ((i + (j % 2) * 0.46) * pi) / 9
        if (Math.abs(a) < 0.63 && y < 5.65) continue
        const f = face(x + r * Math.sin(a), z + r * Math.cos(a), a)
        K.box(f, 0, y, 0.003, 0.59, 0.409, 0.069, (i + 2 * j) % 4 === 1 ? block : C)
      }
    }
    for (let j = -1; j <= 3; j++) {
      const a = (j * pi) / 4,
        f = face(x + r * Math.sin(a), z + r * Math.cos(a), a)
      small(f, 0, 6.682, 0.296, 0.579)
      if (j === 2 || j === 3) for (const y of [1.602, 4.57]) small(f, 0, y, 0.549, 1.262)
    }
    const apex = cap + [2.472, 1.976, 2.834][t]
    round(cap + 0.112, 0.278, 2.006, S)
    round((cap + 0.253 + apex) / 2, apex - cap - 0.253, 2.071, t === 1 ? R : S, 0.132)
    const edge = cap + [0.914, 1.471, 0.553][t]
    round(
      (edge + apex) / 2,
      apex - edge,
      2.082 - (1.888 * (edge - cap - 0.253)) / (apex - cap - 0.253),
      N,
      0.147
    )
    b(x, apex + 0.273, z, 0.073, 0.694, 0.073, B)
    dot(x, apex + 0.679, z, 0.142, B)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      dot(x + Math.sin(a) * 1.98, cap - 0.037, z + Math.cos(a) * 1.98, 0.06, Y)
    }
    // 浴场高窗嵌入石拱。
    for (const [y, j] of [
      [1.658, 2],
      [4.571, 0],
    ]) {
      room(-2.383, y, 3.127, j, 1.636, 1.394, ash)
      room(x, y, 3.977, j + 1, 1.336, 1.38, ash)
      for (const s of signs) {
        b(x + s * 0.853, y, 3.87, 0.204, 1.782, 0.495, ash)
        b(-2.383 + s * 1.025, y, 3.175, 0.186, 1.854, 0.358, ash)
      }
      b(x, y + 0.877, 3.908, 1.941, 0.177, 0.433, ash)
    }
    entry(3.106, F)
    // 前院筒拱与独立柱廊。
    const col = [-3.702, -1.156, 1.125]
    for (const a of col) {
      b(a, 1.041, 3.636, 0.369, 2.251, 1.164, ash)
      for (const y of [0.201, 2.104]) {
        b(a, y, 3.675, 0.523, 0.289, 1.263, C)
        b(a, y + 0.155, 3.671, 0.568, 0.092, 1.334, ash)
      }
    }
    b(-1.292, 3.626, 3.609, 5.239, 0.322, 1.547, C)
    b(-1.292, 3.853, 3.609, 5.296, 0.183, 1.598, N)
    arc(-2.428, 2.064, 4.082, 1.08, C, 0.246)
    arc(0, 2.045, 4.082, 0.957, C, 0.279)
    arc(0, 2.191, 3.316, 0.814, ash, 0.173, true)
    for (const a of col) lamp(a, 1.736, 4.218)
    for (const x of [-2.41, -0.042]) festoon(x, 3.369, 4.435, 2.218)
    // 矿泉徽章位于拱廊上方。
    mesh(new T.CircleGeometry(0.649, 20), S, 0, 4.862, 3.136)
    mesh(new T.TorusGeometry(0.649, 0.067, 4, 20), ash, 0, 4.862, 3.142)
    for (let j = -1; j <= 1; j++) {
      for (let k = -1; k <= 1; k += 2) {
        beam(k * 0.401, 4.862 + j * 0.215, k * 0.213, 4.929 + j * 0.215, 3.17, 0.059, 0xc3fbff)
        beam(k * 0.213, 4.929 + j * 0.215, 0, 4.832 + j * 0.215, 3.17, 0.059, 0xc3fbff)
      }
    }
    // 石砌泉池朝向街道。
    const fx = -2.619,
      fz = 4.524
    const bowl = (y, a, b, h, m) => {
      const p = drum(fx, fz, y, h, a, b, m, 16)
      p.scale.z = 0.446
    }
    bowl(0.132, 1.106, 0.944, 0.257, C)
    bowl(0.372, 0.938, 1.099, 0.272, ash)
    bowl(0.522, 1.168, 1.173, 0.115, S)
    bowl(0.601, 1.106, 1.111, 0.094, N)
    bowl(0.656, 0.996, 0.98, 0.063, 0x67ddff)
    for (const s of signs) {
      b(fx + s * 0.341, 0.694, fz + 0.077, 0.421, 0.028, 0.031, 0xc3fbff, 0, 0.187 * s)
      b(fx + s * 0.491, 0.746, fz + 0.014, 0.061, 0.066, 0.06, 0x97faff)
    }
    drum(fx, fz, 0.888, 0.494, 0.131, 0.069, 0x67ddff)
    dot(fx, 1.191, fz, 0.083, 0xb8faff)
    for (const s of signs) {
      beam(fx, 1.184, fx + s * 0.209, 1.023, fz, 0.045, 0x67ddff)
      beam(fx + s * 0.209, 1.023, fx + s * 0.311, 0.715, fz, 0.042, 0x67ddff)
    }
  }
  return g
}
