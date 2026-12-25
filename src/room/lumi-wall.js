/** @file 小屋建筑内景与窗外山谷的 SVG 绘制。 */

/**
 * 楼栋决定屋顶和窗景，主题决定墙面配色。与家具层独立，便于访客复现同一内景。
 * @param {number} theme 配色主题编号 0 至 5。
 * @param {number} [building=0] 楼栋编号 0 至 5。
 * @returns {string} 适配 760 × 442 画布的 SVG 片段，渐变 ID 按楼栋和主题区分。
 */
export function drawWall(theme, building = 0) {
  const { defs, tools } = brushes(theme)
  const { b, g } = tools
  const scene = [observatory, grandHotel, springs, glasshouse, lookout, bakehouse][building]
  return (defs + scene(tools) + b(0, 0, 760, 442, g('corner'))).replaceAll('luw', 'luw' + building + theme)
}

/**
 * 准备一套主题的配色、渐变和绘图函数，供平面内景和 3D 房间的贴图共用。
 * @param {number} theme 配色主题编号 0 至 5。
 * @returns {{defs:string,tools:Object}} 需要放在图形之前的定义，以及绘图函数与颜色。
 */
export function brushes(theme) {
  const [sky, timber, rug, weft, light, cream] = [
    [
      ['#182344', '#31577a', '#ce9e99', '#ffdfae'],
      ['#482424', '#944629', '#be7344', '#633327'],
      '#b34b34',
      '#66252e',
      '#eea86b',
      '#ffe6ae',
    ],
    [
      ['#112940', '#215665', '#82b9ae', '#ffe8b5'],
      ['#142e32', '#255244', '#497c5a', '#244334'],
      '#2d6959',
      '#133c39',
      '#d7cc89',
      '#ffecbc',
    ],
    [
      ['#111e47', '#32578a', '#83b3d3', '#d9eefc'],
      ['#182037', '#304867', '#587893', '#2c3656'],
      '#366394',
      '#213759',
      '#afdaff',
      '#effaff',
    ],
    [
      ['#1f1838', '#403469', '#98649a', '#eda796'],
      ['#201b37', '#4a3153', '#80475c', '#3d2840'],
      '#754f7d',
      '#362949',
      '#d7a7e8',
      '#ffe2c2',
    ],
    [
      ['#612e4a', '#ae5862', '#f2a76f', '#ffedc3'],
      ['#5d1825', '#ad3030', '#c25036', '#67262d'],
      '#ac2d32',
      '#7c222c',
      '#ffc06d',
      '#fff3d3',
    ],
    [
      ['#467c98', '#7cc6c3', '#d3efd6', '#ffeaad'],
      ['#215054', '#42766b', '#7db097', '#456c62'],
      '#579481',
      '#245059',
      '#bfefbd',
      '#fff9d4',
    ],
  ][theme]
  const co = '#3f1d1c',
    milk = '#fff2cf',
    honey = '#ffc35e',
    brass = '#e79b45'
  const g = (n) => 'url(#luw' + n + ')'
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const p = (d, c, l = 0, s = c) =>
    '<path d="' +
    d +
    '" fill="' +
    c +
    '" stroke="' +
    s +
    '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
    l +
    '"/>'
  const l = (d, c, w = 1) => p(d, 'none', w, c)
  const e = (x, y, a, c, b = a) =>
    '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + c + '"/>'
  const b = (x, y, w, h, c, r = 0) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>'
  const grp = (tr, s, o = 1) => '<g transform="' + tr + '" opacity="' + o + '">' + s + '</g>'
  const at = (x, y, s, k = 1, o = 1) => grp('translate(' + x + ' ' + y + ') scale(' + k + ')', s, o)
  const ref = (name, x, y, s = 1, a = 0) =>
    '<use href="#luw' +
    name +
    '" transform="translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    a +
    ') scale(' +
    s +
    ')"/>'
  const def = (name, s) => '<g id="luw' + name + '">' + s + '</g>'
  const linear = (n, cols, dir = 'x2="0" y2="1"') =>
    '<linearGradient id="luw' +
    n +
    '" ' +
    dir +
    '>' +
    cols.map((c, i) => '<stop offset="' + i / (cols.length - 1) + '" stop-color="' + c + '"/>').join('') +
    '</linearGradient>'
  const radial = (n, c, d) =>
    '<radialGradient id="luw' +
    n +
    '"><stop stop-color="' +
    c +
    '"/><stop offset="1" stop-color="' +
    d +
    '"/></radialGradient>'
  const pat = (n, w, h, v) =>
    '<pattern id="luw' +
    n +
    '" width="' +
    w +
    '" height="' +
    h +
    '" patternUnits="userSpaceOnUse">' +
    v +
    '</pattern>'
  const diamond = (x, y, a, h, c) => at(x, y, p('M0 -' + h + 'L' + a + ' 0L0 ' + h + 'L-' + a + ' 0Z', c))
  const star = p('M0 -9Q1 -1 6 0Q1 1 0 9Q-1 1 -6 0Q-1 -1 0 -9', milk)
  const snowflake = many(6, (i) => grp('rotate(' + i * 60 + ')', l('M0 0V-11M-3 -8L0 -5L3 -8', cream, 1.3)))
  let s =
    '<defs>' +
    linear('rail', ['#ffc278', '#b26336', '#713524', '#48211e']) +
    linear('frame', ['#ef9b49', '#91442a', '#71321e', '#a95931'], 'y2="0" x2="1"') +
    linear('sky', sky) +
    radial('aura', '#ffe599ca', '#ff9f3c00') +
    radial('glow', '#fffed8', '#ffc02d00') +
    radial('plaster', light + 'bb', light + '00') +
    radial('shadow', '#2c111790', '#38192300') +
    linear('corner', ['#240f2255', '#220f1c00', '#220f1c00', '#220f1c00', '#240f2255'], 'x2="1" y2="0"') +
    linear('pile', [weft, rug, rug, weft]) +
    def('star', star) +
    def('ice', snowflake)
  s += def(
    'fir',
    p('M0 -28L-7 -14H-4L-10 -6H-7L-13 0H13L6 -6H10L4 -14H7Z', '#203d51') +
      p('M0 -28L-7 -14L-2 -16L0 -15L3 -17L7 -14ZM-4 -14L-10 -6L-1 -11L3 -9L7 -10L4 -14Z', '#c7dce1')
  )
  s += def(
    'hut',
    b(-10, -10, 20, 11, '#b56f46') +
      p('M-12 -10L0 -19L12 -10Z', '#6f352e') +
      l('M-13 -10L0 -19L13 -10', '#fff3d9', 3) +
      b(-7, -8, 4, 6, honey) +
      b(1, -8, 5, 8, milk) +
      e(0, -5, 14, g('aura'), 10)
  )
  s += def(
    'sprig',
    l('M0 0L24 -3', '#294639', 2) +
      many(8, (i) => at(i * 3, -i * 0.4, p('M0 0L7 -6L3 0L10 5Z', ['#315c43', '#507352', '#1d4837'][i % 3])))
  )
  s += def(
    'lamp',
    b(-1.8, -5, 3.6, 5, '#945c23', 1) +
      e(0, 1, 17, g('glow')) +
      e(0, 2, 3.1, honey, 4.4) +
      e(0, 2, 2.2, milk, 3.5)
  )
  const across = 'x2="1" y2="0"'
  s +=
    linear('gold', ['#8b4630', '#efb461', '#ffe299', '#e48840', '#944232'], across) +
    linear('copper', ['#733529', '#d16c3e', '#ffb86c', '#c46037', '#7d3023'], across) +
    linear('oak', timber) +
    radial('frost', '#defeffee', '#cff3ff00') +
    def(
      'paper',
      e(0, 0, 53, g('aura')) +
        many(7, (i) =>
          grp(
            'rotate(' + (i * 360) / 7 + ')',
            p('M0 0L-6 -12L0 -24L6 -12Z', '#ffca67') +
              p('M0 0L-6 -12L0 -24', '#fff2bc') +
              e(0, -14, 1, '#ed8844')
          )
        ) +
        e(0, 0, 6, milk)
    ) +
    def('pane', p('M0 0L40 0L-20 140L-46 140ZM52 0H61L0 140H-8Z', '#f7ffff1b')) +
    '</defs>'
  const mirror = (art) => art + grp('translate(760 0) scale(-1 1)', art)
  const tile = (fill, alternate, edge, rows, step) => {
    const x = (c, y) => 380 + c * step * (1 + (y - 305) / 168)
    return (
      b(0, 305, 760, 137, fill) +
      many(rows.length - 1, (j) => {
        const y = rows[j],
          z = rows[j + 1],
          a = 1 + Math.ceil(380 / step)
        return (
          many(a * 2, (k) => {
            let i = k - a,
              offset = alternate ? 0 : (j % 2) / 2
            const pt = (u, v) => x(u + offset, v) + ' ' + v
            return p(
              'M' + pt(i, y) + 'L' + pt(i + 1, y) + ' ' + pt(i + 1, z) + ' ' + pt(i, z) + 'Z',
              alternate ? ((k + j) % 2 ? alternate : 'none') : (k + j) % 3 ? '#3617210d' : '#ffc98216',
              1.5,
              edge
            )
          }) + l('M0 ' + (y + 1.5) + 'H760', '#fff3b447')
        )
      })
    )
  }

  const tools = {
    at,
    b,
    brass,
    co,
    def,
    diamond,
    e,
    g,
    grp,
    honey,
    l,
    linear,
    many,
    milk,
    mirror,
    p,
    pat,
    ref,
    tile,
    sky,
    timber,
    rug,
    weft,
    cream,
  }
  return { defs: s, tools }
}

