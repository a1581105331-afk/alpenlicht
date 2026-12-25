/** @file 手持呲呲花的本地手套、远端火棒和火星轨迹。 */

import * as T from 'three'

const tau = Math.PI * 2
const wave = Math.sin
const streaks = 2048

const SLEEVE = 0x146c63

// 手套使用静态着色网格，所有点火者通过实例变换共用火棒几何体。
function model(mitten) {
  const globe = new T.SphereGeometry(1, 12, 8),
    cube = new T.BoxGeometry(1, 1, 1)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 12)
  const part = new T.Object3D(),
    p = new T.Vector3(),
    n = new T.Vector3(),
    normal = new T.Matrix3()
  const pos = [],
    ink = [],
    idx = [],
    shade = []
  const light = new T.Vector3(-0.38, 0.89, 0.3).normalize()
  function add(geo, col, x, y, z, w, h, d, angle = 0, fire = false) {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.z = angle
    part.updateMatrix()
    normal.getNormalMatrix(part.matrix)
    const first = pos.length / 3,
      c = new T.Color(col)
    for (let i = 0; i < geo.attributes.position.count; i++) {
      p.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(part.matrix)
      n.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(normal).normalize()
      const power = fire ? 1 : 0.42 + 0.83 * Math.max(0, n.dot(light)) + 0.16 * n.z
      pos.push(p.x, p.y, p.z)
      shade.push(power)
      ink.push(c.r * power, c.g * (power * 0.94 + 0.02), c.b * (power * 0.73 + 0.12))
    }
    for (const i of geo.index.array) idx.push(i + first)
  }
  if (mitten) {
    const red = 0xe72b39,
      cream = 0xfff4db,
      gold = 0xffb946
    // 手腕从右侧伸入，避开底部操作栏。
    add(cylinder, SLEEVE, 0.85, -0.189, 0, 0.069, 1.55, 0.062, 1.362)
    for (const [x, l, c] of [
      [0.152, 0.012, cream],
      [0.135, 0.008, gold],
      [0.1, 0.062, 0x98233b],
    ]) {
      add(cylinder, c, x, -0.212 * x - 0.009, 0, 0.071, l, 0.063, 1.362)
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16,
        u = Math.cos(a)
      add(globe, cream, 0.073 + 0.014 * u, -0.027 + 0.061 * u, 0.053 * Math.sin(a), 0.021, 0.023, 0.021)
    }
    add(globe, red, 0.003, 0, 0, 0.075, 0.062, 0.054, -0.41)
    add(globe, 0xf33540, -0.037, 0.021, 0.029, 0.036, 0.026, 0.031, 0.93)
    // 雪花刺绣和袖口针脚。
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6,
        u = Math.cos(a),
        v = Math.sin(a)
      add(cube, cream, 0.014 + 0.012 * u, -0.009 + 0.012 * v, 0.054, 0.024, 0.0038, 0.002, a)
      add(globe, gold, 0.014 + 0.027 * u, -0.009 + 0.027 * v, 0.052, 0.0034, 0.0034, 0.003)
    }
  } else {
    for (const [lo, hi, r, c] of [
      [0, 0.38, 0.56, 0x96938e],
      [0.38, 0.89, 1, 0x544849],
      [0.89, 0.971, 0.93, 0xc07a51],
      [0.971, 1, 1, 0xffdf87],
    ]) {
      add(cylinder, c, 0, (lo + hi) / 2, 0, r, hi - lo, r, 0, lo > 0.89)
    }
  }
  const cuff = cylinder.attributes.position.count
  for (const src of [globe, cube, cylinder]) src.dispose()
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(ink, 3))
  geo.setIndex(idx)
  // 衣袖最先加入网格，换外套时只重算这一段的顶点颜色。
  if (mitten) geo.userData.sleeve = shade.slice(0, cuff)
  return geo
}

