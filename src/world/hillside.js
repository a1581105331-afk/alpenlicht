/** @file 步行区外的坡地住宅和旅店，按材质合并几何体以控制绘制次数。 */

function bays(T, town, rand) {
  const tile = 128,
    canvas = document.createElement('canvas')
  canvas.width = 8 * tile
  canvas.height = 4 * tile
  const c = canvas.getContext('2d')
  const rect = (color, ...p) => {
    c.fillStyle = color
    c.fillRect(...p)
  }
  const walls = [
    ['#774532', '#d7bbb2', '#9b5b39', '#4c3232'],
    ['#a56852', '#ffe4c5', '#ce9372', '#764436'],
    ['#513835', '#bac9d0', '#724234', '#173b40'],
  ][town]
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * tile, j * tile)
      if (i === 7) {
        if (j < 2) {
          rect('#34232a', 0, 0, 128, 128)
          for (let k = 0; k < 8; k++) {
            rect(k % 2 ? '#784232' : '#854c37', k * 16, 13, 12, 116)
            if (!j) rect(k % 2 ? '#ffd065' : '#fff2b7', k * 16 + 2, 38, 9, 23)
          }
          rect('#b7896b', 0, 0, 128, 12)
          rect('#44282a', 0, 104, 128, 24)
        } else if (j === 2) {
          rect('#403948', 0, 0, 128, 128)
          for (let y = 0; y < 8; y++)
            for (let x = -1; x < 4; x++)
              rect(
                ['#766b68', '#615b61', '#887971', '#625762'][Math.floor(rand() * 4)],
                x * 32 + (y % 2) * 14,
                y * 16,
                31,
                15
              )
        } else {
          rect('#502f29', 0, 0, 128, 128)
          const g = c.createRadialGradient(63, 55, 3, 63, 62, 73)
          g.addColorStop(0, '#fff6ac')
          g.addColorStop(0.3, '#ffae54')
          g.addColorStop(1, '#67342e')
          rect(g, 0, 0, 128, 128)
          rect('#402631', 30, 19, 68, 109)
          for (const x of [34, 67]) rect('#ffdc7e', x, 24, 27, 71)
        }
        c.restore()
        continue
      }
      rect(walls[j], 0, 0, 128, 128)
      if (j !== 1)
        for (let k = 0; k < 12; k++) {
          rect('#21172155', 0, k * 11, 128, 2)
          rect('#f9cfa521', 0, k * 11 + 2, 128, 1)
        }
      const on = i < 4
      const shade = c.createLinearGradient(0, 0, 0, 128)
      shade.addColorStop(0, '#09101d99')
      shade.addColorStop(0.28, '#0a12252a')
      shade.addColorStop(1, '#10132752')
      rect(shade, 0, 0, 128, 128)
      if (on) {
        const g = c.createRadialGradient(64, 64, 17, 64, 64, 76)
        g.addColorStop(0, '#ffcb65ee')
        g.addColorStop(0.45, '#ff852f61')
        g.addColorStop(1, '#ff580000')
        rect(g, 0, 0, 128, 128)
      }
      const wide = i === 1 || i === 3 || i === 6,
        w = wide ? 76 : 53,
        x = 64 - w / 2
      if (!wide)
        for (const u of [13, 93]) {
          rect(j === 1 ? '#23504e' : '#582b25', u, 28, 22, 62)
          for (let y = 32; y < 90; y += 6) rect('#16202b66', u + 1, y, 20, 2)
        }
      rect('#3c2827', x - 5, 19, w + 10, 83)
      const glass = c.createLinearGradient(0, 23, 0, 98)
      glass.addColorStop(0, on ? '#ef7727' : '#18273a')
      glass.addColorStop(0.42, on ? ['#fff9ba', '#fff6d1', '#ffbe60', '#ffc469'][i] : '#29354a')
      glass.addColorStop(1, on ? '#ff9032' : '#101d32')
      rect(glass, x, 24, w, 73)
      if (on) {
        rect('#a93d2066', x, 24, i === 2 ? 16 : 6, 73)
        rect('#a93d2055', x + w - 7, 24, 7, 73)
        if (i === 3) rect('#a94c2da6', x, 64, w, 33)
      }
      rect('#4c2d26', 62, 21, 4, 80)
      rect('#552f27', x, 43, w, 3)
      rect('#212034', x - 8, 103, w + 16, 4)
      rect('#bbcde4', x - 8, 98, w + 16, 5)
      c.restore()
    }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return new T.MeshBasicMaterial({ map })
}