// 观星屋的星图嵌在窗台上，避免与前景摆件共用定位。
function observatory({
  at,
  b,
  brass,
  co,
  def,
  diamond,
  e,
  g,
  grp,
  honey,
  l,
  linear,
  many,
  milk,
  mirror,
  p,
  pat,
  ref,
  tile,
  sky,
  rug,
  weft,
  cream,
}) {
  const truss = 'M20 262L380 -11L740 262'
  const plank =
    b(0, 0, 760, 305, g('oak')) +
    many(12, (i) => {
      const y = 17 + i * 25
      return (
        l('M0 ' + y + 'H760', '#4e212683', 2) +
        l('M0 ' + (y + 2) + 'H760', '#ffd69848') +
        l('M0 ' + (y - 11) + 'q46 3 91 0t108 -2m369 2q36 3 74 -1t138 -3', '#4e21264a')
      )
    })
  let a =
    '<defs>' +
    linear('dusk', sky) +
    pat('reed', 18, 22, b(0, 0, 18, 22, '#74432d') + b(1, 0, 15, 22, '#a75a37') + l('M2 0V22', '#f8b066')) +
    '<clipPath id="luwview">' +
    p('M50 247L380 -4L710 247Z', co) +
    '</clipPath></defs>'
  a += plank + '<g clip-path="url(#luwview)">' + b(0, 0, 760, 260, g('dusk'))
  a +=
    e(476, 112, 169, g('frost'), 121) +
    e(476, 112, 23, milk) +
    e(469, 109, 9, '#ffdcac59') +
    e(483, 127, 4, '#ffe4ac77')
  a += many(92, (i) => e(144 + ((i * 227) % 473), 15 + ((i * 53) % 145), 0.55 + (i % 4) * 0.23, '#fffce6dd'))
  a +=
    l('M247 134L281 124L308 98L326 110L320 131L281 124', '#c3eaff7f') +
    [
      [247, 134],
      [281, 124],
      [308, 98],
      [326, 110],
      [320, 131],
      [384, 42],
      [443, 81],
      [408, 100],
    ]
      .map(([x, y]) => ref('star', x, y, 0.64) + e(x, y, 8, g('frost')))
      .join('')
  a += p('M362 90L444 43L364 94Z', '#d8ecff75') + ref('star', 364, 92, 0.9)
  a +=
    p('M40 214L158 146L208 183L318 135L388 176L469 143L529 182L587 152L704 210V247H40', '#778cb3') +
    p(
      'M145 141L209 182L171 168L161 172L156 156L139 166ZM406 170L469 143L506 168L470 153L462 159L460 155L442 168Z',
      '#fff1df'
    ) +
    p(
      'M190 218L257 171L279 181L310 151L328 146L357 100L376 116L404 161L430 155L461 177L495 166L567 215Z',
      '#384e7b'
    ) +
    p(
      'M257 171L280 182L331 145L357 100L375 114L404 161L381 147L366 159L349 142L343 168L332 161L292 187L310 168L277 194Z',
      '#b2cee1'
    ) +
    p(
      'M357 100L376 116L405 161L373 132L367 137L356 118L337 140ZM422 162L430 155L460 178L431 165L419 169Z',
      '#ffeedb'
    ) +
    p('M0 186Q121 147 246 196T481 197T760 181V247H0', '#395073')
  a +=
    many(46, (i) => ref('fir', 71 + 14 * i, 207 + 12 * Math.sin((i - 13) * 0.14), 0.46 + (i % 5) * 0.13)) +
    p('M30 205Q120 177 310 218T700 183V250H30Z', '#becfe0') +
    many(12, (i) => ref('hut', 160 + i * 42, 220 + 13 * Math.sin((i - 3) * 0.51), 0.63 + (i % 3) * 0.18)) +
    p('M0 210Q134 195 288 230T707 215V261H0Z', '#e4edf4') +
    many(21, (i) => ref('fir', 68 + ((i * 113) % 610), 247 - ((i * 71) % 7), 0.5 + (i % 5) * 0.22)) +
    ref('pane', 323, 84, 1.4) +
    ref('pane', 552, 118, 1.1) +
    '</g>'
  a += mirror(
    l('M250 90V246M152 168V246M96 212H250', '#532a28', 9) +
      l('M254 90V246M156 168V246M96 211H246', '#c57c45', 2)
  )
  a +=
    l(truss, '#3b1d23', 32) +
    l(truss, '#a55a32', 22) +
    l('M26 252L380 -17L734 252', '#f6b56b', 3) +
    l('M38 259L380 -2L722 259', '#713729', 4) +
    mirror(
      many(7, (i) => e(66 + i * 44, 227 - i * 33.4, 3.6, co) + e(65 + i * 44, 226 - i * 33.4, 2, brass))
    ) +
    b(0, 245, 760, 30, g('reed')) +
    b(0, 241, 760, 15, g('rail')) +
    b(0, 262, 760, 6, g('rail'))
  a += mirror(
    p('M0 0H67V304H0Z', g('frame')) +
      l('M58 0V304', '#f8a556', 2) +
      l('M7 0V304', co, 9) +
      l('M54 78L142 147', '#521f24', 28) +
      l('M54 78L142 147', '#935031', 17) +
      l('M54 72L142 141', '#d4844c', 3)
  )
  a += mirror(
    l('M102 0V63M169 0V30', honey, 1.2) +
      ref('paper', 102, 68, 1.22) +
      ref('paper', 169, 32, 0.7) +
      l('M0 29Q102 109 259 55', co, 2) +
      many(11, (i) => {
        const t = i / 11
        return ref('lamp', 204 * t + 55 * t * t, 29 + 160 * t - 134 * t * t, 0.87)
      })
  )
  a = grp('scale(1 1.14)', a)
  a +=
    tile(g('oak'), null, '#411d23b3', [305, 322, 344, 373, 408, 445], 103) +
    p('M186 305H574L716 442H18Z', '#a3c8f630') +
    p('M211 305H244L90 442H48ZM460 305H479L545 442H512Z', '#c3ebff2f') +
    p('M148 343H615L708 436H55Z', '#4c2129ab') +
    p('M146 338H615L706 431H55Z', weft, 3, '#4c1f29') +
    p('M154 342H608L686 425H76Z', rug, 3, '#e8b173') +
    p('M176 357H582L623 406H137Z', weft, 3, '#f3bf72') +
    many(11, (i) => diamond(175 + i * 41, 350, 11, 4, milk) + diamond(115 + i * 53, 416, 15, 5, milk)) +
    grp(
      'translate(379 381) scale(1 .32)',
      many(5, (i) => ref('ice', (i - 2) * 93, 0, i === 2 ? 5 : 2.7)),
      0.72
    )
  return a
}

