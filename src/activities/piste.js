/** @file 雪道、跳台、断崖和赛道设施的分段建模。 */

import { course } from '../shared/ski.js'
import { spruce } from '../world/spruce.js'
import { groundHeight } from '../world/terrain.js'
import { skiHills } from './ski-hills.js'

const pi = Math.PI

// 镇里只保留最后一段雪道。把它的尽头接入林鞍，赛道加载后由可滑行的山体接替。
function treeline(T, town, lower) {
  const { center } = course(town)
  // 与比赛上段的随机序列隔离，调整林带时不重新排布沿途山石。
  let seed = 513 + town
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const terrain = new T.PlaneGeometry(144, 56, 72, 28)
  const points = terrain.attributes.position
  const trees = []
  const { sin, cos, abs } = Math
  const smooth = T.MathUtils.smoothstep
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    const depth = 26 + points.getY(i)
    const z = lower - depth
    const offset = abs(x - center(z) - 0.32 * Math.max(depth, 0))
    const flank = smooth(offset, 3, 24)
    const fold = sin(x * 0.19 + z * 0.16) + 0.42 * sin(z * 0.65 - x * 0.3) + cos(x * 0.09 + town)
    const y =
      groundHeight(x, lower, town) -
      0.46 +
      depth * 0.21 +
      smooth(depth, 0, 17) * (flank * (3.4 + 2.4 * fold) + fold)
    const skirt = Math.max(smooth(depth, 37, 54), smooth(abs(x), 48, 72))
    const height = y * (1 - skirt) - 9 * skirt
    points.setXYZ(i, x, height, z)
    if (skirt === 0 && depth > 1 && offset > 10 - depth * 0.23 && rand() < 0.23 + fold * 0.08)
      trees.push([x, height, z, 3.2 + 4.8 * rand()])
  }
  terrain.computeVertexNormals()
  const slope = new T.Mesh(terrain, new T.MeshLambertMaterial({ color: 0xbad4eb }))
  slope.name = 'Upper treeline'
  const grove = new T.InstancedMesh(
    spruce(T, 541, 1),
    new T.MeshLambertMaterial({ vertexColors: true }),
    trees.length
  )
  const tree = new T.Object3D()
  trees.forEach(([x, y, z, h], i) => {
    tree.position.set(x, y - 0.45, z)
    tree.rotation.y = i * 2.4
    tree.scale.setScalar(h)
    tree.updateMatrix()
    grove.setMatrixAt(i, tree.matrix)
  })
  slope.add(grove)
  return slope
}

/**
 * 常驻小镇的终点段立即构建，高山赛段在首次开滑时构建，练习和排位复用。
 * @param {Object} options 赛道的场景依赖。
 * @param {Object} options.K 含小镇编号和基础造型函数的绘制上下文。
 * @param {import("three").Scene} options.scene 高山段所属场景。
 * @param {import("three").Group} options.scenery 承载终点段的小镇静态模型组。
 * @param {Function} options.canvasMap 生成雪面与标志贴图。
 * @param {Function} options.batch 将分段模型合批。
 * @param {Function} options.rand 可复现的地形随机数生成函数。
 * @returns {{activate:Function,frame:Function,stop:Function}} 初始化上段、按 Z 坐标更新可见范围及隐藏高山段的控制器。
 */
