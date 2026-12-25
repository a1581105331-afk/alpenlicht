/** @file 小屋里的立体挂饰，保留平面编辑器的配色和悬挂方向。 */

/**
 * 拼装墙面装饰。挂件的厚度沿 Z 轴展开。
 * @param {string} id 装饰编号。
 * @param {Object} kit 几何绘制工具与当前色板。
 * @returns {void}
 */
export function ornaments(id, { inks, box, ball, cyl, rod, ring, star }) {
  const [red, rose, wine, fir, leaf, sage, , brown, tan, , , dark, cream, milk, gold, honey, ice, sky] = inks
  const half = Math.PI / 2
  if (id === 'star') {
    star(honey, 0, 0.45, 0, 0.48, 0.27)
    star(gold, 0, 0.45, 0.035, 0.43, 0.29)
    star(cream, 0, 0.45, 0.155, 0.19, 0.11)
    ring(brown, 0, 0.94, 0, 0.062, 0.017)
  }
  if (id === 'bell') {
    cyl(honey, 0, 0.45, 0, 0.22, 0.35, 0.48)
    ball(gold, 0, 0.68, 0, 0.225, 0.16, 0.225)
    cyl(gold, 0, 0.22, 0, 0.31, 0.42, 0.14)
    ring(cream, 0, 0.16, 0, 0.4, 0.031, half)
    ball(brown, 0, 0.1, 0, 0.09)
    for (const s of [-1, 1]) ball(red, s * 0.17, 0.84, 0.13, 0.2, 0.115, 0.085, 0, 0, 0.22 * s)
    ball(rose, 0, 0.83, 0.19, 0.093)
  }
  if (id === 'clock') {
    box(brown, 0, 0.55, 0, 0.64, 0.53, 0.3, 0, 0, 0, 0.045)
    for (const s of [-1, 1]) {
      box(wine, s * 0.2, 0.88, 0, 0.5, 0.09, 0.42, 0, 0, -s * 0.56)
      box(cream, s * 0.2, 0.92, 0, 0.49, 0.045, 0.44, 0, 0, -s * 0.56)
      rod(tan, s * 0.2, 0.36, 0, s * 0.2, 0.16, 0, 0.016)
      ball(gold, s * 0.2, 0.13, 0, 0.04, 0.085, 0.04)
    }
    cyl(cream, 0, 0.57, 0.17, 0.22, 0.22, 0.055, half, 0, 0, 24)
    ring(gold, 0, 0.57, 0.195, 0.218, 0.02)
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6
      ball(brown, 0.18 * Math.sin(a), 0.57 + 0.18 * Math.cos(a), 0.2, 0.012)
    }
    rod(dark, 0, 0.57, 0.22, -0.1, 0.64, 0.22, 0.016)
    rod(dark, 0, 0.57, 0.22, 0.09, 0.7, 0.22, 0.012)
    rod(tan, 0, 0.34, 0, 0, 0.1, 0, 0.02)
    ball(honey, 0, 0.09, 0, 0.086, 0.086, 0.036)
    star(gold, 0, 0.84, 0.14, 0.063, 0.04)
  }
  if (id === 'snowflake') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = Math.sin(a),
        y = Math.cos(a)
      rod(ice, 0, 0.5, 0, x * 0.47, 0.5 + y * 0.47, 0, 0.033)
      ball(milk, x * 0.465, 0.5 + y * 0.465, 0, 0.034)
      for (const side of [-1, 1])
        rod(
          milk,
          x * 0.26,
          0.5 + y * 0.26,
          0,
          x * 0.37 + y * side * 0.115,
          0.5 + y * 0.37 - x * side * 0.115,
          0,
          0.023
        )
    }
    ball(sky, 0, 0.5, 0, 0.1)
    ball(milk, 0, 0.5, 0.065, 0.061)
  }
  if (id === 'moon') {
    for (let i = 0; i <= 20; i++) {
      const a = 1.06 + i * 0.21,
        r = 0.017 + Math.sin((i * Math.PI) / 20) * 0.134
      ball(
        i % 3 === 0 ? cream : gold,
        0.075 + 0.36 * Math.cos(a),
        0.47 + 0.4 * Math.sin(a),
        0,
        r,
        r + 0.036,
        r * 0.86
      )
    }
    star(cream, 0.18, 0.53, 0.08, 0.22, 0.14)
  }
  if (id === 'cloud') {
    for (const s of [-1, 1]) {
      ball(ice, s * 0.285, 0.55, 0, 0.21, 0.17, 0.145)
      rod(honey, s * 0.27, 0.47, 0, s * 0.27, 0.21, 0, 0.008)
      star(gold, s * 0.27, 0.17, 0, 0.11, 0.07)
    }
    ball(milk, 0, 0.64, 0, 0.29, 0.27, 0.2)
    ball(cream, 0, 0.49, 0.04, 0.36, 0.14, 0.16)
  }
  if (id === 'stocking') {
    box(red, -0.085, 0.51, 0, 0.39, 0.79, 0.24, 0, 0, -0.1, 0.09)
    ball(red, 0.054, 0.21, 0, 0.36, 0.185, 0.138, 0, 0, 0.18)
    ball(cream, 0.29, 0.25, 0, 0.14, 0.172, 0.14)
    box(milk, -0.045, 0.87, 0, 0.51, 0.21, 0.3, 0, 0, -0.1, 0.06)
    star(gold, -0.085, 0.57, 0.13, 0.133, 0.06)
    ring(fir, -0.205, 0.975, 0, 0.066, 0.018)
  }
  if (id === 'mittens') {
    ring(wine, 0, 0.66, 0, 0.26, 0.02, 0, 0, 0, Math.PI)
    for (const s of [-1, 1]) {
      ball(red, s * 0.26, 0.32, 0, 0.17, 0.28, 0.125, 0, 0, s * 0.16)
      ball(rose, s * 0.11, 0.32, 0.01, 0.075, 0.135, 0.08, 0, 0, -s * 0.53)
      box(cream, s * 0.22, 0.58, 0, 0.34, 0.14, 0.25, 0, 0, s * 0.16, 0.04)
      star(gold, s * 0.26, 0.33, 0.123, 0.084, 0.045)
    }
  }
  if (id === 'scarf') {
    for (const s of [-1, 1]) {
      const x = s * 0.15,
        y = s < 0 ? 0.42 : 0.32
      box(fir, x, y, 0, 0.255, 0.53, 0.1, 0, 0, 0, 0.025)
      for (let i = -2; i <= 2; i++) {
        box(i % 2 ? leaf : sage, x, y + i * 0.104, 0.049, 0.255, 0.04, 0.018)
        rod(cream, x + i * 0.046, y - 0.265, 0, x + i * 0.051, y - 0.322, 0, 0.015)
      }
    }
    box(red, 0, 0.675, 0.06, 0.75, 0.24, 0.2, 0, 0, 0.12, 0.08)
    box(wine, 0, 0.823, 0.04, 0.72, 0.21, 0.2, 0, 0, -0.1, 0.075)
    star(gold, 0.22, 0.74, 0.17, 0.096, 0.04)
  }
}