function bakehouse({
  at,
  b,
  brass,
  co,
  def,
  diamond,
  e,
  g,
  grp,
  honey,
  l,
  linear,
  many,
  milk,
  mirror,
  p,
  pat,
  ref,
  tile,
  sky,
  rug,
  weft,
  cream,
}) {
  const clay = '#ba5336',
    sage = rug,
    pine = weft
  const arch = 'M547 117a86 86 0 1 0 172 0a86 86 0 1 0 -172 0Z'
  const spice = (x, y, h, c) =>
    b(x, y - h, 22, h, c, 5) +
    b(x + 2, y - h - 4, 18, 7, g('rail'), 2) +
    b(x + 3, y - h + 8, 16, h * 0.46, cream, 2) +
    diamond(x + 11, y - h + 14, 3, 4, clay)
  let a =
    '<defs>' +
    pat(
      'brick',
      138,
      68,
      many(4, (j) =>
        many(4, (i) =>
          at(
            i * 46 - 23 * (j % 2),
            17 * j,
            b(0, 0, 45, 16, ['#ad4832', '#c05c39', '#a0412c', '#a64733', '#b74a30'][(i * 2 + j) % 5], 2) +
              l('M2 1H43', '#ffb67969') +
              l('M6 11l14 -1m6 -6l11 1', '#7b352333')
          )
        )
      )
    ) +
    pat(
      'ceramic',
      32,
      32,
      b(0, 0, 31, 31, '#dda378', 2) +
        b(1, 1, 29, 28, '#f1cb99', 1) +
        diamond(16, 15, 13, 12, '#deb584') +
        diamond(16, 15, 9, 9, sage) +
        e(16, 15, 4, cream)
    ) +
    def(
      'pan',
      b(-3.5, -38, 7, 26, g('copper'), 2) +
        e(0, -39, 4, brass) +
        e(0, -39, 2, co) +
        e(1, 2, 19, co) +
        e(0, 0, 19, g('copper')) +
        e(0, 0, 15, clay) +
        e(0, 0, 13, g('copper')) +
        l('M-14 2Q-12 14 0 15', cream, 1.5)
    ) +
    def(
      'cookie',
      e(0, 1, 14, co) +
        e(0, 0, 13, '#bf6431') +
        l('M0 -10L3 -3H10L5 2L7 9L0 5L-7 9L-5 2L-10 -3H-3Z', cream, 1.8)
    ) +
    '<clipPath id="luwview">' +
    p(arch, co) +
    '</clipPath></defs>'
  a +=
    b(0, 0, 760, 305, '#d19164') +
    b(0, 0, 760, 305, g('brick')) +
    grp('', b(0, 0, 760, 305, g('oak')), 0.65) +
    e(391, 125, 360, g('plaster'), 243) +
    b(0, 188, 760, 119, g('oak')) +
    b(0, 186, 760, 77, g('ceramic')) +
    b(0, 182, 760, 10, g('rail')) +
    many(10, (i) =>
      at(
        i * 76,
        255,
        b(0, 0, 75, 50, pine) +
          b(3, 3, 69, 40, sage, 2) +
          l('M6 39H69V7', '#9dba86', 2) +
          b(31, 12, 13, 5, g('gold'), 2)
      )
    ) +
    b(0, 250, 760, 11, g('rail'), 2)
  a +=
    p(arch, g('sky'), 22, co) +
    '<g clip-path="url(#luwview)">' +
    many(38, (i) => e(553 + ((i * 43) % 166), 34 + ((i * 31) % 96), (i % 3) * 0.56 + 0.58, milk)) +
    p('M549 142L607 82L659 133L698 97L727 164V204H549Z', '#829fb8') +
    p('M566 123L607 82L638 112L602 95L599 106L588 103Z', milk) +
    p('M540 152Q652 111 729 160V207H540Z', '#bed6df') +
    ref('hut', 599, 160, 1.6) +
    ref('hut', 655, 145, 1.18) +
    ref('fir', 679, 177, 2.29) +
    ref('fir', 565, 162, 2.35) +
    p('M541 156Q606 146 704 179L720 169V211H541Z', '#eef5f8') +
    ref('pane', 653, 65) +
    l(
      'M633 33V203M551 117H716M633 117L574 57M633 117L691 57M550 158H720M594 117V210M674 117V210',
      '#844325',
      6
    ) +
    l('M633 38V202M551 116H716', '#eb9c57', 2) +
    '</g>' +
    l(arch, '#af5c31', 10) +
    l(arch, cream, 2) +
    b(530, 198, 204, 11, g('rail'), 3) +
    spice(666, 198, 29, '#a8392a') +
    spice(694, 198, 39, '#814328') +
    ref('paper', 634, 86, 0.77)
  a +=
    b(0, 0, 760, 18, g('oak')) +
    b(0, 0, 29, 306, g('frame')) +
    b(733, 0, 27, 306, g('frame')) +
    b(12, 56, 218, 11, g('rail')) +
    many(7, (i) => spice(28 + 27 * i, 56, 24 + (i % 3) * 3, [pine, '#923b26', '#d57e37'][i % 3])) +
    l('M11 84H220', co, 6) +
    l('M12 83H220', brass, 2) +
    many(4, (i) => ref('pan', 49 + 46 * i, 122 + (i % 2) * 8, 1.01 + (i % 2) * 0.17, (-1) ** i * 7)) +
    l('M378 0V30', co, 4) +
    e(378, 54, 133, g('aura'), 113) +
    e(378, 48, 16, milk) +
    p('M330 45Q347 5 380 24Q414 7 428 45Z', g('copper')) +
    b(327, 43, 104, 6, g('gold'), 3) +
    l('M432 0Q503 57 572 4M10 3Q130 36 261 5', pine, 9) +
    many(8, (i) => ref('sprig', 432 + i * 17, 112 * (i / 8) * (1 - i / 8), 0.95, 56 - i * 11)) +
    many(6, (i) => ref('lamp', 443 + i * 21, 18 + 16 * Math.sin((i + 0.5) * 0.52))) +
    many(14, (i) => ref('sprig', 10 + 17 * i, 3 + 68 * (i / 14) * (1 - i / 14), 0.93, 23 - i * 2)) +
    many(5, (i) => ref('lamp', 39 + i * 48, 11 + 12 * Math.sin((i + 0.5) * 0.64), 0.76))
  a +=
    tile('#efd2a9', '#a25939', '#704834', [305, 327, 354, 392, 444], 61) +
    e(77, 320, 141, g('shadow'), 26) +
    b(5, 201, 160, 115, pine, 6) +
    b(8, 210, 154, 98, sage, 4) +
    b(9, 209, 152, 22, pine) +
    b(0, 195, 171, 13, g('rail'), 3) +
    b(0, 192, 171, 6, '#ffe2a6', 2) +
    many(4, (i) => e(23 + 39 * i, 219, 8, g('gold')) + l('M' + (23 + 39 * i) + ' 214v8', co, 2)) +
    b(20, 234, 131, 67, g('gold'), 5) +
    b(24, 238, 123, 59, '#36232a', 3) +
    e(86, 271, 69, g('aura'), 34) +
    many(4, (i) => ref('cookie', 42 + i * 29, 275, 0.92)) +
    b(28, 288, 115, 4, g('copper')) +
    b(28, 243, 115, 5, brass, 3) +
    b(23, 158, 71, 34, g('copper'), 9) +
    b(12, 157, 94, 7, g('gold'), 3) +
    p('M24 158Q57 137 94 158Z', g('copper')) +
    e(59, 146, 8, co, 4) +
    l('M98 177L156 168', '#543027', 7) +
    p('M106 178Q108 194 134 193L153 176Z', sage) +
    b(104, 175, 53, 4, cream, 2) +
    l('M73 148Q80 140 72 135T76 116M89 154Q98 143 86 135', '#fff5d980', 2) +
    p('M173 333H580L657 411H92Z', sage, 4, pine) +
    p('M181 337H572L630 404H119Z', 'none', 3, cream) +
    many(15, (i) => diamond(192 + i * 26, 344, 6, 3, cream) + diamond(144 + i * 33, 394, 8, 4, cream)) +
    many(6, (i) => grp('translate(' + (202 + i * 69) + ' 369) scale(1 .48)', ref('ice', 0, 0, 2), 0.45))
  const icing = '#fff3dc',
    sugar = '#bd2632'
  a +=
    l(arch, sugar, 17) +
    l(arch, icing, 10) +
    many(36, (i) => grp('translate(633 117) rotate(' + 10 * i + ')', l('M-4 -90L4 -82', sugar, 6))) +
    mirror(l('M10 304V14', sugar, 23) + many(11, (i) => at(0, i * 28, p('M-1 2L21 15V28L-1 15Z', icing)))) +
    many(16, (i) =>
      at(
        i * 47.5,
        0,
        l('M0 2Q24 37 47.5 2', sugar, 14) +
          l('M0 2Q24 37 47.5 2', icing, 8) +
          e(0, 9, 7, brass) +
          e(-2, 7, 2, milk)
      )
    ) +
    mirror(
      at(
        232,
        63,
        l('M0 56V0a15 15 0 0 1 30 0', sugar, 15) +
          l('M0 56V0a15 15 0 0 1 30 0', icing, 10) +
          many(4, (i) => at(0, i * 14, l('M-5 0L5 6', sugar, 5))) +
          l('M2 -9l7 6m7 -17v10m14 -3l-9 5', sugar, 5)
      )
    )
  return a
}