export function buildPiste({ K, scene, scenery, canvasMap, batch, rand }) {
  const { THREE: T, box, ball, town } = K,
    c = course(town),
    { center, width, height, grade } = c
  const banks = [-1, 1],
    chunks = []
  let hills
  const paint = (w, h, fn, lit = false, alpha = 0) => {
    const map = canvasMap(w, h, fn)
    map.wrapT = T.RepeatWrapping
    const Mat = lit ? T.MeshLambertMaterial : T.MeshBasicMaterial
    return new Mat({ map, side: T.DoubleSide, alphaTest: alpha })
  }
  const snow = paint(512, 768, (g, w, h) => {
    const fade = g.createLinearGradient(0, 0, w, 0)
    for (const [p, col] of [
      [0, '#819abc'],
      [0.09, '#d2e6fa'],
      [0.53, '#deebfa'],
      [0.89, '#d8e8f8'],
      [1, '#8aa4ca'],
    ])
      fade.addColorStop(p, col)
    g.fillStyle = fade
    g.fillRect(0, 0, w, h)
    for (let i = 2; i < w; i += 3) {
      g.fillStyle = '#4669981a'
      g.fillRect(i, 0, 1, h)
      g.fillStyle = '#ffffff36'
      g.fillRect(i + 1, 0, 1, h)
    }
    for (let j = 0; j < 16000; j++) {
      g.fillStyle = j % 2 ? '#426a9926' : '#ffffff7a'
      g.fillRect(rand() * w, rand() * h, rand() * 1.4, rand() * 4)
    }
    for (let j = 0; j < 9; j++)
      for (const s of banks) {
        g.beginPath()
        for (let k = 0; k <= h; k += 4) {
          const x = 57 + j * 50 + 5 * s + 41 * Math.sin((k / h) * 2 * pi + j * 7.36)
          if (k) g.lineTo(x, k)
          else g.moveTo(x, k)
        }
        g.lineWidth = 1.75
        g.strokeStyle = '#7c9cba62'
        g.stroke()
        g.lineWidth = 0.69
        g.strokeStyle = '#f4faff'
        g.stroke()
      }
    for (const x of [19, w - 24]) {
      g.fillStyle = '#408bc9'
      g.fillRect(x, 0, 5, h)
      g.fillStyle = '#fbffff'
      g.fillRect(x + 1, 0, 3, h)
    }
  })
  const blue = paint(256, 256, (g, w, h) => {
    g.fillStyle = '#62b8e5'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 64; i++) {
      const x = rand() * w,
        y = rand() * h
      g.fillStyle = i % 2 ? '#abf7ff5a' : '#e2ffffa0'
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + rand() * 17, y + rand() * 20)
      g.lineTo(x + 11, y - 27)
      g.fill()
    }
  })
  const markers = [false, true].map((cliff) =>
    paint(256, 512, (g, w, h) => {
      g.fillStyle = cliff ? '#aa3631' : '#16618d'
      g.fillRect(0, 0, w, h)
      g.fillStyle = cliff ? '#d7563a' : '#3f97bb'
      g.fillRect(9, 0, w - 18, h)
      for (const y of [35, 160, 285]) {
        g.beginPath()
        g.moveTo(26, y + 66)
        g.lineTo(128, y)
        g.lineTo(230, y + 66)
        g.strokeStyle = '#fff8e0'
        g.lineWidth = 23
        g.stroke()
      }
      g.fillStyle = '#153851'
      g.font = 'bold 40px sans-serif'
      g.textAlign = 'center'
      g.fillText(cliff ? 'GAP' : 'JUMP', 128, 449)
    })
  )
  const deck = paint(384, 256, (g, w, h) => {
    g.fillStyle = '#a5724d'
    g.fillRect(0, 0, w, h)
    for (let j = 0; j < 8; j++) {
      g.fillStyle = '#5d341f'
      g.fillRect(0, j * 32, w, 3)
      for (let k = 0; k < 35; k++) {
        g.fillStyle = '#77473577'
        g.fillRect(rand() * w, j * 32 + rand() * 28, rand() * 35, 2)
      }
    }
    g.fillStyle = '#bdd4e8'
    g.fillRect(52, 0, 280, h)
    for (let j = 0; j < 700; j++) {
      g.fillStyle = j % 2 ? '#e1f5ff92' : '#7398b033'
      g.fillRect(52 + rand() * 280, rand() * h, rand() * 4, rand() * 14)
    }
    g.fillStyle = '#ffe685'
    g.fillRect(16, 0, 6, h)
    g.fillRect(w - 22, 0, 6, h)
  })
  const meshFence = paint(
    256,
    64,
    (g, w, h) => {
      g.lineWidth = 1.4
      g.strokeStyle = '#f65b32'
      g.beginPath()
      for (let x = -h; x < w + h; x += 16)
        for (const s of banks) {
          g.moveTo(x, 0)
          g.lineTo(x + s * h, h)
        }
      g.stroke()
      g.fillStyle = '#d84125'
      g.fillRect(0, 0, w, 5)
      g.fillRect(0, h - 5, w, 5)
    },
    false,
    0.3
  )
  const atlas = paint(1024, 1024, (g, w) => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let i = 0; i < 24; i++) {
      const x = (i % 6) * 170,
        y = Math.floor(i / 6) * 141
      g.fillStyle = i % 2 ? '#1459ae' : '#c42b36'
      g.fillRect(x, y, 170, 141)
      g.fillStyle = '#fff7e7'
      g.fillRect(x, y + 8, 170, 4)
      g.fillRect(x, y + 129, 170, 4)
      g.font = '900 92px sans-serif'
      g.fillText(String(i + 1).padStart(2, '0'), x + 85, y + 72)
    }
    for (const [i, label] of [
      'S T A R T',
      'F I N I S H',
      'BRIDGE',
      'DROP   /   GAP',
      'ALPENLICHT',
    ].entries()) {
      const y = 564 + i * 92
      g.fillStyle = ['#116255', '#a32327', '#263a53', '#9a261a', '#153041'][i]
      g.fillRect(0, y, w, 92)
      g.fillStyle = '#ffc879'
      g.fillRect(0, y + 4, w, 4)
      g.fillRect(0, y + 84, w, 4)
      g.fillStyle = '#fff8e3'
      g.font = 'bold 61px sans-serif'
      g.fillText(label, 512, y + 49)
      for (const x of [68, w - 68]) {
        g.fillRect(x - 26, y + 39, 52, 14)
        g.fillRect(x - 7, y + 20, 14, 52)
      }
    }
  })
  function strip(g, mat) {
    const pos = [],
      tex = [],
      faces = []
    return {
      row(a, b, u, v, t) {
        const i = pos.length / 3
        pos.push(...a, ...b)
        tex.push(u, 1 - t, v, 1 - t)
        if (i) faces.push(i - 2, i, i - 1, i - 1, i, i + 1)
      },
      done() {
        if (!faces.length) return
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
        geo.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
        geo.setIndex(faces)
        geo.computeVertexNormals()
        g.add(new T.Mesh(geo, mat))
      },
    }
  }
  const xyz = (z, u, h = 0) => [center(z) + u, height(z) + 0.025 + h, z]
  function panel(g, x, y, z, w, h, id) {
    const tex = strip(g, atlas),
      sign = id >= 24
    const u = sign ? 2 : (id % 6) * 170 + 3,
      v = sign ? 1022 : u + 164
    const top = sign ? 564 + (id - 24) * 92 + 2 : Math.floor(id / 6) * 141 + 3
    const bottom = top + (sign ? 87 : 135)
    tex.row([x + w / 2, y + h, z], [x - w / 2, y + h, z], u / 1024, v / 1024, top / 1024)
    tex.row([x + w / 2, y, z], [x - w / 2, y, z], u / 1024, v / 1024, bottom / 1024)
    tex.done()
  }
  function beam(g, a, b, diam, m) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const link = box(
      g,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      diam,
      diam,
      v.length() + 0.045,
      m
    )
    link.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v.normalize())
  }
  function piece(g, from, to) {
    const inside = (z) => z >= from && z < to
    // 将横向网格分条，确保半幅断崖真的留空。跳台高度与滑雪模拟使用同一函数。
    for (let z = from; z < to; ) {
      const r = c.ramps.find((o) => z >= o.begin && z < o.z)
      const end = Math.min(
        to,
        z + (r ? 0.25 : 1),
        ...c.ramps.flatMap((o) => [o.begin, o.z, o.z + o.gap]).filter((k) => k > z)
      )
      const mid = (z + end) / 2,
        bridge = c.bridgeAt(mid)
      const partial = c.ramps.find((o) => o.gap && mid > o.z && mid < o.z + o.gap)
      const splits = r
        ? [r.u - r.half, r.u - r.half + 0.85, r.u + r.half - 0.85, r.u + r.half]
        : partial
          ? [0]
          : []
      const bounds = [-100, ...splits, 100]
      for (let i = 0; i < bounds.length - 1; i++) {
        const a = bounds[i],
          b = bounds[i + 1]
        if (partial && (a + b) * partial.u > 0) continue
        if (a === b) continue
        const surface = strip(g, r && i === 2 ? markers[+!!r.gap] : bridge ? deck : snow)
        for (const v of [z, end]) {
          const w = width(v),
            l = Math.max(-w, a),
            h = Math.min(w, b)
          const p = (u) => xyz(v, u, r ? c.snow(v, u) : 0)
          if (r && i === 2) surface.row(p(l), p(h), 1, 0, (r.z - v) / r.len)
          else surface.row(p(l), p(h), 0.5 - l / (w * 2), 0.5 - h / (w * 2), -v / (bridge ? 3 : 27))
        }
        surface.done()
      }
      z = end
    }
    for (const patch of c.ice) {
      if (!inside(patch.begin)) continue
      const sheet = strip(g, blue)
      for (let z = patch.begin; z <= patch.end; z++) {
        const w = width(z) - 0.15
        const side =
          patch.half * (0.78 + 0.2 * Math.sin(((z - patch.begin) / (patch.end - patch.begin)) * pi))
        sheet.row(
          xyz(z, Math.max(-w, patch.u - side), 0.024),
          xyz(z, Math.min(w, patch.u + side), 0.024),
          0,
          1,
          -z / 8
        )
      }
      sheet.done()
    }
    for (const s of banks) {
      let run = strip(g, meshFence)
      for (let z = from; z <= to; z++) {
        const w = width(z),
          x = center(z) + s * w,
          y = height(z)
        const end = c.bridges.some((b) => z === b.end)
        if (!c.bridgeAt(z) || end) run.row([x, y + 0.94, z], [x, y + 0.05, z], 0, 1, -z / 6)
        else {
          if (c.bridges.some((b) => z === b.begin)) run.row([x, y + 0.94, z], [x, y + 0.05, z], 0, 1, -z / 6)
          run.done()
          run = strip(g, meshFence)
          continue
        }
        if (z % 6 === 0 && z !== to) {
          box(g, x, y + 0.52, z, 0.103, 1.28, 0.103, 'slate')
          box(g, x, y + 1.2, z, 0.136, 0.185, 0.136, 'glow')
        }
      }
      run.done()
    }
    for (const b of c.bridges)
      if (inside(b.begin)) {
        for (let z = b.begin; z < b.end; z += 3) {
          const end = Math.min(z + 3, b.end)
          for (const s of banks) {
            const u = b.half * s
            beam(g, xyz(z, u, -0.18), xyz(end, u, -0.18), 0.36, 'darkwood')
            beam(g, xyz(z, u, 0.56), xyz(end, u, 0.56), 0.065, 'brass')
            beam(g, xyz(z, u, 0.91), xyz(end, u, 0.91), 0.056, 'glow')
            const [x, y] = xyz(z, u)
            box(g, x, y + 0.37, z, 0.19, 1.36, 0.19, 'wood')
            box(g, x, y + 1.06, z, 0.23, 0.18, 0.23, 'glow')
            if ((z - b.begin) % 9 === 0) {
              box(g, x, y - 8, z, 0.39, 16, 0.42, 'darkwood')
              beam(g, xyz(z, u, -5), xyz(z + 6, u, -0.35), 0.34, 'wood')
            }
          }
        }
        const z = b.begin - 9
        for (const s of banks) panel(g, center(z) + s * (width(z) - 0.35), height(z) + 1.2, z, 3.8, 0.57, 26)
      }
    for (const r of c.ramps)
      if (inside(r.z)) {
        const z = r.z
        for (const s of banks) {
          const [x, y] = xyz(z, r.u + s * (r.half - 0.4))
          box(g, x, y + 0.89, z, 0.135, 2.25, 0.14, 'red')
          box(g, x, y + 2.08, z, 0.18, 0.17, 0.18, 'glow')
          if (r.gap) {
            const lead = r.begin - 7,
              x = center(lead) + Math.sign(r.u) * 7.4
            if (s === 1) panel(g, x, height(lead) + 1.53, lead, 4.7, 0.62, 27)
          }
        }
        const edge = strip(g, markers[+!!r.gap])
        for (const u of [r.u - r.half, r.u - r.half + 0.85, r.u + r.half - 0.85, r.u + r.half]) {
          edge.row(xyz(z, u), xyz(z, u, c.snow(z, u)), 0.1, 0.4, (u - r.u) / 9)
        }
        edge.done()
        if (r.gap)
          for (let v = z; v < z + r.gap; v += 1) {
            beam(g, xyz(v, 0), xyz(Math.min(v + 1, z + r.gap), 0), 0.126, 'glow')
          }
      }
    const stone = new T.DodecahedronGeometry(1, 0)
    for (const o of c.rocks)
      if (inside(o.z)) {
        for (const [m, dy, scale] of [
          ['slate', 0.39, 1],
          ['snow', 1.12, 0.85],
        ]) {
          const a = new T.Mesh(stone, K.material(m))
          a.position.set(o.x, height(o.z) + dy * o.radius, o.z)
          a.scale.set(o.radius * scale, (m === 'snow' ? 0.36 : 0.96) * o.radius, o.radius * scale)
          a.rotation.set(0.04, 0.55, 0.07)
          g.add(a)
        }
        const y = height(o.z) + 1.68 * o.radius
        for (const s of banks) box(g, o.x + s * 0.2, y, o.z - 0.16, 0.16, 1, 0.12, 'red', 0, 0, s * 0.65)
      }
    c.flags.forEach(({ z, x, half }, i) => {
      if (!inside(z)) return
      const y = height(z)
      for (const s of banks) {
        const a = x + s * half
        box(g, a, y + 1.19, z, 0.083, 2.5, 0.083, 'slate')
        box(g, a, y + 0.88, z, 0.095, 1.72, 0.095, i % 2 ? 0x1154b7 : 'red')
        panel(g, a + s * 0.666, y + 1.21, z, 1.332, 1.06, i)
        ball(g, a, y + 2.44, z, 0.109, 'glow')
      }
    })
    for (const [i, z] of [c.start, c.finish].entries()) {
      if (!inside(z)) continue
      const x = center(z),
        y = height(z),
        w = width(z) - 0.4
      for (const s of banks) {
        box(g, x + s * w, y + 3.04, z, 0.31, 6.08, 0.34, 'wood')
        box(g, x + s * w, y + 1, z, 0.4, 2, 0.4, 'red')
        box(g, x + s * w, y + 2.03, z, 0.43, 0.16, 0.43, 'glow')
      }
      box(g, x, y + 6.14, z, 2 * w + 0.5, 0.24, 0.53, 'snow')
      panel(g, x, y + 4.56, z, 2 * w, 1.49, 24 + i)
      for (let j = -12; j <= 12; j++) ball(g, x + (j * w) / 13, y + 4.48, z, 0.065, 'glow')
      for (let j = -12; j < 12; j++)
        for (let k = 0; k < 2; k++) {
          const p = xyz(z + k * 0.48, (j + 0.5) * 0.48, 0.036)
          box(g, ...p, 0.48, 0.025, 0.49, (j + k) % 2 ? 'unlit' : 'snow', -Math.atan(grade(z)))
        }
    }
  }
  const lower = -169
  piece(scenery, lower, -41)
  const grove = treeline(T, town, lower)
  scene.add(grove)
  // 雪道贴图自带日照。远看时匹配各镇的积雪和冰面，开滑后恢复赛道标识的原始对比度。
  const dusk = [0x8a9aca, 0xb4a6ac, 0x7181a0][town]
  let racing
  function setRaceLight(active) {
    if (racing === active) return
    racing = active
    grove.visible = !active
    snow.color.setHex(active ? 0xffffff : dusk)
    blue.color.copy(snow.color)
  }
  setRaceLight(false)
  function activate() {
    if (hills) return
    hills = skiHills({ K, scene, course: c, rand })
    for (let from = c.start - 10; from < lower; ) {
      const to = Math.min(from + 140, lower),
        g = new T.Group()
      piece(g, from, to)
      const model = batch(g)
      model.name = 'Downhill ' + from
      scene.add(model)
      chunks.push({ model, from, to })
      from = to
    }
  }
  function frame(z) {
    activate()
    setRaceLight(true)
    for (const { model, from, to } of chunks) model.visible = z + 225 > from && z - 16 < to
    hills.show(z)
  }
  function stop() {
    setRaceLight(false)
    for (const { model } of chunks) model.visible = false
    hills?.hide()
  }
  return { activate, frame, stop }
}
