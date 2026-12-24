/** @file 绘制地图上的雪松、雪人和灯笼，采用统一的地面基线与光照方向。 */

const ink = '#1b384b',
  gold = '#ffd879',
  ivory = '#ffffda',
  red = '#ce3d35'
const snow = ['#f9fdff', '#fffaed', '#e4f3ff'],
  blue = ['#8ebad6', '#a69fbb', '#799ac1']
const fir = ['#175752', '#225653', '#123c47'],
  tips = ['#338272', '#477d6a', '#2d6e68']
const scarves = ['#ca2930', '#167258', '#b7382f', '#204470', '#e86d26', '#8e4d97']
function icon(c, x, y, h) {
  c.save()
  c.translate(x, y)
  c.scale(h / 100, h / 100)
  c.lineJoin = c.lineCap = 'round'
}
function finish(c, fill, edge, w) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.lineWidth = w
    c.strokeStyle = edge
    c.stroke()
  }
}
function line(c, color, w, ...xy) {
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  finish(c, null, color, w)
}
function oval(c, x, y, w, h, color, edge, d) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  finish(c, color, edge, d)
}
function halo(c, x, y, r) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, '#fff4ad')
  g.addColorStop(0.34, '#ffc24db3')
  g.addColorStop(1, '#ff9e2600')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function star(c, x, y, r) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const t = (i * Math.PI) / 5,
      s = i % 2 ? r * 0.5 : r
    c.lineTo(x + s * Math.sin(t), y - s * Math.cos(t))
  }
  c.closePath()
  finish(c, gold, '#a5601a', r * 0.2)
  oval(c, x - 1, y - 1, r * 0.31, r * 0.31, ivory)
}

/**
 * 以树根为基点绘制覆雪松树，节日版本增加灯饰。
 *
 * @param {CanvasRenderingContext2D} c 地图画布的二维绘制上下文。
 * @param {number} x 图标底部中心的横坐标。
 * @param {number} y 图标底部中心的纵坐标。
 * @param {number} h 图标高度，单位为地图逻辑像素。
 * @param {number} t 小镇索引，0 至 2。
 * @param {number} [variant=0] 树冠轮廓变化编号。
 * @param {boolean} [festive=false] 是否绘制节日灯饰。
 * @returns {void} 将图标绘制到当前画布。
 */
export function pine(c, x, y, h, t, variant = 0, festive = false) {
  const n = Math.abs(variant | 0)
  icon(c, x, y, h)
  oval(c, 13, -2, 28, 5, '#183a623b')
  if (festive) c.scale(1, 0.86)
  line(c, ink, 9, 0, -26, 0, -2)
  line(c, '#99593c', 3.5, -1.5, -24, -1.5, -2)
  const breadth = festive ? 1.12 : 0.88 + (n % 5) * 0.045
  const bend = festive ? 0 : ((n % 3) - 1) * 2.2
  // 让上层枝梢盖住下一层枝条的根部。
  for (let i = 0; i < 4; i++) {
    const a = [-61, -75, -88, -99][i],
      b = -15 - i * 19
    const r = (31 - i * 6.3) * breadth
    const lean = bend * i * 0.6
    c.beginPath()
    c.moveTo(lean, a)
    c.quadraticCurveTo(-r * 0.54, b - 9, -r, b - 2)
    c.quadraticCurveTo(-r - 1, b + 2, -r * 0.54, b)
    c.quadraticCurveTo(-r * 0.45, b + 4, 1, b + 5)
    c.quadraticCurveTo(r * 0.61, b + 4, r * 0.67, b + 1)
    c.quadraticCurveTo(r + 3, b + 4, r, b - 2)
    c.quadraticCurveTo(r * 0.47, b - 11, lean, a)
    finish(c, fir[t], ink, 2.6)
    c.beginPath()
    c.moveTo(lean, a + 2)
    c.lineTo(-r * 0.24, b - 2)
    c.lineTo(-r * 0.6, b - 5)
    c.lineTo(-r * 0.87, b - 2)
    finish(c, tips[t])
    // 用两种雪色区分厚度，枝梢下缘露出绿色。
    const s = b - 8 - ((n + i * 2) % 4)
    c.beginPath()
    c.moveTo(lean, a)
    c.quadraticCurveTo(lean - r * 0.28, s - 8, -r * 0.92, s + 1)
    c.quadraticCurveTo(-r * 0.98, s + 9, -r * 0.39, s + 3)
    c.quadraticCurveTo(-r * 0.13, s + 12, r * 0.32, s + 4)
    c.quadraticCurveTo(r * 0.89, s + 9, r * 0.92, s + 2)
    c.quadraticCurveTo(r * 0.5, s - 4, lean, a)
    finish(c, blue[t])
    c.beginPath()
    c.moveTo(lean, a)
    c.quadraticCurveTo(lean - r * 0.3, s - 7, -r * 0.93, s + 1)
    c.quadraticCurveTo(-r * 0.98, s + 6, -r * 0.38, s)
    c.quadraticCurveTo(-r * 0.19, s + 9, r * 0.16, s + 1)
    c.quadraticCurveTo(r * 0.51, s + 5, r * 0.74, s + 1)
    c.quadraticCurveTo(r * 0.17, s - 5, lean, a)
    finish(c, snow[t])
  }
  if (festive) {
    for (let i = 0; i < 3; i++) {
      const r = 26 - i * 6,
        y = -23 - i * 20
      c.beginPath()
      c.moveTo(-r, y)
      c.quadraticCurveTo(0, y + 14, r, y)
      finish(c, null, gold, 2.3)
      for (let j = -2; j <= 2; j++) {
        const x = r * j * 0.46,
          z = y + 7 * (1 - (x / r) ** 2)
        if ((j + i) % 2) {
          halo(c, x, z, 10)
          oval(c, x, z, 2.9, 2.9, ivory)
        } else {
          oval(c, x, z, 3.8, 3.8, red, '#9c2634', 1)
          oval(c, x - 1, z - 1.4, 1.2, 1.2, snow[t])
        }
      }
    }
    halo(c, 0, -104, 22)
    star(c, 0, -104, 12)
  }
  c.restore()
}

