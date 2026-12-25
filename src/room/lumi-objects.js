/** @file 小屋摆件的 SVG 图形与配色。 */
import { t } from '../i18n.js'
import { tr } from './room-copy.js'

/**
 * 每套调色板使用相同的颜色顺序，让明部、暗部和点缀随主色一起变化。
 * @type {Array<{name:string,inks:string[]}>}
 */
export const palettes = [
  [
    tr('圣诞红'),
    'b9333a ed5842 772531 185346 35785a 7bb786 c1ddaf 753e2c be6932 dc9044 a94c2c 452a2b fff2ce fff9ec ffc343 e49129 b9d6de 5b8894',
  ],
  [
    tr('冰川蓝'),
    '3668b4 77b9f1 293664 164765 24899c 86d6de b5efd8 59415d a07376 e6a482 87507a 262442 ecf5ff f9fbff 91e6ff 497ec9 c3e7ff 6161ab',
  ],
  [
    tr('莓果粉'),
    'cd4375 ff94ac 803054 563463 925593 d897bc f9cfd2 794254 c87378 ed9a86 a84963 451f40 ffe6ca fff8fb ffcc7b e79353 f0bfd5 8d5489',
  ],
  [
    tr('薄荷绿'),
    '008877 51c8a7 0d594f 174448 428977 9bc381 e5f4b2 714936 ae7151 dca563 895630 26383a fff3cf f4fff9 d9ea87 78ac55 b6e5d8 457d81',
  ],
  [
    tr('蜂蜜金'),
    'da7524 ffbc49 8a3f24 6b321e 985528 d58d40 ffda8d 6b3926 a95930 f7a743 af4e24 471f1a fff2d9 fffbeb ffde72 c87f1b f6dba3 a66e33',
  ],
].map(([name, hex]) => ({ name, inks: hex.split(' ').map((code) => '#' + code) }))

/**
 * 生成选定配色的摆件目录。新增 ID 时同步更新服务端校验名单。
 * @param {number} [tone=0] 调色板下标 0 至 4。
 * @returns {Array<{id:string,name:string,cat:string,w:number,art:string}>} 摆件信息、默认宽度百分比和 SVG 图形片段。
 * @throws {TypeError} 配色编号不存在时无法读取色表。
 */
