/** @file 绘制步行地图上方的雪峰、云层与树林，让山口对准滑雪道。 */

/**
 * 按镇号选取天光与山影配色，绘制与地图底色衔接的远山。
 *
 * @param {CanvasRenderingContext2D} c 地图画布的二维绘制上下文。
 * @param {number} t 小镇索引，0 至 2。
 * @returns {void} 直接更新地图上方的雪山画面。
 */
export function alpineHorizon(c, t) {
  const base = ['#cce0ec', '#f3ded0', '#afcfdd'][t]
  const [sky, haze, rim, far, stone, shade, blue, snow, sun, woods, ink] = [
    [
      '#1c4166',
      '#7ba7cb',
      '#ffd6ad',
      '#7585a6',
      '#44688c',
      '#213f64',
      '#91afc9',
      '#f4f8ff',
      '#ffcb99',
      '#365c74',
      '#183e51',
    ],
    [
      '#544d75',
      '#ee907b',
      '#ffddaa',
      '#b17883',
      '#85586a',
      '#473e60',
      '#c99a92',
      '#ffeed1',
      '#ffa463',
      '#684958',
      '#3f3446',
    ],
    [
      '#091c3d',
      '#21557d',
      '#a2d7e1',
      '#38688c',
      '#294f75',
      '#142d51',
      '#6389ab',
      '#b3dcea',
      '#e3fbff',
      '#19405b',
      '#0c273e',
    ],
  ][t]
  let seed = 924 + t
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function ramp(top, bottom, ...colors) {
    const g = c.createLinearGradient(0, top, 0, bottom)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  function shape(col, p) {
    c.beginPath()
    c.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.closePath()
    c.fillStyle = col
    c.fill()
  }
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function dot(x, y, r, col) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
  }
  c.save()
  c.beginPath()
  c.rect(0, 0, 1000, 185)
  c.clip()
  c.fillStyle = ramp(-2, 92, sky, haze, rim)
  c.fillRect(0, 0, 1000, 185)
  const lum = t === 1 ? 320 : 285
  if (t === 1) {
    glow(lum, 66, 253, '#ffdd84c0')
    glow(lum, 66, 53, '#fff897b0')
    dot(lum, 66, 21, '#ffffcc')
  }
  if (t === 2) {
    glow(lum, 37, 103, '#95e8ff50')
    glow(lum, 37, 44, '#f3fbff75')
    dot(lum, 37, 17, '#fff4ca')
    for (const [x, y, r] of [
      [-6, 4, 4],
      [3, -8, 2.9],
      [1, 9, 2],
      [-5, -5, 1.5],
      [4, -2, 2],
      [10, -6, 1.3],
    ])
      dot(lum + x, 37 + y, r, '#e4dbb862')
  }
  for (let j = 0; j < (t === 1 ? 75 : 168); j++) {
    const x = rnd() * 1000,
      y = rnd() * 64
    if (t === 2 && Math.hypot(x - lum, y - 37) < 20) continue
    dot(x, y, 0.25 + rnd() * 0.72, j % 5 ? '#fff9e493' : '#fffff6')
  }
  for (const [x, y, s] of [
    [102, 17, 3],
    [441, 31, 2],
    [576, 14, 3],
    [821, 26, 4],
    [954, 8, 2],
  ]) {
    glow(x, y, s * 2, '#fffbb880')
    shape('#fff4bc', [
      x,
      y - s * 1.5,
      x + 0.6,
      y - 0.6,
      x + s,
      y,
      x + 0.6,
      y + 0.6,
      x,
      y + s * 1.5,
      x - 0.6,
      y + 0.6,
      x - s,
      y,
      x - 0.6,
      y - 0.6,
    ])
  }
  // 薄云压在雪线下方，避免遮住山口。
  for (let i = 0; i < 27; i++) {
    const x = rnd() * 1090,
      y = 23 + 52 * rnd(),
      w = 35 + 120 * rnd(),
      h = 1 + 4 * rnd()
    shape((i % 3 ? rim : snow) + (t === 1 ? '58' : t === 2 ? '20' : '41'), [
      x - w,
      y,
      x - w * 0.4,
      y - h * 0.48,
      x - w * 0.35,
      y - h,
      x - w * 0.15,
      y - h * 0.8,
      x,
      y - 0.4,
      x + w * 0.5,
      y,
      x - w * 0.12,
      y + h * 0.19,
    ])
  }
  function rough(p, scale) {
    const points = p.slice(0, 2)
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        y = p[i - 1],
        dx = p[i] - x,
        dy = p[i + 1] - y
      const n = Math.ceil(Math.hypot(dx, dy) / 3)
      for (let k = 1; k < n; k++)
        points.push(x + (k * dx) / n + (rnd() - 0.5) * scale, y + (k * dy) / n + (rnd() - 0.5) * scale)
      points.push(p[i], p[i + 1])
    }
    return points
  }
  for (let j = 0; j < 2; j++) {
    const edge = [-1, 80]
    for (let x = 0; x < 1030; x += 5 + 21 * rnd()) {
      edge.push(
        x,
        74 + j * 17 + (rnd() - 0.5) * 22 + 8 * Math.sin(x * 0.032 + t + j) + 4 * Math.cos(x * 0.108)
      )
    }
    shape(j ? far : far + '8c', rough(edge, 4).concat([1020, 155, -1, 155]))
  }
  // 用不规则的受光面和背阴面区分各座雪峰。
  function peak(x, y, w, h, form = 0) {
    c.save()
    c.translate(x, y)
    c.scale(w / 100, h / 100)
    const west = [
      [0, 0, -8, 5, -13, 14, -18, 16, -30, 32, -45, 49, -65, 62, -71, 68, -95, 82, -121, 98],
      [0, 0, -8, 8, -22, 11, -29, 19, -37, 21, -44, 36, -52, 40, -64, 69, -84, 82, -111, 96],
      [0, 0, -11, 9, -16, 10, -25, 20, -33, 31, -48, 39, -52, 44, -62, 49, -75, 66, -100, 82, -121, 98],
    ][form]
    const east = [
      [
        0, 0, 4, 1, 8, 8, 10, 17, 14, 21, 15, 27, 22, 37, 25, 46, 32, 51, 38, 60, 45, 64, 52, 73, 68, 79, 74,
        85, 100, 98,
      ],
      [0, 0, 12, 3, 21, 1, 29, 4, 38, 5, 41, 18, 43, 40, 49, 47, 51, 62, 68, 68, 77, 81, 100, 90],
      [0, 0, 6, 9, 13, 14, 18, 23, 28, 32, 39, 46, 51, 53, 56, 62, 65, 66, 80, 83, 100, 94],
    ][form]
    const spine = rough(
      [0, 0, -1, 11, 1, 15, -5, 28, -6, 36, -13, 50, -12, 57, -21, 65, -23, 73, -49, 96, -52, 103],
      1.8
    )
    const back = []
    for (let k = spine.length - 2; k >= 0; k -= 2) back.push(spine[k], spine[k + 1])
    function face(edge, fill, draw) {
      shape(fill, rough(edge, 2.2).concat([edge.at(-2), 112], back))
      c.save()
      c.clip()
      draw()
      c.restore()
    }
    face(west, ramp(1, 83, sun, snow, blue), () => {
      shape(stone, [0, 5, -9, 25, -16, 29, -22, 37, -15, 32, -38, 60, -49, 61, -78, 86, -32, 66, 0, 23])
      shape(blue, [-7, 20, -33, 45, -56, 58, -50, 52, -96, 79, -49, 62, -24, 42])
      shape(stone, [-15, 11, -37, 32, -38, 42, -51, 53, -26, 35])
      shape(shade + '96', [-4, 31, -22, 55, -34, 62, -40, 74, -77, 99, -30, 89, -10, 55])
      shape(blue, [-3, 42, -26, 65, -24, 60, -66, 90, -30, 69, -31, 74, -15, 63, -7, 60])
      shape(snow, [-3, 23, -17, 56, -18, 50, -27, 63, -18, 47, -11, 39])
      shape(sun, [-3, 36, -3, 51, -28, 72, -15, 51, -10, 49])
      if (form === 1) {
        shape(stone, [-36, 20, -34, 14, -43, 52, -48, 54, -55, 66, -74, 73, -55, 28])
        shape(sun, [-59, 72, -51, 47, -51, 54, -37, 20, -42, 50])
      }
    })
    face(east, ramp(2, 94, stone, shade, stone), () => {
      shape(shade, [1, 1, 7, 21, 7, 33, 24, 62, 22, 70, 33, 89, -8, 76, 4, 44, -5, 29])
      shape(blue, [0, 0, 12, 9, 21, 35, 12, 28, 20, 43, 8, 34, 8, 27, 5, 25, 3, 10])
      shape(
        blue,
        [1, 9, -4, 31, 0, 28, 2, 42, 6, 47, 4, 45, 11, 65, 4, 58, 1, 48, -4, 39, -5, 51, -14, 69, -10, 22]
      )
      shape(blue, [10, 34, 27, 46, 35, 66, 27, 60, 41, 81, 25, 67, 21, 57, 25, 60, 19, 47])
      shape(blue, [-10, 48, -9, 61, -5, 68, -13, 63, -22, 76, -6, 74, 20, 94, -34, 97])
      shape(shade + 'aa', [40, 45, 43, 74, 55, 86, 91, 97, 60, 38])
      if (form === 1) {
        shape(blue, [0, 0, 3, 9, 11, 21, 23, 23, 26, 20, 27, 33, 31, 29, 38, 57, 39, 24, 44, 10, 49, -5])
        shape(shade, [12, 12, 25, 18, 23, 49, 32, 72, 20, 58, 18, 39, 17, 45])
        shape(snow, [-4, -2, 6, 7, 15, 6, 19, 9, 30, 8, 32, 14, 37, 12, 41, 17, 45, -5])
      }
      shape(sun, [0, 0, 4, 4, 9, 11, 9, 5, 18, 4, 23, 7, 46, 5, 46, -3])
    })
    c.restore()
  }
  // 用断续山脊在峰后雪原投下长阴影。
  const range = [
    [
      -8, 52, 28, 64, 44, 57, 63, 60, 99, 42, 114, 46, 137, 64, 156, 63, 181, 75, 221, 59, 240, 70, 272, 58,
      350, 48, 372, 63, 394, 52, 411, 61, 428, 59, 465, 92, 516, 106, 566, 84, 598, 63, 605, 66, 645, 47, 669,
      62, 712, 54, 777, 46, 802, 61, 826, 54, 875, 74, 895, 61, 909, 62, 947, 38, 972, 47, 980, 43, 1008, 53,
    ],
    [
      -8, 50, 33, 47, 76, 66, 115, 32, 131, 36, 145, 30, 168, 62, 184, 57, 218, 70, 242, 61, 296, 88, 324, 94,
      359, 78, 392, 83, 412, 65, 426, 71, 463, 95, 493, 102, 522, 91, 577, 72, 616, 47, 655, 69, 749, 45, 812,
      73, 855, 54, 862, 56, 878, 40, 904, 38, 925, 60, 953, 51, 985, 73, 1006, 67,
    ],
    [
      -10, 50, 24, 64, 86, 32, 108, 49, 119, 44, 154, 68, 195, 52, 221, 58, 248, 76, 282, 80, 300, 69, 317,
      71, 340, 56, 376, 38, 398, 58, 408, 54, 432, 76, 444, 70, 489, 106, 535, 99, 573, 62, 587, 67, 609, 58,
      636, 80, 682, 53, 742, 48, 809, 60, 835, 46, 848, 60, 877, 48, 908, 66, 935, 44, 948, 48, 996, 20, 1009,
      37,
    ],
  ][t]
  let west
  for (let i = 0; i < range.length - 2; i += 2) {
    const [x, y, X, Y] = range.slice(i, i + 4)
    const end = X + (t === 1 ? 0.5 : 1) * (Math.sin(X * 0.102) * 35 + (16 * (X - 500)) / 500)
    const east = [X, Y]
    for (let j = 1; j <= 9; j++) {
      const q = j / 9
      east.push(X + (end - X) * q + 7 * (rnd() - 0.5), Y + q * (143 - Y))
    }
    const seg = rough([x, y, X, Y], 4),
      light = y > Y !== (t === 2)
    shape(
      ramp(Math.min(y, Y), 130, light ? snow : stone, light ? blue : shade, far),
      seg.concat(east, west || [-30, 143])
    )
    west = []
    for (let n = east.length - 2; n >= 0; n -= 2) west.push(east[n], east[n + 1])
    c.save()
    c.clip()
    for (let k = 0; k < 6; k++) {
      const u = rnd(),
        a = x + (X - x) * u,
        b = y + (Y - y) * u + rnd() * 5
      const len = (0.22 + rnd() * 0.71) * (135 - b),
        dx = (y > Y ? -1 : 1) * len * (0.2 + rnd())
      shape(
        (light ? stone : snow) + '99',
        rough(
          [
            a,
            b,
            a + dx * 0.5,
            b + len * 0.38,
            a + dx * 0.47,
            b + len * 0.54,
            a + dx,
            b + len,
            a + dx * 0.68,
            b + len * 0.56,
            a + dx * 0.69,
            b + len * 0.44,
          ],
          2.7
        )
      )
    }
    if (t !== 2 && light) shape(sun + 'be', seg.concat(X, Y + 5, x, y + 2))
    c.restore()
  }
  c.fillStyle = ramp(32, 132, far + '00', far + '61', rim + '99')
  c.fillRect(0, 32, 1000, 108)
  if (t === 0) {
    peak(768, 40, -144, 103, 2)
    peak(302, 9, 124, 130)
  } else if (t === 1) {
    peak(703, 16, 145, 134, 1)
  } else {
    peak(198, 54, 100, 91, 2)
    peak(744, 30, -132, 117, 2)
  }
  c.fillStyle = ramp(72, 137, base + '00', base + 'a8')
  c.fillRect(0, 72, 1000, 88)
  // 逐层收窄树林，把通向中央山口的道路留白。
  for (let k = 0; k < 3; k++) {
    const col = [stone, woods, ink][k]
    const edge = (x) =>
      129 +
      10 * k -
      (28 + 18 * Math.cos(0.019 * x + t + k) + 13 * Math.sin(0.033 * x + t)) *
        Math.pow(Math.abs(x - 500) / 500, 0.64) +
      5 * Math.cos(x * 0.036)
    c.beginPath()
    c.moveTo(-1, 176)
    for (let x = -1; x < 1010; x += 2) c.lineTo(x, edge(x))
    c.lineTo(1010, 176)
    c.fillStyle = col
    c.fill()
    for (let x = -2; x < 1010; ) {
      const y = edge(x) + 2,
        h = (4 + (3 + 8 * k) * rnd()) * (0.35 + Math.abs(x - 500) / 450),
        w = h * 0.26
      shape(col, [
        x,
        y - h,
        x + w * 0.65,
        y - h * 0.44,
        x + w * 0.39,
        y - h * 0.46,
        x + w,
        y,
        x - w,
        y,
        x - w * 0.45,
        y - h * 0.4,
        x - w * 0.75,
        y - h * 0.38,
      ])
      x += 0.9 + w * 0.95
    }
  }
  // 最后一层林间空地过渡到地图底色。
  c.fillStyle = ramp(122, 175, base + '00', base + '55', base)
  c.fillRect(0, 122, 1000, 63)
  const drift = (x) => 154 + 9 * Math.sin(0.017 * x + t * 2) + 3 * Math.cos(0.037 * x + t)
  const lip = []
  for (let x = -2; x < 1008; x += 5) lip.push(x, drift(x))
  shape(ramp(136, 184, snow, base, base), lip.concat([1008, 188, -2, 188]))
  for (let i = 0; i < 77; i++) {
    const x = (i % 2 ? 0 : 1000) + (i % 2 ? 1 : -1) * rnd() * 332,
      y = drift(x) + rnd() * 6
    const h = (12 + rnd() * 28) * (1 - Math.min(x, 1000 - x) / 411),
      w = 0.21 * h
    shape(blue + '73', [x - w, y, x + w, y, x + 0.73 * h, y + 2, x + h * 0.4, y + 3])
    for (let j = 2; j >= 0; j--) {
      const b = y - h * j * 0.26,
        span = w * (1 - j * 0.18)
      shape(i % 3 ? ink : woods, [x, b - h * 0.46, x + span, b, x, b - 1, x - span, b])
      shape(blue, [
        x,
        b - h * 0.46,
        x + span * 0.33,
        b - h * 0.22,
        x,
        b - h * 0.27,
        x - span * 0.68,
        b - h * 0.15,
      ])
    }
  }
  c.restore()
}