/**
 * 以脚下位置为基点绘制雪人向导。
 *
 * @param {CanvasRenderingContext2D} c 地图画布的二维绘制上下文。
 * @param {number} x 图标底部中心的横坐标。
 * @param {number} y 图标底部中心的纵坐标。
 * @param {number} h 图标高度，单位为地图逻辑像素。
 * @param {number} t 小镇索引，0 至 2。
 * @param {number} [variant=0] 向导造型编号。
 * @returns {void} 将图标绘制到当前画布。
 */
export function snowman(c, x, y, h, t, variant = 0) {
  const n = Math.abs(variant | 0) % 6,
    color = scarves[n]
  icon(c, x, y, h)
  oval(c, 10, -2, 34, 6, '#19365745')
  line(c, '#603732', 4, -17, -27, -38, -43, -39, -53)
  line(c, '#603732', 4, -35, -41, -44, -43)
  line(c, '#603732', 4, 17, -27, 34, -38, 40, -47)
  line(c, '#603732', 4, 34, -38, 43, -39)
  oval(c, 0, -24, 27, 24, blue[t], ink, 3.4)
  oval(c, -4, -27, 22, 21, snow[t])
  oval(c, 0, -58, 21, 19, blue[t], ink, 3.4)
  oval(c, -3, -60, 18, 16, snow[t])
  for (const x of [-8, 8]) {
    oval(c, x, -60, 2.9, 3.4, ink)
    oval(c, 1.65 * x, -54, 3.4, 2, '#ffbea3')
  }
  line(c, ink, 1.8, -5, -49, -1.5, -47, 4, -48)
  c.beginPath()
  c.moveTo(-1, -58)
  c.lineTo(-16, -53)
  c.lineTo(-1, -52)
  finish(c, '#f07b29', '#ae4c29', 1.3)
  for (const y of [-27, -15]) oval(c, 0, y, 3, 3, ink)
  line(c, color, 9, 10, -39, 17, -31, 25, -33)
  line(c, gold, 2, 18, -35, 20, -28)
  line(c, color, 10, -18, -43, -7, -40, 11, -40, 18, -44)
  line(c, '#ffffff95', 1.9, -15, -45, -7, -43, 4, -43)
  if (n === 2) {
    oval(c, -11, -87, 11, 9, snow[t], ink, 2.5)
    oval(c, 11, -87, 11, 9, snow[t], ink, 2.5)
    oval(c, 0, -92, 11, 9, snow[t], ink, 2.5)
    c.fillStyle = snow[t]
    c.fillRect(-15, -91, 30, 18)
    line(c, ink, 2.5, -15, -83, -15, -72, 15, -72, 15, -83)
  } else if (n === 1 || n === 3) {
    c.fillStyle = ink
    c.fillRect(-17, -97, 34, 25)
    line(c, ink, 7, -23, -72, 23, -72)
    line(c, n === 1 ? red : gold, 6, -15, -79, 15, -79)
    line(c, snow[t], 3, -16, -98, 14, -98)
  } else {
    c.beginPath()
    c.moveTo(-17, -73)
    c.bezierCurveTo(-16, -100, 25, -98, 20, -69)
    finish(c, color, ink, 2.8)
    oval(c, 6, -94, 6, 6, snow[t], ink, 2.2)
    line(c, ink, 10, -20, -73, 17, -69)
    line(c, color, 6, -20, -73, 17, -69)
    line(c, ivory, 2.1, -14, -82, 17, -79)
  }
  c.restore()
}

/**
 * 在指定地面位置绘制带光晕的灯笼。
 *
 * @param {CanvasRenderingContext2D} c 地图画布的二维绘制上下文。
 * @param {number} x 图标底部中心的横坐标。
 * @param {number} y 图标底部中心的纵坐标。
 * @param {number} h 图标高度，单位为地图逻辑像素。
 * @returns {void} 将图标绘制到当前画布。
 */
export function lantern(c, x, y, h) {
  icon(c, x, y, h)
  oval(c, 6, -1, 16, 4, '#26476555')
  line(c, ink, 6, 0, -65, 0, -3)
  line(c, ink, 13, 0, -13, 0, -4)
  line(c, ink, 6, -9, -4, 9, -4)
  line(c, red, 8, -1, -45, 1, -40)
  line(c, ink, 6, -10, -59, 10, -59)
  c.beginPath()
  c.moveTo(-10, -61)
  c.lineTo(-14, -83)
  c.lineTo(14, -83)
  c.lineTo(10, -61)
  c.closePath()
  finish(c, gold, ink, 4.5)
  halo(c, 0, -72, 46)
  oval(c, 0, -71, 8, 10, ivory)
  line(c, '#ad6429', 2, 0, -82, 0, -60)
  c.beginPath()
  c.moveTo(-18, -82)
  c.lineTo(0, -97)
  c.lineTo(18, -82)
  c.closePath()
  finish(c, ink, ink, 3)
  line(c, '#f5fcff', 5, -18, -86, -1, -98, 15, -86)
  c.restore()
}
