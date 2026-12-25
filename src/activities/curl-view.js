/** @file 松岭镇露天冰场。物理坐标 z 沿冰道增长，渲染坐标取反，保留投壶人视角的左右方向。 */
import { tr } from './curl-copy.js'
import * as T from 'three'
import { rink } from './curl-game.js'
import { winterKit } from './winter-kit.js'
import { spruce } from '../world/spruce.js'

const tau = Math.PI * 2
const red = 0xe6333f,
  blue = 0x1266d9,
  gold = 0xffc568,
  snow = 0xf2f5ff
const sides = [-1, 1]
function iceSheet(kit, scene, rand) {
  const { half, length, house, tee, hog } = rink
  const map = kit.paint(768, 2658, (c, w, h) => {
    const scale = w / (half * 2)
    const depth = (z) => ((length - z) * h) / length
    const frost = c.createLinearGradient(0, 0, w, 0)
    for (const [p, col] of [
      [0, '#729cb8'],
      [0.06, '#b2d8e6'],
      [0.38, '#e6fafc'],
      [0.68, '#def4fa'],
      [0.96, '#aacddd'],
      [1, '#7495b3'],
    ])
      frost.addColorStop(p, col)
    c.fillStyle = frost
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, 0)
    for (const [r, col] of [
      [house + 0.045, '#fff'],
      [house, '#2575aa'],
      [house * 0.67, '#edf8ff'],
      [house * 0.41, '#d54b50'],
      [0.26, '#fff9e5'],
      [0.06, '#ce3636'],
    ]) {
      c.fillStyle = col
      c.beginPath()
      c.arc(0, depth(tee), r * scale, 0, tau)
      c.fill()
    }
    c.fillStyle = '#39446273'
    c.fillRect(-1.2, 0, 2.4, h)
    c.fillRect(-w / 2, depth(tee), w, 2.4)
    c.fillStyle = '#b33c54'
    c.fillRect(-w / 2, depth(hog), w, 11)
    c.fillRect(-w / 2, depth(tee + house), w, 3)
    c.fillStyle = '#274c6899'
    for (let j = 1; j < length; j++) {
      for (const side of sides) c.fillRect((side * w) / 2, depth(j), -side * (j % 5 ? 16 : 40), 2.5)
    }
    c.font = 'bold 24px Georgia'
    c.textAlign = 'center'
    c.fillText('T A N N E N H Ö H E', 0, depth(17.32))
    c.font = 'bold 19px system-ui'
    for (const side of sides) c.fillText(tr('前 掷 线'), side * w * 0.35, depth(hog) - 13, w * 0.27)
    // 冰刀划痕和颗粒只在开局绘制一次，不逐帧上传贴图。
    for (let i = 0; i < 55000; i++) {
      const u = rand()
      c.fillStyle = u > 0.53 ? '#ffffff42' : '#25507311'
      c.fillRect((rand() - 0.5) * w, rand() * h, rand() * 2.5, rand() * 2.5)
    }
    for (let i = 0; i < 1200; i++) {
      const x = (rand() - 0.5) * w,
        y = rand() * h
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + rand() * 12, y + 40, x + rand() * 60 - 30, y + rand() * 200)
      c.strokeStyle = i % 3 ? '#ffffff31' : '#3344610c'
      c.lineWidth = rand() * 1.6
      c.stroke()
    }
  })
  map.anisotropy = 4
  const ice = new T.Mesh(
    kit.use(new T.PlaneGeometry(2 * half, length)),
    kit.use(new T.MeshBasicMaterial({ map }))
  )
  ice.rotation.x = -Math.PI / 2
  ice.position.z = -length / 2
  scene.add(ice)
}
function winterGarden(kit, scene, rand) {
  const { put, finish } = kit.batch()
  const wood = 0x714336
  put('box', 0x93a6cc, 0, -0.29, -10, 66, 0.43, 60)
  for (const side of sides) {
    const x = side * (rink.half + 0.11)
    put('box', 0x773e32, x, 0.06, -9, 0.21, 0.29, 18.3)
    put('box', snow, x, 0.224, -9, 0.24, 0.06, 18.3)
    for (let i = 0; i <= 18; i++) {
      put('box', 0x492b2c, x, 0.19, -i, 0.24, 0.36, 0.12)
      put('light', gold, x, 0.385, -i, 0.18, 0.03, 0.12)
      put('pool', 0x9e551e, x, 0.403, -i, 0.94, 1, 0.94)
    }
    // 冰面两侧的木栈道、观众和串灯。
    for (let i = 0; i < 99; i++)
      put('box', i % 3 ? 0x955442 : wood, side * 4.16, -0.029, -i * 0.21, 2.7, 0.08, 0.199)
    for (let i = 0; i <= 5; i++) {
      const z = -i * 4
      put('box', 0x553238, side * 4.85, 0.9, z, 0.15, 1.88, 0.15)
      put('box', 0x352b36, side * 4.85, 1.97, z, 0.33, 0.39, 0.32)
      put('light', 0xffd37b, side * 4.85, 1.99, z, 0.35, 0.28, 0.33)
      put('pine', 0x402a33, side * 4.85, 2.29, z, 0.35, 0.3, 0.35)
      put('pool', 0xdf843c, side * 4.48, 0.04, z, 3, 1, 3)
      put('pool', 0xfdaf5e, side * 4.85, 2.42, z, 1.7, 1, 1.7)
      if (i === 5) continue
      for (let k = 0; k < 12; k++) {
        const a = k / 12,
          y = 1.79 - 0.51 * Math.sin(a * Math.PI)
        put('box', 0x302331, side * 4.85, y, z - a * 4, 0.025, 0.025, 0.37, -0.37 * Math.cos(a * Math.PI))
        put('gem', k % 3 ? 0xffecac : 0xfd7869, side * 4.85, y - 0.075, z - a * 4, 0.06, 0.105, 0.06)
        put('pool', 0xb85d1b, side * 4.85, y + 0.04, z - a * 4, 0.45, 1, 0.45)
      }
    }
    for (let i = 0; i < 7; i++) {
      const z = -1.8 - i * 2.55 + rand() * 0.55
      const x = side * (3.45 + 0.42 * rand())
      put('shade', 0x132043, x, 0.028, z, 1.24, 1, 1.04)
      // 企鹅观众统一朝向冰面，围巾、毛线帽和脚蹼分件绘制。
      const penguin = rand() > 0.29,
        color = [0xec4b41, 0xf29d41, 0x218e82, 0x4885c9][i % 4]
      put('ball', penguin ? 0x202539 : snow, x, 0.37, z, 0.32, 0.38, 0.31)
      put('ball', snow, x - side * 0.14, 0.33, z, 0.235, 0.32, 0.245)
      put('ball', penguin ? 0x1c233a : snow, x, 0.8, z, 0.27, 0.255, 0.27)
      for (const k of sides) {
        put('ball', 0xe78a2b, x - side * 0.13, 0.075, z + k * 0.13, 0.19, 0.055, 0.105)
        put('ball', penguin ? snow : 0x25253a, x - side * 0.227, 0.82, z + k * 0.094, 0.054, 0.063, 0.059)
        put('ball', 0x101827, x - side * 0.255, 0.836, z + k * 0.094, 0.036, 0.04, 0.036)
        put('ball', penguin ? 0x222942 : wood, x, 0.41, z + k * 0.33, 0.074, 0.205, 0.067, k * 0.54)
      }
      put('ball', 0xfd893c, x - side * 0.29, 0.76, z, 0.106, 0.048, 0.083)
      put('ball', color, x, 0.6, z, 0.31, 0.08, 0.307)
      put('ball', color, x, 0.989, z, 0.256, 0.2, 0.253)
      put('ball', snow, x, 1.184, z, 0.086, 0.086, 0.086)
      put('ball', color, x, 0.935, z, 0.28, 0.064, 0.28)
    }
  }
  for (const z of [0, -18.12]) {
    put('box', wood, 0, 0.12, z, 5.6, 0.35, 0.18)
    put('box', snow, 0, 0.306, z, 5.6, 0.065, 0.21)
    for (let j = -6; j <= 6; j++) {
      put('light', 0xffd886, j * 0.416, 0.192, z + 0.1, 0.23, 0.09, 0.03)
      put('pool', 0xdb7438, j * 0.416, 0.361, z, 0.6, 1, 0.6)
    }
  }
  // 灯火木屋分列冰场周围，檐下木梁、玻璃窗和积雪保留立体轮廓。
  function lodge(x, z, yaw) {
    const p = (kind, col, u, y, v, w, h, d, a = 0) =>
      put(
        kind,
        col,
        x + Math.cos(yaw) * u + Math.sin(yaw) * v,
        y,
        z + Math.cos(yaw) * v - Math.sin(yaw) * u,
        w,
        h,
        d,
        0,
        yaw,
        a
      )
    p('box', wood, 0, 1.1, 0, 4, 2.2, 3)
    for (const k of sides) {
      p('box', 0x422736, k * 1.06, 2.66, 0, 2.58, 0.21, 3.72, -k * 0.51)
      p('box', snow, k * 1.06, 2.84, 0, 2.58, 0.21, 3.72, -k * 0.51)
      for (const y of [0.7, 1.67]) {
        p('light', 0xffb351, k * 0.97, y, 1.506, 1.04, 0.66, 0.05)
        p('box', 0x4c2b31, k * 0.97, y, 1.55, 0.07, 0.72, 0.06)
        p('box', 0x4c2b31, k * 0.97, y, 1.55, 1.1, 0.07, 0.06)
        p('glow', 0xff7d2c, k * 0.97, y, 1.61, 2, 1.15, 1)
      }
    }
    p('box', 0x5d4451, 0.91, 3.09, 0, 0.42, 1.36, 0.49)
    p('box', snow, 0.91, 3.8, 0, 0.48, 0.11, 0.51)
    p('pool', 0xcc7534, 0, 0.018, 1.82, 6, 1, 2.45)
  }
  for (const side of sides)
    for (let i = 0; i < 4; i++) lodge(side * (8.2 + rand() * 0.5), 1 - i * 5.65, (-side * Math.PI) / 2)
  for (let i = -2; i <= 2; i++) lodge(i * 5.3, -23 - rand() * 2, 0)
  const firGeo = kit.use(spruce(T, 882, 1)),
    firMat = kit.use(new T.MeshLambertMaterial({ vertexColors: true }))
  const forest = new T.InstancedMesh(firGeo, firMat, 60),
    transform = new T.Object3D()
  for (let i = 0; i < 60; i++) {
    const x = i < 20 ? (rand() - 0.5) * 20 : (i % 2 ? 1 : -1) * (5.32 + rand() * 0.75)
    const z = i < 20 ? -19.1 - rand() * 2 : -rand() * 18
    const h = 1.1 + rand() * (i < 20 ? 4 : 2.82)
    transform.position.set(x, -0.07, z)
    transform.rotation.y = rand() * tau
    transform.scale.setScalar(h)
    transform.updateMatrix()
    forest.setMatrixAt(i, transform.matrix)
    put('shade', 0x1b2d47, x, 0.03, z, h * 0.72, 1, h * 0.78)
    if (i % 2) {
      for (let j = 0; j < 10; j++) {
        const u = (j + 1) / 13
        put(
          'gem',
          j % 3 ? 0xffbc59 : 0xff5252,
          x + Math.cos(j * 2.2) * h * 0.22 * (1 - u),
          u * h,
          z + Math.sin(j * 2.2) * h * 0.22 * (1 - u),
          0.05,
          0.069,
          0.05
        )
      }
      put('gem', 0xffd06e, x, h, z, 0.089, 0.165, 0.089)
      put('pool', 0xee9537, x, h + 0.04, z, 0.7, 1, 0.7)
    }
  }
  scene.add(forest)
  finish()
}

