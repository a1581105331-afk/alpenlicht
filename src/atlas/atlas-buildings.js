/** @file 绘制步行地图及住宅预览使用的微缩建筑。 */

/**
 * 按底部中心定位建筑，含屋檐的标准图宽为 100 个局部单位。
 *
 * @param {CanvasRenderingContext2D} ctx 地图画布的二维绘制上下文。
 * @param {string} kind 建筑类型，例如 lodge、tower、station 或 shop。
 * @param {number} x 图标底部中心的横坐标。
 * @param {number} y 图标底部中心的纵坐标。
 * @param {number} width 目标宽度，单位为地图逻辑像素。
 * @param {number} town 小镇索引，0 至 2。
 * @param {number} [variant=0] 建筑样式编号，住宅与三维场景使用相同楼号。
 * @param {number} [lit=0] 住宅的四位亮灯掩码，最低位对应第一间房。
 * @returns {void} 将图标绘制到当前画布。
 */
export function building(ctx, kind, x, y, width, town, variant = 0, lit = 0) {
  const c = ctx,
    n = Math.abs(variant | 0) % 6,
    valley = town === 1,
    alpine = town === 2
  const ink = '#18344a',
    oak = '#53343a',
    beam = '#8f4f36',
    fir = '#16605a',
    red = '#cb3b34'
  const snow = valley ? '#fff6df' : alpine ? '#e1f3ff' : '#f8fcff',
    light = '#fff1ac',
    gold = '#ffbc44'
  const shade = valley ? '#b1b3c9' : alpine ? '#7098bf' : '#93b3d2',
    blue = alpine ? '#8bb8d9' : '#c0dbee'
  const glass = '#274963'
  c.save()
  c.translate(x, y)
  c.scale(width / 100, width / 100)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function paint(fill, edge, size) {
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = size
      c.stroke()
    }
  }
  function poly(fill, edge, size, ...pts) {
    c.beginPath()
    c.moveTo(pts[0], pts[1])
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    if (fill) c.closePath()
    paint(fill, edge, size)
  }
  const stroke = (color, w, ...pts) => poly(null, color, w, ...pts)
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(x, y, rx, ry, color, border, line = 1) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    paint(color, border, line)
  }
  function glow(x, y, r) {
    const halo = c.createRadialGradient(x, y, 0, x, y, r)
    halo.addColorStop(0, '#ffe89edb')
    halo.addColorStop(0.54, '#ffa13555')
    halo.addColorStop(1, '#ff822200')
    rect(x - r, y - r, r * 2, r * 2, halo)
  }
  function star(x, y, r) {
    const pts = []
    for (let i = 0; i < 16; i++) {
      const t = (i * Math.PI) / 8,
        a = i % 2 ? 0.33 * r : i % 4 ? 0.7 * r : r
      pts.push(x + Math.sin(t) * a, y + Math.cos(t) * a)
    }
    poly(light, '#e79836', r * 0.15, ...pts)
  }
  function arch(x, y, w, h, color) {
    c.beginPath()
    c.moveTo(x - w / 2, y)
    c.arc(x, y - h + w / 2, w / 2, Math.PI, 2 * Math.PI)
    c.lineTo(x + w / 2, y)
    paint(color)
  }
  function bulbs(x, y, w, count, sag) {
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1)
      oval(x + f * w, y + 4 * f * (1 - f) * sag, 1.36, 1.55, i % 3 ? light : gold)
    }
  }
  function windowPane(x, y, on, w = 11, h = 12) {
    if (on) glow(x, y, 18)
    rect(x - w / 2 - 1.8, y - h / 2 - 1.8, w + 3.6, h + 3.6, ink)
    rect(x - w / 2, y - h / 2, w, h, on ? gold : glass)
    rect(x - w / 2, y - h / 2, w, h * 0.55, on ? light : '#477590')
    stroke(on ? beam : ink, 1.28, x - w / 2, y, x + w / 2, y)
    rect(x - 0.63, y - h / 2, 1.26, h, on ? beam : ink)
    stroke(snow, 2.1, x - w * 0.64, y + h / 2 + 1.8, x + w * 0.64, y + h / 2 + 1.8)
  }
  function roof(peak, eave, color, depth = 10) {
    const high = peak - depth
    poly(shade, ink, 2.4, -49, eave, -29, eave - depth, 10, high, -10, peak)
    poly(color, ink, 2.8, -10, peak, 10, high, 49, eave - depth, 49, eave - depth + 5, 29, eave + 5)
    poly(blue, ink, 1.7, -10, peak - 2, 10, high - 2, 49, eave - depth - 2, 29, eave - 2)
    poly(snow, null, 0, -10, peak - 2, 10, high - 2, 44, eave - depth - 6, 35, eave - 10, 25, eave - 7)
    stroke(shade, 2, 28, eave - 1, 49, eave - depth - 1)
    stroke(color, 7, -49, eave + 1, -10, peak + 1, 29, eave + 1)
    stroke(shade, 4.9, -49, eave - 2, -10, peak - 2, 29, eave - 2)
    stroke(snow, 4.9, -49, eave - 4, -10, peak - 4, 29, eave - 4)
    for (const [a, b] of [
      [-46, eave - 5],
      [-36, eave - 5 + (peak - eave) * 0.29],
      [26, eave - 5],
    ]) {
      oval(a, b, 2.2, 4, snow)
    }
  }
  function shopfront() {
    const color = n === 1 ? fir : n === 3 ? red : glass
    const wall = valley ? '#f8cb92' : alpine ? '#974334' : '#84422c'
    poly('#25456744', null, 0, -42, -1, 30, 6, 60, -2, 38, -15)
    poly(oak, ink, 2.2, 26, 0, 43, -9, 43, -56, 35, -68, 22, -62)
    poly(wall, ink, 2.6, -42, -48, 26, -48, 26, 0, -42, 0)
    for (const x of [-28, -8, 12]) windowPane(x, -37, x !== -8 || n === 3, 11, 12)
    rect(-41, -25, 65, 24, oak)
    for (const x of [-29, 11]) windowPane(x, -11, true, 15, 13)
    rect(-15, -20, 12, 20, beam)
    rect(-13, -15, 8, 8, light)
    for (let j = 0; j < 9; j++) {
      const x = -44 + 8 * j,
        tint = j % 2 ? snow : color
      rect(x, -28, 8.1, 6, tint)
      oval(x + 4, -22, 4, 3, tint)
    }
    stroke(snow, 2.2, -44, -28, 28, -28)
    stroke(snow, 2.4, -17, -1, -1, -1)
    poly(shade, ink, 2, -49, -46, -31, -68, 35, -68, 48, -56, 30, -46)
    poly(blue, ink, 2, -49, -48, -31, -70, 35, -70, 30, -48)
    stroke(snow, 5, -45, -50, -31, -68, 33, -68)
    stroke(color, 5, -48, -46, 30, -46, 47, -55)
    stroke(snow, 4.6, -48, -49, 30, -49, 47, -58)
    if (n !== 3) {
      rect(4, -76, 10, 13, oak)
      stroke(snow, 4, 3, -77, 15, -77)
    }
    for (const x of n === 3 ? [-24, 9] : [-12]) {
      poly(wall, ink, 2, x - 9, -53, x - 9, -61, x, -70, x + 9, -61, x + 9, -53)
      stroke(snow, 4, x - 11, -61, x, -71, x + 11, -61)
      oval(x, -59, 3.5, 3.5, light, oak, 1.5)
    }
  }
  function chalet() {
    const bakery = kind === 'bakery'
    const plaster = ['#ffe5b0', '#f3ae8a', '#fff0ce', '#ecb977', '#ffdfa2', '#f6b39e'][n]
    const body = valley
      ? plaster
      : alpine
        ? [red, fir, '#a4342e', '#22635e', '#943436', fir][n]
        : ['#9e5836', '#73433b', '#a84c36', '#98613f', '#774033', '#81553b'][n]
    const accent = valley ? [fir, glass, red][n % 3] : n % 2 ? fir : red
    const trim = valley ? '#794837' : alpine ? snow : '#d88b53'
    const peak = (alpine ? -76 : valley ? -62 : -68) - (n % 3) * 2
    const eave = alpine ? -42 : -45
    poly('#25456744', null, 0, -42, -1, 30, 6, 60, -2, 38, -15)
    oval(0, -2, 47, 6, '#2343664a')
    poly(valley ? '#ac7465' : oak, ink, 2.2, 21, -49, 43, -57, 43, -10, 21, 0)
    for (const k of [0, 1]) {
      const y = -22 - k * 19
      poly(glass, ink, 1.2, 30, y, 37, y - 3, 37, y + 7, 30, y + 10)
      poly(gold, null, 0, 31, y + 1, 36, y - 1, 36, y + 6, 31, y + 8)
      stroke(oak, 1, 31, y + 5, 36, y + 3)
    }
    poly(body, ink, 2.5, -43, 0, -43, eave, -10, peak, 23, eave, 23, 0)
    if (!valley) for (let k = 0; k < 9; k++) rect(-41, -44 + k * 5, 63, 1.4, '#371f333f')
    rect(-42, -21, 64, 20, alpine ? '#b4c6d1' : valley ? '#fff0ce' : '#efcda4')
    stroke(oak, 2.6, -42, -1, 22, -1)
    for (const x of [-41, 21]) {
      rect(x - 1, -47, 2.5, 46, oak)
      for (let j = 0; j < 8; j++) rect(x - 2.2, -42 + j * 5.2, 4.4, 2.7, valley ? '#b77c5a' : beam)
    }
    if (alpine || n % 2) {
      stroke(trim, 2, -10, peak + 1, -10, -43)
      stroke(trim, 2, -30, -51, -10, -43, 10, -51)
    }
    if (bakery) {
      rect(-40, -28, 60, 26, oak)
      for (const x of [-29, 9]) windowPane(x, -11, true, 15, 13)
      for (let j = 0; j < 9; j++) {
        const x = -42 + j * 7
        const color = j % 2 ? red : '#fff0d0'
        rect(x, -31, 7.04, 9, color)
        oval(x + 3.5, -22, 3.5, 3, color)
      }
      stroke(snow, 2.4, -42, -31, 21, -31)
      oval(-10, -43, 20, 9, oak, trim, 2)
      oval(-10, -43, 14, 5.6, '#ffb84b', '#ce692d', 1.5)
      for (let j = -1; j <= 1; j++) stroke(light, 2.2, -12 + 6 * j, -41, -9 + 6 * j, -46)
    } else {
      rect(-41, -45, 62, 2.2, trim)
      for (let j = 0; j < 4; j++) {
        const x = j % 2 ? 8 : -28,
          y = j < 2 ? -34 : -12
        for (const d of [-1, 1]) rect(x + d * 9 - 1.8, y - 6, 3.6, 12, accent)
        windowPane(x, y, (n + j) % 4, 10.5, 11.5)
      }
      if (!valley) {
        rect(-44, -25, 68, 5, oak)
        for (let i = -41; i < 24; i += 4) rect(i, -26.5, 1.6, 5, beam)
      }
      stroke(snow, 2.3, -44, -26, 24, -26)
      stroke(fir, 3.1, -42, -25, -26, -21, -10, -25, 6, -21, 22, -25)
      bulbs(-42, -24, 32, 6, 3.5)
      bulbs(-10, -24, 32, 6, 3.5)
      if (alpine) star(-10, -55, 6.8)
      else oval(-10, -50, 4, 4, light, oak, 1.8)
      oval(-10, -35, 4.4, 4.4, body, fir, 2.6)
      oval(-10, -31, 1.8, 1.8, red)
    }
    glow(-10, -2, 16)
    rect(-17, -18, 14, 18, oak)
    rect(-14, -15, 8, 8, gold)
    rect(-11, -15, 1.6, 8, beam)
    stroke('#fbfcf2', 2.6, -18, -0.2, -2, -0.2)
    roof(peak, eave, accent)
    const chimney = peak - 12
    rect(20, chimney, 8, 17, ink)
    rect(21, chimney, 5.3, 16, beam)
    stroke(ink, 4.5, 19, chimney, 29, chimney)
    stroke(snow, 3.7, 19, chimney - 1.5, 29, chimney - 1.5)
    for (let j = 0; j < 3; j++) oval(34 + j * 4, -4 - j * 2, 5, 2, snow)
  }
  // 六栋住宅的窗序与街区保持一致，即使切换小镇也能用同一房号重建窗灯。
  function lodge() {
    const on = (i) => lit & (1 << i),
      sides = [-1, 1],
      teal = alpine ? '#296b6e' : '#287e79'
    function chimney(x, y) {
      rect(x - 4, y, 8, 15, ink)
      rect(x - 2.7, y, 5, 14, beam)
      stroke(oak, 5, x - 5, y, x + 5, y)
      stroke(snow, 4, x - 5, y - 2, x + 5, y - 2)
    }
    function pine(x, y, h) {
      stroke(oak, 2.6, x, y - h * 0.45, x, y)
      for (let i = 0; i < 3; i++) {
        const w = h * (0.34 - i * 0.055),
          a = y - h * (0.12 + i * 0.23)
        poly(fir, ink, 1.2, x - w, a, x, a - h * 0.43, x + w, a)
        stroke(snow, 2.2, x - w * 0.66, a - h * 0.16, x, a - h * 0.43, x + w * 0.66, a - h * 0.16)
      }
    }
    function entry(x) {
      glow(x, -4, 14)
      arch(x, 0, 15, 21, ink)
      arch(x, -1, 11, 17, oak)
      arch(x, -6, 8.5, 11, gold)
      stroke(beam, 1.4, x, -6, x, -16)
      stroke(snow, 2.6, x - 9, 0, x + 9, 0)
    }
    poly('#25456744', null, 0, -42, -1, 30, 6, 60, -2, 38, -15)
    oval(0, -2, 47, 6, '#2343664a')
    if (n === 0) {
      // 三角木屋使用贯穿全高的桁架。
      const apex = alpine ? -91 : valley ? -78 : -85
      const slope = 39 / (-apex - 3)
      rect(-37, -48, 8, 30, ink)
      rect(-35.7, -48, 5, 30, beam)
      chimney(-33, -56)
      poly(shade, ink, 2.4, -7, apex, 11, apex - 7, 49, -11, 32, -3)
      poly(snow, null, 0, -6, apex, 10, apex - 6, 42, -19, 30, -12)
      poly(oak, ink, 3, -46, -2, -7, apex, 32, -2)
      const pane = (slot, side, top, bottom) => {
        const edge = (y) => -7 + side * ((y - apex) * slope - 4.7)
        const middle = -7 + side * 2
        if (on(slot)) glow((middle + edge(bottom)) * 0.5, bottom - 9, 15)
        poly(
          on(slot) ? gold : glass,
          ink,
          1.5,
          middle,
          top,
          edge(top),
          top,
          edge(bottom),
          bottom,
          middle,
          bottom
        )
        stroke(on(slot) ? light : '#648ba1', 2.6, middle + side * 2, top + 2, edge(top) - side, top + 2)
      }
      for (const side of sides) {
        pane(side > 0 ? 1 : 0, side, -46, -27)
        pane(side > 0 ? 3 : 2, side, -23, -5)
        stroke(beam, 2.2, -7, -49, -7 + side * 18, -27)
      }
      poly(light, beam, 1.8, -7, apex + 12, -18, -51, 4, -51)
      stroke(oak, 2, -7, apex + 12, -7, -51)
      stroke(snow, 5, -47, -2, -7, apex, 32, -2)
      stroke(ink, 3.6, -32, -26, 18, -26)
      stroke(snow, 4, -32, -28, 18, -28)
      bulbs(-32, -24, 50, 10, 1.1)
      entry(-7)
      pine(23, -3, 24)
      for (let i = 0; i < 5; i++)
        oval(-31 + (i % 3) * 5, -4 - Math.floor(i / 3) * 4, 2.8, 2.8, '#dd9c54', oak)
    } else if (n === 1) {
      // 角塔旅店采用铜顶老虎窗和红毯。
      const wall = valley ? '#ffb979' : '#ffda9e'
      poly('#ab6950', ink, 2, -42, -2, 32, -2, 44, -9, 44, -72, -32, -72)
      rect(-41, -65, 74, 62, wall)
      for (const y of [-24, -47, -65]) stroke(beam, 2.8, -35, y, 33, y, 44, y - 6)
      poly(teal, ink, 2, -33, -65, -18, -84, 35, -84, 48, -71, 34, -65)
      stroke(snow, 4, -18, -85, 35, -85)
      for (const x of [-8, 9, 26]) {
        poly(wall, ink, 2, x - 6, -68, x - 6, -76, x, -81, x + 6, -76, x + 6, -68)
        stroke(snow, 3.3, x - 7, -76, x, -82, x + 7, -76)
        rect(x - 2, -76, 4, 7, gold)
      }
      for (const x of [-8, 4, 16, 28]) {
        arch(x, -50, 8, 13, oak)
        arch(x, -51, 5, 10, light)
      }
      poly(wall, ink, 2.3, -46, -5, -46, -76, -19, -76, -16, -5, -21, 0, -40, 0)
      poly('#b87458', null, 0, -45, -73, -40, -72, -40, -1, -45, -5)
      for (const y of [-52, -68]) windowPane(-31, y, true, 10, 9)
      for (const y of [-24, -44, -60, -76]) {
        stroke(beam, 3.8, -46, y - 3, -40, y, -22, y, -17, y - 3)
        stroke(snow, 2.3, -46, y - 5, -40, y - 2, -22, y - 2, -17, y - 5)
      }
      const tip = alpine ? -103 : valley ? -96 : -100
      poly(teal, ink, 2.3, -49, -78, -31, tip, -13, -78, -31, -75)
      stroke(snow, 2.5, -47, -80, -31, tip, -29, -77)
      rect(-32, tip - 6, 2, 8, oak)
      rect(-30, tip - 6, 12, 7, red)
      stroke(snow, 1.45, -24, tip - 5, -24, tip - 1)
      stroke(snow, 1.45, -26, tip - 3, -22, tip - 3)
      for (let i = 0; i < 4; i++) windowPane(i % 2 ? 19 : -31, i < 2 ? -34 : -12, on(i), 13, 12)
      oval(-6, -35, 9, 9, fir, oak, 1.2)
      for (const side of sides) {
        stroke('#ffe2a1', 2.2, -6, -31, -6 + side * 6, -36, -6 + side * 7, -41)
        stroke('#ffe2a1', 1.9, -6 + side * 4, -34, -6 + side * 3, -39)
      }
      entry(-6)
      poly(red, oak, 1, -12, 0, 0, 0, 4, 5, -16, 5)
      arch(-6, -17, 25, 11, red)
      bulbs(-18, -18, 24, 6, 0)
      rect(29, -10, 11, 9, oak)
      rect(30, -9, 9, 3, red)
    } else if (n === 2) {
      // 石砌浴场搭配阶梯山墙和圆塔。
      const stone = valley ? '#d4ae8b' : '#a1afbf'
      poly(glass, ink, 2.3, -41, 0, -41, -56, -24, -68, 22, -68, 40, -56, 40, -8, 19, 0)
      rect(-43, -55, 61, 54, stone)
      for (let i = -2; i <= 2; i++) {
        const x = -20 + i * 9,
          y = -71 + Math.abs(i) * 6
        rect(x - 5, y, 10, -y - 53, stone)
        stroke(snow, 3.1, x - 6, y, x + 6, y)
        if (Math.abs(i) < 2) arch(x, -54, 4.4, 9, gold)
      }
      for (let row = 0; row < 8; row++) {
        const y = -51 + row * 6.5
        stroke('#594e6080', 1.25, -42, y, 13, y)
        for (let x = -39 + (row % 2) * 6; x < 10; x += 12) stroke('#594e6080', 1.25, x, y, x, y + 6.5)
      }
      const tip = alpine ? -95 : valley ? -83 : -88
      poly(stone, ink, 2.3, 9, -61, 43, -61, 43, -6, 36, -1, 15, -1, 9, -5)
      rect(36, -58, 6, 51, '#53657b')
      for (const y of [-59, -46, -24]) stroke(snow, 3, 9, y - 3, 17, y, 35, y, 43, y - 3)
      for (const x of [18, 25, 32]) arch(x, -50, 4, 7, gold)
      poly(valley ? red : glass, ink, 2.4, 5, -62, 26, tip, 47, -62, 34, -59, 17, -59)
      poly(snow, null, 0, 11, -68, 26, tip, 39, -69, 27, -66)
      oval(26, tip, 2.6, 2.6, gold, oak, 1.3)
      for (let i = 0; i < 4; i++) windowPane(i % 2 ? 25 : -28, i < 2 ? -37 : -12, on(i), 14, 12)
      oval(-5, -37, 7.7, 7.7, glass, ink, 1.5)
      for (const y of [-39, -35]) stroke(blue, 1.5, -10, y, -6, y - 1.8, -2, y + 1, 0, y)
      entry(-4)
      for (const x of [-28, -4]) {
        c.beginPath()
        c.arc(x, -12, 11, Math.PI, Math.PI * 2)
        paint(null, oak, 3)
        for (const s of sides) stroke(ink, 2.4, x + s * 11, -12, x + s * 11, -2)
      }
      stroke(snow, 4.3, -44, -26, 10, -26)
      bulbs(-42, -23, 50, 9, 1.5)
      oval(-31, -2, 12, 4, glass, ink, 1.4)
      oval(-31, -5, 12, 3, '#40c6e5', snow, 2)
      stroke('#76dfee', 2.6, -35, -6, -31, -15, -27, -6)
    } else if (n === 3) {
      // 花房以玫瑰窗和多面玻璃亭为标识。
      const wall = valley ? '#ffe0bc' : '#ffc6b6'
      chimney(-37, -68)
      poly(wall, ink, 2.5, -43, 0, -43, -59, -23, -85, 0, -59, 14, -59, 30, 0)
      stroke(fir, 5, -47, -56, -23, -87, 3, -56)
      stroke(snow, 4.6, -47, -60, -23, -91, 3, -60)
      oval(-23, -66, 9, 9, light, fir, 2.4)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3
        oval(-23 + 4 * Math.cos(a), -66 + 4 * Math.sin(a), 2.4, 2.4, snow, beam, 0.8)
      }
      oval(-23, -66, 2.1, 2.1, gold)
      poly('#ffe4af', ink, 2.3, 10, -57, 44, -57, 44, -8, 37, -2, 13, -2)
      poly(teal, ink, 2, 6, -57, 11, -72, 27, -83, 43, -72, 48, -57)
      for (const x of [14, 26, 38]) stroke(ink, 1.4, 27, -83, x, -57)
      stroke(snow, 3, 11, -72, 27, -83, 43, -72)
      oval(27, -84, 3, 3, gold)
      stroke(fir, 4, 10, -56, 13, -2)
      stroke(fir, 4, 40, -56, 38, -2)
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 25 : -24,
          y = i < 2 ? -32 : -5
        arch(x, y, 24, 24, fir)
        arch(x, y - 1, 19, 20, on(i) ? light : glass)
        stroke(ink, 1.4, x, y - 21, x, y - 1)
        stroke(ink, 1.4, x - 10, y - 12, x + 10, y - 12)
        stroke(fir, 5, x - 11, y, x + 11, y)
        for (let k = -2; k <= 2; k++) oval(x + k * 4.3, y - 0.7, 2.1, 2.1, k % 2 ? snow : red)
      }
      poly(fir, ink, 2, -11, -1, -11, -19, -1, -28, 10, -19, 10, -1)
      stroke(snow, 3.3, -13, -20, -1, -29, 11, -20)
      entry(-1)
      star(0, -39, 7)
    } else if (n === 4) {
      // 错层平顶与外挑露台。
      chimney(-27, -78)
      poly(ink, ink, 2, -44, 0, -44, -57, -23, -57, -23, -76, 32, -76, 44, -66, 44, -6, 31, 0)
      rect(-16, -72, 44, 14, light)
      for (const x of [-17, 4, 26]) rect(x, -73, 4, 15, ink)
      stroke(snow, 4.5, -27, -77, 31, -77, 44, -70)
      rect(-41, -55, 32, 52, oak)
      rect(4, -57, 34, 54, alpine ? fir : beam)
      rect(-10, -52, 14, 48, gold)
      for (let y = -50; y < -4; y += 4) stroke(ink, 2.1, -10, y, 4, y)
      for (let j = 0; j < 4; j++) windowPane(j % 2 ? 20 : -26, j < 2 ? -40 : -12, on(j), 22, 17)
      for (const [x, y, w] of [
        [-46, -55, 45],
        [-45, -25, 50],
        [1, -58, 43],
        [2, -28, 39],
      ]) {
        rect(x, y, w, 4, oak)
        stroke(snow, 3, x, y, x + w, y)
      }
      for (let x = 4; x < 38; x += 5) stroke(ink, 1.8, x, -27, x, -34)
      stroke(ink, 2.5, 2, -34, 39, -34)
      entry(-3)
      pine(-34, -56, 18)
      pine(36, -3, 24)
    } else {
      // 姜饼屋使用糖霜波边和彩糖窗框。
      const biscuit = valley ? '#ca673d' : '#ad4b31'
      c.beginPath()
      c.moveTo(-37, -45)
      c.lineTo(-37, -79)
      c.bezierCurveTo(-37, -94, -21, -94, -21, -80)
      paint(null, snow, 7)
      paint(null, red, 4.5)
      for (const y of [-80, -73, -66]) stroke(snow, 2.5, -40, y - 1, -34, y + 1)
      chimney(25, -74)
      poly(biscuit, ink, 2.4, -42, 0, -42, -53, -21, -68, -4, -88, 16, -69, 37, -53, 37, 0)
      for (const s of sides) {
        const x = s * 40 - 3
        stroke(snow, 6, x, 0, x, -54)
        for (let y = -5; y > -51; y -= 8) stroke(red, 3.4, x - 2, y + 1, x + 2, y - 2)
        c.beginPath()
        c.moveTo(-4, -89)
        c.quadraticCurveTo(-4 + s * 22, -57, x + 6 * s, -54)
        paint(null, oak, 9)
        paint(null, snow, 6)
      }
      glow(-4, -89, 13)
      star(-4, -89, 8)
      oval(-4, -64, 10, 10, red, snow, 2)
      for (let j = 0; j < 6; j++) {
        const t = (j * Math.PI) / 3
        stroke(
          snow,
          2.6,
          -4,
          -64,
          -4 + 5 * Math.sin(t),
          -64 + 5 * Math.cos(t),
          -4 + 9 * Math.sin(t + 0.32),
          -64 + 9 * Math.cos(t + 0.32)
        )
      }
      for (let j = 0; j < 4; j++) {
        const x = j % 2 ? 17 : -25,
          y = j < 2 ? -40 : -13
        if (on(j)) glow(x, y, 13)
        oval(x, y, 9, 9, on(j) ? light : glass, snow, 2.5)
        stroke(oak, 1.6, x - 9, y, x + 9, y)
        stroke(oak, 1.6, x, y - 9, x, y + 9)
      }
      stroke(snow, 2.4, -42, -27, 38, -27)
      bulbs(-40, -26, 76, 14, 2)
      entry(-4)
      poly(red, oak, 2, -48, -9, -25, -8, -28, -2, -44, -2)
      stroke(gold, 2.4, -48, -4, -43, 2, -24, 2, -21, -1)
    }
  }
  function clock() {
    oval(-8, -72, 22, 22, oak, ink, 2.5)
    oval(-8, -72, 19, 19, light, gold, 2)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      oval(-8 + Math.sin(a) * 15, -72 + Math.cos(a) * 15, 1.6, 1.6, oak)
    }
    stroke(ink, 3.7, -16, -78, -8, -72, 2, -81)
    oval(-8, -72, 2.7, 2.7, ink)
  }
  function tower() {
    const front = alpine ? '#924b32' : valley ? '#efad7f' : '#fff0cf'
    poly('#23436642', null, 0, -36, 0, 14, 11, 69, -2, 28, -15)
    oval(0, 0, 44, 6, '#23436656')
    poly(alpine ? oak : valley ? '#b06854' : '#ad8474', ink, 3, 18, -115, 37, -123, 37, -7, 18, 0)
    poly(front, ink, 3, -35, 0, -35, -115, 19, -115, 19, 0)
    for (let j = 0; j < 7; j++)
      for (const x of [-33, 14]) rect(x, -10 - 6 * j, 4, 4, alpine ? beam : '#bf8663')
    for (const line of [-46, -97]) {
      stroke(ink, 6, -38, line, 21, line, 38, line - 7)
      stroke(snow, 3.6, -38, line - 2, 21, line - 2, 38, line - 9)
      bulbs(-35, line + 2, 54, 10, 1)
    }
    for (const x of [-19, 3]) {
      arch(x, -100, 15, 22, oak)
      arch(x, -102, 9, 16, gold)
      stroke(beam, 2, x, -116, x, -102)
    }
    for (const y of [-84, -35]) {
      arch(28, y + 16, 8, 20, ink)
      arch(28, y + 15, 5, 15, gold)
    }
    glow(-8, -13, 28)
    arch(-8, -2, 27, 34, oak)
    arch(-8, -2, 19, 30, gold)
    rect(-17, -22, 18, 22, beam)
    stroke(oak, 2.6, -8, -3, -8, -22)
    for (const x of [-28, 12]) {
      glow(x, -26, 13)
      oval(x, -26, 3.6, 5, light, oak, 1.8)
    }
    stroke(snow, 4, -30, -1, 15, -1)
    clock()
    if (alpine) {
      poly(fir, ink, 3, -36, -117, -10, -152, 20, -117, 20, -113, -36, -113)
      roof(-154, -116, red)
      star(-2, -173, 10)
      stroke(gold, 3, -29, -117, -10, -136, 9, -117)
      oval(-10, -122, 6, 7, gold, oak, 2)
    } else {
      poly(ink, ink, 3, -46, -118, -29, -126, 44, -126, 46, -117, -36, -112)
      stroke(snow, 5, -44, -120, 45, -120)
      if (valley) {
        c.beginPath()
        c.moveTo(-22, -122)
        c.bezierCurveTo(-52, -143, -8, -147, 0, -162)
        c.bezierCurveTo(8, -147, 52, -143, 22, -122)
        c.closePath()
        paint('#167470', ink, 3)
        for (const s of [-1, 1]) {
          c.beginPath()
          c.moveTo(0, -159)
          c.quadraticCurveTo(20 * s, -140, 10 * s, -123)
          paint(null, '#72c7b6', 3)
        }
        stroke(snow, 5, -27, -138, -13, -148, 0, -159, 12, -148, 23, -143)
        rect(-5, -170, 10, 11, ink)
        rect(-2, -168, 4, 8, gold)
      } else {
        poly(ink, ink, 3, -39, -122, 0, -168, 39, -122)
        poly('#45647c', null, 0, -34, -124, 0, -165, 8, -124)
        stroke(snow, 4.6, -37, -122, 0, -167, 34, -123)
        stroke(snow, 3.8, 0, -166, 7, -124)
      }
      stroke(ink, 2.8, 0, -164, 0, -182)
      oval(0, -175, 4, 4, gold, oak, 1.5)
    }
  }
  function train() {
    oval(0, 0, 51, 2, '#24445a66')
    for (let j = -1; j <= 1; j++) {
      const x = j * 33
      rect(x - 16.5, -6, 33, 5, ink)
      for (const s of [-1, 1]) oval(x + s * 10, -1.5, 2, 2, ink)
      poly('#c8282c', ink, 1, x - 16, -3, x - 16, -14, x - 14, -16, x + 14, -16, x + 16, -14, x + 16, -3)
      rect(x - 15.5, -7, 31, 1, '#fff0c8')
      for (let i = -3; i <= 3; i++) {
        rect(x + 4 * i - 1.8, -13, 3.6, 5, ink)
        rect(x + 4 * i - 1.3, -12.6, 2.6, 3.9, light)
      }
      stroke(snow, 2.5, x - 14.2, -16, x + 14.2, -16)
      for (const s of [-1, 1]) rect(x + s * 14, -13, 0.8, 9, oak)
    }
    rect(47, -7, 2, 2, light)
    glow(48, -6, 5)
  }
  function station() {
    oval(0, -0.6, 49, 3, '#2846674a')
    rect(-46, -2, 92, 2, ink)
    rect(-42, -16, 84, 14, oak)
    for (let i = -5; i <= 5; i++) {
      const x = i * 7.4
      rect(x - 2.8, -12, 5.6, 7, gold)
      rect(x - 2.8, -12, 5.6, 3, light)
      rect(x - 0.42, -12, 0.84, 7, beam)
    }
    poly(blue, ink, 1.3, -49, -15, -38, -24, 38, -24, 49, -15)
    stroke(snow, 2, -47, -17, 47, -17)
    for (let j = -3; j <= 3; j++) rect(14 * j - 1, -15, 2, 14, beam)
    bulbs(-43, -14, 86, 18, 0)
    poly(beam, ink, 1.4, -13, 0, -13, -22, 0, -33, 13, -22, 13, 0)
    stroke(snow, 3, -16, -21, 0, -35, 16, -21)
    oval(0, -21, 5.2, 5.2, light, oak, 1.4)
    stroke(ink, 1.2, -2, -23, 0, -21, 3, -23)
    arch(0, 0, 12, 14, oak)
    arch(0, 0, 9, 12, gold)
    rect(-0.6, -11, 1.2, 11, beam)
    stroke(snow, 1.3, -13, 0, 13, 0)
  }
  function kiosk() {
    poly('#18344a44', null, 0, -36, 0, 21, 7, 58, 0, 33, -8)
    poly(beam, ink, 3, -41, 0, -41, -46, -10, -66, 22, -46, 22, 0)
    poly(oak, ink, 3, 22, -44, 42, -52, 42, -8, 22, 0)
    rect(-35, -44, 50, 24, gold)
    rect(-35, -44, 50, 14, light)
    for (let j = 0; j < 7; j++) oval(-31 + j * 7, -22, 3, 5, j % 2 ? fir : red)
    stroke(snow, 4, -40, -17, 20, -17)
    for (let i = -35; i < 20; i += 8) rect(i, -15, 2, 14, oak)
    roof(-67, -43, n % 2 ? red : fir)
    star(-10, -53, 7)
  }
  if (kind === 'tower') tower()
  else if (kind === 'lodge') lodge()
  else if (kind === 'station') station()
  else if (kind === 'train') train()
  else if (kind === 'kiosk') kiosk()
  else if (kind === 'shop' && n % 2) shopfront()
  else chalet()
  c.restore()
}
