/** @file 七桥护灯的独立跟随镜头、雪人木舟、交互物件与水花。复用漫游渲染器，不写入模拟状态。 */

import * as T from 'three'
import { winterKit } from './winter-kit.js'
import { riverStage } from './river-stage.js'

const tau = Math.PI * 2
const sides = [-1, 1]
const snow = 0xfff9ed
const berry = 0xb82934
const wood = 0x67332a
const brass = 0xe3a042

function lantern(put, x, y, z, r) {
  put('box', berry, x, y + r * 0.18, z, r * 1.55, r * 0.33, r * 1.55, 0, 0.785)
  put('light', 0xffb725, x, y + r * 0.91, z, r * 1.28, r * 1.24, r * 1.28, 0, 0.785)
  put('light', 0xffeb94, x, y + r * 0.91, z, r * 1.12, r * 1.12, r * 1.12)
  put('box', berry, x, y + r * 1.54, z, r * 1.43, r * 0.21, r * 1.43, 0, 0.785)
  put('gem', 0xfffdc7, x, y + r * 1.98, z, r * 0.28, r * 0.62, r * 0.28)
  put('glow', 0xe57714, x, y + r * 1.13, z + r * 0.66, r * 5.5, r * 5.5, 1, -0.6)
}

// 船头朝局部 -Z。船帮弧度由骨架横截面的宽度决定，船桨绕两侧桨座独立转动。
function ferry(kit) {
  const body = kit.batch()
  const { put } = body
  const ribs = [
    [-1.46, 0.04],
    [-1.2, 0.34],
    [-0.67, 0.61],
    [0, 0.69],
    [0.71, 0.64],
    [1.13, 0.51],
    [1.33, 0.31],
  ]
  for (let i = 1; i < ribs.length; i++) {
    const [az, a] = ribs[i - 1],
      [bz, b] = ribs[i]
    const mid = (a + b) / 2,
      z = (az + bz) / 2,
      length = Math.hypot(bz - az, b - a)
    put('box', i % 2 ? 0xd88c4e : 0xc77b46, 0, 0.17, z, mid * 1.88, 0.25, bz - az + 0.015)
    for (const s of sides) {
      const angle = s * Math.atan2(b - a, bz - az)
      put('box', wood, mid * s, 0.248, z, 0.113, 0.44, length + 0.06, 0, angle)
      put('box', berry, mid * s, 0.365, z, 0.135, 0.16, length + 0.06, 0, angle)
      put('box', brass, mid * s, 0.487, z, 0.146, 0.06, length + 0.064, 0, angle)
      put('gem', 0xffe694, mid * s, 0.54, z, 0.053, 0.069, 0.053)
    }
  }
  put('box', wood, 0, 0.34, 1.32, 0.63, 0.36, 0.13)
  put('box', brass, 0, 0.49, 1.32, 0.69, 0.07, 0.14)
  put('box', 0xb06940, 0, 0.38, 0.14, 1.25, 0.14, 0.34)
  put('box', 0x502635, 0, 0.44, -1.21, 0.35, 0.19, 0.33)
  put('light', 0xffe89d, 0, 0.76, -1.21, 0.19, 0.47, 0.19)
  put('glow', 0xd36e2f, 0, 0.8, -1.14, 1.44, 1.44, 1, -0.58)
  // 帽子、围巾和桨手的双手在后视角也能辨认。
  put('ball', snow, 0, 0.65, 0.1, 0.34, 0.39, 0.35)
  put('ball', snow, 0, 1.064, 0.09, 0.279, 0.26, 0.27)
  put('ball', 0x146258, 0, 0.903, 0.1, 0.31, 0.089, 0.32)
  put('box', 0x146258, 0.15, 0.77, 0.43, 0.14, 0.32, 0.075, 0.26, 0, 0.35)
  put('ball', berry, 0, 1.29, 0.13, 0.28, 0.22, 0.29)
  put('ball', snow, 0, 1.237, 0.11, 0.302, 0.081, 0.31)
  put('ball', snow, -0.057, 1.528, 0.16, 0.092, 0.092, 0.092)
  put('pine', 0xff8524, 0, 1.04, -0.208, 0.057, 0.24, 0.057, -Math.PI / 2)
  for (const s of sides) {
    put('ball', 0x212632, s * 0.105, 1.13, -0.15, 0.038, 0.037, 0.03)
    put('box', wood, s * 0.348, 0.69, 0.12, 0.37, 0.061, 0.068, 0, 0, -s * 0.6)
    put('ball', berry, s * 0.477, 0.596, 0.12, 0.128, 0.104, 0.126)
  }
  const boat = body.finish()
  const oars = sides.map((s) => {
    const oar = kit.batch(boat)
    oar.put('box', 0xd68d4f, s * 0.45, 0, 0, 1.43, 0.087, 0.087)
    oar.put('box', berry, s * 1.11, 0, 0, 0.54, 0.11, 0.243)
    oar.put('box', snow, s * 1.23, 0, 0, 0.06, 0.12, 0.25)
    const group = oar.finish()
    group.position.set(s * 0.635, 0.491, 0.12)
    return group
  })
  const cargo = [
    [-0.308, 0.73],
    [0.308, 0.73],
    [0, 1.033],
  ].map(([x, z]) => {
    const slot = kit.batch(boat)
    lantern(slot.put, x, 0.344, z, 0.208)
    return slot.finish()
  })
  const ripple = kit.batch()
  ripple.put('shade', 0x081533, 0, 0.036, 0, 2.86, 1, 4.85)
  const shadow = ripple.finish()
  let phase = 0
  return (s, dt, now, reduce, loaded) => {
    const rock = reduce ? 0 : 0.033 * Math.sin(now * 5)
    const knock = reduce ? 0 : Math.max(0, s.shield - 1.13) * 0.37 * Math.sin(now * 24)
    boat.position.set(s.x, rock, -s.z)
    boat.rotation.set(rock * 0.7, -s.angle, -0.14 * s.angle + knock, 'YXZ')
    shadow.position.set(s.x, 0, -s.z)
    shadow.rotation.y = -s.angle
    for (let i = 0; i < cargo.length; i++) cargo[i].visible = i < loaded
    phase += (s.vz < 0 ? -1 : 1) * dt * (2.9 + Math.min(7, Math.abs(s.vz) * 0.52))
    for (let i = 0; i < 2; i++) {
      const side = sides[i]
      const stroke = Math.sin(phase + side * s.angle * 0.54)
      oars[i].rotation.set(
        0.14 * stroke,
        side * stroke * 0.478,
        side * (-0.356 + 0.184 * Math.cos(phase)),
        'YXZ'
      )
    }
  }
}