function glasshouse({
  at,
  b,
  brass,
  co,
  def,
  diamond,
  e,
  g,
  grp,
  honey,
  l,
  linear,
  many,
  milk,
  mirror,
  p,
  pat,
  ref,
  tile,
  sky,
  rug,
  weft,
  cream,
}) {
  const iron = '#143938',
    green = '#357363',
    pale = '#ceefda',
    snow = '#f6f7e3'
  const frame = (d) => l(d, iron, 10) + l(d, green, 6) + l(d, '#93bf8a', 1)
  const vine = (x, y, len, k) =>
    at(
      x,
      y,
      l('M0 0q-17 ' + len * 5 + ' 1 ' + len * 10, '#4c8658', 1.7) +
        many(len, (i) =>
          ref('leaf', -7 * Math.sin((i / len) * Math.PI), i * 10, 0.7 + (i % 3) * 0.16, i % 2 ? -132 : 131)
        ),
      k
    )
  let a =
    '<defs>' +
    linear('sunrise', sky) +
    linear('stone', ['#274747', '#527775', '#6a8278', '#405759']) +
    def(
      'leaf',
      p('M0 0Q-12 -15 0 -28Q17 -7 0 0', green) +
        p('M0 0Q-12 -15 0 -28L4 -13Z', '#76a754') +
        l('M0 0L1 -20', '#aac67f')
    ) +
    def(
      'flower',
      many(8, (i) =>
        grp('rotate(' + 45 * i + ')', p('M0 0Q-10 -9 0 -21Q12 -11 0 0', i % 2 ? '#b92234' : '#ed5943'))
      ) +
        e(0, 0, 5, honey) +
        e(1, -2, 1, milk)
    ) +
    def(
      'pot',
      p('M-32 0H32L25 42Q0 49 -25 42Z', g('copper')) +
        b(-36, -6, 72, 13, g('rail'), 3) +
        many(11, (i) => ref('leaf', 0, -4, 1.4 + (i % 3) * 0.45, i * 18 - 90)) +
        ref('flower', -20, -24, 0.78) +
        ref('flower', 17, -10, 0.88) +
        ref('flower', 9, -34, 0.62)
    ) +
    '</defs>'
  a +=
    b(0, 0, 760, 305, g('sunrise')) +
    e(595, 142, 181, g('glow')) +
    e(597, 141, 21, milk) +
    p(
      'M0 145L115 87L232 162L293 114L321 132L377 84L479 148L515 121L579 167L700 90L760 130V259H0',
      '#7aa4a9'
    ) +
    p(
      'M281 165L377 84L447 134L378 107L387 126L351 110L342 125L336 119ZM637 131L700 90L754 127L697 105L688 116L683 108ZM68 110L115 87L168 122L124 105L104 114L102 104',
      snow
    ) +
    p('M0 157Q166 140 359 180T760 149V294H0Z', '#577f86') +
    many(49, (i) => ref('fir', i * 16, 200 + 23 * Math.sin(i * 0.177), 0.75 + (i % 6) * 0.21)) +
    p('M0 178Q239 154 424 214Q525 181 760 187V254H0Z', '#c4dfdf') +
    many(21, (i) => ref('fir', 11 + i * 37, 242 - ((i * 23) % 38), 1 + (i % 3) * 0.89)) +
    p('M0 236Q116 192 345 229T760 196V296H0Z', snow) +
    many(110, (i) => e((i * 127) % 752, (i * 91) % 247, 0.65 + (i % 5) * 0.32, '#fffdefd9')) +
    many(7, (i) => ref('pane', 70 + i * 113, 61 + 18 * (i % 3), 1.15))
  a +=
    mirror(
      many(4, (i) => {
        const x = [4, 102, 214, 324][i]
        return frame('M' + (x * 0.33 + 230) + ' -20Q' + x + ' 4 ' + x + ' 109V274')
      })
    ) +
    frame('M0 112Q380 44 760 112M0 194Q380 165 760 194') +
    mirror(
      l('M0 104Q39 94 103 91T211 80', '#def9edcc', 5) +
        l('M99 84Q120 89 134 82M165 83L176 82M208 77L242 72', snow, 4)
    ) +
    b(0, 250, 760, 55, g('stone')) +
    many(
      18,
      (i) =>
        b(42 * i, 252, 39, 48, iron, 5) +
        diamond(42 * i + 20, 275, 16, 19, green) +
        e(42 * i + 20, 275, 3, brass)
    ) +
    b(0, 244, 760, 10, iron) +
    b(0, 243, 760, 3, brass) +
    b(0, 298, 760, 8, iron)
  a +=
    mirror(
      p('M0 0H210C139 1 12 55 0 155Z', iron) +
        l('M0 165Q25 33 218 -2', '#699865', 6) +
        l('M62 109Q203 17 380 16', iron, 2.4) +
        many(12, (i) => {
          let t = i / 12
          return ref('lamp', 62 + 282 * t + 36 * t * t, 109 - 184 * t + 91 * t * t, 0.98)
        })
    ) +
    l('M380 0V36', iron, 3) +
    ref('paper', 380, 48, 1.14)
  a +=
    tile(g('oak'), null, '#234544e8', [305, 321, 347, 388, 444], 74) +
    p('M240 305H339L217 442H62ZM385 305H482L419 442H255ZM529 305H615L587 442H467Z', '#fff3b742') +
    e(390, 380, 228, iron, 52) +
    e(390, 380, 222, '#cca660', 50) +
    e(390, 380, 215, rug, 48) +
    e(390, 380, 179, weft, 38) +
    many(36, (i) => {
      let t = (i * Math.PI) / 18
      return diamond(
        390 + 195 * Math.cos(t),
        380 + 43 * Math.sin(t),
        8 + 3 * Math.sin(t),
        3,
        i % 2 ? pale : brass
      )
    }) +
    grp(
      'translate(390 380) scale(1 .213)',
      many(16, (i) =>
        grp(
          'rotate(' + 22.5 * i + ')',
          p('M0 0L-14 -66L0 -158L14 -66Z', rug) + p('M0 -42L-8 -65L0 -126L8 -65Z', '#ccac69')
        )
      ) + e(0, 0, 35, '#548574')
    )
  a += mirror(
    e(52, 311, 133, g('shadow'), 27) +
      b(0, 208, 85, 17, iron, 4) +
      b(56, 216, 11, 94, green) +
      ref('pot', 31, 164, 1.05) +
      vine(89, 77, 8, 1) +
      vine(141, 79, 5, 0.8) +
      ref('pot', 50, 271, 1.22) +
      ref('pot', 4, 300, 0.84)
  )
  a += vine(21, 8, 11, 1.31) + vine(732, 0, 10, 1.14) + vine(686, 3, 5, 0.86) + vine(172, 2, 4, 0.92)
  const edelweiss =
    many(9, (i) => grp('rotate(' + i * 40 + ')', p('M0 0Q-7 -8 0 -19Q5 -8 0 0', snow, 0.6, '#c8e5d1'))) +
    e(0, 0, 5, honey) +
    e(-1, -1, 2, milk)
  a +=
    '<defs>' +
    def('edel', edelweiss) +
    '</defs>' +
    mirror(
      many(9, (i) => ref('edel', 28 + i * 22, 83 - 12 * Math.sin(i * 0.49) - i * 5, 0.46 + (i % 3) * 0.19)) +
        ref('edel', 157, 91, 0.74) +
        ref('edel', 51, 251, 0.73) +
        ref('edel', 22, 266, 0.53)
    )
  return a
}

