/** @file 共用店招与橱窗纹理图集，减少每家商铺单独创建的材质。 */

const names = [
  'CONFISERIE',
  'BOULANGERIE',
  'CAFÉ DE NOËL',
  'FROMAGERIE',
  'SPORT ALPIN',
  'FLEURS',
  'CHALET',
  'POSTE',
  'HÔTEL',
]

/**
 * 为同一街区创建一次招牌和橱窗图集，后续按图集分区绘制门面。
 *
 * @param {Object} K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {Function} canvasMap 画布纹理工厂。
 * @param {string} station 车站招牌文字。
 * @returns {{sign: Function, display: Function, panel: Function}} 招牌、橱窗和贴图面板绘制函数。
 */
export function shopDetails(K, canvasMap, station) {
  const { THREE: T, box, ball, halo, material, town: t } = K
  const colors = [
    '#902938',
    '#355345',
    '#76352c',
    '#744123',
    '#1a4661',
    '#21534e',
    '#403529',
    '#324358',
    '#632934',
    '#164440',
  ]
  const map = canvasMap(896, 960, (c) => {
    function rect(x, y, w, h, col) {
      c.fillStyle = col
      c.fillRect(x, y, w, h)
    }
    function oval(x, y, rx, ry, col, turn = 0) {
      c.beginPath()
      c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2)
      c.fillStyle = col
      c.fill()
    }
    function word(str, x, y, size, w, col = '#fff4ce') {
      c.font = 'bold ' + size + 'px Georgia,serif'
      c.fillStyle = col
      c.textAlign = 'center'
      c.fillText(str, x, y, w)
    }
    const cream = '#ffefb8',
      gold = '#daa14a',
      brown = '#612c19',
      red = '#bd3425',
      pine = '#1b4237'
    function emblem(i) {
      if (i === 1) {
        oval(0, 0, 32, 16, '#f7bf5e', -0.43)
        for (let j = -1; j <= 1; j++) oval(j * 12, -j * 5 - 3, 3, 9, '#a85c29', -0.16)
      } else if (i === 2) {
        oval(18, -1, 12, 10, cream)
        oval(18, -1, 8, 6, colors[i])
        oval(0, 1, 19, 15, cream)
        rect(-19, -7, 38, 8, cream)
        rect(-25, 17, 50, 3, cream)
        for (let j = -1; j <= 1; j++) oval(j * 9, -18, 2, 7, cream, 0.3)
      } else if (i === 3) {
        oval(0, 9, 27, 10, '#e7a337')
        rect(-27, -7, 54, 16, '#e7a337')
        oval(0, -7, 27, 11, '#ffe598')
        for (let j = -1; j <= 1; j++) oval(j * 11, 5 + 3 * Math.sin(j * 3), 3, 3, brown)
      } else if (i === 4) {
        for (const d of [-1, 1]) {
          c.save()
          c.rotate(d * 0.63)
          rect(-3, -27, 6, 55, cream)
          oval(0, -27, 3, 4, cream)
          rect(-3, -20, 6, 6, red)
          c.restore()
        }
      } else if (i === 5) {
        for (let a = 0; a < 7; a++)
          oval(16 * Math.sin(a * 0.9), 16 * Math.cos(a * 0.9), 6, 13, cream, -a * 0.9)
        oval(0, 0, 9, 9, gold)
      } else if (i === 7 || i === 9) {
        rect(-20, -7, 40, 14, cream)
        rect(-7, -20, 14, 40, cream)
      } else if (i === 8) word('H', 0, 16, 50, 58)
      else if (i === 6) word('✦', 0, 15, 50, 55)
      else {
        rect(-20, -15, 40, 28, cream)
        oval(0, -14, 20, 8, '#ffe09a')
        for (let x = -13; x < 14; x += 13) oval(x, -18, 5, 5, red)
        rect(-20, -3, 40, 6, '#a82d38')
        rect(-25, 13, 50, 4, gold)
      }
    }
    function window(i, side) {
      const g = c.createLinearGradient(0, 0, 0, 88)
      const dim = side === 3
      const stops = dim
        ? ['#102136', '#385366', '#1d2b3d', '#152231']
        : ['#a4431f', '#ffbf58', '#ffdc8e', '#ef7e2a']
      stops.forEach((color, j) => g.addColorStop(j / 3, color))
      rect(0, 0, 168, 88, g)
      if (side < 2) {
        // 把柜台退到厚木门框后方。
        for (let j = 0; j < 10; j++) rect(1 + 17 * j, 0, 1, 82, '#81371a32')
        for (let j = 0; j < 3; j++) {
          const x = 33 + j * 53,
            y = 11 + ((i + side + j) % 3) * 3
          rect(x, 0, 1, y, '#592e27')
          oval(x, y + 4, 6, 4, '#fff9ca')
          oval(x, y, 8, 4, colors[i])
        }
        if (i === 4) {
          // 雪具租赁店墙上的双板和雪杖。
          rect(0, 74, 168, 14, brown)
          rect(0, 59, 168, 3, '#5b483a')
          for (let j = 0; j < 4; j++)
            for (const k of [-1, 1]) {
              c.save()
              c.translate(19 + 42 * j + 5 * k, 77)
              c.rotate((side ? 1 : -1) * (0.1 - j * 0.083))
              const h = 45 + 5 * ((j + side) % 3),
                ink = [red, '#154154', '#db781e', pine][side ? 3 - j : j]
              rect(-4, -h, 8, h, ink)
              oval(0, -h, 4, 5, ink)
              rect(-4, 6 - h, 8, 5, cream)
              rect(-4, -19, 8, 8, '#412826')
              c.restore()
            }
        } else if (i === 8 || i === 6 || i === 2) {
          // 大厅窗后的云杉、沙发和落地灯。
          const x = side ? 138 : 29
          rect(0, 73, 168, 15, brown)
          for (const k of [0, 1]) {
            const e = k ? 163 : 5
            oval(e, 30, 18, 49, i === 2 ? pine : '#8f3428')
            oval(e, 77, 15, 23, '#75291a')
          }
          rect(x - 3, 55, 6, 22, brown)
          for (let j = 0; j < 4; j++) {
            c.beginPath()
            c.moveTo(x, 21 + j * 8)
            c.lineTo(x - 10 - j * 4, 38 + j * 10)
            c.lineTo(x + 10 + j * 4, 38 + j * 10)
            c.fillStyle = pine
            c.fill()
            for (let k = -1; k <= 1; k++)
              oval(x + k * (5 + j * 3), 35 + j * 10 + k * 1.6, 1.7, 1.8, k === 0 ? red : cream)
          }
          const a = side ? 77 : 94
          rect(a - 28, 54, 56, 21, red)
          rect(a - 26, 56, 24, 9, '#ff9e5f')
          rect(a + 2, 56, 24, 9, '#ff9e5f')
          rect(a - 32, 60, 8, 16, brown)
          rect(a + 24, 60, 8, 16, brown)
          for (const u of [a - 37, a + 37]) {
            rect(u - 1, 47, 2, 26, brown)
            rect(u - 6, 39, 12, 10, cream)
          }
          rect(a - 23, 69, 46, 5, '#4e2f29')
        } else if (i === 7) {
          for (let k = 0; k < 4; k++)
            for (let j = 0; j < 3; j++) {
              const x = 5 + k * 41,
                y = 32 + j * 16
              rect(x, y, 34, 14, '#c36b2a')
              rect(x + 4, y + 4, 26, 3, brown)
              rect(x + 9, y + 9, 12, 2, cream)
            }
        } else
          for (let shelf = 0; shelf < 2; shelf++) {
            const y = 58 + 21 * shelf
            rect(0, y, 168, 5, brown)
            rect(0, y, 168, 1, '#ffe099')
            for (let j = 0; j < 7; j++) {
              const x = 13 + j * 24,
                k = (j + side + shelf) % 3
              if (i === 1) {
                oval(x, y - 6, 11, 6, '#ab4d1c')
                oval(x, y - 8, 10, 5, '#f2a233')
                for (let n = -1; n <= 1; n++) oval(x + n * 5, y - 9, 1, 3, cream, 0.45)
              } else if (i === 5) {
                rect(x - 6, y - 7, 12, 7, brown)
                for (let n = -1; n <= 1; n++) {
                  oval(x + n * 4, y - 11, 4, 6, pine, n * 0.48)
                  oval(x + n * 5, y - 15 + k, 4, 3, k ? red : cream)
                }
              } else if (i === 0) {
                rect(x - 8, y - 9, 16, 9, k ? red : brown)
                oval(x, y - 9, 8, 4, cream)
                oval(x, y - 13, 3, 3, red)
              } else if (i === 3) {
                rect(x - 10, y - 10, 20, 10, '#c46419')
                oval(x, y - 10, 10, 4, '#ffda69')
                for (let n = -1; n <= 1; n++) oval(x + n * 6, y - 5 - k, 1.4, 1.3, brown)
              }
            }
          }
        rect(0, 0, 168, 5, brown)
        rect(0, 28, 168, 3, brown)
        for (const n of [0, 55, 110, 165]) rect(n, 0, 3, 88, brown)
        for (const x of [21, 94, 103, 122]) {
          c.save()
          c.translate(x, 0)
          c.transform(1, 0, -0.35, 1, 0, 0)
          rect(0, 0, x === 94 ? 5 : 10, 88, '#ffefc427')
          c.restore()
        }
      } else {
        rect(0, 0, 168, 7, brown)
        for (const k of [0, 1]) {
          const end = k ? 168 : 0
          oval(end, 20, 38, 34, dim ? '#1a2a40' : '#da692c')
          oval(end, 73, 28, 34, dim ? '#273548' : '#ea8b41')
        }
        rect(78, 0, 11, 88, '#592f24')
        rect(0, 28, 168, 5, '#592f24')
        rect(0, 84, 168, 4, brown)
        if (!dim) {
          rect(39, 72, 18, 13, brown)
          rect(47, 66, 2, 9, pine)
          oval(48, 66, 12, 5, pine)
        }
      }
    }
    for (const [i, title] of [...names, station].entries()) {
      c.save()
      c.translate(0, i * 96)
      rect(0, 0, 896, 96, colors[i])
      c.strokeStyle = gold
      c.lineWidth = 2
      c.strokeRect(9, 12, 348, 72)
      c.strokeRect(14, 17, 338, 62)
      word(title, 183, 60, 36, 311)
      c.save()
      c.translate(414, 48)
      oval(0, 0, 41, 41, gold)
      oval(0, 0, 38, 38, colors[i])
      emblem(i)
      c.restore()
      for (let j = 0; j < 2; j++) {
        c.save()
        c.translate(464 + 174 * j, 4)
        window(i, j)
        c.restore()
      }
      // 图集最后一行留给窗帘变体和熄灯窗格。
      c.save()
      c.translate(814, 4)
      c.scale(0.46, 1)
      window(i, i % 3 === 1 ? 3 : 2)
      c.restore()
      c.restore()
    }
  })
  const paint = new T.MeshBasicMaterial({ map })
  function panel(g, x, y, z, w, h, index = 0, part = 0, yaw = 0) {
    const [left, top, width, height] = [
      [6, 9, 354, 78],
      [371, 5, 86, 86],
      [465, 5, 166, 86],
      [639, 5, 166, 86],
      [815, 5, 75, 86],
    ][part]
    const geo = new T.PlaneGeometry(w, h),
      uv = geo.attributes.uv
    for (let j = 0; j < 4; j++)
      uv.setXY(j, (left + width * uv.getX(j)) / 896, 1 - (index * 96 + top + height * (1 - uv.getY(j))) / 960)
    const face = new T.Mesh(geo, paint)
    face.position.set(x, y, z)
    face.rotation.y = yaw
    g.add(face)
  }
  function sign(g, txt, y, z, w) {
    box(g, 0, y, z, w, w * 0.215, 0.14, 'darkwood')
    panel(g, 0, y, z + 0.074, w * 0.99, w * 0.207, txt === station ? 9 : names.indexOf(txt))
  }
  function display(g, id, w, d, accent, porch) {
    const i = names.indexOf(id)
    const glass = (x, side) => {
      const width = (w - 1.16) * (i === 7 ? 0.65 : i === 8 ? 0.86 : 1)
      box(g, x, 1.5, d + 0.19, width + 0.2, 1.92, 0.37, 'darkwood')
      panel(g, x, 1.5, d + 0.38, width, 1.73, i, side < 0 ? 2 : 3)
      box(g, x, 0.55, d + 0.27, width + 0.27, 0.2, 0.57, 'wood')
      if (i === 0 || i === 2 || i === 5) {
        const awning = i === 2 ? 1.42 : 0.95
        for (const row of [0, 1])
          box(g, x, 2.45 + 0.2 * row, d + 0.41, width + 0.36, 0.145, awning, row ? 'snow' : accent, 0.28)
        const n = i === 2 ? 7 : 11
        for (let j = 0; j < n; j++) {
          const u = ((j - (n - 1) / 2) * (width + 0.36)) / n
          box(
            g,
            x + u,
            2.32,
            d + 0.39 + awning / 2,
            (width + 0.36) / n,
            0.24,
            0.06,
            j % 2 === 0 ? accent : 'plaster'
          )
          box(g, x + u, 2.17, d + 0.39 + awning / 2, 0.075, 0.061, 0.077, 'glow')
        }
      } else {
        box(g, x, 2.47, d + 0.23, width + 0.34, 0.13, 0.48, porch ? 'wood' : accent)
        for (const s of [-1, 1])
          box(g, x + s * (width / 2 + 0.09), 1.54, d + 0.244, 0.163, 1.88, 0.45, i === 7 ? 'slate' : 'wood')
        if (i === 3 || i === 7)
          for (const s of [-1, 1]) box(g, x + s * (width / 2 + 0.34), 1.51, d + 0.12, 0.32, 1.71, 0.1, accent)
        if (i === 1 || i === 3) {
          box(g, x, 2.56, d + 0.32, width + 0.45, 0.13, 0.65, 'snow')
          for (let j = -3; j <= 3; j++)
            ball(g, x + j * width * 0.142, 2.41 + 0.014 * j * j, d + 0.5, 0.05, 'glow')
        }
      }
      halo(g, x, 1.55, d + 0.55, 3.2, 0.37)
    }
    for (const side of [-1, 1]) glass(side * (w * 0.5 + 0.26), side)
    // 侧向悬挂的店招在沿街行走时也能读到。
    const a = w - 0.26,
      b = d + (porch ? 1.25 : 0)
    box(g, a, 3.55, b + 0.82, 0.085, 0.095, 1.66, 'slate')
    box(g, a, 3.33, b + 0.45, 0.08, 0.083, 0.95, 'slate', -0.5)
    for (const k of [-1, 1]) box(g, a, 3.33, b + 1.1 + k * 0.28, 0.056, 0.49, 0.065, 'brass')
    box(g, a, 2.84, b + 1.1, 0.112, 0.87, 0.87, 'darkwood')
    for (const k of [-1, 1]) panel(g, a + 0.059 * k, 2.84, b + 1.1, 0.84, 0.84, i, 1, (k * Math.PI) / 2)
    const offset = porch ? 1.88 : 1.25
    sign(g, id, 3.36, d + offset, id === 'HÔTEL' || id === 'POSTE' ? 3.25 : 4.41)
    for (let k = -1; k <= 1; k += 2) box(g, k, 3.33, d + offset / 2, 0.08, 0.085, offset, 'brass')
  }
  return { sign, display, panel }
}