function whirlpool(kit) {
  const map = kit.paint(256, 256, (c) => {
    c.translate(128, 128)
    const g = c.createRadialGradient(0, 0, 7, 0, 0, 128)
    g.addColorStop(0, '#09122b')
    g.addColorStop(0.24, '#292c58')
    g.addColorStop(0.73, '#573875af')
    g.addColorStop(1, '#343c7500')
    c.fillStyle = g
    c.fillRect(-128, -128, 256, 256)
    c.lineCap = 'round'
    for (let i = 0; i < 7; i++) {
      c.rotate(tau / 7)
      for (let j = 0; j < 3; j++) {
        c.lineWidth = [5, 1.8, 1][j]
        c.strokeStyle = ['#e496ea', '#ffc7cb', '#cbcdff'][j]
        c.beginPath()
        for (let k = 0; k < 82; k++) {
          const a = k * 0.03,
            r = 19 + k * 1.15 + j * 4
          c.lineTo(r * Math.sin(a), r * Math.cos(a))
        }
        c.stroke()
      }
    }
    c.strokeStyle = '#ff7582'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 26, 0, tau)
    c.stroke()
  })
  return kit.use(new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
}

function markers(kit, course, scene, reduce) {
  const { put, finish } = kit.batch(scene, true)
  const swirl = whirlpool(kit)
  const plane = kit.use(new T.PlaneGeometry().rotateX(-Math.PI / 2))
  const vortices = new Map()
  for (const item of course.items)
    if (item.type === 'whirl') {
      const mesh = new T.Mesh(plane, swirl)
      mesh.position.set(item.x, 0.037, -item.z)
      mesh.scale.set(item.r * 2, 1, item.r * 2)
      scene.add(mesh)
      vortices.set(item, mesh)
    }
  // 水上虚线圈直接取游戏判定的捕捞半径，船舱满后改用青色提示补给。
  function floating(item, s, t) {
    const { x, z, r } = item
    const col = s.cargo >= s.capacity ? 0x63ffe4 : 0xffdf7d
    lantern(put, x, 0.083 + 0.046 * Math.sin(3 * t + z), -z, r)
    put('pool', 0xff8724, x, 0.048, -z, 3.25, 1, 4.42)
    for (let i = 0; i < 22; i++) {
      const a = (i * tau) / 22 + t * 0.26
      put(
        'light',
        col,
        x + Math.sin(a) * course.reach,
        0.046,
        -z + Math.cos(a) * course.reach,
        0.27,
        0.027,
        0.068,
        0,
        a
      )
    }
    for (const side of sides)
      put(
        'light',
        col,
        x + 0.145 * side,
        1.89 + 0.085 * Math.sin(t * 4),
        -z,
        0.396,
        0.093,
        0.082,
        -0.6,
        0,
        side * 0.68
      )
  }
  function obstacle(item, t) {
    const { x, z, r } = item
    const ice = item.type === 'ice'
    const a = ice ? t * 0.4 : z
    put('shade', 0x121931, x, 0.025, -z, r * 3.2, 1, r * 3)
    put('rock', ice ? 0x52c0e2 : 0x373649, x, ice ? 0.082 : 0.15, -z, r, ice ? 0.88 : 1.6, r, 0.07, a, 0.07)
    put(
      'rock',
      ice ? 0xa3eeff : 0x58516a,
      x,
      ice ? 0.39 : 0.35,
      -z,
      0.925 * r,
      ice ? 0.62 : 1.38,
      r * 0.82,
      -0.12,
      a,
      0.13
    )
    put(
      'rock',
      snow,
      x - 0.12,
      ice ? 0.765 : 1.33,
      -z,
      r * (ice ? 0.72 : 0.65),
      ice ? 0.33 : 0.54,
      r * 0.72,
      -0.12,
      a,
      0.15
    )
    if (ice) {
      for (const side of sides) {
        put('gem', 0x99eaff, x + side * 0.5, 0.92, -z, 0.34, 0.54, 0.42, 0.18, a, 0.15)
        for (let i = 0; i < 2; i++)
          put(
            'light',
            0xff8064,
            x + side * (r + 0.37),
            0.097,
            -z + (i - 0.5) * 0.21,
            0.115,
            0.056,
            0.37,
            0,
            side * (i ? -0.77 : 0.77)
          )
      }
    }
    for (let i = -4; i <= 4; i++) {
      const angle = i * 0.33
      put(
        'light',
        i % 2 ? 0xffac85 : 0xff7552,
        x + r * Math.sin(angle),
        0.066,
        -z + r * Math.cos(angle),
        0.267,
        0.042,
        0.089,
        0,
        angle
      )
    }
  }
  function gateIcon(gate, z, distance) {
    const { x, risky } = gate
    const tint = risky ? 0xffc34a : 0x46f4da
    // 标志靠桥时从桥面落到水面，避免在船头上方遮挡转舵视线。
    const y = Math.max(0.69, Math.min(4.99, (distance - 6) * 0.92))
    const r = Math.min(1.45, 0.66 + Math.max(0, distance) * 0.016)
    put('glow', tint, x, y, -z + 1.44, r * 3.4, r * 3.4, 1, -0.67)
    put('box', 0x172339, x, y, -z + 1.46, r * 1.35, r * 1.35, 0.17, -0.67, 0, 0.785)
    if (risky) {
      for (let i = 0; i < 5; i++) {
        const a = (tau * i) / 5
        put(
          'light',
          tint,
          x + 0.29 * r * Math.sin(a),
          y + 0.23 * r * Math.cos(a),
          -z + 1.68 - 0.18 * r * Math.cos(a),
          0.24 * r,
          0.66 * r,
          0.075,
          -0.67,
          0,
          -a
        )
      }
    } else {
      for (const h of [true, false])
        put('light', tint, x, y, -z + 1.68, (h ? 1 : 0.318) * r, (h ? 0.318 : 1) * r, 0.091, -0.67)
    }
    for (let i = 0; i < 3; i++)
      for (const side of sides)
        put('light', tint, x + 0.36 * side, 0.049, -z + 3.4 + i * 0.93, 0.837, 0.045, 0.16, 0, -side * 0.52)
  }
  // 捕捞时从原灯位向船尾收拢，交付后沿通过的桥洞散开。只读状态，动画不会改变捞灯时机。
  const collected = new Set()
  let pickup,
    sent,
    delivered = 0,
    lastCargo = 0
  function cargoFlight(s) {
    if (reduce) return s.cargo
    if (s.delivered > delivered) {
      const bridge = course.bridges[s.passed - 1]
      sent = {
        gate: bridge.gates[bridge.lit],
        z: bridge.z,
        x: s.x,
        count: s.delivered - delivered,
        start: s.elapsed,
      }
      delivered = s.delivered
    }
    if (sent) {
      const f = (s.elapsed - sent.start) / 0.66
      if (f >= 1) sent = null
      else
        for (let i = 0; i < sent.count; i++) {
          const x = sent.gate.x + sent.gate.half * (i - (sent.count - 1) / 2) * 0.75
          lantern(
            put,
            sent.x + (x - sent.x) * f,
            0.42 + Math.sin(f * Math.PI) * 1.84,
            -sent.z + 0.67 - f,
            0.216 + f * 0.18
          )
        }
    }
    if (!pickup) return s.cargo
    const f = (s.elapsed - pickup.start) / 0.4
    if (f >= 1 || s.cargo !== pickup.count) {
      pickup = null
      return s.cargo
    }
    const x = pickup.x + (s.x - Math.sin(s.angle) * 0.78 - pickup.x) * f
    const z = pickup.z + (s.z - Math.cos(s.angle) * 0.78 - pickup.z) * f
    lantern(put, x, 0.15 + f * 0.25 + Math.sin(f * Math.PI) * 1.1, -z, 0.51 - f * 0.3)
    return pickup.loaded
  }
  return (s, t) => {
    for (const item of course.items) {
      if (!reduce && !item.active && item.type === 'lamp' && !collected.has(item)) {
        collected.add(item)
        pickup = {
          x: item.x,
          z: item.z,
          start: s.elapsed,
          count: s.cargo,
          loaded: Math.min(lastCargo, s.cargo),
        }
      }
      const ahead = item.z - s.z
      const show = item.active && ahead > -14 && ahead < 98
      if (item.type === 'whirl') {
        const mesh = vortices.get(item)
        mesh.visible = show
        mesh.rotation.y = -t * 1.36
      } else if (show) {
        if (item.type === 'lamp') floating(item, s, t)
        else obstacle(item, t)
      }
    }
    if (s.ward > 0) {
      // 灯火护罩以金弧标记剩余时长，和受伤后的红色短时保护区分。
      const remaining = Math.min(1, s.ward / 2.5)
      const radius = 1.79 + 0.055 * Math.sin(7 * t)
      put('pool', 0xcd7a13, s.x, 0.057, -s.z, 4.78, 1, 4.78)
      for (let i = 0; i < 36; i++) {
        const a = (i * tau) / 36 + t * 1.4
        const x = s.x + radius * Math.sin(a),
          z = -s.z + radius * Math.cos(a)
        put('light', i / 36 < remaining ? 0xffe592 : 0xad7a39, x, 0.122, z, 0.285, 0.078, 0.08, 0, a)
        if (i % 3 === 0) {
          const y = 0.44 + 0.23 * Math.sin(2 * a + 3 * t)
          put('gem', 0xffe688, x, y, z, 0.065, 0.164, 0.065)
          put('glow', 0xffa02d, x, y, z, 0.65, 0.74, 1, -0.67)
        }
      }
    } else if (s.shield > 0) {
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16 + t * 1.2
        put(
          'light',
          0xff6855,
          s.x + 1.64 * Math.sin(a),
          0.075,
          -s.z + 1.64 * Math.cos(a),
          0.385,
          0.047,
          0.12,
          0,
          a
        )
      }
    }
    for (const b of course.bridges) {
      const d = b.z - s.z
      if (d > 3.2 && d < 90) for (const gate of b.gates) gateIcon(gate, b.z, d)
      if (d <= 0 && d > -8 && b.lit >= 0) {
        const g = b.gates[b.lit]
        put('pool', g.risky ? 0xffc64e : 0x67e8cc, g.x, 0.088, -b.z, g.half * 3.6, 1, 6.4)
      }
    }
    const loaded = cargoFlight(s)
    lastCargo = s.cargo
    finish()
    return loaded
  }
}