// 火星沿速度方向拉伸。余烬、拖尾和光晕共用径向渐变贴图。
function sparks() {
  const g = new T.BufferGeometry(),
    indices = []
  const xyz = new T.BufferAttribute(new Float32Array(streaks * 12), 3).setUsage(T.DynamicDrawUsage)
  const rgb = new T.BufferAttribute(new Float32Array(streaks * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = new Float32Array(streaks * 8)
  for (let i = 0; i < streaks; i++) {
    const j = i * 4
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3)
    uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8)
  }
  g.setIndex(indices)
  g.setAttribute('position', xyz)
  g.setAttribute('color', rgb)
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const side = 48,
    texels = new Uint8Array(side * side * 4)
  for (let i = 0; i < side * side; i++) {
    const x = (((i % side) + 0.5) * 2) / side - 1,
      y = ((((i / side) | 0) + 0.5) * 2) / side - 1
    const a = Math.max(0, 1 - Math.sqrt(x * x + y * y))
    texels.set([255, 255, 255, Math.round(255 * a * a * (2 - a))], i * 4)
  }
  const map = new T.DataTexture(texels, side, side)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const cloud = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      map,
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  )
  cloud.frustumCulled = false
  cloud.renderOrder = 8
  let count = 0
  function streak(x, y, z, a, b, r, power, warmth) {
    if (count === streaks) return
    const m = r / Math.hypot(a, b),
      u = -b * m,
      v = a * m,
      j = count * 4
    xyz.setXYZ(j, x - a - u, y - b - v, z)
    xyz.setXYZ(j + 1, x + a - u, y + b - v, z)
    xyz.setXYZ(j + 2, x + a + u, y + b + v, z)
    xyz.setXYZ(j + 3, x - a + u, y - b + v, z)
    for (let k = j; k < j + 4; k++)
      rgb.setXYZ(k, power, power * (0.26 + 0.66 * warmth), power * (0.022 + 0.56 * warmth * warmth))
    count++
  }
  function draw() {
    cloud.visible = count > 0
    g.setDrawRange(0, count * 6)
    if (count) {
      for (const a of [xyz, rgb]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, count * 12)
        a.needsUpdate = true
      }
    }
    count = 0
  }
  return { cloud, streak, draw }
}

/**
 * 将手套、火棒和火星网格加入小镇场景。多人升级空中烟花时保留原来的手持效果。
 * @param {import("three").Scene} scene 所属场景。
 * @param {boolean} reduce 是否冻结火星的时间变化。
 * @returns {{tick:Function}} 逐帧更新本地手持效果和远端火星的控制器。
 */