/** 以旋转曲面表现石壶的鼓肚和底缘。把手独立旋转，便于识别旋向和颜色。 */
function stones(kit, scene) {
  const granite = kit.use(
    new T.LatheGeometry(
      [
        [0, 0.01],
        [0.14, 0.01],
        [0.184, 0.05],
        [0.19, 0.087],
        [0.177, 0.125],
        [0.14, 0.15],
        [0, 0.15],
      ].map(([x, y]) => new T.Vector2(x, y)),
      24
    )
  )
  const cap = kit.use(new T.CylinderGeometry(0.112, 0.146, 0.04, 24))
  const grip = kit.use(new T.BoxGeometry(0.18, 0.034, 0.045))
  const stem = kit.use(new T.CylinderGeometry(0.03, 0.03, 0.072, 12))
  const stoneMat = kit.use(new T.MeshStandardMaterial({ color: 0x455060, roughness: 0.36, metalness: 0.26 }))
  const colors = [red, blue].map((color) =>
    kit.use(new T.MeshStandardMaterial({ color, roughness: 0.27, emissive: color, emissiveIntensity: 0.18 }))
  )
  return Array.from({ length: 8 }, () => {
    const group = new T.Group()
    scene.add(group)
    for (const [geo, x, y] of [
      [granite, 0, 0],
      [cap, 0, 0.162],
      [stem, 0.064, 0.207],
      [grip, 0, 0.236],
    ]) {
      const part = new T.Mesh(geo, stoneMat)
      part.position.set(x, y, 0)
      group.add(part)
    }
    return group
  }).map((group) => ({
    group,
    place(p) {
      group.position.set(p.x, 0, -p.z)
      group.rotation.y = -p.angle
      for (let i = 1; i < group.children.length; i++) group.children[i].material = colors[p.team]
    },
  }))
}
/**
 * 创建本局冰场、冰壶与准线。以正交镜头保证左右拖动和落点比例一致。
 * @param {object} s 冰壶回合实时状态，长度单位为米。
 * @param {boolean} reduce 是否减少跟随镜头和装饰性动作。
 * @returns {object} 提供瞄准投影、逐帧绘制与资源释放方法。
 */