// 水面细纹随河道实际流场移动，船尾泡沫保留一小段转弯轨迹。池中粒子使用固定上限。
function spray(kit, scene, course) {
  const { put, finish } = kit.batch(scene, true)
  const trail = Array.from({ length: 112 }, () => ({ age: 1 }))
  const stream = Array.from({ length: 98 }, (_, i) => ({ z: i * 0.62, lane: 0.92 * Math.sin(i * 475) }))
  let cursor = 0,
    acc = 0,
    prevHits = 0,
    prevCargo = 0,
    prevDeliveries = 0
  function burst(s, n, color) {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      const v = 1.4 + 2 * Math.random()
      Object.assign(trail[cursor++ % trail.length], {
        x: s.x,
        z: s.z,
        y: 0.5,
        age: 0,
        vx: v * Math.sin(a),
        vz: v * Math.cos(a),
        vy: 2 + Math.random() * 3,
        color,
      })
    }
  }
  return (s, dt) => {
    const speed = Math.hypot(s.vz, s.vx)
    acc += dt * Math.min(65, speed * 5.8)
    while (acc >= 1) {
      acc--
      const side = sides[cursor % 2]
      const x = s.x - Math.sin(s.angle) * 0.68 + side * 0.55 * Math.cos(s.angle)
      const z = s.z - Math.cos(s.angle) * 0.68 - side * 0.55 * Math.sin(s.angle)
      Object.assign(trail[cursor++ % trail.length], {
        x,
        z,
        y: 0.023,
        age: 0,
        vx: side * (0.88 + Math.random()),
        vz: -0.45,
        vy: Math.random() * 0.95,
        color: s.boosting ? 0xc9ffff : 0x8ccedd,
      })
    }
    if (s.hits > prevHits) burst(s, 24, 0xffb294)
    if (s.cargo > prevCargo || s.delivered > prevDeliveries) burst(s, 24, 0xffdb72)
    prevHits = s.hits
    prevCargo = s.cargo
    prevDeliveries = s.delivered
    for (const p of trail) {
      p.age += dt
      if (p.age > 0.68) continue
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.vy -= dt * 12
      p.y = Math.max(0.035, p.y + p.vy * dt)
      const size = 0.092 * (1 - p.age)
      put('gem', p.color, p.x, p.y, -p.z, size, size, p.y > 0.05 ? size : size * 2)
    }
    for (const p of stream) {
      if (
        p.x === undefined ||
        p.z < s.z - 8 ||
        p.z > s.z + 52 ||
        Math.abs(p.x - course.center(p.z)) > course.half(p.z)
      ) {
        p.z = s.z - 8 + ((p.z - s.z + 68) % 60)
        p.x = course.center(p.z) + course.half(p.z) * p.lane
      }
      const flow = course.flow(p.x, p.z, s.elapsed)
      p.z += dt * flow.z
      p.x += dt * flow.x
      put('light', 0x5c9cb6, p.x, 0.027, -p.z, 0.028, 0.012, 0.067 * flow.z, 0, -Math.atan2(flow.x, flow.z))
    }
    finish()
  }
}

