/** @file 3D 小屋的墙面、地面和天花板贴图，与平面内景共用主题配色。 */

import { drawWall, brushes, valley } from './lumi-wall.js'
import { planFor } from './room-plan.js'

// 山谷插画、地毯与顶棚纹样保留原稿坐标，墙板按真实宽度接长。
const W = 760,
  H = 305,
  D = 640

/**
 * 绘制一间小屋的室内和远景贴图。后墙直接取平面内景中地面以上的部分，窗景和墙饰与编辑器里一致。
 * @param {number} theme 配色主题编号 0 至 5。
 * @param {number} building 楼栋编号 0 至 5。
 * @returns {{back:string,side:string,front:string,ceiling:string,floor:string,sky:string}} 完整的 SVG 文档，宽高以厘米为单位。
 */
export function drawShell(theme, building) {
  const { defs, tools } = brushes(theme)
  const plan = planFor(building)
  const w = Math.round(plan.width * 100),
    d = Math.round(plan.depth * 100),
    peak = Math.round(plan.ridge * 100),
    margin = (w - W) / 2
  const sheet = (w, h, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
  const { b, g, linear } = tools
  // 四周略微压暗，墙角和墙脚看起来才是相接的。
  const shade =
    '<defs>' +
    linear('dim', ['#240f2230', '#220f1c00', '#220f1c00', '#220f1c00', '#240f2230'], 'x2="1" y2="0"') +
    linear('low', ['#240f2242', '#220f1c00', '#220f1c00', '#220f1c00', '#240f2238']) +
    '</defs>'
  const finish = (w, h, art) =>
    sheet(w, h, defs + shade + art + b(0, 0, w, h, g('dim')) + b(0, 0, w, h, g('low')))
  // 山墙用同色木板补齐，原来的 760 厘米宽窗景保持比例，避免将月亮拉成椭圆。
  const end = (center, back) => {
    const { at, e, l, many } = tools
    const band = back ? margin / 2 : w * 0.27
    const panel =
      face(tools, building, w) +
      center +
      [band, w - band]
        .map(
          (x) => b(x - 11, 0, 22, H, g('frame')) + e(x, 93, 129, g('aura'), 181) + e(x, 99, 70, g('glow'), 86)
        )
        .join('')
    const peakArt = !peak
      ? ''
      : b(0, 0, w, peak, g('oak')) +
        many(Math.ceil(w / 26), (i) => l('M' + i * 26 + ' 0V' + peak, '#3d1b2a6b', 2)) +
        l('M0 ' + peak + 'L' + w / 2 + ' 0 ' + w + ' ' + peak + 'M' + w / 2 + ' 0V' + peak, '#502122', 21) +
        l('M0 ' + peak + 'L' + w / 2 + ' 0 ' + w + ' ' + peak + 'M' + w / 2 + ' 0V' + peak, '#ae6237', 9) +
        b(0, peak - 16, w, 16, g('rail')) +
        many(2, (i) => e(w * (i ? 0.64 : 0.36), peak - 10, 152, g('aura'), peak * 0.74))
    return finish(w, H + peak, peakArt + at(0, peak, panel))
  }
  const side = face(tools, building, d) + tools.at((d - D) / 2, 0, outlook(tools, building))
  // 侧窗旁的暖色窗帘、绑穗和柔光，保留拱窗和全景窗不同的开口。
  const curtains = drapes(tools, building, d)
  return {
    // 镜头退到墙外时能看到窗外同一片山谷，不另下载全景图。
    sky: sheet(W, H, defs + valley(tools, 1)),
    back: end(tools.at(margin, 0, drawWall(theme, building)), true),
    side: finish(d, H, side + curtains),
    front: end(tools.at(margin, 0, door(tools)), false),
    ceiling: finish(W, D, ceiling(tools, building)),
    floor: finish(W, D, floor(tools, building)),
  }
}

// 侧墙和门墙的底面，材质跟随楼栋，颜色跟随主题。
function face(tools, building, w) {
  const { b, co, cream, diamond, g, l, many, milk, p, rug, timber, weft } = tools
  const skirt = b(0, 283, w, 22, g('rail')) + l('M0 284H' + w, '#ffd6987a', 2)
  const beam = b(0, 0, w, 17, g('rail')) + l('M0 17H' + w, co, 2)
  if (building === 1)
    return (
      b(0, 0, w, H, cream) +
      many(Math.ceil(w / 38), (i) =>
        many(5, (j) => diamond(19 + i * 38, 32 + j * 34 - (i % 2) * 17, 3.4, 6, '#c9842f55'))
      ) +
      b(0, 176, w, 129, g('oak')) +
      many(Math.floor(w / 76), (i) =>
        l('M' + (w / 2 - Math.floor(w / 76) * 38 + i * 76 + 9) + ' 197h58v72h-58Z', '#dba04f', 2)
      ) +
      b(0, 172, w, 9, g('rail')) +
      beam +
      skirt
    )
  if (building === 2) {
    const { at, e, ref } = tools
    // 拱窗两侧悬挂铜边雪花章，下方的胡桃木护墙板按整块等分，转角不留半块。
    const panels = Math.round(w / 72)
    const step = w / panels
    const plaque =
      l('M-22 -23L0 -67L22 -23', '#6a3529', 4) +
      l('M-22 -23L0 -67L22 -23', '#eeb46b', 1.6) +
      e(0, -67, 4, g('gold')) +
      e(0, 4, 37, '#25142255') +
      e(0, 0, 36, co) +
      e(0, 0, 34, g('copper')) +
      e(0, 0, 28, '#782739') +
      e(0, 0, 25, '#592431') +
      ref('ice', 0, 0, 1.8) +
      diamond(0, 0, 4, 6, g('gold'))
    return (
      b(0, 0, w, H, '#5c6d83') +
      many(6, (j) =>
        many(Math.ceil(w / 62) + 1, (i) =>
          b(
            i * 62 - (j % 2) * 31 + 1.5,
            j * 33 + 1.5,
            59,
            30,
            ['#6b7c91', '#7d8c9b', '#61738a', '#74869a', '#586a84'][(i * 7 + j * 3) % 5],
            4
          )
        )
      ) +
      beam +
      at(w * 0.16, 101, plaque) +
      at(w * 0.84, 101, plaque) +
      b(0, 178, w, 127, '#613022') +
      many(panels, (i) =>
        at(
          i * step,
          193,
          b(4, 0, step - 8, 86, '#b16a3e', 3) +
            b(6, 2, step - 12, 81, co, 2) +
            b(9, 6, step - 18, 74, '#854329', 2) +
            diamond(step / 2, 43, 12, 24, '#572622') +
            diamond(step / 2, 43, 9, 20, g('copper')) +
            diamond(step / 2, 43, 4, 10, '#792b2b')
        )
      ) +
      b(0, 177, w, 13, g('rail')) +
      l('M0 182H' + w, '#edb76d', 2) +
      skirt
    )
  }
  if (building === 3)
    return (
      b(0, 0, w, H, g('oak')) +
      many(Math.ceil(w / 40), (i) => l('M' + i * 40 + ' 0V240', '#0e2f2f66', 2)) +
      b(0, 238, w, 67, timber[0]) +
      many(
        Math.ceil(w / 38),
        (i) => diamond(19 + i * 38, 272, 15, 21, timber[2]) + diamond(19 + i * 38, 272, 4, 5, '#cca660')
      ) +
      l('M0 238H' + w, '#cca660', 4) +
      l('M0 302H' + w, '#143938', 6)
    )
  if (building === 4)
    return (
      b(0, 0, w, H, timber[1]) +
      many(Math.ceil(w / 26), (i) => b(i * 26, 0, 24, H, i % 3 ? timber[3] + '66' : timber[2] + '4d')) +
      many(Math.ceil(w / 26), (i) => l('M' + i * 26 + ' 0V305', '#1c14266b', 2)) +
      beam +
      skirt
    )
  if (building === 5)
    return (
      b(0, 0, w, H, cream) +
      many(Math.ceil(w / 40), (i) => b(i * 40, 0, 20, 196, rug + '26')) +
      b(0, 190, w, 48, milk) +
      many(Math.ceil(w / 24), (i) =>
        many(2, (j) => diamond(12 + i * 24, 202 + j * 24, 6.5, 7, j + (i % 2) === 1 ? rug : '#c98a4a'))
      ) +
      b(0, 184, w, 8, g('rail')) +
      b(0, 236, w, 69, g('oak')) +
      many(Math.ceil(w / 74), (i) => l('M' + (i * 74 + 6) + ' 247h62v43h-62Z', '#f1b76e', 1.6)) +
      many(Math.ceil(w / 40), (i) =>
        p('M' + i * 40 + ' 0h40q0 24 -20 24t-20 -24Z', i % 2 ? rug : milk, 1.5, weft)
      ) +
      l('M0 303H' + w, co, 4)
    )
  return (
    b(0, 0, w, H, g('oak')) +
    many(
      12,
      (i) =>
        l('M0 ' + (17 + i * 25) + 'H' + w, '#4e212683', 2) + l('M0 ' + (19 + i * 25) + 'H' + w, '#ffd69840')
    ) +
    many(
      5,
      (i) =>
        b((i * (w - 20)) / 4, 0, 20, H, g('frame')) +
        l('M' + ((i * (w - 20)) / 4 + 20) + ' 0V305', '#3b1a1f88', 3)
    ) +
    beam +
    skirt
  )
}

function drapes(tools, building, d) {
  const { at, b, e, g, grp, l, many, p } = tools
  const wide = building === 3 || building === 4
  const cloth = building === 3 ? '#216354' : building === 1 ? '#265544' : '#942e32'
  const h = wide ? 228 : 186
  const edge = wide ? 225 : 105
  const panel =
    p('M-23 29H21Q2 114 0 132Q6 154 13 ' + h + 'H-24Q-15 157 -13 132Z', cloth, 1.7, '#54242c') +
    many(4, (i) =>
      l(
        'M' +
          (i * 11 - 18) +
          ' 31Q' +
          (i * 4 - 14) +
          ' 100 ' +
          (i * 3 - 11) +
          ' 132L' +
          (i * 9 - 19) +
          ' ' +
          (h - 3),
        i % 2 ? '#ffda8b3d' : '#240c2350',
        4
      )
    ) +
    b(-15, 126, 19, 8, g('gold'), 3) +
    l('M0 132Q6 146 -1 152', '#eaaf54', 2) +
    p('M-1 148l-4 11h8Z', '#efb258')
  const x = d / 2
  return (
    at(x - edge, 0, panel) +
    grp('translate(' + (x + edge) + ' 0) scale(-1 1)', panel) +
    b(x - edge - 28, 23, 2 * edge + 56, 6, g('rail'), 3) +
    e(x, 28, edge + 90, g('aura'), 68) +
    e(x, 242, edge + 65, g('aura'), 115)
  )
}

// 两面侧墙各开一扇窗，看到的山谷与后墙窗景一致。
function outlook(tools, building) {
  const { at, b, co, e, g, grp, l, milk, p } = tools
  const [x, y, w, h] = building === 4 || building === 3 ? [95, 48, 450, 178] : [215, 58, 210, 112]
  const arched = building === 1 || building === 2
  const shape = arched
    ? `M${x} ${y + h}V${y + 26}Q${x + w / 2} ${y - 46} ${x + w} ${y + 26}V${y + h}Z`
    : `M${x} ${y}h${w}v${h}h${-w}Z`
  const wide = w > 300,
    k = wide ? 0.72 : 0.6
  const iron = building === 3 ? '#1f5a4c' : building === 4 ? '#182635' : '#8f4a2b'
  const bars = (wide ? [1, 2, 3] : [1]).map(
    (i) => `M${x + (w * i) / (wide ? 4 : 2)} ${y - (arched ? 20 : 0)}V${y + h}`
  )
  return (
    '<defs><clipPath id="luwview">' +
    p(shape, co) +
    '</clipPath></defs><g clip-path="url(#luwview)">' +
    at(x - (wide ? 30 : 118), y - (wide ? 6 : 34), valley(tools, 1), k) +
    grp(`translate(${x + w * 0.2} ${y})`, p('M40 -40H78L10 220H-34Z', '#f7ffff16')) +
    '</g>' +
    l(shape, '#2b161b66', 15) +
    l(shape, iron, 10) +
    l(shape, '#ffe0a45c', 2) +
    l(bars.join('') + `M${x} ${y + h * 0.5}h${w}`, iron, 5) +
    b(x - 12, y + h - 1, w + 24, 11, g('rail'), 3) +
    e(x + w / 2, y + h + 1, w * 0.46, '#fff7e9', 4) +
    b(x + 18, y + h - 3, w - 36, 5, milk, 2)
  )
}

// 门墙正中是进屋的木门，挂一只小花环。
function door(tools) {
  const { at, b, brass, co, e, g, honey, l, many, milk, p, rug, weft } = tools
  const x = W / 2 - 62
  return (
    b(x - 15, 48, 154, 257, co, 7) +
    b(x - 11, 52, 146, 253, g('frame'), 6) +
    b(x, 63, 124, 242, weft, 3) +
    b(x + 5, 68, 114, 235, rug, 3) +
    many(3, (i) => l('M' + (x + 33.5 + i * 28.5) + ' 68V303', '#2411183d', 2)) +
    b(x + 27, 84, 70, 62, co, 4) +
    b(x + 31, 88, 62, 54, '#2f4d75') +
    p(`M${x + 31} 142V126Q${x + 55} 108 ${x + 74} 122T${x + 93} 120V142Z`, '#e7f0f4') +
    many(9, (i) => e(x + 37 + ((i * 23) % 52), 93 + ((i * 17) % 34), 1.5, milk)) +
    l(`M${x + 62} 88V142M${x + 31} 115H${x + 93}`, '#8f4a2b', 4) +
    at(
      x + 62,
      182,
      l('M0 -19A19 19 0 1 1 -0.1 -19', '#1d4b3a', 10) +
        l('M0 -19A19 19 0 1 1 -0.1 -19', '#4f8a5b', 4) +
        many(7, (i) => e(19 * Math.sin(i * 0.9), -19 * Math.cos(i * 0.9), 2.6, i % 2 ? honey : '#d4453f')) +
        p('M0 17L-12 10V25ZM0 17L12 10V25Z', '#d4453f', 1.5, weft)
    ) +
    e(x + 108, 206, 6, brass) +
    e(x + 106.5, 204.5, 2, milk) +
    b(x + 8, 276, 108, 22, g('gold'), 2)
  )
}

function ceiling(tools, building) {
  const { b, co, g, l, many, timber } = tools
  const base =
    building === 3
      ? b(0, 0, W, D, g('sky')) +
        many(90, (i) => tools.e((i * 167) % W, (i * 97) % D, 0.8 + (i % 4) * 0.4, '#fff8df')) +
        many(7, (i) => l('M' + i * 127 + ' 0V640', '#143938', 9) + l('M' + i * 127 + ' 0V640', '#3f8a6b', 4))
      : b(0, 0, W, D, timber[1]) + many(26, (i) => l('M' + i * 30 + ' 0V640', '#2412186b', 2))
  return (
    base +
    many(
      5,
      (i) =>
        b(0, i * 148 + 10, W, 28, co) + b(0, i * 148 + 10, W, 24, building === 3 ? '#1f5a4c' : g('frame'))
    )
  )
}

// 地面按俯视图绘制，y 从后墙向房门递增。
function floor(tools, building) {
  const { at, b, diamond, e, g, grp, l, many, mirror, p, ref, timber } = tools
  const { brass, cream, rug, weft } =
    building === 2 ? { brass: '#edb75d', cream: '#ffe8b7', rug: '#a7343d', weft: '#641e30' } : tools
  const checker = building === 1 || building === 5,
    slabs = building === 2 || building === 3
  const [rows, step] = checker ? [8, 80] : slabs ? [8, 95] : [16, 190]
  const deep = D / rows
  const base = checker ? '#f3d9ae' : building === 2 ? '#847c79' : timber[building === 3 ? 2 : 1]
  const edge = building === 2 ? '#483b40' : checker ? '#8a5a3c' : timber[0]
  const pattern = many(
    rows,
    (j) =>
      many(Math.ceil(W / step) + 1, (i) => {
        const x = i * step - (checker ? 10 : ((j * 0.37) % 1) * step)
        const fill = checker
          ? (i + j) % 2
            ? '#ad6c43'
            : base
          : ['#fff0c90d', '#2b101a14', '#ffe3a817', '#2b101a08'][(i * 5 + j * 3) % 4]
        return b(x, j * deep, step, deep, fill)
      }) +
      (checker
        ? ''
        : many(Math.ceil(W / step) + 1, (i) =>
            l(`M${i * step - ((j * 0.37) % 1) * step} ${j * deep}v${deep}`, edge + '99', 2)
          ))
  )
  const joints = many(rows, (j) => l(`M0 ${j * deep}H${W}`, edge + (checker ? '40' : 'b0'), 2))
  // 后窗透进来的一小片天光。
  const glow = p('M150 0H350L300 190H70ZM410 0H610L690 190H460Z', '#d8efff1f')
  const carpet =
    building === 3
      ? e(380, 330, 212, '#143938') +
        e(380, 330, 206, '#cca660') +
        e(380, 330, 198, rug) +
        e(380, 330, 150, weft) +
        many(24, (i) =>
          grp(`rotate(${i * 15} 380 330)`, diamond(380, 156, 8, 11, i % 2 ? '#cca660' : cream))
        ) +
        many(12, (i) =>
          grp(`rotate(${i * 30} 380 330)`, p('M380 330L368 262L380 206L392 262Z', i % 2 ? rug : '#cca660'))
        )
      : b(136, 176, 488, 308, '#2b121b40', 8) +
        b(140, 174, 480, 304, weft, 8) +
        b(150, 184, 460, 284, brass, 5) +
        b(155, 189, 450, 274, rug, 4) +
        b(190, 224, 380, 204, weft + 'b8', 4) +
        many(12, (i) => diamond(183 + i * 36, 206, 9, 7, cream) + diamond(183 + i * 36, 446, 9, 7, cream)) +
        mirror(many(5, (i) => diamond(172, 250 + i * 38, 7, 9, cream))) +
        many(building === 0 || building === 5 ? 3 : 1, (i, all) =>
          at(building === 0 || building === 5 ? 270 + i * 110 : 380, 326, ref('ice', 0, 0, 3.6))
        )
  // 深浅木丝、地毯流苏和窗边反光烘进同一张地面图，无须逐帧绘制。
  const grain =
    checker || slabs
      ? ''
      : many(135, (i) => {
          const x = ((i * 137) % W) - 45,
            y = (i * 73) % D
          return l('M' + x + ' ' + y + 'q24 -2 47 0t52 0', i % 3 ? '#ffcb7114' : '#36152126', 1)
        })
  const fringe =
    building === 3
      ? ''
      : many(58, (i) =>
          l('M' + (144 + 8 * i) + ' 174v-7M' + (144 + 8 * i) + ' 478v7', i % 2 ? brass : cream, 2.5)
        )
  const pools =
    [12, W - 12].map((x) => e(x, 323, 166, g('aura'), 197)).join('') +
    [82, W - 82].map((x) => e(x, 23, 112, g('aura'), 175)).join('') +
    e(380, 366, 320, g('plaster'), 235)
  return (
    b(0, 0, W, D, base) +
    pattern +
    grain +
    joints +
    glow +
    fringe +
    carpet +
    grp('translate(0 0)', pools, 0.48)
  )
}