// 不同海拔的窗景共用山谷轮廓，以地平线高度区分视角。
export function valley({ b, e, g, l, many, milk, p, ref }, horizon) {
  const moon = horizon === 1 ? 141 : horizon === 2 ? 336 : 480
  return (
    b(0, 0, 760, 305, g('sky')) +
    e(moon, 83, 120, g('frost')) +
    e(moon, 83, 18, milk) +
    many(73, (i) => e((i * 167) % 759, 10 + ((i * 71) % 120), 0.6 + (i % 4) * 0.28, milk)) +
    p(
      'M0 147L118 92L169 131L211 105L292 144L422 78L485 130L565 105L609 128L692 72L760 118V254H0Z',
      '#7398b7'
    ) +
    p(
      'M56 122L118 92L165 128L116 105L111 116L98 109ZM320 131L422 78L477 124L426 96L413 117L399 100ZM618 122L692 72L753 114L689 89L680 101L669 93Z',
      '#fff4df'
    ) +
    p('M0 144Q140 118 246 161T530 161Q630 105 760 154V264H0Z', '#37506e') +
    many(38, (i) => ref('fir', i * 21, 180 + 16 * Math.sin(i * 0.3), 0.83 + (i % 5) * 0.2)) +
    p('M0 163Q120 207 266 171T573 187T760 158V305H0Z', '#c3dfed') +
    many(15, (i) => ref('hut', 34 + 47 * i, 190 + 16 * Math.sin(i * 0.66), 0.74 + (i % 4) * 0.25)) +
    p('M0 212Q140 171 351 221T760 189V305H0Z', '#edf2f1') +
    many(16, (i) => ref('fir', 24 + i * 48, 241 - 19 * Math.cos(i * 0.5), 0.94 + ((i * 7) % 4) * 0.46)) +
    many(68, (i) => e(9 + ((i * 231) % 742), 60 + ((i * 39) % 175), 0.63 + (i % 3) * 0.5, '#ffe'))
  )
}