// 粒子在船外的立体区域循环。相机随船推进，保留下雪时距玩家远近不同的视差。
function snowDrift(kit, scene, level) {
  const count = [270, 740, 390][level]
  const data = new Float32Array(count * 3)
  const attr = new T.BufferAttribute(data, 3).setUsage(T.DynamicDrawUsage)
  const snow = kit.use(new T.BufferGeometry().setAttribute('position', attr))
  const dust = new T.Points(
    snow,
    kit.use(
      new T.PointsMaterial({
        color: 0xffffff,
        size: 0.067,
        transparent: true,
        opacity: level === 1 ? 0.78 : 0.64,
        depthWrite: false,
      })
    )
  )
  dust.frustumCulled = false
  scene.add(dust)
  for (let i = 0; i < data.length; i += 3) {
    data[i] = Math.random() * 54 - 27
    data[i + 1] = Math.random() * 13
    data[i + 2] = Math.random() * 53 - 43
  }
  return (s, dt, t) => {
    for (let i = 0; i < data.length; i += 3) {
      data[i] += dt * ((level === 1 ? 1.4 : 0.39) * Math.sin(t * 0.52) + 0.42 * Math.cos(i + t))
      data[i + 1] -= dt * (0.57 + (i % 7) * 0.12)
      if (data[i + 1] < 0) data[i + 1] += 13
      if (data[i] > s.x + 27) data[i] -= 54
      else if (data[i] < s.x - 27) data[i] += 54
      if (data[i + 2] > -s.z + 10) data[i + 2] -= 53
      else if (data[i + 2] < -s.z - 43) data[i + 2] += 53
    }
    attr.needsUpdate = true
  }
}

