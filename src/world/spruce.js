/** @file 按观察距离生成不同精度的立体雪松几何体。 */

/**
 * 按种子生成带顶点色的雪松。树种相同的实例可共用该几何体。
 *
 * @param {typeof import('three')} T Three.js 模块。
 * @param {number} seed 控制枝条与积雪分布的种子。
 * @param {number} detail 1 为远林，2 为街边，3 为近景大树。
 * @param {boolean} [festive=false] 是否采用节日树形。
 * @returns {import('three').BufferGeometry} 树根在原点、树梢沿 +Y 的几何体。
 */
export function spruce(T, seed, detail, festive = false) {
  const big = detail === 3,
    small = detail === 1
  const tau = Math.PI * 2,
    random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const vary = (a, b) => a + (b - a) * random()
  const radius = (y) => (festive ? 0.244 : 0.224) * Math.min(1, Math.max(0, (0.994 - y) / 0.872)) ** 0.84
  const pos = [],
    rgb = [],
    index = []
  const bark = new T.Color(0x75432b),
    inner = new T.Color(0x102d2b)
  const green = new T.Color(festive ? 0x276341 : 0x275646)
  const needle = new T.Color(festive ? 0x498653 : 0x548471)
  const drift = new T.Color(0xf1f7ff),
    frost = new T.Color(0x93b2c7)
  const vertex = ([x, y, z], c, value = 1) => {
    const id = pos.length / 3
    pos.push(x, y, z)
    rgb.push(c.r * value, c.g * value, c.b * value)
    return id
  }
  // 从树顶看，各环顶点逆时针排列。下盖反向绕序，确保单面材质从外部可见。
  function cap(pole, ring, top) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      if (top) index.push(pole, a, b)
      else index.push(pole, b, a)
    }
  }
  function join(a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      index.push(a[i], a[j], b[j], a[i], b[j], b[i])
    }
  }

  // 树干从宽根逐渐收细至树梢。
  const sides = small ? 3 : big ? 12 : 5
  const timber = Array.from({ length: sides }, () => vary(0.53, 1.18))
  let prev
  const spine = small
    ? [
        [0, 0.024],
        [0.946, 0.003],
      ]
    : big
      ? [
          [0, 0.026],
          [0.027, 0.019],
          [0.144, 0.015],
          [0.33, 0.012],
          [0.58, 0.009],
          [0.807, 0.006],
          [0.977, 0.002],
        ]
      : [
          [0, 0.024],
          [0.12, 0.015],
          [0.694, 0.008],
          [0.95, 0.002],
        ]
  for (const [y, w] of spine) {
    const ring = timber.map((shade, i) => {
      const a = (i * tau) / sides,
        r = w * vary(0.92, 1.085)
      return vertex([Math.sin(a) * r, y, Math.cos(a) * r], bark, shade * (y > 0.19 ? 0.63 : 1))
    })
    if (!prev) cap(vertex([0, 0, 0], bark), ring, false)
    else join(prev, ring)
    prev = ring
  }
  cap(vertex([0, 0.982, 0], bark), prev, true)

  // 枝干和积雪沿自身方向逐段收尖。横轴按分枝朝向计算，转动相机时仍能看到侧面。
  function tuft(base, tip, sections, color, light, snow = false) {
    const dx = tip[0] - base[0],
      dz = tip[2] - base[2],
      len = Math.hypot(dx, dz)
    const sx = -dz / len,
      sz = dx / len,
      n = sections.length === 1 ? 3 : 4
    let ring
    for (const [[x, y, z], w, h] of sections) {
      const next = []
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          up = Math.cos(a),
          side = Math.sin(a) * w
        const c = snow ? (up > 0.1 ? drift : frost) : up > 0.1 ? green : up < -0.7 ? inner : color
        const k = (snow ? 0.93 : light) * vary(0.89, 1.06)
        next.push(vertex([x + sx * side, y + up * h, z + sz * side], c, k))
      }
      if (ring) join(ring, next)
      else cap(vertex(base, snow ? frost : inner, light), next, false)
      ring = next
    }
    cap(vertex(tip, snow ? drift : needle, snow ? 0.92 : light * 0.76), ring, true)
  }

  // 嫩枝使用截面封闭的三棱锥。
  function shoot(base, tip, w, h, light) {
    const [x, y, z] = base,
      dx = tip[0] - x,
      dz = tip[2] - z,
      k = w / Math.hypot(dx, dz)
    const a = vertex([x, y + h, z], green, light)
    const b = vertex([x - k * dz, y - h * 0.5, z + k * dx], inner, light)
    const c = vertex([x + k * dz, y - h * 0.5, z - k * dx], green, light)
    const d = vertex(tip, needle, light)
    index.push(d, a, b, d, b, c, d, c, a, a, c, b)
  }
  if (!small) {
    const levels = big ? 16 : 11
    // 即使积雪很厚，也保留绿色枝梢的面数预算。
    let snowBudget = big ? 2580 : 310
    let angle = random() * tau
    for (let j = 0; j < levels; j++) {
      const t = j / (levels - 1),
        y0 = 0.117 + (big ? 0.815 : 0.782) * t
      const branches = Math.round(big ? 11 - 6 * t : 7 - 3 * t)
      angle += 2.39996 + vary(-0.33, 0.33)
      for (let i = 0; i < branches; i++) {
        const a = angle + ((i + vary(-0.15, 0.15)) * tau) / branches
        const co = Math.cos(a),
          si = Math.sin(a)
        const y = y0 + vary(-1, 1) * (big ? 0.024 : 0.039) * (1 - 0.42 * t)
        const length = radius(y) * vary(festive ? 0.87 : 0.795, 1.018)
        const drop = (big ? 0.045 : 0.054) * (1 - t) + length * vary(0.11, 0.26) + (big ? 0 : 0.012)
        const sway = length * vary(-0.083, 0.083)
        const w = length * (big ? 0.165 : 0.386) + (big ? 0.0055 : 0.014)
        const depth = (big ? 0.028 : 0.056) * (1 - 0.48 * t) + 0.004
        const light = vary(0.72, 1.18)
        const load = random() < (festive ? 0.42 : 0.69) && snowBudget >= (big ? 28 : 6)
        if (load) snowBudget -= big ? 28 : 6
        // 主枝受重力下垂，末梢略向上翘。
        const axis = (v, side = 0, raise = 0) => {
          const d = length * v,
            lateral = side + sway * Math.sin(v * Math.PI)
          const h = y + drop * (1 - v) + length * 0.047 * Math.sin(tau * v) + raise
          return [co * d - si * lateral, h, si * d + co * lateral]
        }
        if (!big) {
          tuft(axis(0), axis(1), [[axis(0.47), w, depth * 1.34]], green, light)
          const side = random() < 0.5 ? -1 : 1
          shoot(
            axis(0.34, side * w * 0.53),
            axis(0.84, side * w * 0.82, -depth * 0.42),
            w * 0.68,
            depth * 0.75,
            light
          )
          if (load)
            tuft(
              axis(0.11, 0, depth * 0.56),
              axis(0.889, 0, depth * 0.21),
              [[axis(0.47, 0, depth * 0.75), w * 0.83, depth * 0.69]],
              frost,
              light,
              true
            )
          continue
        }
        tuft(
          axis(0),
          axis(1),
          [
            [axis(0.34), w, depth],
            [axis(0.76), w * 0.54, depth * 0.64],
          ],
          green,
          light
        )
        if (load) {
          const end = vary(0.71, 0.982)
          tuft(
            axis(0.11, 0, depth * 0.43),
            axis(end, 0, depth * 0.28),
            [
              [axis(0.36, 0, depth * 0.83), w * 0.92, 0.66 * depth],
              [axis(end * 0.77, 0, depth * 0.68), w * 0.75, 0.46 * depth],
            ],
            frost,
            light,
            true
          )
        }
        // 侧枝向两边分叉，每段独立采样长度、积雪和下垂程度。
        for (const s of [-1, 1]) {
          const covered = Math.floor(random() * 3),
            fork = random() < 0.6 ? 2 : 1
          for (let l = 0; l < 3; l++) {
            const at = 0.13 + 0.218 * l + vary(-0.051, 0.051)
            const reach = at + vary(0.285, 0.394)
            const spread = s * w * (2.26 - 0.43 * l) * vary(0.85, 1.13)
            const down = depth * vary(0.56, 1.59)
            const end = axis(reach, spread, -down)
            const hub = axis(at + 0.145, spread * 0.5, -down * 0.22)
            tuft(axis(at), end, [[hub, w * (0.79 - 0.108 * l), depth * 0.71]], green, light)
            if (l === fork)
              shoot(
                axis(at + 0.157, spread * 0.48, -0.27 * down),
                axis(reach - 0.071, spread * 1.42, -0.77 * down),
                w * 0.28,
                0.28 * depth,
                light
              )
            if (load && l === covered && (s === 1 || random() < 0.62))
              tuft(
                axis(at, 0, depth * 0.28),
                axis(reach - 0.056, spread * 0.91, -down * 0.68),
                [[[hub[0], hub[1] + depth * 0.61, hub[2]], w * 0.52, depth * 0.44]],
                frost,
                light,
                true
              )
          }
        }
        const bend = w * vary(-0.67, 0.67)
        shoot(axis(0.735), axis(1.003, bend, -depth * 0.88), w * 0.32, depth * 0.39, light * 0.81)
      }
    }
  }

  // 远树用带缺口的封闭轮廓表示一圈枝叶。近树只在最小的树梢使用这一简化结构。
  const bands = small ? 6 : big ? 3 : 2
  for (let j = 0; j < bands; j++) {
    const t = j / (bands - 1),
      n = 10
    const y = small ? 0.117 + 0.729 * t : big ? 0.907 + 0.052 * t : 0.819 + 0.103 * t
    const upper = Math.min(1, y + (small ? 0.307 : big ? 0.072 : 0.14))
    const size = radius(y),
      yaw = random() * tau,
      ring = []
    for (let i = 0; i < n; i++) {
      const a = ((i + vary(-0.23, 0.23)) * tau) / n + yaw
      const low = !(i % 2)
      const r = size * (low ? vary(0.84, 1.035) : vary(0.49, 0.77))
      const h =
        y + (low ? vary(-0.185, 0.183) : vary(0.06, 0.54)) * size + (small ? 0.027 * Math.sin(a + yaw) : 0)
      ring.push(
        vertex(
          [r * Math.sin(a), h, r * Math.cos(a)],
          low ? green : small && random() < 0.48 ? frost : inner,
          vary(0.51, 1.13)
        )
      )
    }
    cap(vertex([0, upper, 0], j === bands - 1 ? drift : festive ? needle : frost), ring, true)
    cap(vertex([0, y - size * 0.27, 0], inner), ring, false)
  }
  let extent = 0
  for (let i = 0; i < pos.length; i += 3) extent = Math.max(extent, Math.hypot(pos[i], pos[i + 2]))
  const factor = radius(0) / extent
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] *= factor
    pos[i + 2] *= factor
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