function grandHotel(tools) {
  const {
    at,
    b,
    brass,
    co,
    diamond,
    e,
    g,
    grp,
    honey,
    l,
    linear,
    many,
    milk,
    mirror,
    p,
    pat,
    ref,
    tile,
    rug,
    weft,
    cream,
  } = tools
  const arch = 'M63 249V115A71 71 0 0 1 205 115V249Z'
  const gold = '#ca8840',
    ivory = '#f6d69c',
    teal = '#15545c'
  const antler = 'M370 57Q306 52 290 12M315 41Q326 37 316 14M343 50Q356 41 349 29M308 36L283 33L271 21'
  let a =
    '<defs>' +
    pat(
      'silk',
      42,
      42,
      b(0, 0, 42, 42, '#f8deb0') +
        l('M0 0L21 21L42 0M0 42L21 21L42 42', '#ebbf82', 0.85) +
        diamond(21, 21, 2, 4, brass)
    ) +
    linear('ivory', ['#be7b38', '#fff1c6', '#efc484', '#b67a43'], 'x2="1" y2="0"') +
    '<clipPath id="luwview">' +
    p(arch + 'M555 249V115A71 71 0 0 1 697 115V249Z', co) +
    '</clipPath></defs>'
  a +=
    b(0, 0, 760, 305, g('silk')) +
    b(0, 176, 760, 129, g('oak')) +
    b(0, 173, 760, 8, g('gold')) +
    many(14, (i) => at(54 * i, 193, l('M6 0H48V94H6Z', brass, 1.4) + diamond(27, 44, 7, 11, ivory))) +
    '<g clip-path="url(#luwview)">' +
    valley(tools, 1) +
    at(
      600,
      160,
      b(-24, -35, 48, 54, '#f4bc7d') +
        b(-20, -47, 40, 19, teal) +
        p('M-29 -44L-10 -67L0 -99L9 -67L29 -44Z', teal, 2, '#164255') +
        p('M-28 -44L-9 -67L0 -99L-4 -68L-19 -44Z', '#76b2b5') +
        l('M-27 -44H27', milk, 3) +
        e(0, -99, 3, honey) +
        many(3, (i) => b(-16 + 13 * i, -39, 6, 10, honey, 2))
    ) +
    mirror(
      l('M134 37V260M34 114H215M134 114L75 60M134 114L193 60M40 186H215', gold, 5) + ref('pane', 118, 71)
    ) +
    '</g>' +
    mirror(
      l(arch, '#8d5029', 22) +
        l(arch, g('ivory'), 16) +
        l(arch, g('gold'), 5) +
        b(47, 243, 176, 13, g('rail'), 3) +
        b(44, 242, 182, 5, milk, 2) +
        b(221, 28, 39, 272, g('ivory')) +
        many(4, (i) => b(225 + i * 8, 54, 4, 217, '#a066323f', 2)) +
        b(211, 30, 59, 16, g('gold'), 4) +
        b(208, 26, 65, 7, milk, 2) +
        b(213, 276, 54, 20, g('gold'), 3) +
        b(228, 125, 24, 55, g('gold'), 10) +
        e(240, 112, 78, g('aura')) +
        p('M220 124L229 90H251L260 124Z', milk, 2, gold) +
        e(240, 130, 5, honey) +
        p('M0 15H87Q81 65 29 139Q53 210 53 305H0Z', g('pile'), 3, gold) +
        l('M10 31Q19 103 24 137Q29 212 15 294M32 25Q30 98 25 128', weft, 7) +
        l('M0 140L35 135', honey, 7)
    ) +
    b(0, 0, 760, 17, g('rail')) +
    b(0, 14, 760, 6, milk) +
    b(0, 19, 760, 5, g('gold')) +
    b(0, 293, 760, 13, g('rail')) +
    mirror(l(antler, co, 8) + l(antler, honey, 5) + l(antler, milk, 1.1)) +
    p('M360 27H400V52Q400 64 380 74Q360 64 360 52Z', teal, 4, honey) +
    ref('ice', 380, 47, 1.23) +
    tile('#ffe4b8', '#bb894f', '#9c6647', [305, 325, 353, 391, 444], 62) +
    p('M189 305H571L714 444H46Z', weft, 4, gold) +
    p('M204 305H556L681 444H79Z', rug, 3, ivory) +
    mirror(many(7, (i) => diamond(193 - 17 * i, 312 + 18 * i, 8 + i * 0.7, 4, cream))) +
    grp(
      'translate(380 385) scale(1 .38)',
      many(10, (i) => grp('rotate(' + 36 * i + ')', p('M0 0Q-32 -34 0 -108Q32 -34 0 0Z', weft, 2, brass))) +
        ref('ice', 0, 0, 4)
    )
  return a
}