/**
 * 沿等高线布置坡地建筑，同时为后续植树提供占地检测。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {import('three').Group} scenery 待合批的静态场景组。
 * @param {function():number} rand 返回 [0, 1) 的伪随机数生成器。
 * @param {Function} groundHeight 按 x、z 和镇号查询地面高程。
 * @returns {function(number, number): boolean} 判断地面点是否落入建筑底座及预留空隙。
 */
export function addHillside(K, scenery, rand, groundHeight) {
  const { THREE: T, town: t } = K,
    atlas = bays(T, t, rand)
  const buckets = new Map(),
    homes = [],
    pi = Math.PI,
    land = (x, z) => groundHeight(x, z, t)
  // 露台灯光共用一张柔光贴图。
  const lamp = document.createElement('canvas')
  lamp.width = lamp.height = 64
  const ctx = lamp.getContext('2d'),
    falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [r, a] of [
    [0, 0.97],
    [0.22, 0.54],
    [0.47, 0.22],
    [1, 0],
  ])
    falloff.addColorStop(r, 'rgba(255,133,30,' + a + ')')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(lamp)
  map.colorSpace = T.SRGBColorSpace
  const amber = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  })
  let ox = 0,
    oy = 0,
    oz = 0,
    co = 1,
    sn = 0
  const spread = (w) => (rand() - 0.5) * 2 * w
  function origin(x, y, z, a) {
    ox = x
    oy = y
    oz = z
    co = Math.cos(a)
    sn = Math.sin(a)
  }
  // 直接写入索引缓冲区，减少小构件带来的网格数量。
  function face(key, a, b, c, d, col = 0, row = 0) {
    if (!buckets.has(key)) buckets.set(key, { p: [], u: [], i: [] })
    const { p, u, i } = buckets.get(key),
      base = p.length / 3
    for (const [x, y, z] of d ? [a, b, c, d] : [a, b, c])
      p.push(ox + x * co + z * sn, oy + y, oz + z * co - x * sn)
    const l = key === atlas ? (col + 0.027) / 8 : 0,
      r = key === atlas ? (col + 0.973) / 8 : 1
    const v = key === atlas ? 1 - (row + 0.973) / 4 : 0,
      h = key === atlas ? 1 - (row + 0.027) / 4 : 1
    u.push(l, v, r, v, r, h)
    i.push(base, base + 1, base + 2)
    if (d) {
      u.push(l, h)
      i.push(base, base + 2, base + 3)
    }
  }
  function box(x, y, z, w, h, d, m) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      b = z - d / 2,
      u = y + h
    const a = [l, y, f],
      e = [r, y, f],
      k = [r, y, b],
      v = [l, y, b]
    const A = [l, u, f],
      E = [r, u, f],
      B = [r, u, b],
      V = [l, u, b]
    face(m, a, e, E, A)
    face(m, e, k, B, E)
    face(m, k, v, V, B)
    face(m, v, a, A, V)
    face(m, A, E, B, V)
    face(m, a, v, k, e)
  }
  function roof(x, y, z, w, d, rise, hip, wood) {
    const l = x - w,
      r = x + w,
      a = z + d,
      b = z - d
    const front = [x, y + rise, a - hip],
      back = [x, y + rise, b + hip]
    const lf = [l, y, a],
      rf = [r, y, a],
      lb = [l, y, b],
      rb = [r, y, b]
    face('snow', lf, front, back, lb)
    face('snow', front, rf, rb, back)
    face(hip ? 'snow' : wood, lf, rf, front)
    face(hip ? 'snow' : wood, rb, lb, back)
    for (const [A, B] of [
      [lf, front],
      [front, rf],
      [rf, rb],
      [rb, back],
      [back, lb],
      [lb, lf],
    ]) {
      if (hip && A[2] !== B[2] && A[0] !== B[0]) continue
      rim(A, B)
    }
    if (hip) {
      rim(lf, rf)
      rim(rb, lb)
    }
    function rim(A, B) {
      const p = (a, h) => [a[0], a[1] - h, a[2]]
      face('snow', p(A, 0.29), p(B, 0.29), B, A)
      face('darkwood', p(A, 0.52), p(B, 0.52), p(B, 0.29), p(A, 0.29))
    }
  }
  // 分面角塔与灯亭。
  function turret(x, z, h, story) {
    for (let i = 0; i < 8; i++) {
      const point = (n, r, y) => [x + r * Math.sin((n * pi) / 4), y, z + r * Math.cos((n * pi) / 4)]
      for (let y = 0; y < h - 0.05; y += story)
        face(
          atlas,
          point(i, 1.63, y),
          point(i + 1, 1.63, y),
          point(i + 1, 1.63, y + story),
          point(i, 1.63, y + story),
          i % 3 === 0 ? 4 : 0,
          1
        )
      for (const [y, r, a, b, m] of [
        [h, 1.63, h + 0.7, 1.45, 'plaster'],
        [h + 0.7, 1.45, h + 1.2, 1.8, 'slate'],
        [h + 1.2, 1.8, h + 1.4, 1.8, 'snow'],
        [h + 1.4, 1.14, h + 3.1, 1.14, i % 2 ? 'glass' : 'darkwood'],
        [h + 3.1, 2, h + 3.32, 2, 'darkwood'],
        [h + 3.32, 2, h + 6.8, 0.09, i % 2 ? 'snow' : 'slate'],
      ])
        face(m, point(i, r, y), point(i + 1, r, y), point(i + 1, b, a), point(i, b, a))
    }
    box(x, h + 6.7, z, 0.13, 0.96, 0.13, 'brass')
  }
  // 不同高度交错排楼，避免从观景台看到屋脊排成直线。
  function hotel(x, z, yaw, kind, north = false) {
    const inner = north && Math.abs(x) < 39
    if (inner && (kind === 2 || kind === 3)) kind = 1
    const grand = !inner && [1, 2, 3, 4].includes(kind)
    const floors = inner ? 3 : [3, 5, 5, 4, 4, 3, 4][kind] + Number(rand() < 0.44)
    const w = grand ? 6.1 + spread(0.75) : 4.64 + spread(0.85),
      d = grand ? 4.4 + spread(0.63) : 3.79 + spread(0.56)
    const story = 2.61 + rand() * 0.4,
      h = story * floors
    const wood = ['darkwood', 'wood', 'plaster', 'slate', 'pine', 'darkwood', 'wood'][kind]
    const style = [0, t === 1 ? 2 : 3, 1, 2, 0, 3, t === 2 ? 0 : 1][kind]
    origin(x, 0, z, yaw + [0.24, -0.06, 0.14, -0.29, -0.18, 0.36, 0.02][kind] * Math.sign(x))
    const ground = (u, v) => land(x + u * co + v * sn, z + v * co - u * sn)
    const front = d + 1.86
    const base = (oy = 0.55 * land(x, z) + 0.45 * ground(0, front) + 0.32)
    const foundation = Math.min(
      -1,
      ...[-w, 0, w].flatMap((u) => [-d, 0, front].map((v) => ground(u, v) - base - 1.25))
    )
    homes.push({ x, z, w, d, co, sn })
    // 石基贴入山坡，门前平台保持水平。
    box(0, foundation, 0, w * 2 + 0.35, -foundation, d * 2 + 0.35, 'stone')
    const deck = w + 0.38
    box(0, foundation, d + 0.84, 2 * deck, -foundation, 2.04, 'stone')
    const columns = Math.ceil(deck / 1.84)
    for (let k = 0; k < columns; k++) {
      const l = -deck + (2 * deck * k) / columns,
        r = l + (2 * deck) / columns
      for (let j = 0; j > foundation; j -= 3.5)
        face(
          atlas,
          [l, j - 3.5, front + 0.03],
          [r, j - 3.5, front + 0.03],
          [r, j, front + 0.03],
          [l, j, front + 0.03],
          7,
          2
        )
    }
    box(0, -0.09, d + 1.05, w * 2 + 1, 0.18, 2.31, 'snow')
    for (const s of [-1, 1]) {
      const left = s * (w - 0.56)
      box(left, 0, d + 1.36, 0.12, 1.79, 0.12, 'slate')
      box(left, 1.79, d + 1.36, 0.32, 0.44, 0.32, 'glow')
      box(left, 2.23, d + 1.36, 0.47, 0.12, 0.47, 'darkwood')
      const b = d + 1.54
      face(amber, [left - 2, 0, b], [left + 2, 0, b], [left + 2, 4, b], [left - 2, 4, b])
    }
    face(amber, [-3, 0.11, d + 2.2], [3, 0.11, d + 2.2], [3, 0.11, d - 0.03], [-3, 0.11, d - 0.03])
    const descent = Math.max(0.35, base - ground(0, d + 4))
    const steps = Math.max(5, Math.min(11, Math.ceil(descent / 0.28)))
    for (let k = 0; k < steps; k++) {
      const y = (-descent * k) / steps,
        z = d + 2.15 + (2 * k) / steps
      face('snow', [-0.9, y, z + 2 / steps], [0.9, y, z + 2 / steps], [0.9, y, z], [-0.9, y, z])
      face(
        'stone',
        [-0.9, y - descent / steps, z + 2 / steps],
        [0.9, y - descent / steps, z + 2 / steps],
        [0.9, y, z + 2 / steps],
        [-0.9, y, z + 2 / steps]
      )
      for (const a of [-0.9, 0.9])
        face('stone', [a, y - 1, z], [a, y - 1, z + 2 / steps], [a, y, z + 2 / steps], [a, y, z])
    }
    const brightness = 0.33 + rand() * 0.44,
      top = kind === 3 ? 0 : kind === 4 ? floors - 1 : grand ? 2 : 1
    for (let k = 0; k < 4; k++) {
      const side = k % 2 === 1,
        width = side ? d : w,
        depth = side ? w : d
      const cols = Math.max(3, Math.round((width * 2) / (2.53 + rand() * 0.5)))
      const point = (u, v, q) =>
        k === 0 ? [u, v, q] : k === 1 ? [q, v, -u] : k === 2 ? [-u, v, -q] : [-q, v, u]
      const balcony = k === 0 || (k === 2 && grand && rand() < 0.6)
      for (let j = 0; j < floors; j++) {
        const y = j * story
        const wall = j < top ? 1 : style
        const door = j === 0 && !k ? Math.floor(cols / 2) : -1
        for (let i = 0; i < cols; i++) {
          const l = -width + (i * 2 * width) / cols,
            r = l + (2 * width) / cols
          const on = rand() < brightness * (k === 0 ? 1 : 0.8)
          const tile = i === door ? 7 : on ? Math.floor(rand() * 4) : 4 + Math.floor(rand() * 3)
          face(
            atlas,
            point(l, y, depth),
            point(r, y, depth),
            point(r, y + story, depth),
            point(l, y + story, depth),
            tile,
            i === door ? 3 : wall
          )
        }
        if (j && balcony && (kind !== 2 || j === floors - 1) && (kind !== 4 || j % 2 === 1)) {
          const sign = k === 0 ? 1 : -1,
            b = depth + 0.89
          box(0, y - 0.12, sign * (depth + 0.42), width * 2 + 0.45, 0.2, 1.14, wood)
          for (let i = 0; i < cols; i++) {
            const l = -width + (i * 2 * width) / cols,
              r = l + (2 * width) / cols
            face(
              atlas,
              point(l, y, b),
              point(r, y, b),
              point(r, y + 0.7, b),
              point(l, y + 0.7, b),
              7,
              j === 1 || j === floors - 1 ? 0 : 1
            )
          }
          box(0, y + 0.7, sign * b, width * 2 + 0.28, 0.105, 0.15, 'snow')
        }
      }
    }
    for (const s of [-1, 1]) {
      box(s * (w - 0.06), 0, d + 0.04, 0.21, h, 0.26, 'darkwood')
      box(s * (w - 0.06), 0, -d, 0.21, h, 0.22, wood)
      if (grand) box(s * (w - 0.22), story, d + 0.84, 0.16, h - story, 0.17, wood)
    }
    const rise = w * ([0.73, 0.48, 0.25, 0.35, 0.52, 0.42, 0.53][kind] + spread(0.07) + (t === 2 ? 0.08 : 0)),
      eaves = h + 0.39
    box(0, h - 0.15, 0, 2 * w + 0.94, 0.48, d * 2 + 1.2, wood)
    if (kind === 1 || kind === 5) {
      // 横向屋脊的老虎窗朝向下坡。
      const a = co,
        b = sn
      co = -b
      sn = a
      roof(0, eaves, 0, d + 1, w + 0.7, rise, 0, wood)
      co = a
      sn = b
      if (kind === 1)
        for (const s of [-1, 1]) {
          const u = s * w * 0.48,
            v = d * 0.77
          box(u, eaves, v, 2, 1.75, 2.02, 'darkwood')
          box(u, eaves + 0.76, v + 1.02, 1.42, 0.84, 0.06, s === 1 ? 'glass' : 'unlit')
          roof(u, eaves + 2.04, v, 1.23, 1.23, 0.94, 0, wood)
        }
    } else if (kind === 2) {
      roof(0, eaves, 0, w + 0.71, d + 0.88, rise, d * 0.96, wood)
      turret((w - 0.85) * Math.sign(x), d - 0.22, h, story)
      box(0, story, d + 0.66, 1.32 * w, 0.36, 1.56, 'red')
      box(0, story + 0.36, d + 0.66, 1.36 * w, 0.19, 1.61, 'snow')
    } else if (kind === 3) {
      // 顶层退台与宽露台。
      box(0, h + 0.24, 0, 2 * w + 1, 0.42, 2 * d + 1.3, 'snow')
      const u = 0.26 * w,
        l = u - w * 0.62,
        r = u + w * 0.62,
        v = d * 0.62
      box(u, h + 0.57, 0, r - l, story, 2 * v, 'wood')
      for (let i = 0; i < 3; i++) {
        const a = l + ((r - l) * i) / 3,
          b = a + (r - l) / 3
        face(
          atlas,
          [a, h + 0.67, v + 0.04],
          [b, h + 0.67, v + 0.04],
          [b, h + story + 0.57, v + 0.04],
          [a, h + story + 0.57, v + 0.04],
          i === 0 ? 6 : 1,
          3
        )
      }
      box(u, h + story + 0.56, 0, r - l + 0.67, 0.48, 2 * v + 0.56, 'snow')
      box(0, h + 1.36, d + 0.17, w * 2 + 0.18, 0.12, 0.19, 'slate')
      for (let i = -4; i <= 4; i++) box((w * i) / 4, h + 0.64, d + 0.17, 0.08, 0.74, 0.12, 'darkwood')
    } else if (kind === 4) {
      for (const s of [-1, 1]) {
        const u = (s * (w + 0.7)) / 2,
          v = d + 0.83
        roof(u, eaves, 0, (w + 0.7) / 2, v, rise, 0, 'wood')
        box(u, eaves + 0.34, v + 0.04, 1.13, 1.13, 0.09, s < 0 ? 'glass' : 'unlit')
      }
    } else {
      const hip = kind === 6 ? d * 0.73 : 0
      roof(0, eaves, 0, w + 0.72, d + 0.9, rise, hip, wood)
      if (!hip) {
        for (const s of [-1, 1]) {
          const y = eaves + rise,
            z = d + 0.96,
            u = s * (w + 0.69)
          face('snow', [0, y - 0.055, z], [u, eaves - 0.055, z], [u, eaves + 0.1, z], [0, y + 0.1, z])
          face('pine', [0, y - 0.54, z], [u, eaves - 0.54, z], [u, eaves - 0.34, z], [0, y - 0.34, z])
          const a = 1.27 * s
          face('darkwood', [a, h, z], [a + 0.15, h, z], [a + 0.15, y - 0.75, z], [a, y - 0.75, z])
        }
        const y = eaves + 0.6,
          b = d + 0.93
        face(
          atlas,
          [-0.79, y, b],
          [0.79, y, b],
          [0.79, y + 1.21, b],
          [-0.79, y + 1.21, b],
          rand() < 0.64 ? 0 : 4,
          style
        )
      }
    }
    const cx = (rand() < 0.5 ? -1 : 1) * w * 0.48,
      cz = spread(d * 0.67)
    box(cx, h, cz, 0.72, rise + 0.74, 0.88, 'stone')
    box(cx, h + rise + 0.72, cz, 0.94, 0.18, 1.1, 'snow')
  }
  for (const side of [-1, 1]) {
    const dense = side === (t === 1 ? 1 : -1)
    const rate = t === 2 ? (dense ? 0.63 : 0.46) : dense ? 0.97 : 0.78
    for (let tier = 0; tier < 4; tier++) {
      for (let col = 0; col < 6; col++) {
        if (rand() > rate) continue
        const x = side * (32 + col * 15.9 + (tier % 2) * 3 + spread(1.15))
        const kind = (col + 3 * tier + t + (side > 0 ? 4 : 1)) % 7
        hotel(x, -53 - 16 * tier + spread(1.65), -side * (0.05 + col * 0.042) + spread(0.19), kind, true)
      }
      for (const z of [-36, -20, -4, 12, 28, 44]) {
        if (rand() > rate || (t === 1 && z === 12)) continue
        hotel(
          side * (69 + 16 * tier + spread(1.57)),
          z + (tier % 2) * 2.8 + spread(1.2),
          (-side * pi) / 2 + spread(0.23),
          (tier * 3 + (z + 36) / 16 + t + 1) % 7
        )
      }
    }
    for (const z of [78, 95])
      for (let i = 0; i < 6; i++) {
        if (rand() > rate * 0.82) continue
        hotel(side * (21 + i * 16 + spread(1.2)), z + spread(2), pi + spread(0.27), (i + z + t) % 7)
      }
  }
  // 后巷随坡起伏，避免横穿山体。
  origin(0, 0, 0, 0)
  function path(at, alongX, begin, end) {
    function point(i, side) {
      const a = at + side + 0.82 * Math.sin(i * 0.14 + at * 0.19),
        x = alongX ? i : a,
        z = alongX ? a : i
      return [x, 0.11 + land(x, z), z]
    }
    for (let i = begin; i < end; i += 2)
      face('stone', point(i, -1), point(i, 1), point(i + 2, 1), point(i + 2, -1))
  }
  for (let tier = 0; tier < 4; tier++) {
    for (const sign of [-1, 1]) {
      path(sign * (61 + 16 * tier), false, -43, 51)
      path(-45 - 16 * tier, true, sign < 0 ? -115 : 25, sign < 0 ? -25 : 115)
    }
  }
  for (const [key, { p, u, i }] of buckets) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(u, 2))
    geometry.setIndex(i)
    geometry.computeVertexNormals()
    scenery.add(new T.Mesh(geometry, K.material(key)))
  }
  return (x, z) =>
    homes.some((h) => {
      const a = x - h.x,
        b = z - h.z
      return Math.abs(a * h.co - b * h.sn) < h.w + 1.6 && Math.abs(a * h.sn + b * h.co) < h.d + 1.9
    })
}
