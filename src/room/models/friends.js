/** @file 小屋里的木雕伙伴、雪具和观星小物。局部坐标以底面中心为原点，正面朝向 +Z。 */

const quarterTurn = Math.PI / 2,
  sides = [-1, 1],
  midnight = '#233454',
  blue = '#39678a',
  blush = '#f49280'

/**
 * 用编辑器对应的色板构造立体摆件。没有对应造型的编号交给其他模型组处理。
 * @param {string} id 摆件目录中的编号。
 * @param {Object} kit 共用的配色和几何绘制工具。
 * @returns {void}
 */
export function friends(id, kit) {
  const { inks, ball, box, cyl, ring, rod, star } = kit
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
  ] = inks

  // 眼睛和双颊贴着脸的曲面，两个高光偏向同一侧。
  function face(y, z, scale = 1) {
    for (const s of sides) {
      const x = s * 0.104 * scale
      ball(dark, x, y, z, 0.029 * scale, 0.035 * scale, 0.021 * scale)
      ball(milk, x - 0.008 * scale, y + 0.011 * scale, z + 0.018 * scale, 0.009 * scale)
      ball(
        blush,
        1.5 * x,
        y - 0.054 * scale,
        z - 0.033 * scale,
        0.041 * scale,
        0.021 * scale,
        0.018 * scale,
        0,
        s * 0.43
      )
    }
  }

  function bow(y, z) {
    for (const s of sides) {
      ball(red, s * 0.064, y + 0.01, z, 0.073, 0.056, 0.036, 0, 0, s * 0.32)
      box(wine, s * 0.046, y - 0.047, z, 0.049, 0.114, 0.02, 0, 0, s * 0.52)
    }
    ball(yellow, 0, y, z + 0.03, 0.04)
  }

  // 共用坐姿，脚掌向外翻，腹部和四肢各自有厚度，背后露出尾巴。
  if (id === 'cat' || id === 'bear' || id === 'bunny' || id === 'deer') {
    const fur = id === 'cat' ? camel : id === 'bunny' ? milk : tan
    const y = { cat: 0.6, bear: 0.6, bunny: 0.548, deer: 0.56 }[id]
    const size = id === 'bunny' || id === 'deer' ? 0.91 : 1
    ball(fur, 0, 0.235, -0.014, 0.254, 0.235, 0.216)
    ball(id === 'bunny' ? ice : cream, 0, 0.214, 0.139, 0.16, 0.163, 0.086)
    for (const s of sides) {
      ball(fur, s * 0.222, 0.257, 0.077, 0.074, 0.139, 0.083, -0.48, 0, -s * 0.27)
      ball(fur, s * 0.166, 0.096, 0.126, 0.114, 0.096, 0.127)
      ball(id === 'deer' ? brown : cream, s * 0.17, 0.091, 0.242, 0.062, 0.051, 0.021)
    }
    if (id !== 'cat') ball(id === 'bear' ? tan : milk, 0, 0.146, -0.214, id === 'bunny' ? 0.103 : 0.078)
    ball(fur, 0, y, 0, 0.315 * size, 0.249 * size, 0.25 * size)
    face(y + 0.005, 0.236 * size, size)
    ball(cream, 0, y - 0.082, 0.222 * size, 0.133 * size, 0.093 * size, 0.073 * size)
    const snout = 0.295 * size
    for (const s of sides) {
      rod(dark, 0, y - 0.08, snout, s * 0.025, y - 0.105, snout - 0.004, 0.007)
      rod(dark, s * 0.025, y - 0.105, snout - 0.004, s * 0.051, y - 0.09, snout - 0.006, 0.007)
    }
    if (id === 'deer') {
      ball(red, 0, y - 0.055, snout, 0.064)
      ball(cream, -0.019, y - 0.031, snout + 0.055, 0.012)
    } else {
      ball(id === 'bunny' ? blush : dark, 0, y - 0.061, snout, 0.038, 0.026, 0.023)
    }
    ball(wine, 0, y - 0.234, 0.148, 0.101, 0.04, 0.059)
    bow(y - 0.234, 0.207)
    if (id === 'cat') {
      for (const s of sides) {
        cyl(camel, s * 0.202, 0.796, 0, 0.012, 0.129, 0.212, 0, 0, -s * 0.25, 6)
        cyl(blush, s * 0.216, 0.807, 0.045, 0.006, 0.074, 0.121, 0, 0, -s * 0.25, 6)
        ball(clay, s * 0.057, 0.79, 0.148, 0.024, 0.077, 0.015, -0.84, 0, s * 0.14)
        for (const dy of [-0.015, 0.022]) {
          rod(brown, s * 0.122, 0.503 + dy * 0.42, 0.186, s * 0.318, 0.504 + dy * 1.55, 0.213, 0.006)
        }
      }
      // 尾巴绕出身体，弯曲处用同色木珠衔接。
      const tail = [
        [0.08, 0.128],
        [0.306, 0.152],
        [0.389, 0.227],
        [0.406, 0.322],
        [0.381, 0.389],
      ]
      for (let i = 1; i < tail.length; i++) {
        const [x, h] = tail[i],
          [lastX, lastH] = tail[i - 1]
        const ink = i === 4 ? cream : i === 2 ? clay : camel
        rod(ink, lastX, lastH, -0.086, x, h, -0.086, 0.052)
        ball(ink, x, h, -0.086, 0.052)
      }
    }
    for (const s of sides) {
      if (id === 'bear') {
        ball(tan, s * 0.233, 0.772, -0.023, 0.128, 0.127, 0.092)
        ball(camel, s * 0.236, 0.782, 0.047, 0.082, 0.079, 0.034)
      }
      if (id === 'bunny') {
        ball(milk, s * 0.124, 0.803, -0.023, 0.092, 0.195, 0.072, 0, 0, -s * 0.17)
        ball('#ffb39a', s * 0.13, 0.826, 0.034, 0.05, 0.132, 0.025, 0, 0, -s * 0.17)
      }
      if (id === 'deer') {
        ball(camel, s * 0.272, 0.664, -0.009, 0.131, 0.068, 0.062, 0, 0, s * 0.35)
        ball(cream, s * 0.293, 0.672, 0.039, 0.076, 0.035, 0.018, 0, 0, s * 0.35)
        rod(brown, s * 0.116, 0.706, -0.059, s * 0.236, 0.86, -0.04, 0.033)
        for (const [x, h] of [
          [0.222, 0.968],
          [0.353, 0.91],
        ]) {
          rod(brown, s * 0.23, 0.85, -0.04, s * x, h, -0.048, 0.028)
          ball(brown, s * x, h, -0.048, 0.028)
        }
      }
    }
  }

  function scarf(y, radius) {
    cyl(red, 0, y, 0, radius, radius + 0.01, 0.088, 0, 0, 0, 18)
    ring(rose, 0, y + 0.037, 0, radius - 0.005, 0.013, quarterTurn)
    box(red, 0.122, y - 0.111, radius - 0.009, 0.101, 0.231, 0.052, 0, 0, 0.1, 0.012)
    box(cream, 0.13, y - 0.179, radius + 0.018, 0.101, 0.02, 0.009, 0, 0, 0.1)
  }

  if (id === 'snowman') {
    ball(milk, 0, 0.249, 0, 0.296, 0.249, 0.263)
    ball(milk, 0, 0.598, 0, 0.231)
    for (const s of sides) {
      rod(brown, s * 0.204, 0.302, 0, s * 0.427, 0.476, 0.02, 0.022)
      rod(brown, s * 0.366, 0.431, 0.012, s * 0.36, 0.502, -0.016, 0.015)
    }
    scarf(0.42, 0.238)
    face(0.62, 0.216, 0.8)
    cyl('#ed782c', 0.026, 0.568, 0.297, 0.004, 0.039, 0.167, quarterTurn, 0, -0.34)
    for (const i of [-2, -1, 0, 1, 2]) {
      ball(dark, i * 0.027, 0.503 + i * i * 0.005, 0.211, 0.01)
    }
    for (const [y, z] of [
      [0.135, 0.232],
      [0.23, 0.263],
      [0.318, 0.251],
    ])
      ball(dark, 0, y, z, 0.024)
    cyl(midnight, 0, 0.785, 0, 0.272, 0.271, 0.043)
    cyl(midnight, 0, 0.882, 0, 0.184, 0.166, 0.175)
    cyl(red, 0, 0.833, 0, 0.174, 0.169, 0.053)
    ball(fir, 0.143, 0.866, 0.111, 0.025, 0.061, 0.018, 0, 0, -0.51)
    ball(sage, 0.078, 0.858, 0.155, 0.022, 0.054, 0.016, 0, 0, 0.91)
    ball(rose, 0.112, 0.836, 0.144, 0.033)
  }

  if (id === 'penguin') {
    ball(midnight, 0, 0.434, 0, 0.32, 0.401, 0.288)
    ball(cream, 0, 0.247, 0.161, 0.217, 0.172, 0.103)
    for (const s of sides) {
      ball(honey, s * 0.14, 0.058, 0.094, 0.126, 0.058, 0.155)
      ball(midnight, s * 0.311, 0.337, 0.01, 0.081, 0.173, 0.091, -0.27, 0, s * 0.51)
      ball(cream, s * 0.092, 0.535, 0.214, 0.144, 0.165, 0.092)
    }
    ball(midnight, 0, 0.152, -0.212, 0.098, 0.055, 0.095)
    face(0.544, 0.304, 0.95)
    cyl(honey, 0, 0.478, 0.324, 0.009, 0.066, 0.108, 1.76, 0, 0, 4)
    scarf(0.368, 0.315)
  }

  if (id === 'fairy') {
    for (const s of sides) {
      // 翅膀末端向后掠，根部藏入裙摆背面。
      ball(ice, s * 0.264, 0.391, -0.105, 0.105, 0.248, 0.062, -0.35, 0, -s * 0.91)
      ball(sky, s * 0.208, 0.223, -0.088, 0.078, 0.147, 0.058, 0, 0, s * 1.14)
      star(mint, s * 0.354, 0.458, -0.08, 0.038, 0.024)
      rod(midnight, s * 0.09, 0.334, 0.032, s * 0.197, 0.285, 0.048, 0.034)
      ball(cream, s * 0.197, 0.285, 0.049, 0.048)
    }
    cyl('#9170ab', 0, 0.191, 0, 0.097, 0.282, 0.382)
    ring(midnight, 0, 0.026, 0, 0.262, 0.022, quarterTurn)
    star(yellow, 0, 0.131, 0.222, 0.074, 0.036, -0.46)
    ball(camel, 0, 0.548, -0.023, 0.231, 0.238, 0.212)
    ball(cream, 0, 0.531, 0.067, 0.18, 0.178, 0.156)
    face(0.532, 0.209, 0.68)
    for (const s of sides) {
      rod(dark, 0, 0.463, 0.211, s * 0.035, 0.475, 0.215, 0.007)
      ball(camel, s * 0.157, 0.482, 0.116, 0.052, 0.083, 0.044)
    }
    cyl(midnight, 0.032, 0.814, 0, 0.018, 0.218, 0.239, 0, 0, -0.246)
    ring(blue, 0, 0.695, 0, 0.213, 0.027, quarterTurn)
    star(yellow, 0.067, 0.934, 0.031, 0.065, 0.047)
  }

  if (id === 'skis') {
    // 沿各自板长安放固定器和漆带，交叉处前后错开。
    for (const s of sides) {
      const angle = 0.49 * s
      function board(ink, at, offset, w, h, d, radius = 0) {
        box(
          ink,
          at * Math.sin(angle),
          0.46 + at * Math.cos(angle),
          s * 0.036 + offset,
          w,
          h,
          d,
          0,
          0,
          -angle,
          radius
        )
      }
      board(wine, 0, 0, 0.142, 0.985, 0.049, 0.021)
      board(red, 0, 0.025, 0.129, 0.97, 0.014)
      board(cream, 0.301, 0.034, 0.126, 0.078, 0.008)
      board(yellow, 0.238, 0.034, 0.126, 0.047, 0.008)
      board(rose, -0.353, 0.034, 0.126, 0.039, 0.008)
      board(midnight, -0.176, 0.056, 0.106, 0.202, 0.05, 0.014)
      for (const t of [-0.235, -0.106]) board(ice, t, 0.087, 0.115, 0.041, 0.044, 0.008)
      ball(
        red,
        Math.sin(angle) * 0.481,
        0.46 + Math.cos(angle) * 0.481,
        s * 0.036 + 0.039,
        0.072,
        0.078,
        0.042,
        0.4,
        0,
        -angle
      )
      star(cream, Math.sin(angle) * 0.397, 0.46 + Math.cos(angle) * 0.397, s * 0.036 + 0.035, 0.037, 0.009)
    }
  }

  if (id === 'skates') {
    // 冰刀前端上翘，鞋带沿鞋面从靴筒逐级向脚尖收紧。
    box(sky, -0.066, 0.026, 0, 0.802, 0.052, 0.036, 0, 0, 0, 0.011)
    ring(sky, 0.334, 0.133, 0, 0.107, 0.025, 0, 0, -quarterTurn, quarterTurn)
    for (const x of [-0.281, 0.206]) box(blue, x, 0.097, 0, 0.094, 0.12, 0.076)
    box(brown, -0.017, 0.176, 0, 0.819, 0.073, 0.333, 0, 0, 0, 0.031)
    box(milk, -0.184, 0.489, 0, 0.417, 0.578, 0.304, 0, 0, 0, 0.069)
    box(milk, -0.01, 0.313, 0, 0.768, 0.223, 0.31, 0, 0, 0, 0.079)
    box(milk, 0.05, 0.451, 0, 0.354, 0.22, 0.292, 0, 0, -0.644, 0.046)
    box(red, -0.184, 0.765, 0, 0.467, 0.125, 0.359, 0, 0, 0, 0.033)
    for (const s of sides) star(yellow, -0.24, 0.496, s * 0.155, 0.08, 0.022)
    for (const [x, y] of [
      [0.03, 0.642],
      [0.047, 0.565],
      [0.129, 0.521],
      [0.209, 0.455],
    ]) {
      rod(red, x, y, -0.117, x, y, 0.117, 0.015)
      for (const s of sides) {
        rod(red, x, y, s * 0.117, x - 0.1, y - 0.04, s * 0.157, 0.015)
        ball(honey, x - 0.1, y - 0.04, s * 0.157, 0.022)
      }
    }
  }

  if (id === 'sled') {
    // 五条座板上沿为 y=0.28，座位中心在原点正上方，供企鹅等小物坐稳。
    for (const s of sides) {
      const z = 0.195 * s
      box(wine, -0.063, 0.026, z, 0.761, 0.052, 0.056, 0, 0, 0, 0.016)
      ring(red, 0.317, 0.182, z, 0.156, 0.026, 0, 0, -quarterTurn, quarterTurn)
      ball(yellow, 0.473, 0.182, z, 0.033)
      for (const x of [-0.336, 0.276]) {
        rod(red, x, 0.034, z, x, 0.229, z, 0.027)
        ball(yellow, x, 0.203, z + s * 0.029, 0.018)
      }
      rod(red, -0.362, 0.267, z, -0.424, 0.566, z, 0.024)
      ball(yellow, -0.424, 0.566, z, 0.03)
      box(red, -0.029, 0.218, z, 0.748, 0.05, 0.06)
    }
    for (const i of [-2, -1, 0, 1, 2])
      box(i % 2 ? tan : camel, 0, 0.253, i * 0.097, 0.808, 0.054, 0.09, 0, 0, 0, 0.012)
    for (const y of [0.375, 0.503])
      box(camel, -0.36 - (y - 0.28) * 0.2, y, 0, 0.051, 0.097, 0.451, 0, 0, 0.206, 0.01)
    star(cream, -0.424, 0.449, 0, 0.079, 0.048, 0, -quarterTurn, 0)
  }

  if (id === 'telescope') {
    const feet = [
      [-0.33, -0.165],
      [0.287, -0.165],
      [-0.02, 0.279],
    ]
    for (const [x, z] of feet) {
      rod(tan, x, 0.03, z, -0.02, 0.465, 0, 0.031)
      cyl(midnight, x, 0.028, z, 0.036, 0.048, 0.056)
      rod(honey, x * 0.556 - 0.009, 0.223, z * 0.556, 0, 0.223, 0, 0.012)
    }
    cyl(brown, -0.02, 0.451, 0, 0.082, 0.098, 0.094)
    const tilt = 0.454
    // 各节共用同一根倾斜光轴。物镜前多出一截遮光筒。
    function tube(ink, at, radius, length) {
      cyl(
        ink,
        -0.02 + at * Math.cos(tilt),
        0.54 + at * Math.sin(tilt),
        0,
        radius,
        radius,
        length,
        0,
        0,
        tilt - quarterTurn,
        16
      )
    }
    tube(dark, -0.318, 0.055, 0.292)
    tube(yellow, -0.422, 0.077, 0.05)
    tube(blue, -0.155, 0.108, 0.229)
    tube(midnight, 0.158, 0.149, 0.441)
    tube(honey, -0.049, 0.159, 0.059)
    tube(yellow, 0.37, 0.179, 0.094)
    tube(blue, 0.413, 0.151, 0.018)
    tube(sky, 0.422, 0.119, 0.009)
    ball(milk, 0.343, 0.769, 0.048, 0.014, 0.039, 0.023, 0, 0, tilt)
    for (const s of sides) {
      cyl(honey, -0.022, 0.478, s * 0.14, 0.078, 0.078, 0.067, quarterTurn)
      ball(yellow, -0.022, 0.478, s * 0.176, 0.049, 0.049, 0.016)
    }
  }

  if (id === 'lantern') {
    box(blue, 0, 0.055, 0, 0.635, 0.11, 0.526, 0, 0, 0, 0.021)
    box(honey, 0, 0.111, 0, 0.597, 0.035, 0.498)
    box(midnight, 0, 0.141, 0, 0.559, 0.036, 0.461)
    cyl(milk, 0, 0.252, 0, 0.108, 0.115, 0.191)
    rod(brown, 0, 0.34, 0, 0, 0.392, 0, 0.011)
    kit.light(() => {
      ball(rose, 0, 0.418, 0, 0.077, 0.078, 0.068)
      cyl(rose, 0.014, 0.489, 0, 0.002, 0.069, 0.126, 0, 0, -0.23)
      ball(yellow, 0, 0.413, 0, 0.081, 0.059, 0.074)
    })
    for (const s of sides) {
      for (const x of [-0.236, 0.236]) {
        box(midnight, x, 0.388, s * 0.19, 0.047, 0.489, 0.047)
        for (const y of [0.155, 0.616]) rod(blue, x, y, s * 0.193, x * 0.53, 0.385, s * 0.193, 0.013)
      }
    }
    box(honey, 0, 0.631, 0, 0.647, 0.065, 0.576, 0, 0, 0, 0.018)
    cyl(blue, 0, 0.757, 0, 0.072, 0.416, 0.205, 0, Math.PI / 4, 0, 4)
    cyl(honey, 0, 0.862, 0, 0.073, 0.087, 0.041)
    ring(midnight, 0, 0.887, 0, 0.09, 0.021)
  }

  if (id === 'globe') {
    // 用浅浮雕环绕球面，背面也能看到雪林，不依赖透明材质的绘制顺序。
    cyl(honey, 0, 0.049, 0, 0.304, 0.33, 0.098, 0, 0, 0, 20)
    cyl(brown, 0, 0.144, 0, 0.261, 0.277, 0.106, 0, 0, 0, 20)
    cyl(yellow, 0, 0.213, 0, 0.293, 0.272, 0.046, 0, 0, 0, 20)
    ball(ice, 0, 0.531, 0, 0.387)
    ball(milk, 0, 0.365, 0, 0.358, 0.128, 0.358)
    for (const s of sides) {
      star(yellow, 0, 0.143, s * 0.269, 0.06, 0.021)
      const z = 0.367 * s
      cyl(fir, 0, 0.501, z, 0.032, 0.147, 0.189)
      cyl(leaf, 0, 0.605, z, 0.004, 0.117, 0.199)
      cyl(milk, 0, 0.671, z, 0.001, 0.058, 0.093)
      ball(cream, -0.177 * s, 0.672, 0.306 * s, 0.053)
      ball(milk, 0.163 * s, 0.76, 0.251 * s, 0.023, 0.089, 0.027, -0.78 * s, 0, -0.45 * s)
    }
    for (let i = 0; i < 12; i++) {
      const h = 0.024 + ((i * 47) % 126) / 1000,
        r = Math.sqrt(0.387 ** 2 - h * h),
        a = (i * Math.PI) / 6
      ball(milk, Math.sin(a) * r, 0.531 + h, Math.cos(a) * r, 0.015)
    }
  }
}
