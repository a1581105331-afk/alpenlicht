/** @file 小屋里的木制家具、节庆摆设和盆栽。坐标以摆件底部中心为原点，正面朝向 +Z。 */

const halfTurn = Math.PI,
  quarterTurn = Math.PI / 2,
  sides = [-1, 1]

/**
 * 生成带有背板、侧面和底面的立体摆件。桌面和座面高度需和小物的落点保持一致。
 * @param {string} id 摆件目录中的编号。
 * @param {Object} kit 本件摆设的调色板和几何绘制工具。
 * @returns {void}
 */
export function furniture(id, kit) {
  const { inks, box, ball, cyl, ring, rod, star } = kit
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

  // 只给经常被近距离看到的边缘做圆角。细条、木板拼缝仍使用简单方块。
  const block = (color, x, y, z, w, h, d, r) => box(color, x, y, z, w, h, d, 0, 0, 0, r)
  const band = (color, y, radius, height) => cyl(color, 0, y, 0, radius, radius, height, 0, 0, 0, 20)
  function bow(x, y, z, size) {
    for (const k of sides) {
      ball(
        red,
        x + k * size * 0.53,
        y + size * 0.12,
        z,
        size * 0.55,
        size * 0.34,
        size * 0.23,
        0,
        0,
        0.32 * k
      )
      box(
        wine,
        x + k * size * 0.36,
        y - size * 0.48,
        z - size * 0.03,
        size * 0.32,
        size,
        size * 0.14,
        0,
        0,
        0.54 * k
      )
    }
    ball(rose, x, y, z + size * 0.08, size * 0.32)
    ball(yellow, x, y, z + size * 0.38, size * 0.12)
  }

  if (id === 'tree') {
    band(brown, 0.09, 0.071, 0.18)
    cyl(clay, 0, 0.057, 0, 0.143, 0.119, 0.114)
    band(honey, 0.106, 0.146, 0.029)
    // 每一层都有下檐和独立的垂挂灯带。灯珠贴在锥面外侧，绕到背后也能看见。
    for (let tier = 0; tier < 3; tier++) {
      const y = 0.18 + tier * 0.196,
        r = 0.417 - tier * 0.096,
        h = 0.407 - tier * 0.038,
        n = 18 - tier * 3
      cyl(fir, 0, y - 0.022, 0, r, r * 0.69, 0.044, 0, 0, 0, n)
      cyl([fir, leaf, sage][tier], 0, y + h / 2, 0, 0.009, r, h, 0, 0, 0, n)
      const light = (i) => {
        const a = (i * 2 * halfTurn) / n + tier * 0.43
        const lift = (i % 3 ? 0.059 : 0.122) * (1 - tier * 0.12)
        const radius = r * (1 - lift / h) + 0.015
        return [radius * Math.cos(a), y + lift, radius * Math.sin(a)]
      }
      for (let i = 0; i < n; i++) {
        const [x, level, z] = light(i)
        rod(yellow, x, level, z, ...light(i + 1), 0.006)
        if (!(i % 2)) {
          const size = 0.039 - tier * 0.005,
            reach = 1 + 0.034 / Math.hypot(x, z)
          rod(honey, x, level, z, x * reach, level - 0.027, z * reach, 0.009)
          kit.light(() =>
            ball([rose, yellow, milk, red][(i / 2 + tier) % 4], x * reach, level - 0.043, z * reach, size)
          )
        }
      }
    }
    kit.light(() => {
      star(honey, 0, 0.895, 0, 0.105, 0.045)
      for (const k of sides) star(yellow, 0, 0.895, 0.023 * k, 0.082, 0.016)
    })
  }

  if (id === 'gift') {
    block(leaf, 0, 0.289, 0, 0.926, 0.578, 0.822, 0.044)
    block(fir, 0, 0.545, 0, 0.96, 0.06, 0.85, 0.016)
    block(sage, 0, 0.65, 0, 0.986, 0.166, 0.876, 0.025)
    // 两根缎带从盒底绕过盖沿，十字交叠处用金色纽扣扣合。
    box(red, 0, 0.278, 0, 0.154, 0.556, 0.838)
    box(red, 0, 0.278, 0, 0.94, 0.556, 0.154)
    box(red, 0, 0.65, 0, 0.164, 0.179, 0.891)
    box(red, 0, 0.65, 0, 1, 0.181, 0.164)
    for (const k of sides) {
      ring(red, k * 0.14, 0.843, 0, 0.117, 0.038, 0.79, 0.09 * k, 0)
      box(rose, k * 0.186, 0.752, 0, 0.392, 0.018, 0.075, 0, -0.53, 0)
      box(camel, 0, 0.372, k * 0.43, 0.163, 0.163, 0.039, 0, 0, 0.785, 0.016)
      star(cream, 0, 0.372, k * 0.456, 0.075, 0.015)
    }
    ball(yellow, 0, 0.832, 0, 0.087)
  }

  if (id === 'chair') {
    for (const x of sides) {
      for (const z of sides) {
        cyl(brown, x * 0.34, 0.098, z * 0.277, 0.059, 0.044, 0.196)
        cyl(honey, x * 0.34, 0.025, z * 0.277, 0.051, 0.046, 0.035)
      }
    }
    block(wine, 0, 0.239, 0, 0.873, 0.192, 0.725, 0.072)
    block(red, 0, 0.587, -0.291, 0.886, 0.726, 0.23, 0.102)
    block(wine, 0, 0.638, -0.19, 0.763, 0.55, 0.137, 0.067)
    block(red, 0, 0.644, -0.164, 0.728, 0.506, 0.137, 0.064)
    // 座垫顶面 y=0.43，前半留给小熊和兔子。
    block(rose, 0, 0.36, 0.107, 0.71, 0.14, 0.572, 0.063)
    for (const k of sides) {
      block(red, k * 0.405, 0.384, 0.054, 0.19, 0.416, 0.69, 0.085)
      block(rose, k * 0.405, 0.554, 0.059, 0.184, 0.148, 0.684, 0.073)
      for (const y of [0.58, 0.762]) ball(wine, k * 0.215, y, -0.092, 0.024, 0.024, 0.012)
      for (const y of [0.283, 0.36, 0.437]) ball(honey, k * 0.406, y, 0.398, 0.014)
    }
    box(cream, 0, 0.626, -0.075, 0.344, 0.34, 0.115, -0.09, 0, -0.07, 0.056)
    star(honey, 0, 0.623, -0.012, 0.122, 0.024, -0.09, 0, -0.07)
  }

  if (id === 'lamp') {
    cyl(brown, 0, 0.032, 0, 0.225, 0.26, 0.064, 0, 0, 0, 20)
    band(honey, 0.07, 0.19, 0.02)
    cyl(tan, 0, 0.109, 0, 0.064, 0.134, 0.068)
    band(brown, 0.421, 0.038, 0.634)
    for (const y of [0.158, 0.526]) {
      band(honey, y, 0.052, 0.053)
      ball(camel, 0, y + 0.024, 0, 0.062, 0.063, 0.062)
    }
    kit.light(() => {
      cyl(yellow, 0, 0.739, 0, 0.204, 0.36, 0.395, 0, 0, 0, 20)
      for (let i = 0; i < 10; i++) {
        const a = (i * halfTurn) / 5,
          x = Math.cos(a),
          z = Math.sin(a)
        rod(cream, x * 0.2, 0.93, z * 0.2, x * 0.355, 0.546, z * 0.355, 0.012)
      }
    })
    band(honey, 0.931, 0.215, 0.028)
    band(brown, 0.542, 0.366, 0.035)
    ball(honey, 0, 0.951, 0, 0.049)
    rod(brown, 0.224, 0.54, 0.115, 0.224, 0.36, 0.115, 0.008)
    ball(red, 0.224, 0.35, 0.115, 0.038)
  }

  if (id === 'fire') {
    // 炉口做成有纵深的拱洞，火焰与木柴在砌体内部。
    block(brown, 0, 0.052, 0, 1, 0.104, 0.478, 0.018)
    box(clay, 0, 0.435, -0.171, 0.862, 0.678, 0.076)
    box(dark, 0, 0.366, -0.125, 0.56, 0.54, 0.026)
    box(clay, 0, 0.704, 0, 0.86, 0.144, 0.408)
    for (const k of sides) {
      box(brown, k * 0.346, 0.4, 0, 0.17, 0.604, 0.409)
      for (let i = 0; i < 5; i++)
        block(i % 2 ? clay : tan, 0.348 * k, 0.16 + i * 0.113, 0.002, 0.174, 0.11, 0.42, 0.009)
    }
    for (let i = -4; i <= 4; i++) {
      const a = (i * halfTurn) / 9
      box(
        i === 0 ? camel : tan,
        0.3 * Math.sin(a),
        0.351 + 0.3 * Math.cos(a),
        0.053,
        0.102,
        0.122,
        0.337,
        0,
        0,
        -a,
        0.009
      )
    }
    box(brown, 0, 0.768, 0, 0.936, 0.084, 0.438)
    block(camel, 0, 0.833, 0, 1, 0.094, 0.48, 0.018)
    for (const k of sides) {
      cyl(brown, 0.025 * k, 0.163, 0.034 * k, 0.043, 0.043, 0.41, 0, 0, quarterTurn + k * 0.19)
    }
    kit.light(() => {
      for (const k of sides) ball(rose, k * 0.084, 0.254, 0, 0.07, 0.112, 0.047, 0, 0, k * 0.38)
      cyl(rose, 0, 0.348, -0.016, 0, 0.113, 0.306, 0, 0, -0.1)
      ball(yellow, 0, 0.255, 0.068, 0.088, 0.076, 0.049)
      cyl(yellow, 0, 0.311, 0.067, 0, 0.074, 0.145, 0, 0, 0.16)
    })
    for (let i = -4; i <= 4; i++) {
      const y = 0.678 + i * i * 0.006
      ball(i % 2 ? leaf : fir, i * 0.091, y, 0.22, 0.082, 0.046, 0.043, 0, 0, i * 0.13)
      if (i % 2) ball(yellow, i * 0.091, y, 0.262, 0.021)
    }
    bow(0, 0.687, 0.264, 0.087)
  }

  if (id === 'books') {
    box(brown, 0, 0.475, -0.15, 0.91, 0.866, 0.054)
    for (const k of sides) {
      block(tan, 0.426 * k, 0.472, 0, 0.07, 0.866, 0.341, 0.012)
      for (const y of [0.14, 0.8]) ball(honey, 0.426 * k, y, 0.171, 0.015)
    }
    for (const y of [0.049, 0.468, 0.92]) {
      block(brown, 0, y, 0, 0.963, 0.071, 0.384, 0.013)
      block(camel, 0, y + 0.027, 0, 1, 0.046, 0.4, 0.009)
    }
    box(brown, 0, 0.024, 0, 0.923, 0.048, 0.349)
    // 封面略高于书页，书脊朝外。上层最后两本平放。
    const colors = [red, leaf, sky, honey, wine, sage, clay, ice]
    for (let row = 0; row < 2; row++) {
      const y = row ? 0.518 : 0.099
      for (let i = 0; i < (row ? 4 : 7); i++) {
        const x = -0.324 + i * 0.108,
          h = 0.244 + ((i + row * 2) % 3) * 0.039,
          color = colors[i + row * 4]
        box(color, x, y + h / 2, 0.014, 0.097, h, 0.23)
        box(cream, x, y + h / 2, -0.002, 0.078, h + 0.002, 0.194)
        block(color, x, y + h / 2, 0.121, 0.097, h, 0.045, 0.016)
        for (const dy of [0.043, h - 0.056]) box(yellow, x, y + dy, 0.144, 0.087, 0.012, 0.004)
      }
    }
    for (let i = 0; i < 2; i++) {
      const x = 0.22 + i * 0.016,
        y = 0.568 + i * 0.093
      block(i ? red : fir, x, y, 0.012, 0.282, 0.093, 0.25, 0.011)
      box(cream, x, y, 0.14, 0.258, 0.063, 0.01)
    }
  }

  if (id === 'table') {
    for (const k of sides) {
      box(brown, 0, 0.389, k * 0.214, 0.803, 0.114, 0.05)
      box(tan, k * 0.37, 0.389, 0, 0.053, 0.115, 0.433)
      for (const j of sides) {
        const x = k * 0.373,
          z = j * 0.213
        box(tan, x, 0.36, z, 0.112, 0.174, 0.112)
        cyl(brown, x, 0.153, z, 0.055, 0.037, 0.284)
        cyl(camel, x, 0.032, z, 0.052, 0.048, 0.064)
        ball(camel, x, 0.261, z, 0.068, 0.047, 0.068)
        ball(honey, x, 0.346, 0.271 * j, 0.016)
      }
      box(red, 0, 0.348, 0.297 * k, 0.267, 0.332, 0.02)
      box(yellow, 0, 0.212, 0.309 * k, 0.27, 0.012, 0.008)
      star(cream, 0, 0.335, 0.311 * k, 0.082, 0.01)
      for (let i = -2; i <= 2; i++) cyl(honey, 0.055 * i, 0.167, k * 0.296, 0.009, 0.018, 0.05)
    }
    block(brown, 0, 0.456, 0, 0.963, 0.076, 0.55, 0.019)
    block(camel, 0, 0.487, 0, 1, 0.062, 0.59, 0.014)
    box(red, 0, 0.515, 0, 0.267, 0.008, 0.609)
    for (const k of sides) box(yellow, k * 0.11, 0.519, 0, 0.009, 0.002, 0.609)
  }

  if (id === 'bench') {
    for (const k of sides) {
      const x = k * 0.431
      for (const j of sides) {
        rod(fir, x, 0.015, j * 0.22, x, 0.259, j * 0.17, 0.027)
        cyl(fir, x, 0.016, j * 0.22, 0.032, 0.038, 0.032)
      }
      rod(fir, x, 0.178, -0.177, x, 0.591, -0.23, 0.027)
      rod(fir, x, 0.208, 0.188, x, 0.375, 0.136, 0.027)
      rod(fir, x, 0.374, 0.152, x, 0.402, -0.205, 0.032)
      ball(honey, x, 0.367, 0.155, 0.037)
      box(fir, x, 0.193, 0, 0.068, 0.052, 0.46)
    }
    for (let i = -1; i <= 1; i++) block(camel, 0, 0.234, i * 0.155, 1, 0.052, 0.148, 0.012)
    for (const y of [0.405, 0.548]) {
      const z = -0.162 - (y - 0.405) * 0.128
      box(tan, 0, y, z, 0.985, 0.134, 0.054, -0.127, 0, 0, 0.008)
      for (const k of sides) ball(honey, 0.431 * k, y, z + 0.026, 0.014)
    }
    box(cream, 0.062, 0.409, -0.095, 0.335, 0.294, 0.119, -0.195, 0, 0.06, 0.05)
    star(honey, 0.062, 0.407, -0.033, 0.098, 0.022, -0.195)
  }

  if (id === 'fern' || id === 'poinsettia') {
    cyl(tan, 0, 0.16, 0, 0.314, 0.238, 0.32, 0, 0, 0, 20)
    band(clay, 0.317, 0.341, 0.094)
    band(camel, 0.342, 0.343, 0.029)
    band(honey, 0.147, 0.284, 0.042)
    band(dark, 0.365, 0.298, 0.016)
    for (const k of sides) star(cream, 0, 0.143, 0.287 * k, 0.08, 0.031, k * 0.185)
    // 叶片沿花盆周围向外生长，叶脉由根部朝叶尖逐渐收拢。
    const fern = id === 'fern'
    for (let i = 0; i < 10; i++) {
      const a = i * halfTurn * 0.2,
        angle = i % 2 ? 1.142 : 0.702,
        length = fern ? 0.525 : 0.457,
        x = Math.cos(a) * Math.sin(angle) * length,
        y = Math.cos(angle) * length,
        z = Math.sin(a) * Math.sin(angle) * length
      ball(i % 2 ? leaf : fir, x / 2, 0.347 + y / 2, z / 2, 0.061, length / 2, 0.122, 0, -a, -angle)
      rod(sage, x * 0.22, 0.372 + y * 0.22, z * 0.22, x * 0.94, 0.371 + y * 0.94, z * 0.94, 0.012)
    }
    if (fern) {
      for (let i = 0; i < 5; i++) {
        const a = i * halfTurn * 0.4
        ball(
          i % 2 ? sage : leaf,
          Math.cos(a) * 0.103,
          0.676,
          Math.sin(a) * 0.103,
          0.065,
          0.312,
          0.095,
          0,
          -a,
          -0.317
        )
      }
      ball(mint, 0, 0.704, 0, 0.059, 0.296, 0.087)
    } else {
      band(fir, 0.499, 0.031, 0.302)
      for (let i = 0; i < 10; i++) {
        const a = i * halfTurn * 0.2,
          y = Math.cos(a) * 0.195
        ball(
          i % 2 ? red : rose,
          -Math.sin(a) * 0.195,
          0.663 + y * 0.824,
          -(y * 0.566) + (i % 2) * 0.045,
          0.101,
          0.211,
          0.038,
          -0.602,
          0,
          a
        )
      }
      ball(yellow, 0, 0.704, 0.055, 0.103)
      for (const x of sides) ball(honey, 0.076 * x, 0.735, 0.121, 0.044)
    }
  }

  if (id === 'hanging') {
    cyl(tan, 0, 0.415, 0, 0.323, 0.218, 0.283)
    band(cream, 0.428, 0.284, 0.04)
    band(camel, 0.561, 0.338, 0.061)
    band(dark, 0.584, 0.298, 0.024)
    ring(honey, 0, 0.939, 0, 0.045, 0.014)
    for (let i = 0; i < 8; i++) {
      const a = (i * halfTurn) / 4,
        x = Math.cos(a),
        z = Math.sin(a),
        n = 3 + (i % 3)
      if (!(i % 2)) rod(honey, 0, 0.915, 0, x * 0.328, 0.556, z * 0.328, 0.011)
      rod(fir, x * 0.172, 0.586, z * 0.172, x * 0.373, 0.595, z * 0.373, 0.017)
      rod(fir, x * 0.373, 0.598, z * 0.373, x * 0.373, 0.665 - n * 0.121, z * 0.373, 0.012)
      for (let j = 0; j < n; j++) {
        const k = j % 2 ? -1 : 1
        ball(
          j % 2 ? leaf : sage,
          x * 0.37 - z * k * 0.051,
          0.563 - j * 0.121,
          z * 0.37 + x * k * 0.051,
          0.043,
          0.094,
          0.061,
          k * 0.701,
          -a,
          0
        )
      }
    }
  }

  if (id === 'watering') {
    const x = 0.055
    cyl(leaf, x, 0.259, 0, 0.233, 0.253, 0.5, 0, 0, 0, 20)
    cyl(fir, x, 0.025, 0, 0.267, 0.267, 0.05)
    cyl(sage, x, 0.497, 0, 0.25, 0.25, 0.05)
    cyl(fir, x, 0.522, 0, 0.207, 0.207, 0.012)
    for (const k of sides) star(yellow, x, 0.257, k * 0.247, 0.126, 0.034)
    ring(fir, x, 0.522, 0, 0.19, 0.032, 0, 0, 0, halfTurn)
    ring(fir, 0.302, 0.352, 0, 0.163, 0.031, 0, 0, -quarterTurn, halfTurn)
    cyl(sage, -0.24, 0.317, 0, 0.042, 0.082, 0.482, 0, 0, 0.812)
    cyl(honey, -0.405, 0.473, 0, 0.109, 0.063, 0.071, 0, 0, 0.812)
    cyl(yellow, -0.431, 0.498, 0, 0.106, 0.106, 0.018, 0, 0, 0.812)
    for (let i = 0; i < 6; i++) {
      const a = (i * halfTurn) / 3
      ball(brown, -0.438 + Math.cos(a) * 0.043, 0.504 + Math.cos(a) * 0.045, 0.063 * Math.sin(a), 0.009)
    }
  }

  if (id === 'wreath') {
    ring(fir, 0, 0.495, 0, 0.357, 0.081)
    for (let i = 0; i < 16; i++) {
      const a = (halfTurn * i) / 8,
        x = Math.cos(a),
        y = Math.sin(a)
      ball(i % 2 ? leaf : fir, x * 0.359, 0.495 + y * 0.359, 0, 0.131, 0.165, 0.095, 0, 0, a - 0.423)
      if (i % 2) {
        ball(red, x * 0.324, 0.495 + y * 0.324, 0.086, 0.047)
        ball(yellow, x * 0.396, 0.495 + y * 0.396, 0.091, 0.031)
      } else ball(sage, x * 0.396, 0.495 + y * 0.396, 0.08, 0.047, 0.119, 0.029, 0, 0, a + 0.643)
    }
    bow(0, 0.879, 0.111, 0.159)
  }
}