export function createSparklers(scene, reduce) {
  const paint = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
  const hand = new T.Mesh(model(true), paint)
  const wands = new T.InstancedMesh(model(false), paint, 33)
  const { cloud, streak, draw } = sparks()
  hand.name = 'Winter mitten'
  wands.name = 'Sparkler wires'
  cloud.name = 'Sparkler embers'
  wands.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for (const mesh of [hand, wands, cloud]) {
    mesh.matrixAutoUpdate = false
    mesh.visible = false
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  const handFrame = new T.Object3D(),
    rod = new T.Object3D()
  const tip = new T.Vector3(),
    base = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3()
  const view = new T.Matrix4(),
    cloth = new T.Color()
  let worn = SLEEVE
  function dye(coat) {
    if (worn === coat) return
    worn = coat
    cloth.setHex(coat)
    const color = hand.geometry.attributes.color
    hand.geometry.userData.sleeve.forEach((power, i) =>
      color.setXYZ(i, cloth.r * power, cloth.g * (power * 0.94 + 0.02), cloth.b * (power * 0.73 + 0.12))
    )
    color.needsUpdate = true
  }
  function wand(radius) {
    dir.subVectors(tip, base)
    rod.position.copy(base)
    rod.scale.set(radius, dir.length(), radius)
    rod.quaternion.setFromUnitVectors(up, dir.normalize())
    rod.updateMatrix()
    wands.setMatrixAt(wands.count++, rod.matrix)
  }
  function ignite(t, k, seed, number) {
    const { x, y, z } = tip
    const pulse = reduce ? 1 : 1 + 0.14 * wave(t * 57 + seed) + 0.08 * wave(t * 83)
    const disk = (r, p, c) => streak(x, y, z, k * r, 0, k * r, p, c)
    disk(0.29, 0.105 * pulse, 0.02)
    disk(0.104, 0.5 * pulse, 0.24)
    disk(0.03, 2, 0.8)
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI) / 3 + 0.33 + 0.05 * wave(t * 17 + seed)
      const r = k * (i === 0 ? 0.1 : 0.058) * pulse
      streak(x, y, z, r * Math.cos(angle), r * wave(angle), k * 0.006, 1, 0.81)
    }
    // 使用发射周期生成种子，确保帧率和旅人绘制顺序不影响火星轨迹。
    for (let i = 0; i < number; i++) {
      const speed = 3.9 + ((i * 7) % 13) * 0.47
      const age = t * speed + i * 0.618034 + seed
      const f = age - Math.floor(age),
        q = Math.floor(age) * 53.1 + i * 87.371
      const dt = f / speed,
        angle = i * 2.4 + Math.floor(age) * 1.83 + seed
      const v = (0.92 + 0.57 * wave(q * 1.334) + 0.37 * wave(q * 3.57)) * (i % 5 ? 1 : 1.45)
      const vx = Math.cos(angle) * v,
        vy = wave(angle) * v
      const a = 1 - 1.46 * dt,
        rise = vy * a - 4.6 * dt
      const px = x + k * vx * dt * a,
        py = y + k * dt * rise,
        pz = z + k * 0.17 * wave(q) * dt
      const trail = k * (0.012 + 0.011 * wave(q * 0.385) ** 2) * (1 - 0.43 * f)
      const brightness = (1 - f * f) * (0.88 + 0.69 * wave(q * 0.43) ** 2)
      const width = k * (i % 6 ? 0.0042 : 0.0054)
      streak(px, py, pz, vx * a * trail, (rise - 4.6 * dt) * trail, width, brightness, 1 - f)
      if (i % 4 === 0 && f < 0.81) {
        streak(px, py, pz, width * 4, 0, width * 4, brightness * 0.21, 0.12)
        if (f > 0.43) streak(px, py, pz, -vy * trail * 0.62, vx * trail * 0.62, width, brightness, 0.5)
      }
    }
  }
  /**
   * 更新镜头前的火棒及同镇玩家手中的火棒。
   * @param {number} time 场景时间，单位秒。
   * @param {import("three").PerspectiveCamera} cam 当前相机。
   * @param {boolean} local 自己是否正在点火。
   * @param {Object[]} remote 正在点火的其他玩家姿态。
   * @param {number} [coat] 自选外套的颜色，没有选过时保持原来的绿色衣袖。
   * @returns {void}
   */
  function tick(time, cam, local, remote, coat = SLEEVE) {
    const t = reduce ? 1.713 : time
    hand.visible = local
    wands.count = 0
    if (local || remote.length) {
      cam.updateMatrixWorld()
      view.copy(cam.matrixWorldInverse)
      for (const mesh of [wands, cloud]) {
        mesh.matrix.copy(cam.matrixWorld)
        mesh.matrixWorldNeedsUpdate = true
      }
    }
    if (local) {
      dye(coat)
      // 以相机空间定位棒尖，使其在竖屏和宽屏上的相对位置一致。
      const z = Math.max(0.21, cam.near * 1.9),
        h = (2 * z) / cam.projectionMatrix.elements[5],
        w = h * cam.aspect
      const size = Math.min(h, w * 1.39),
        sway = 0.007 * wave(t * 2.71)
      handFrame.position.set(w * 0.282 + size * sway, -h * 0.14 + size * 0.005 * wave(t * 3.04), -z)
      handFrame.rotation.z = 0.025 * wave(t * 2.31)
      handFrame.scale.set(size, size, 0.48 * size)
      handFrame.updateMatrix()
      hand.matrix.multiplyMatrices(cam.matrixWorld, handFrame.matrix)
      hand.matrixWorldNeedsUpdate = true
      base.set(-0.031, 0.019, 0.009).applyMatrix4(handFrame.matrix)
      tip.set(
        w * 0.169 + size * (0.012 * wave(t * 2.37) + sway),
        h * 0.044 + size * 0.014 * wave(t * 3.18),
        -z * 1.018
      )
      wand(size * 0.0036)
      ignite(t, size * 0.74, 1.35, reduce ? 30 : 116)
    }
    for (const p of remote) {
      if (!p.sparkHand || p.sparkVisible === false || p.action === 'ski' || wands.count >= 33) continue
      const phase = parseInt(p.id.slice(-3), 16) * 0.012 || 0
      const angle = p.yaw + (p.spin || 0),
        r = 0.17 + 0.057 * wave(t * 3.1 + phase),
        d = 0.216
      base.copy(p.sparkHand)
      tip.set(
        base.x + r * Math.cos(angle) - d * Math.sin(angle),
        base.y + 0.49 + 0.038 * wave(t * 3.72 + phase),
        base.z - r * Math.sin(angle) - d * Math.cos(angle)
      )
      base.applyMatrix4(view)
      tip.applyMatrix4(view)
      if (tip.z > -0.22 || tip.z < -67) continue
      const far = tip.z < -13
      wand(Math.min(0.024, 0.008 - 0.00072 * tip.z))
      ignite(t, Math.min(2.34, 1.05 - 0.038 * tip.z), phase, far ? 5 : reduce ? 13 : 39)
    }
    wands.visible = wands.count > 0
    if (wands.visible) wands.instanceMatrix.needsUpdate = true
    draw()
  }
  return { tick }
}
