/** @file 霞谷镇的河道与石桥、松岭镇的冰场及围栏。 */

/**
 * 添加本镇专属地标，并让通行口与实际围栏位置一致。
 *
 * @param {Object} options 场景装配时传入的绘制与碰撞登记接口。
 * @param {Object} options.K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {import('three').Group} options.scenery 待合批的静态场景组。
 * @param {Function} options.obstacle 登记带朝向的矩形碰撞体。
 * @param {number[][]} options.lamps 路灯光斑的参数列表。
 * @param {number[][]} options.shade 地面阴影的参数列表。
 * @param {Function} options.canvasMap 将画布绘制结果封装为纹理。
 * @param {function():number} [options.rand=Math.random] 返回 [0, 1) 的伪随机数生成器。
 * @returns {Function|undefined} 霞谷镇返回按帧秒数更新水面反光的函数，其他镇无需回调。
 */
export function addLandmarks({ K, scenery, obstacle, lamps, shade, canvasMap, rand = Math.random }) {
  if (K.town !== 1 && K.town !== 2) return
  const { THREE: T, box, ball, material, halo } = K
  const PI = Math.PI,
    TAU = PI * 2,
    sides = [-1, 1],
    white = '#fff9df'
  const mesh = (group, geo, m, x, y, z) => {
    const ob = new T.Mesh(geo, material(m))
    ob.position.set(x, y, z)
    group.add(ob)
    return ob
  }
  const mapped = (map, opts = {}) => new T.MeshBasicMaterial({ map, ...opts })
  function bar(g, a, b, width, height, m) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      mid = p.clone().lerp(q, 0.5)
    const ob = box(g, mid.x, mid.y, mid.z, p.distanceTo(q) + 0.006, height, width, m)
    ob.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), q.sub(p).normalize())
    return ob
  }
  const orb = new T.SphereGeometry(1, 14, 10)
  function oval(g, x, y, z, w, h, d, m) {
    const ob = mesh(g, orb, m, x, y, z)
    ob.scale.set(w, h, d)
    return ob
  }
  function spill(c, x, y, rx, ry, tint, alpha) {
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    const light = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, tint)
    light.addColorStop(1, tint + '00')
    c.fillStyle = light
    c.globalAlpha = alpha
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function globe(x, y, z, size = 1) {
    const stem = mesh(scenery, new T.CylinderGeometry(0.084, 0.116, 0.22, 8), 'brass', x, y + 0.11 * size, z)
    stem.scale.setScalar(size)
    oval(scenery, x, y + 0.35 * size, z, 0.165 * size, 0.199 * size, 0.165 * size, 'glow')
    mesh(
      scenery,
      new T.CylinderGeometry(0.065 * size, 0.167 * size, 0.086 * size, 10),
      'slate',
      x,
      y + 0.54 * size,
      z
    )
    ball(scenery, x, y + 0.62 * size, z, size * 0.05, 'brass')
    halo(scenery, x, y + 0.35 * size, z, 2.42 * size, 0.72)
    lamps.push([x, z, 2.85 * size, 0.83])
  }

  if (K.town === 1) {
    const bridges = [-49, -30, -14, 14, 30, 49]
    const bank = [
      [-59, -50.7],
      [-47.3, -31.7],
      [-28.3, -15.7],
      [-12.3, -2.8],
      [2.8, 12.3],
      [15.7, 28.3],
      [31.7, 47.3],
      [50.7, 59],
    ]
    // 灯影固定在灯柱下方，只有上层的细碎波光随时间平移。
    const water = canvasMap(2048, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      for (const [t, color] of [
        [0, '#102236'],
        [0.16, '#244154'],
        [0.48, '#4b6d87'],
        [0.72, '#395a75'],
        [1, '#112a42'],
      ])
        g.addColorStop(t, color)
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.translate(w / 2, 0)
      c.scale(w / 43, h / 5)
      for (const s of sides)
        for (const x of [3.4, 10.5, 12.44, 15.56, 19.3]) {
          for (const side of sides) {
            const X = x * s,
              Y = side < 0 ? 0 : 5
            spill(c, X, Y, 0.92, 2.9, '#ffc375', x === 3.4 ? 0.84 : 0.51)
            for (let i = 0; i < 150; i++) {
              const v = rand(),
                z = Y - side * v * 2.73
              const dx = 0.14 * Math.sin(z * 24) + 0.22 * Math.sin(z * 10) + (rand() - 0.5) * (0.55 + v)
              c.fillStyle = i % 3 ? '#ffcc76' : '#fff7ca'
              c.globalAlpha = (1 - v) * (0.12 + rand() * 0.84)
              c.fillRect(X + dx - 0.08, z, 0.024 + rand() * 0.17, 0.018 + rand() * 0.029)
            }
          }
        }
      c.globalAlpha = 1
      for (let k = 0; k < 7200; k++) {
        c.fillStyle = rand() < 0.54 ? '#071c3745' : '#d1ecff27'
        c.fillRect(rand() * 43 - 21.5, rand() * 5, rand() * 0.33 + 0.035, rand() * 0.044 + 0.01)
      }
      for (const x of [-14, 0, 14]) spill(c, x, 2.5, x === 0 ? 4.25 : 2.84, 3.84, '#0b1728', 0.88)
    })
    water.wrapS = T.RepeatWrapping
    water.repeat.x = 2
    water.offset.x = -0.5
    const river = mesh(scenery, new T.PlaneGeometry(118, 5), mapped(water), 0, 0.025, 10)
    river.rotation.x = -PI / 2
    const current = canvasMap(512, 256, (c, w, h) => {
      for (let i = 0; i < 1350; i++) {
        const x = rand() * w,
          y = rand() * h
        c.strokeStyle = i % 7 ? '#b9e7ff77' : white
        c.lineWidth = 0.45 + 0.88 * rand()
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + 4, y + rand() * 5 - 2.5, x + 3 + rand() * 10, y + rand() * 3 - 1.5)
        c.stroke()
      }
    })
    current.wrapS = T.RepeatWrapping
    current.repeat.x = 8
    mesh(
      scenery,
      new T.PlaneGeometry(118, 5),
      mapped(current, { transparent: true, opacity: 0.38, depthWrite: false }),
      0,
      0.033,
      10
    ).rotation.x = -PI / 2

    const rock = new T.DodecahedronGeometry(1)
    for (const [left, right] of bank) {
      obstacle((left + right) * 0.5, 10, (right - left) * 0.5, 2.65)
      for (const s of sides) {
        box(scenery, (left + right) / 2, 0.03, 10 + s * 2.54, right - left, 0.18, 0.33, 'slate')
        for (let a = left; a < right; ) {
          const span = Math.min(0.55 + rand() * 0.78, right - a),
            x = a + span * 0.5
          const z = 10 + s * (2.51 + rand() * 0.18),
            h = 0.15 + rand() * 0.21,
            d = 0.29 + rand() * 0.22
          const b = mesh(scenery, rock, rand() < 0.6 ? 'stone' : 'slate', x, 0.045, z)
          b.scale.set(0.76 * span, h, d)
          b.rotation.y = rand() * 0.55
          const cap = ball(scenery, x, h * 0.75 + 0.06, z + s * 0.1, 1, 'snow')
          cap.scale.set(0.76 * span, 0.128 + rand() * 0.11, d * 1.08)
          if (Math.abs(x) < 24) shade.push([x, z, 0.91])
          a += span
        }
      }
    }

    const pave = canvasMap(512, 512, (c, w, h) => {
      c.fillStyle = '#4a4853'
      c.fillRect(0, 0, w, h)
      for (let j = 0; j < 26; j++)
        for (let i = -1; i < 15; i++) {
          c.fillStyle = ['#74727b', '#848184', '#787882', '#707482', '#84808a'][Math.floor(rand() * 5)]
          const x = ((i + (j % 2) * 0.5) * w) / 14,
            y = (j * h) / 26
          c.fillRect(x, y, w / 14 - 1.6, h / 26 - 1.6)
          c.fillStyle = '#e3ecf543'
          c.fillRect(x, y, w / 14 - 1.3, 1.34)
        }
      for (let k = 0; k < 20000; k++) {
        c.fillStyle = rand() < 0.5 ? '#10142643' : '#e9eeff52'
        c.fillRect(rand() * w, rand() * h, 1.5, 1.5)
      }
      for (const x of [17, w - 17]) {
        c.fillStyle = '#e3f4ff'
        c.fillRect(x - 3, 0, 6, h)
        for (const y of [26, 256, 486]) {
          spill(c, x, y, 186, 153, '#ffb854', 0.76)
          spill(c, x, y, 78, 84, '#ffeaab', 0.54)
        }
      }
    })
    box(scenery, 0, 0.008, 10, 5.6, 0.144, 6.24, mapped(pave))
    const granite = material('stone').clone()
    granite.color.setHex(0xbcb2a7)
    const arc = (z) => 1.16 - 0.052 * z * z
    for (const s of sides) {
      const x = s * 2.58
      obstacle(x, 10, 0.225, 3.13)
      for (const j of [-1, 0, 1]) {
        const z = 10 + j * 2.92,
          h = j ? 1.2 : 1.37
        for (const [y, w, d, m] of [
          [h / 2, 0.43, h, 'stone'],
          [0.16, 0.52, 0.28, granite],
          [h - 0.17, 0.47, 0.07, 'brass'],
          [h - 0.08, 0.54, 0.12, granite],
          [h, 0.51, 0.07, 'snow'],
        ]) {
          box(scenery, x, y, z, w, d, w, m)
        }
        globe(x, h, z, j ? 1.16 : 0.84)
      }
      // 栏板呈拱形，桥面仍保持水平，避免行走高度突变。
      box(scenery, x, 0.2, 10, 0.35, 0.32, 5.8, 'stone')
      for (let j = 0; j < 22; j++) {
        const z = (j - 10.5) * 0.254,
          top = arc(z),
          rx = Math.atan(0.104 * z)
        box(scenery, x, 0.21 + top * 0.36, 10 + z, 0.318, top * 0.72 - 0.12, 0.245, j % 3 ? 'stone' : granite)
        box(scenery, x, top - 0.11, 10 + z, 0.39, 0.228, 0.25 / Math.cos(rx), j % 2 ? 'stone' : granite, rx)
        box(scenery, x, top + 0.014, 10 + z, 0.421, 0.052, 0.264 / Math.cos(rx), 'brass', rx)
        box(scenery, x, top + 0.077, 10 + z, 0.448, 0.099, 0.271 / Math.cos(rx), 'snow', rx)
      }
      for (const facing of sides) {
        const X = x + facing * 0.235
        for (let j = 0; j < 2; j++) {
          const center = 10 + (j - 0.5) * 2.92
          for (let i = 0; i < 13; i++) {
            const t = i / 12,
              z = center + (t - 0.5) * 2.44,
              h = arc(z - 10) - 0.09 - 0.37 * Math.sin(t * PI)
            ball(scenery, X, h, z, 0.113, 'fir')
            for (const d of sides) {
              box(scenery, X + facing * 0.054, h + 0.047 * d, z, 0.08, 0.061, 0.25, 'fir', 0.42 * d, 0.14 * d)
            }
            if (i % 2 === 0) ball(scenery, X + facing * 0.114, h - 0.047, z, 0.045, 'glow')
            else ball(scenery, X + facing * 0.117, h + 0.02, z, 0.058, 'red')
          }
        }
        const crest = mesh(scenery, new T.CylinderGeometry(0.273, 0.273, 0.068, 12), 'brass', X, 0.756, 10)
        crest.rotation.z = PI / 2
        mesh(
          scenery,
          new T.CylinderGeometry(0.23, 0.23, 0.074, 12),
          'red',
          X + facing * 0.012,
          0.756,
          10
        ).rotation.z = PI / 2
        box(scenery, X + facing * 0.056, 0.756, 10, 0.025, 0.32, 0.098, 'plaster')
        box(scenery, X + facing * 0.056, 0.756, 10, 0.025, 0.098, 0.32, 'plaster')
      }
    }
    for (const mid of bridges) {
      for (let k = 0; k < 24; k++)
        box(scenery, mid, 0.006, 7.125 + k * 0.25, 3.4, 0.148, 0.243, k % 3 ? 'wood' : 'pine')
      for (const side of sides) {
        const x = mid + side * 1.56
        obstacle(x, 10, 0.095, 3.08)
        for (let j = -2; j <= 2; j++) {
          const z = 10 + j * 1.435
          box(scenery, x, 0.584, z, 0.168, 1.12, 0.168, 'darkwood')
          box(scenery, x, 1.14, z, 0.213, 0.09, 0.213, 'pine')
          if (Math.abs(j) === 2) globe(x, 1.184, z, 0.79)
          else box(scenery, x, 1.21, z, 0.24, 0.075, 0.24, 'snow')
          if (j < 2)
            for (const s of sides)
              bar(scenery, [x, 0.56 + s * 0.31, z], [x, 0.56 - s * 0.31, z + 1.435], 0.062, 0.093, 'wood')
        }
        for (const [y, h, m] of [
          [0.245, 0.13, 'wood'],
          [1, 0.127, 'pine'],
          [1.081, 0.06, 'snow'],
        ])
          box(scenery, x, y, 10, 0.149, h, 5.94, m)
      }
    }
    return (dt) => {
      current.offset.x = (current.offset.x - dt * 0.037) % 1
    }
  }

  const rx = 8.2,
    rz = 7,
    cz = 11.7
  const point = (a, scale = 1) => [Math.cos(a) * rx * scale, cz + Math.sin(a) * rz * scale]
  // 冰场围栏四面留入口。仅为实体栏杆段登记碰撞体，避免封死通道。
  const angles = []
  for (let k = 0; k < 4; k++) {
    const beg = (k * PI) / 2 + 0.407,
      end = ((k + 1) * PI) / 2 - 0.407
    for (let j = 0; j <= 4; j++) {
      const a = beg + ((end - beg) * j) / 4,
        [x, z] = point(a)
      angles.push(a)
      const large = j === 0 || j === 4
      const h = large ? 1.49 : 1.14
      box(scenery, x, h / 2, z, 0.16, h, 0.16, 'darkwood', 0, -a)
      box(scenery, x, h - 0.06, z, 0.22, 0.12, 0.22, 'pine', 0, -a)
      if (large) globe(x, h, z, 0.85)
      else box(scenery, x, h + 0.047, z, 0.218, 0.09, 0.218, 'snow', 0, -a)
      if (!j) continue
      const b = beg + ((end - beg) * (j - 1)) / 4,
        [u, v] = point(b)
      const angle = -Math.atan2(z - v, x - u)
      obstacle((x + u) * 0.5, (z + v) * 0.5, Math.hypot(x - u, z - v) * 0.5, 0.089, angle)
      for (const [y, h, m] of [
        [0.115, 0.186, 'darkwood'],
        [0.292, 0.135, 'wood'],
        [0.42, 0.105, 'pine'],
        [0.913, 0.095, 'wood'],
        [0.985, 0.068, 'snow'],
      ]) {
        bar(scenery, [x, y, z], [u, y, v], 0.14, h, m)
      }
      const at = (t) => {
        const [xx, zz] = point(b + t * (a - b), 0.987)
        return [
          xx,
          1.082 + (j === 1 ? 0.312 * (1 - t) : j === 4 ? 0.312 * t : 0) - 0.146 * Math.sin(t * PI),
          zz,
        ]
      }
      for (let i = 0; i < 5; i++) {
        const p = at((i + 0.5) / 5)
        bar(scenery, at(i / 5), at((i + 1) / 5), 0.018, 0.018, 'darkwood')
        ball(scenery, p[0], p[1] - 0.036, p[2], 0.043, 'glow')
        if (i === 2) halo(scenery, p[0], p[1] - 0.036, p[2], 0.68, 0.59)
      }
    }
  }

  const helpers = [
    [-3.43, 3.17, 0.69],
    [3.65, -3.12, -0.47],
    [4.84, 3.21, -0.88],
  ]
  const ice = canvasMap(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    for (const [v, col] of [
      [0, '#385985'],
      [0.34, '#88b0cf'],
      [0.58, '#659bc0'],
      [1, '#336387'],
    ])
      g.addColorStop(v, col)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, h / 2)
    for (let j = 0; j < 290; j++) {
      const x = rand() * w - w / 2,
        y = rand() * h - h / 2
      spill(c, x, y, 60 + rand() * 150, 20 + rand() * 42, rand() < 0.5 ? '#e0fcff' : '#254272', 0.064)
    }
    // 冰刀划痕下方的雪花纹样。
    c.save()
    c.strokeStyle = '#eefaff5a'
    c.lineCap = 'round'
    c.lineWidth = 7
    for (let k = 0; k < 6; k++) {
      c.rotate(PI / 3)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, -143)
      for (const [y, d] of [
        [-31, 32],
        [-66, 47],
        [-99, 28],
      ]) {
        c.moveTo(-d, y - d * 0.78)
        c.lineTo(0, y)
        c.lineTo(d, y - d * 0.78)
      }
      c.stroke()
    }
    for (const r of [165, 176]) {
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.lineWidth = 2.2
      c.stroke()
    }
    c.restore()
    for (let k = 0; k < angles.length; k++) {
      const a = angles[k],
        p = k % 5 === 0 || k % 5 === 4
      const x = Math.cos(a) * 485,
        y = Math.sin(a) * 485
      spill(c, x, y, p ? 129 : 68, p ? 189 : 105, '#ffb961', p ? 0.62 : 0.27)
      spill(c, x, y, p ? 36 : 14, p ? 135 : 60, '#ffe3a0', p ? 0.77 : 0.44)
      for (let j = 0; j < (p ? 60 : 12); j++) {
        c.fillStyle = '#fff2c37e'
        c.fillRect(x + rand() * 28 - 15, y + (rand() - 0.5) * 179, rand() * 16 + 1, rand() * 2 + 0.5)
      }
    }
    for (let k = 0; k < 760; k++) {
      const x = rand() * w - w / 2,
        y = rand() * h - h / 2,
        r = 38 + 400 * rand(),
        a = rand() * TAU,
        d = 0.13 + rand() * 1.7
      c.lineWidth = 0.28 + rand() * 0.81
      c.strokeStyle = rand() < 0.75 ? '#f5fdff43' : '#2e548a33'
      c.beginPath()
      c.arc(x, y, r, a, a + d)
      c.stroke()
      if (k % 5 === 0) {
        c.beginPath()
        c.arc(x, y, r + 6, a, a + d)
        c.stroke()
      }
    }
    for (let j = 0; j < 11000; j++) {
      c.fillStyle = j % 3 ? '#ecffff45' : '#112f4b4b'
      c.fillRect(rand() * w - w / 2, rand() * h - h / 2, rand() * 4 + 0.62, 0.9)
    }
    const frost = c.createRadialGradient(0, 0, 420, 0, 0, 512)
    frost.addColorStop(0, '#addef200')
    frost.addColorStop(0.83, '#def6ff44')
    frost.addColorStop(1, '#eefcffd9')
    c.fillStyle = frost
    c.fillRect(-512, -512, 1024, 1024)
    for (const [x, z] of helpers) {
      const xx = (x * 512) / rx,
        yy = (z * 512) / rz
      spill(c, xx, yy, 56, 40, '#152344', 0.86)
      spill(c, xx, yy + 36, 30, 73, '#252a4d', 0.38)
    }
  })
  const sheet = mesh(scenery, new T.CircleGeometry(1, 96), mapped(ice), 0, 0.025, cz)
  sheet.scale.set(rx, rz, 1)
  sheet.rotation.x = -PI / 2

  // 企鹅助滑器安装在两条钢制滑轨上，背后带木扶手。
  const orange = material(0xff9235),
    navy = material(0x122036),
    cream = material(0xfff4e1)
  const snow = material('snow')
  for (const [index, [x, dz, yaw]] of helpers.entries()) {
    const z = cz + dz
    const g = new T.Group()
    g.position.set(x, 0.025, z)
    g.rotation.y = yaw
    scenery.add(g)
    obstacle(x, z, 0.32, 0.39, yaw)
    const hat = ['red', 'fir', 'brass'][index]
    for (const s of sides) {
      const xx = s * 0.2
      box(g, xx, 0.048, 0, 0.06, 0.085, 0.78, 'slate')
      bar(g, [xx, 0.044, 0.363], [xx, 0.123, 0.441], 0.05, 0.07, 'slate')
      box(g, xx, 0.112, 0, 0.11, 0.062, 0.72, hat)
      oval(g, xx, 0.175, 0.156, 0.147, 0.068, 0.181, orange)
      bar(g, [s * 0.184, 0.29, -0.214], [s * 0.184, 1.08, -0.41], 0.048, 0.045, 'slate')
    }
    box(g, 0, 1.08, -0.412, 0.706, 0.069, 0.07, 'wood')
    oval(g, 0, 0.51, 0, 0.325, 0.434, 0.27, navy)
    oval(g, 0, 0.49, 0.134, 0.245, 0.318, 0.161, cream)
    oval(g, 0, 0.942, 0.054, 0.297, 0.272, 0.27, navy)
    for (const s of sides) {
      oval(g, s * 0.096, 0.932, 0.24, 0.141, 0.16, 0.098, cream)
      oval(g, s * 0.101, 0.977, 0.318, 0.036, 0.044, 0.026, navy)
      ball(g, s * 0.103 - 0.007, 0.991, 0.341, 0.009, 'glow')
      oval(g, s * 0.331, 0.534, 0.024, 0.087, 0.246, 0.11, navy).rotation.z = s * 0.49
    }
    mesh(g, new T.ConeGeometry(0.078, 0.169, 10), orange, 0, 0.901, 0.384).rotation.x = PI / 2
    oval(g, 0, 0.76, 0.037, 0.32, 0.087, 0.28, hat)
    box(g, 0.14, 0.646, 0.283, 0.111, 0.224, 0.049, hat, 0, 0, 0.24)
    oval(g, 0, 1.143, 0.02, 0.27, 0.184, 0.253, hat)
    oval(g, 0, 1.124, 0.03, 0.301, 0.074, 0.268, snow)
    ball(g, -0.04, 1.338, 0.014, 0.092, 'snow')
  }
}