function springs(tools) {
  const {
    at,
    b,
    co,
    diamond,
    e,
    g,
    grp,
    honey,
    l,
    linear,
    many,
    milk,
    mirror,
    p,
    pat,
    ref,
    tile,
    rug,
    weft,
  } = tools
  const stone = '#536479',
    marble = '#a8b6c0',
    slate = '#29374d'
  const arcade =
    'M39 264V138A88 88 0 0 1 215 138V264ZM244 264V162A136 136 0 0 1 516 162V264ZM545 264V138A88 88 0 0 1 721 138V264Z'
  const fountain = at(
    112,
    179,
    e(0, 43, 107, slate, 21) +
      e(0, 38, 105, marble, 21) +
      e(0, 35, 99, g('water'), 17) +
      p('M-51 -9Q-42 12 -13 14L-21 34H21L13 14Q42 12 51 -9Z', stone, 2, slate) +
      e(0, -11, 55, marble, 12) +
      e(0, -13, 48, g('water'), 8) +
      e(0, -32, 63, g('frost')) +
      many(7, (i) =>
        at(0, 0, l('M0 -14Q0 ' + (-103 + (i % 4) * 17) + ' ' + (i - 3) * 12 + ' -12', '#b9fbff', 2))
      ) +
      many(6, (i) =>
        at(
          -44 + i * 17,
          0,
          l('M0 -9q5 17 2 42', '#68d5ef', 5) +
            l('M-1 -9q5 17 2 42', '#d7ffff', 1.5) +
            e(1, 34, 11, '#b2efff', 1.8)
        )
      )
  )
  let a =
    '<defs>' +
    pat(
      'masonry',
      144,
      62,
      many(2, (j) =>
        many(4, (i) =>
          at(
            i * 48 - j * 24,
            j * 31,
            b(0, 0, 46, 29, [stone, '#697985', '#7c8994'][(i + j) % 3], 3) + l('M3 2H43', '#c6d9db77', 2)
          )
        )
      )
    ) +
    linear('water', ['#174078', '#297ab3', '#5cd2dd', '#2285ae']) +
    '<clipPath id="luwview">' +
    p(arcade, slate) +
    '</clipPath></defs>'
  a +=
    b(0, 0, 760, 305, slate) +
    b(0, 0, 760, 305, g('masonry')) +
    '<g clip-path="url(#luwview)">' +
    valley(tools, 2) +
    p('M0 176Q172 220 379 186T760 201V305H0Z', g('water')) +
    many(40, (i) => b((i * 103) % 728, 196 + ((i * 43) % 58), 8 + (i % 5) * 5, 2, '#c9ffff77', 1)) +
    fountain +
    many(6, (i) =>
      at(55 + i * 117, 223, l('M0 0Q30 -17 1 -32T5 -78', '#e2ffff66', 4) + e(6, -13, 63, g('frost'), 32))
    ) +
    '</g>' +
    l(arcade, slate, 22) +
    l(arcade, marble, 13) +
    l(arcade, stone, 6) +
    mirror(
      many(2, (i) =>
        at(
          25 + i * 204,
          127,
          b(-15, 0, 30, 156, slate) +
            b(-10, 0, 17, 155, stone) +
            b(-23, -7, 46, 15, marble, 3) +
            b(-21, 132, 42, 23, marble, 4) +
            l('M0 6V125', marble, 2) +
            diamond(0, 4, 10, 13, weft) +
            e(0, 43, 56, g('aura')) +
            b(-10, 30, 20, 29, co, 4) +
            b(-7, 33, 14, 23, honey, 3) +
            b(-3, 34, 6, 20, milk, 3)
        )
      )
    ) +
    b(0, 269, 760, 36, stone) +
    b(0, 265, 760, 8, marble) +
    many(
      23,
      (i) =>
        diamond(i * 34, 288, 16, 13, weft) +
        diamond(i * 34, 288, 10, 8, rug) +
        diamond(i * 34, 288, 4, 4, milk)
    ) +
    tile('#65778c', null, slate, [305, 325, 355, 395, 445], 84) +
    p('M219 305H545L695 442H60Z', g('pile'), 4, slate) +
    mirror(many(10, (i) => diamond(222 - i * 13, 313 + i * 13, 9, 4, marble))) +
    grp('translate(380 382) scale(1 .28)', ref('ice', 0, 0, 8))
  return a
}