export function makeOrnaments(tone = 0) {
  const [
    red,
    rose,
    wine,
    fir,
    leaf,
    sage,
    mint,
    brown,
    tan,
    camel,
    clay,
    dark,
    cream,
    milk,
    yellow,
    honey,
    ice,
    sky,
  ] = palettes[tone].inks
  const list = [],
    cats = [tr('圣诞'), tr('甜点'), tr('家具'), tr('伙伴'), tr('烘焙'), tr('星光'), tr('冰雪'), tr('花房')]
  const add = (id, name, k, w, art) =>
    list.push({
      id,
      name,
      cat: cats[k],
      w,
      art: '<g stroke-linecap="round" stroke-linejoin="round">' + art + '</g>',
    })
  const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
  const dot = (x, y, r, c, h = r) =>
    '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + h + '" fill="' + c + '"/>'
  const box = (x, y, w, h, c, r = 3) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>'
  const p = (d, f, s = 'none', w = 0) =>
    '<path d="' + d + '" fill="' + f + '" stroke="' + s + '" stroke-width="' + w + '"/>'
  const l = (d, c, w) => p(d, 'none', c, w)
  const at = (x, y, k, v) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')">' + v + '</g>'
  const mirror = (v) => v + '<g transform="translate(100 0) scale(-1 1)">' + v + '</g>'
  const bow =
    p(
      'M0 0L-14 -9Q-22 -10 -18 4Q-17 10 -5 4L-13 16L-5 14L0 5L6 16L14 17L5 4Q21 12 18 -3Q17 -14 0 0',
      red,
      wine,
      1.8
    ) + dot(0, 0, 5, rose)
  const star =
    p('M0 -14L4 -5L14 -4L7 3L9 13L0 8L-9 13L-7 3L-14 -4L-4 -5Z', yellow, honey, 1.6) +
    p('M0 -12V2L-7 -3L-3 -4Z', cream)
  const bead = (x, y, r, c) => dot(x, y, r, c) + dot(x - r * 0.3, y - r * 0.35, r * 0.29, milk)
  const smile =
    dot(40, 43, 3, dark) +
    dot(60, 43, 3, dark) +
    l('M45 50q5 6 10 0', dark, 2.2) +
    dot(35, 49, 4, '#ec9070', 2) +
    dot(65, 49, 4, '#ec9070', 2)
  const berry = dot(46, 36, 5, red) + dot(54, 36, 5, red) + bead(50, 30, 5, rose)
  const candy =
    p('M50 28A22 22 0 1 0 50 72A22 22 0 1 0 50 28', milk, brown, 2) +
    row(
      7,
      (i) =>
        '<g transform="rotate(' +
        (i * 360) / 7 +
        ' 50 50)">' +
        p('M50 50Q61 40 51 28L60 31Q67 44 50 50', red) +
        '</g>'
    )
  add(
    'tree',
    tr('圣诞树'),
    0,
    26,
    box(42, 72, 16, 26, brown) +
      row(3, (i) =>
        at(
          50,
          78 - 19 * i,
          1 - i * 0.19,
          p('M0 -43Q-22 -11 -42 -1Q0 14 42 -1Q16 -18 0 -43', i === 0 ? fir : leaf, fir, 3) +
            l('M-35 -3Q-13 5 23 -16', yellow, 3) +
            bead(-17, 0, 5, rose) +
            bead(17, -5, 5, yellow) +
            bead(3, -15, 4, cream)
        )
      ) +
      at(50, 15, 0.9, star)
  )
  add(
    'wreath',
    tr('松枝花环'),
    0,
    14,
    row(
      19,
      (i) =>
        '<g transform="rotate(' +
        (i * 360) / 19 +
        ' 50 50)">' +
        dot(50, 18, 16, fir, 10) +
        p('M41 16Q53 4 65 10Q55 24 41 16', leaf) +
        dot(43, 24, 5, leaf) +
        (i % 3 === 0 ? bead(55, 18, 4, rose) + dot(48, 16, 3, yellow) : '') +
        '</g>'
    ) + at(50, 18, 1.35, bow)
  )
  add(
    'stocking',
    tr('圣诞袜'),
    0,
    11,
    l('M31 22Q15 3 30 5Q38 5 35 22', fir, 5) +
      p('M23 19H65L61 54Q96 45 90 76Q85 91 48 95Q15 96 20 65Z', red, wine, 3) +
      p('M21 67Q46 68 41 93Q17 90 21 67M69 54Q94 50 89 75L80 84Q69 77 69 54', cream) +
      box(15, 13, 58, 22, cream, 8) +
      at(42, 49, 0.8, star)
  )
  add(
    'gift',
    tr('丝带礼盒'),
    0,
    15,
    box(14, 38, 72, 54, fir, 6) +
      box(16, 40, 61, 48, leaf, 5) +
      box(8, 27, 84, 21, fir) +
      box(8, 25, 84, 18, sage) +
      box(41, 25, 17, 67, red) +
      box(42, 25, 5, 67, rose) +
      at(50, 24, 1.6, bow)
  )
  add(
    'bell',
    tr('金铃铛'),
    0,
    10,
    dot(50, 84, 10, brown) +
      p('M15 80L23 68Q24 24 50 24Q78 24 77 68L85 80Z', honey, brown, 3) +
      p('M25 72Q29 30 51 30Q66 35 64 72', yellow) +
      l('M35 62Q36 41 44 39', milk, 5) +
      box(12, 72, 76, 11, yellow, 5) +
      at(50, 20, 1.3, bow)
  )
  add('star', tr('星星挂灯'), 0, 10, l('M50 4V30', brown, 4) + at(50, 56, 2.8, star) + at(50, 24, 0.75, bow))
  const gingerLine = 'M33 86L50 60L67 86M19 42L50 52L81 42'
  add(
    'ginger',
    tr('姜饼人'),
    1,
    12,
    l(gingerLine, brown, 24) +
      l(gingerLine, camel, 19) +
      box(37, 42, 26, 30, camel) +
      dot(50, 27, 24, brown) +
      dot(50, 26, 22, camel) +
      at(0, -16, 1, smile) +
      at(50, 50, 0.7, bow) +
      dot(50, 61, 3, cream) +
      dot(50, 70, 3, cream) +
      l('M25 54l6 -16M74 54l-6 -16M29 76l14 9M71 76l-14 9', cream, 4)
  )
  add(
    'cake',
    tr('草莓蛋糕'),
    1,
    13,
    dot(50, 81, 46, ice, 11) +
      box(12, 38, 76, 45, camel, 9) +
      box(12, 61, 76, 9, cream) +
      p(
        'M12 41Q50 28 88 41V55Q84 67 77 57L73 49Q67 46 64 55Q59 61 55 52Q50 46 46 56Q40 67 34 56Q28 45 24 54Q14 62 12 54Z',
        milk
      ) +
      row(3, (i) => at(i * 21 - 21, 5 - 6 * (i % 2), 1, berry + dot(55, 22, 6, leaf, 3)))
  )
  add('mint', tr('薄荷糖'), 1, 10, at(-38, -38, 1.76, candy))
  add(
    'cane',
    tr('拐杖糖'),
    1,
    11,
    l('M31 87V31C31 3 77 3 77 35', red, 22) +
      l('M22 77l18 8M22 57l18 8M22 37l18 8M26 16l15 11M51 5l-1 17M78 17l-16 11', cream, 8) +
      at(31, 54, 1, bow)
  )
  add(
    'cocoa',
    tr('热可可'),
    1,
    11,
    l('M34 26q-7 -6 0 -16M53 26q-6 -9 1 -20', cream, 4) +
      l('M72 45Q105 40 85 68L70 70', fir, 9) +
      box(12, 34, 65, 57, leaf, 12) +
      dot(44, 36, 32, cream, 8) +
      dot(44, 36, 28, brown, 6) +
      box(32, 29, 10, 10, milk) +
      box(45, 26, 11, 11, cream) +
      at(44, 65, 0.99, star)
  )
  add(
    'house',
    tr('糖霜小屋'),
    1,
    15,
    p('M13 91V42L50 11L87 42V91Z', camel, brown, 4) +
      l('M7 48L50 9L93 48', cream, 11) +
      box(39, 56, 22, 36, brown, 9) +
      mirror(box(19, 53, 15, 20, yellow) + box(17, 73, 19, 5, cream)) +
      at(17, 1, 0.66, candy) +
      dot(55, 77, 2, yellow)
  )
  add(
    'chair',
    tr('绒布沙发'),
    2,
    19,
    mirror(box(17, 75, 9, 21, brown)) +
      box(12, 10, 76, 69, wine, 19) +
      box(15, 10, 70, 56, red, 16) +
      mirror(dot(33, 32, 4, wine) + box(4, 44, 18, 39, rose, 8)) +
      box(19, 58, 62, 27, wine, 6) +
      box(20, 55, 60, 17, rose, 6) +
      box(34, 28, 32, 30, cream, 7) +
      at(50, 42, 0.77, star)
  )
  add(
    'lamp',
    tr('落地灯'),
    2,
    15,
    dot(50, 90, 24, brown, 6) +
      box(46, 31, 8, 60, brown) +
      box(48, 32, 3, 58, yellow) +
      dot(50, 12, 8, honey) +
      p('M14 50L29 10H71L86 50Z', yellow, honey, 3) +
      p('M38 10L26 49H46L49 10Z', cream) +
      l('M15 49H85', brown, 5) +
      l('M72 51V67', brown, 2) +
      dot(72, 69, 4, red)
  )
  add(
    'fire',
    tr('暖炉'),
    2,
    24,
    box(10, 24, 80, 67, clay) +
      row(5, (i) => box(12, 30 + i * 12, 76, 2, camel)) +
      p('M24 88V61A26 26 0 0 1 76 61V88Z', dark, brown, 4) +
      p('M50 84Q25 84 36 56L44 66L52 42Q73 69 61 79Z', rose) +
      p('M50 84Q34 78 51 61Q66 80 50 84', yellow) +
      box(4, 14, 92, 13, brown) +
      box(3, 11, 94, 9, camel) +
      box(3, 86, 94, 9, brown) +
      l('M12 22Q50 45 88 22', fir, 8) +
      at(50, 31, 0.8, bow)
  )
  add(
    'clock',
    tr('布谷鸟钟'),
    2,
    12,
    box(23, 27, 54, 44, brown) +
      box(27, 28, 46, 41, camel) +
      l('M12 35L50 9L88 35', wine, 9) +
      dot(50, 47, 18, cream) +
      l('M50 35V47L61 49M50 71V87', dark, 4) +
      dot(50, 87, 9, yellow)
  )
  add(
    'rug',
    tr('花纹地毯'),
    2,
    26,
    dot(50, 50, 49, red, 23) +
      dot(50, 50, 44, cream, 19) +
      dot(50, 50, 40, wine, 17) +
      row(5, (i) => at(i * 15 + 20, 50, i === 2 ? 0.8 : 0.4, star))
  )
  add(
    'books',
    tr('故事书架'),
    2,
    17,
    box(10, 13, 80, 78, brown) +
      row(
        2,
        (j) =>
          row(6, (i) => {
            let h = 22 + ((i + j * 2) % 3) * 4
            return (
              box(15 + 12 * i, 47 + j * 35 - h, 10, h, [red, yellow, leaf, sky][(j + i) % 4], 1) +
              box(16 + 12 * i, 39 + j * 35, 8, 3, cream, 1)
            )
          }) + box(7, 47 + j * 35, 86, 7, camel)
      )
  )
  const body = (c) => dot(50, 72, 28, c, 22) + dot(50, 74, 17, cream, 14) + mirror(dot(30, 86, 12, c, 9))
  add(
    'cat',
    tr('橘猫'),
    3,
    14,
    l('M65 80Q95 78 88 54', camel, 13) +
      body(camel) +
      mirror(p('M18 36L18 9L43 25Z', camel) + p('M22 28V16L33 26Z', rose)) +
      dot(50, 40, 34, camel, 24) +
      l('M43 18L45 26M57 18L55 26', clay, 5) +
      dot(50, 50, 12, cream, 9) +
      smile +
      at(50, 65, 0.69, bow)
  )
  add(
    'bear',
    tr('绒绒熊'),
    3,
    14,
    body(tan) +
      mirror(dot(25, 22, 14, tan) + dot(25, 22, 8, camel)) +
      dot(50, 40, 32, tan, 25) +
      dot(50, 51, 15, cream, 11) +
      smile +
      dot(50, 46, 4, brown, 3) +
      at(50, 66, 0.83, bow)
  )
  add(
    'snowman',
    tr('雪人'),
    3,
    15,
    l('M10 49L90 74M15 76L87 47', brown, 5) +
      dot(50, 72, 30, ice, 24) +
      dot(48, 71, 28, milk, 23) +
      dot(50, 38, 23, milk) +
      smile +
      p('M48 46L64 48L48 51', clay) +
      box(23, 16, 54, 8, dark) +
      box(32, 3, 36, 17, dark) +
      box(32, 11, 36, 6, red) +
      box(24, 57, 52, 9, red) +
      box(59, 62, 10, 21, red) +
      dot(48, 76, 3, brown) +
      dot(48, 85, 3, brown)
  )
  add(
    'bunny',
    tr('小白兔'),
    3,
    13,
    body(ice) +
      mirror(dot(35, 24, 10, milk, 22) + dot(35, 23, 5, '#ffb39a', 15)) +
      dot(50, 46, 30, milk, 22) +
      smile +
      at(50, 68, 0.67, bow)
  )
  add(
    'deer',
    tr('驯鹿'),
    3,
    15,
    body(tan) +
      mirror(l('M37 35L22 15V6M24 18L12 12', brown, 6) + dot(22, 34, 13, camel, 8)) +
      dot(50, 43, 28, tan, 24) +
      dot(50, 55, 17, cream, 11) +
      smile +
      bead(50, 51, 7, red) +
      at(50, 67, 0.7, bow)
  )
  add(
    'penguin',
    tr('企鹅'),
    3,
    13,
    mirror(dot(34, 88, 13, honey, 6)) +
      dot(50, 53, 34, dark, 39) +
      dot(50, 69, 24, cream, 18) +
      mirror(dot(40, 44, 15, cream, 17)) +
      smile +
      p('M42 49H58L50 56Z', honey) +
      box(19, 57, 62, 9, red) +
      box(58, 62, 11, 19, red)
  )
  const indigo = '#2d3c63',
    blue = '#39678a',
    violet = '#9170ab',
    blush = '#eea494'
  const rotate = (angle, art) => '<g transform="rotate(' + angle + ' 50 50)">' + art + '</g>'
  const flakes = (x, y, k) =>
    at(
      x,
      y,
      k,
      row(
        6,
        (i) => '<g transform="rotate(' + i * 60 + ')">' + l('M0 0V-18M-5 -14L0 -8L5 -14', milk, 2.6) + '</g>'
      )
    )
  const leafPair = mirror(p('M50 61Q20 75 6 42Q42 36 50 61', fir) + l('M16 46L49 61', sage, 2))
  const woodSlat = (x, y, w, h) =>
    box(x, y, w, h, brown) + box(x + 1, y, w - 2, h - 3, camel) + box(x + 2, y, w - 4, 2, cream)
  const pastry = (x, y, c) =>
    at(
      x,
      y,
      1,
      dot(0, 0, 11, brown) +
        dot(0, -1, 10, camel) +
        dot(0, -2, 8, c) +
        dot(0, -2, 4, red) +
        dot(-1, -3, 1, milk)
    )
  add(
    'mixer',
    tr('厨师机'),
    4,
    15,
    box(10, 80, 80, 13, wine, 5) +
      box(11, 78, 78, 10, rose, 5) +
      box(16, 20, 19, 60, red, 8) +
      box(20, 29, 4, 38, rose) +
      l('M64 28V50M52 53Q52 36 64 38Q76 38 76 52', ice, 4) +
      p('M37 50H91Q90 79 65 80Q38 80 37 50', sky) +
      p('M40 53H83Q81 74 60 76Q43 73 40 53', ice) +
      l('M46 57L51 66M38 51H90', milk, 3) +
      box(10, 8, 75, 25, red, 11) +
      box(12, 9, 70, 18, rose, 8) +
      bead(26, 21, 8, honey) +
      dot(26, 21, 4, cream) +
      l('M48 13H70', cream, 3)
  )
  add(
    'tray',
    tr('曲奇盘'),
    4,
    12,
    box(4, 16, 92, 68, brown, 8) +
      box(4, 13, 92, 66, ice, 8) +
      box(9, 18, 82, 56, sky, 6) +
      row(6, (i) => pastry(23 + (i % 3) * 27, 33 + Math.floor(i / 3) * 27, i % 2 ? cream : yellow))
  )
  add(
    'jar',
    tr('蜂蜜罐'),
    4,
    10,
    box(19, 25, 62, 68, brown, 15) +
      box(22, 22, 56, 67, honey, 12) +
      box(24, 29, 43, 57, yellow, 10) +
      box(19, 47, 62, 22, cream, 5) +
      dot(44, 56, 7, ice) +
      dot(56, 56, 7, ice) +
      dot(50, 60, 12, brown, 7) +
      box(46, 53, 5, 14, yellow) +
      p('M21 12H79L86 32L77 39L64 34L50 39L36 34L23 39L14 32Z', red) +
      l('M30 14L26 33M48 14V36M69 14L74 33', rose, 6) +
      box(17, 10, 66, 9, cream) +
      at(50, 24, 0.65, bow)
  )
  add(
    'teapot',
    tr('茶壶'),
    4,
    12,
    l('M72 40Q99 31 93 54Q91 68 74 68', fir, 6) +
      p('M31 48L5 33Q14 72 29 72', leaf, fir, 3) +
      dot(49, 60, 32, fir, 29) +
      dot(45, 57, 27, leaf, 26) +
      box(26, 81, 46, 7, honey) +
      p('M23 38Q48 10 74 38Z', leaf, fir, 3) +
      l('M25 38H73', yellow, 4) +
      bead(49, 22, 7, yellow) +
      at(49, 59, 0.85, star) +
      l('M18 48L12 41', cream, 2)
  )
  add(
    'pie',
    tr('苹果派'),
    4,
    12,
    p('M7 50H93L80 80H20Z', clay) +
      dot(50, 52, 44, honey, 26) +
      dot(50, 49, 38, red, 20) +
      row(3, (i) =>
        l(
          'M' +
            (13 + 13 * i) +
            ' ' +
            (46 - i * 6) +
            'l35 29M' +
            (87 - 13 * i) +
            ' ' +
            (46 - i * 6) +
            'l-35 29',
          yellow,
          5
        )
      ) +
      row(24, (i) =>
        dot(50 + Math.sin((i * Math.PI) / 12) * 40, 52 + Math.cos((i * Math.PI) / 12) * 21, 5, camel)
      ) +
      l('M40 25q-7 -8 0 -16M58 20q-5 -7 0 -15', cream, 3)
  )
  add(
    'pudding',
    tr('圣诞布丁'),
    4,
    12,
    dot(50, 81, 46, ice, 11) +
      p('M12 73Q12 28 50 28Q88 28 88 73Q50 92 12 73', brown) +
      row(5, (i) => dot(22 + 14 * i, 67 + (i % 2) * 5, 3, honey)) +
      p(
        'M12 60Q18 19 50 24Q87 21 88 62Q83 75 78 54Q72 41 67 55Q61 75 55 50Q42 38 39 57Q33 71 27 53Q19 49 12 60',
        milk
      ) +
      at(15, -9, 0.7, leafPair + berry)
  )
  add(
    'telescope',
    tr('望远镜'),
    5,
    22,
    l('M20 93L47 48L74 93M47 48V90', brown, 6) +
      l('M19 90L47 48L73 90', camel, 3) +
      rotate(
        -26,
        box(6, 39, 35, 9, dark) +
          box(8, 36, 6, 15, yellow) +
          box(22, 33, 38, 21, blue) +
          box(38, 28, 46, 29, indigo) +
          box(42, 31, 35, 7, blue) +
          box(34, 27, 8, 31, honey) +
          box(77, 24, 10, 36, yellow) +
          dot(87, 42, 5, blue, 16) +
          dot(87, 36, 2, cream, 6)
      ) +
      bead(47, 48, 8, yellow)
  )
  add(
    'moon',
    tr('月牙灯'),
    5,
    16,
    l('M43 2V18', honey, 3) +
      p('M48 12Q22 66 89 62Q78 95 38 87Q-1 75 12 34Q22 12 48 12', yellow, honey, 3) +
      p('M40 18Q8 45 25 70Q-5 37 40 18', cream) +
      at(70, 33, 1.1, star) +
      at(49, 50, 0.42, star) +
      at(90, 16, 0.4, star)
  )
  add(
    'lantern',
    tr('提灯'),
    5,
    12,
    dot(50, 20, 14, indigo) +
      dot(50, 20, 10, honey) +
      p('M15 35L50 14L85 35Z', blue, indigo, 4) +
      box(22, 34, 56, 54, indigo) +
      box(28, 38, 44, 44, yellow) +
      dot(49, 61, 18, cream) +
      p('M50 71Q37 67 49 46Q64 61 50 71', rose) +
      box(42, 66, 16, 16, milk) +
      l('M27 38L40 60L27 80M73 38L60 60L73 80', indigo, 3) +
      box(15, 32, 70, 6, honey) +
      box(13, 84, 74, 10, blue) +
      box(17, 84, 66, 3, honey)
  )
  add(
    'globe',
    tr('水晶球'),
    5,
    14,
    dot(50, 42, 39, blue) +
      dot(50, 42, 36, ice) +
      dot(48, 43, 32, sky) +
      dot(61, 26, 9, cream) +
      row(9, (i) => dot(26 + i * 6, 24 + ((i * 11) % 24), 1.5, cream)) +
      p('M28 55L42 28L56 55H51L61 64H23L34 55Z', fir) +
      p('M21 56Q33 50 50 57T80 56Q70 84 36 75Z', milk) +
      l('M24 34Q29 20 43 16', milk, 5) +
      box(26, 74, 48, 15, brown) +
      box(18, 85, 64, 9, honey) +
      at(50, 82, 0.65, star)
  )
  add(
    'fairy',
    tr('星精灵'),
    5,
    13,
    mirror(p('M43 54Q-2 13 8 57Q11 73 32 72Q17 90 43 81Z', ice, sky, 2)) +
      p('M47 50L21 88Q50 96 80 88L53 50Z', violet, indigo, 2) +
      dot(50, 39, 22, camel) +
      dot(50, 43, 17, cream) +
      at(10, 8, 0.8, smile) +
      p('M25 35L57 6L70 32Z', indigo) +
      at(58, 12, 0.66, star) +
      at(50, 77, 0.72, star)
  )
  add(
    'cloud',
    tr('星云挂饰'),
    5,
    17,
    row(
      3,
      (i) =>
        l('M' + (22 + 28 * i) + ' 42v' + (21 + 13 * (i % 2)), yellow, 2) +
        at(22 + 28 * i, 67 + 13 * (i % 2), 0.8, star)
    ) +
      dot(24, 36, 19, ice) +
      dot(48, 27, 23, milk) +
      dot(74, 35, 20, ice) +
      box(16, 24, 67, 27, milk, 12) +
      at(13, 6, 0.75, smile)
  )
  add(
    'skis',
    tr('滑雪板'),
    6,
    22,
    mirror(
      rotate(
        28,
        box(37, 2, 14, 96, wine, 7) +
          box(39, 3, 10, 92, rose, 5) +
          box(37, 17, 14, 9, cream) +
          box(37, 26, 14, 6, yellow) +
          box(38, 48, 12, 20, dark) +
          box(40, 50, 8, 8, ice)
      )
    )
  )
  add(
    'skates',
    tr('冰鞋'),
    6,
    14,
    l('M21 75V88M65 75V88M9 89H80q13 0 12 -10', sky, 6) +
      p('M13 12H54V42L72 56Q92 57 87 75H13Z', milk, blue, 3) +
      box(9, 11, 50, 13, red) +
      box(12, 71, 77, 7, brown) +
      l('M38 31H55M40 40H56M46 50L61 46M56 59L68 51', red, 4) +
      at(24, 44, 0.6, star)
  )
  add(
    'sled',
    tr('小雪橇'),
    6,
    18,
    l('M20 54V74H82Q97 74 93 60M67 55V74', wine, 6) +
      l('M15 27V53H80L86 42', red, 6) +
      woodSlat(6, 16, 24, 12) +
      woodSlat(7, 30, 23, 11) +
      woodSlat(9, 45, 77, 12) +
      at(52, 34, 0.74, bow)
  )
  add(
    'mittens',
    tr('手套'),
    6,
    12,
    l('M23 35Q47 -20 78 35', cream, 3) +
      mirror(
        rotate(
          -10,
          p('M11 38H36L46 61Q50 74 38 70Q36 95 18 88Q3 84 8 56Z', red, wine, 2) +
            box(7, 29, 34, 13, cream, 6) +
            flakes(23, 64, 0.7)
        )
      )
  )
  add(
    'snowflake',
    tr('冰晶'),
    6,
    11,
    row(6, (i) =>
      rotate(
        i * 60,
        l('M50 50V7M37 14L50 27L63 14M40 31L50 40L60 31', ice, 6) +
          l('M50 50V7M37 14L50 27L63 14M40 31L50 40L60 31', milk, 2)
      )
    ) + bead(50, 50, 10, sky)
  )
  add(
    'scarf',
    tr('格围巾'),
    6,
    13,
    mirror(
      rotate(
        14,
        box(19, 33, 24, 55, red) +
          row(3, (i) => box(19, 47 + i * 15, 24, 5, yellow)) +
          row(5, (i) => box(19 + i * 5, 86, 4, 10, wine))
      )
    ) +
      box(8, 9, 84, 29, wine, 11) +
      box(11, 7, 78, 24, red, 11) +
      row(5, (i) => box(18 + i * 14, 8, 5, 23, honey)) +
      l('M11 20H89', cream, 3)
  )
  const pot =
    box(17, 58, 66, 13, clay) +
    box(22, 69, 56, 25, tan, 6) +
    box(26, 76, 48, 7, camel) +
    box(20, 59, 60, 5, camel) +
    at(50, 80, 0.56, star)
  const frond =
    p('M50 62Q32 22 50 3Q70 23 50 62', leaf, fir, 2) + l('M50 55V18M50 39L58 30M50 31L43 23', sage, 2)
  add('fern', tr('蕨草盆栽'), 7, 15, mirror(rotate(-66, frond) + rotate(-33, frond)) + frond + pot)
  add(
    'poinsettia',
    t('圣诞红', 'Poinsettia', 'Weihnachtsstern', 'Poinsettia', 'Stella di Natale'),
    7,
    15,
    leafPair +
      pot +
      at(
        4,
        -9,
        0.92,
        row(8, (i) => rotate(i * 45, p('M50 50Q30 26 50 8Q68 26 50 50', i % 2 ? red : rose, wine, 1.3))) +
          bead(50, 50, 10, yellow)
      )
  )
  add(
    'hanging',
    tr('常春藤'),
    7,
    16,
    l('M21 44L50 2L79 44M50 3V46', yellow, 2) +
      p('M13 41H87Q80 92 27 71Z', camel, brown, 2) +
      l('M20 56H79', cream, 4) +
      row(6, (i) =>
        at(
          19 + 12 * i,
          37,
          1,
          l('M0 0v' + (21 + (i % 3) * 14), fir, 2) +
            row(3 + (i % 3), (j) => dot(j % 2 ? 4 : -4, j * 13, 7, j % 2 ? leaf : sage, 6))
        )
      )
  )
  add(
    'table',
    tr('木餐桌'),
    7,
    29,
    mirror(box(14, 51, 9, 40, brown) + box(15, 59, 4, 28, camel)) +
      woodSlat(7, 49, 86, 15) +
      woodSlat(2, 41, 96, 12) +
      box(35, 41, 30, 34, wine) +
      box(39, 41, 22, 33, red) +
      at(50, 61, 0.6, star)
  )
  add(
    'bench',
    tr('花园长椅'),
    7,
    25,
    mirror(l('M12 81L17 31M17 61Q-3 41 20 48', fir, 5) + box(24, 64, 6, 12, fir)) +
      woodSlat(13, 26, 74, 12) +
      woodSlat(13, 39, 74, 12) +
      woodSlat(10, 55, 80, 12) +
      p('M34 54L32 31L60 29L64 54Z', cream, honey, 2) +
      at(48, 42, 0.74, star)
  )
  add(
    'watering',
    tr('洒水壶'),
    7,
    13,
    l('M65 50Q91 11 95 46Q97 65 69 69M35 39Q36 11 57 18Q72 21 72 43', fir, 6) +
      p('M40 57L13 34L8 41L36 80Z', sage, fir, 3) +
      box(31, 38, 46, 48, leaf, 6) +
      box(29, 39, 50, 6, sage) +
      box(31, 78, 46, 6, fir) +
      at(54, 61, 0.82, star) +
      l('M4 45L19 30', yellow, 7)
  )
  return list
}