/**
 * 生成独立河谷场景和镜头。每局只读取共享的物理快照，退出时回收包括实例缓存的全部 GPU 资源。
 * @param {object} options 护灯玩法传入的状态。
 * @param {object} options.course 中心线、桥洞、各类漂浮物与流场。
 * @param {object} options.state 持续更新的船体位置、航向、速度及灯舱。
 * @param {boolean} options.reduce 是否关闭晃动、粒子和动态视野。
 * @param {number} [options.level=0] 难度 0 至 2，分别采用晚霞、风雪、极夜光照。
 * @returns {{render:Function,dispose:Function}} render 接受共用渲染器、帧秒数和宽高比。
 */
export function riverView({ course, state, reduce, level = 0 }) {
  const scene = new T.Scene()
  scene.background = new T.Color([0xe3a297, 0xb1c9e4, 0x182652][level])
  scene.fog = new T.Fog([0xc79aaf, 0x93a9c8, 0x313b65][level], 32, level === 1 ? 103 : 121)
  const camera = new T.PerspectiveCamera(55, 1, 0.3, 196)
  const kit = winterKit(scene)
  scene.add(new T.HemisphereLight([0xfff1e4, 0xdcedff, 0x8cbaff][level], 0x646599, [1.89, 1.86, 1.37][level]))
  const sun = new T.DirectionalLight([0xffba79, 0xffd4c4, 0x709bff][level], 1.84)
  sun.position.set(-21, 15, -16)
  const fill = new T.DirectionalLight(0x9ebfff, 1.14)
  fill.position.set(8, 15, 25)
  scene.add(sun, fill)
  let vista
  if (typeof PANORAMAS !== 'undefined' && typeof Image !== 'undefined') {
    const map = kit.use(new T.TextureLoader().load(PANORAMAS[1]))
    map.colorSpace = T.SRGBColorSpace
    vista = new T.Mesh(
      kit.use(new T.PlaneGeometry(503, 167.7)),
      kit.use(new T.MeshBasicMaterial({ map, color: [0xffeade, 0xccdeff, 0x6476ba][level], fog: false }))
    )
    scene.add(vista)
  }
  const stage = riverStage(scene, kit, course, level)
  const props = markers(kit, course, scene, reduce)
  const row = ferry(kit)
  const wake = reduce ? null : spray(kit, scene, course)
  const flurries = reduce ? null : snowDrift(kit, scene, level)
  let time = 0
  function render(renderer, dt, aspect) {
    const s = state
    time += dt
    const narrow = Math.min(1, Math.max(0, (1.3 - aspect) / 0.79))
    const fov = 54 + narrow * 9
    if (camera.aspect !== aspect || camera.fov !== fov) {
      camera.aspect = aspect
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    // 窄屏抬高机位，在近岸时兼顾本侧与下游转弯。镜头不绑定船头，反复转舵时地平线稳定。
    const bias = reduce ? 0 : Math.max(0, s.vz - 8) * 0.15
    const height = 12 + narrow * 9 + bias
    const behind = 13.6 + narrow * 2.55 + bias
    const channel = course.center(s.z)
    const turn = (course.center(s.z + 20) - channel) / 20
    const px = s.x + (channel - s.x) * (0.47 - 0.29 * narrow)
    const yaw = Math.atan(turn * (0.56 + narrow * 0.27) + (channel - s.x) * narrow * 0.0215)
    camera.position.set(px - behind * Math.sin(yaw), height, -s.z + behind * Math.cos(yaw))
    camera.rotation.set(-Math.atan2(height, behind) + 0.229 + 0.073 * narrow, -yaw, 0, 'YXZ')
    if (vista) vista.position.set(px, 31, -s.z - 131)
    stage(s.z, reduce ? 0 : time)
    const loaded = props(s, reduce ? 0 : time)
    row(s, dt, time, reduce, loaded)
    wake?.(s, dt)
    flurries?.(s, dt, time)
    renderer.render(scene, camera)
  }
  return { render, dispose: kit.dispose }
}