function lookout(tools) {
  const { at, b, co, e, g, honey, l, many, milk, mirror, p, ref, tile, rug, weft } = tools
  const iron = '#182635'
  const spruce =
    b(-3, -161, 6, 166, '#472c30') +
    many(7, (i) => {
      const width = 8 + i * 4
      return at(
        0,
        i * 20 - 150,
        p('M0 -23L-' + width + ' 20L-6 16L0 24L9 14L' + width + ' 19Z', i % 2 ? '#193d4e' : '#265262') +
          p('M0 -23L-' + width + ' 20L-5 8L1 13L6 8L' + width + ' 19L0 -2Z', '#aecede')
      )
    })
  let a =
    valley(tools, 4) +
    many(19, (i) => ref('fir', i * 42, 259 - 17 * Math.sin(i), i % 5 < 2 ? 3 + (i % 3) : 2.4)) +
    mirror(at(74, 246, spruce, 1.09) + at(128, 244, spruce, 0.73) + at(181, 247, spruce, 0.53)) +
    p('M0 242L760 214V305H0Z', '#d2dee8') +
    many(10, (i) => l('M0 ' + (248 + i * 6) + 'l760 -26', '#8cabb9', 1.8)) +
    p('M0 199L760 170V227L0 253Z', '#98d1eb88') +
    l('M0 199L760 170', iron, 6) +
    l('M0 196L760 167', milk, 3) +
    many(9, (i) => at(i * 96, 197 - i * 3.55, b(-2, 0, 4, 57, iron))) +
    many(6, (i) => ref('pane', 99 + i * 132, 61, 1.4)) +
    p('M0 0H760V52H402V77H0Z', g('oak'), 2, iron) +
    b(0, 70, 406, 8, iron) +
    b(402, 48, 358, 8, iron) +
    many(7, (i) => l('M0 ' + i * 7 + 'H760', '#ecd19433', 1.5)) +
    b(0, 64, 395, 3, honey) +
    b(418, 43, 342, 3, honey) +
    many(5, (i) =>
      at([14, 161, 400, 641, 743][i], 0, b(-7, 0, 14, 302, iron) + b(-5, 0, 3, 296, '#435563'))
    ) +
    b(0, 289, 760, 17, iron) +
    b(0, 290, 760, 3, '#7f919a') +
    mirror(b(0, 0, 61, 305, g('oak')) + many(7, (i) => b(i * 9, 0, 3, 305, '#281d29aa'))) +
    many(3, (i) =>
      at(
        95 + i * 53,
        0,
        l('M0 0V' + (82 + (i % 2) * 29), iron, 2) +
          at(
            0,
            88 + (i % 2) * 29,
            e(0, 0, 53, g('aura')) +
              e(0, 6, 15, milk, 13) +
              p('M-20 0L-8 -13H8L20 0Z', iron) +
              b(-20, 0, 40, 3, honey)
          )
      )
    ) +
    tile(g('oak'), null, '#1e15229a', [305, 319, 337, 359, 385, 416, 446], 123) +
    p('M110 305H317L181 442H0V376ZM433 305H637L746 442H449Z', '#9cd7ff24') +
    p('M134 333H598L690 424H56Z', weft, 3, iron) +
    p('M149 340H591L667 416H80Z', rug, 2, honey) +
    many(13, (i) => at(101 + i * 40, 0, l('M0 409L29 383L58 409', weft, 5)))
  return a
}