export function curlView(s, reduce) {
  const scene = new T.Scene(),
    kit = winterKit(scene)
  const cam = new T.OrthographicCamera(-6, 6, 4, -4, 0.1, 80)
  let seed = 5039
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  scene.background = new T.Color(0x233450)
  scene.add(new T.HemisphereLight(0xd7e9ff, 0x776078, 1.72))
  const sun = new T.DirectionalLight(0xffebc4, 2.2)
  sun.position.set(-5, 8, 4)
  scene.add(sun)
  const rim = new T.DirectionalLight(0x729bff, 1.4)
  rim.position.set(2, 5, -6)
  scene.add(rim)
  iceSheet(kit, scene, rand)
  winterGarden(kit, scene, rand)
  const pieces = stones(kit, scene),
    fx = kit.batch(scene, true)
  const ringGeo = kit.use(new T.RingGeometry(0.176, 0.205, 48))
  const ringMat = kit.use(new T.MeshBasicMaterial({ color: 0x225976 }))
  const target = new T.Mesh(ringGeo, ringMat)
  target.rotation.x = -Math.PI / 2
  scene.add(target)
  let center = rink.tee - 1.5,
    span = 9,
    ratio = 1,
    tilt = 0.84,
    clock = 0,
    lastHit = -1,
    ripple
  const trail = []
  function project(u, v) {
    return { x: (u - 0.5) * span * ratio, z: center + ((0.5 - v) * span) / tilt }
  }
  function render(renderer, dt, aspect, mode, path, overhead) {
    ratio = aspect
    clock += dt
    tilt = overhead ? 1 : 0.83
    span = Math.max(overhead ? 26 : 8.45, (overhead ? 6.65 : 6.08) / aspect)
    if (mode === 'lobby') span *= 1.22
    const p = s.stones.find((stone) => stone.id === s.activeId)
    const rest = overhead ? rink.length * 0.46 : rink.tee - (span * (aspect < 0.85 ? 0.165 : 0.133)) / tilt
    // 跟随壶前移，接近营垒时固定镜头，避免数壶相撞时来回跳动。
    const focus = p && !overhead && !reduce ? Math.min(rest, p.z + (span * 0.235) / tilt) : rest
    if (mode === 'lobby' || !dt || reduce || overhead || s.phase === 'aim') center = rest
    else center += (focus - center) * (1 - Math.exp(-dt * 8))
    cam.left = (-span * aspect) / 2
    cam.right = -cam.left
    cam.top = span / 2
    cam.bottom = -cam.top
    cam.updateProjectionMatrix()
    const offset = mode === 'lobby' && aspect > 1 ? -span * aspect * 0.125 : 0
    cam.position.set(offset, 22 * tilt, -center + 22 * Math.sqrt(1 - tilt * tilt))
    cam.up.set(0, 0, -1)
    cam.lookAt(offset, 0, -center)
    target.visible = !!path
    const { put } = fx
    if (path) {
      const color = path.guard || path.out ? 0xdb5436 : path.hit != null ? 0xe88823 : 0x1b537f
      target.position.set(path.stop.x, 0.02, -path.stop.z)
      ringMat.color.setHex(color)
      let before = path.points[0]
      for (const q of path.points) {
        if (Math.hypot(q.x - before.x, q.z - before.z) < 0.19) continue
        put('light', color, q.x, 0.017, -q.z, 0.051, 0.018, 0.105)
        before = q
      }
      put('light', color, path.stop.x, 0.021, -path.stop.z, 0.12, 0.01, 0.028)
      put('light', color, path.stop.x, 0.021, -path.stop.z, 0.028, 0.01, 0.12)
    }
    pieces.forEach(({ group, place }, i) => {
      const obj = s.stones[i]
      group.visible = !!obj
      if (!obj) return
      place(obj)
      put('shade', 0x122644, obj.x + 0.045, 0.013, -obj.z - 0.01, 0.81, 1, 0.73)
      if (s.guards.includes(obj.id))
        for (let j = 0; j < 12; j++)
          put(
            'gem',
            0xe09529,
            obj.x + 0.25 * Math.cos((tau * j) / 12),
            0.045,
            -obj.z + 0.25 * Math.sin((tau * j) / 12),
            0.036,
            0.025,
            0.036
          )
    })
    if (p && !reduce) {
      if (lastHit !== s.hits && s.hits) ripple = { x: p.x, z: p.z, t: clock }
      if (!trail.length || Math.hypot(p.x - trail.at(-1).x, p.z - trail.at(-1).z) > 0.083)
        trail.push({ x: p.x, z: p.z })
      if (trail.length > 18) trail.shift()
      for (const [i, t] of trail.entries()) put('pool', 0x93bbd4, t.x, 0.02, -t.z, 0.02 + i * 0.021, 1, 0.35)
    } else trail.length = 0
    lastHit = s.hits
    if (ripple && clock - ripple.t < 0.26) {
      const r = 0.17 + (clock - ripple.t) * 1.7
      for (let i = 0; i < 12; i++)
        put(
          'gem',
          0xfffbda,
          ripple.x + r * Math.cos((tau * i) / 12),
          0.12,
          -ripple.z + r * Math.sin((tau * i) / 12),
          0.035,
          0.06,
          0.035
        )
    }
    if (p && s.sweeping) {
      const x = p.x + (reduce ? 0 : Math.sin(clock * 32) * 0.25)
      put('box', 0x232334, x, 0.048, -p.z - 0.33, 0.38, 0.065, 0.113)
      put('light', 0xffbc48, x, 0.09, -p.z - 0.33, 0.38, 0.03, 0.127)
      put('box', 0xa55e21, x + 0.256, 0.31, -p.z - 0.33, 0.04, 0.71, 0.04, 0, 0, -0.83)
      put('pool', 0xf9bc5a, x, 0.018, -p.z - 0.33, 0.56, 1, 0.4)
    }
    fx.finish()
    renderer.render(scene, cam)
  }
  return { render, project, dispose: kit.dispose }
}
