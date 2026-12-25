/** @file 霞谷镇七桥护灯。河道、漂移、碰撞与交付共用米制坐标，按固定步长推进。 */
import { tr } from './river-copy.js'

const dt = 1 / 60,
  reachLength = 120,
  radius = 0.7
const clamp = (n, low, high) => Math.max(low, Math.min(n, high))
const rules = [
  { hp: 6, goal: 7, seconds: 215, reach: 2.2 },
  { hp: 4, goal: 11, seconds: 165, reach: 2 },
  { hp: 3, goal: 15, seconds: 132, reach: 1.8 },
]

// 用灯的左右岸和偏移规划一段可航行的线路。各段依次练习择洞、绕礁、读浮冰、脱涡和组合操作。
const lines = [
  [0.25, 0.48, 0.36, -0.36],
  [-0.36, 0.38, 0.57, -0.43],
  [0.48, -0.36, -0.55, 0.34],
  [-0.35, -0.62, 0.31, 0.57],
  [0.6, -0.29, 0.49, -0.54],
  [-0.52, 0.55, 0.31, -0.55],
  [0.31, -0.58, 0.57, -0.32],
]

/**
 * 生成七段航道。先排灯再排障碍，随机变化只能镜像、轻微挪动或改变浮冰横渡的时机。
 * @param {number} level 0 轻舟、1 风雪、2 极夜。
 * @param {number} seed 本局种子。同种子下桥洞方位、冰块速度和河岸曲线固定。
 * @returns {object} 生成的航道、漂灯与危险物。运动物件由 advance 更新供碰撞和绘制共用。
 */
function makeRiver(level, seed) {
  let randomState = seed >>> 0
  function random() {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
    return randomState / 4294967296
  }
  const phase = random() * Math.PI * 2,
    bridges = [],
    items = [],
    moving = []
  const center = (z) =>
    11 * Math.sin(z / 54 + phase) + 4.5 * Math.sin(z / 24 - phase) + 0.9 * Math.sin(z / 13 + phase)
  const half = (z) => 11.6 + Math.sin(z / 37 + phase) + 0.6 * Math.cos(z / 17 - phase)
  // 浅水区减速，回流将木舟带回主流。靠岸捞灯时需要持续向外划，弯道还需预判横流。
  function flow(x, z, time) {
    const offset = (x - center(z)) / half(z)
    const tangent = (center(z + 0.2) - center(z - 0.2)) / 0.4
    const downstream =
      4.7 + 0.28 * level + 0.7 * Math.sin(z / 27 + phase) - 1.5 * Math.min(1, offset * offset)
    const cross =
      (0.45 + 0.22 * level + (0.65 * z) / (lines.length * reachLength)) * Math.sin(z / 12 + time / 4 + phase)
    return { x: tangent * downstream + cross - offset * 2.7, z: downstream }
  }
  function place(type, z, lane, r, speed = 0, amplitude = 0) {
    const x = center(z) + lane * half(z)
    const item = { type, x, z, r, active: true }
    items.push(item)
    if (speed) moving.push({ item, x, z, speed, amplitude, offset: random() * Math.PI * 2 })
  }
  for (const [i, waypoints] of lines.entries()) {
    const start = i * reachLength,
      face = random() < 0.5 ? -1 : 1,
      gold = face * (random() < 0.5 ? -1 : 1)
    const z = start + reachLength
    // 桥墩间留有宽窄不同的两条水路。过桥时按船身而非中心点检查净空。
    const gates = [-1, 1].map((side) => {
      const risky = side === gold
      const width = risky ? 2.75 - 0.16 * level : 4.05
      return {
        x: center(z) + side * (width + (risky ? 2.15 : 0.95)),
        half: width,
        clearance: width - radius,
        risky,
      }
    })
    bridges.push({ z, gates, lit: -1 })
    // 最后一盏灯距桥 26 m，留出满载换岸或倒划的空间。
    for (const [j, lane] of waypoints.entries())
      place('lamp', start + 16 + j * 26, lane * face + (random() - 0.5) * 0.1, 0.52, 0.54, 0.59)
    const rock = (d, lane) =>
      place('rock', start + d, (lane + (random() - 0.5) * 0.08) * face, 1.29 + random() * 0.48)
    const ice = (d, lane) =>
      place('ice', start + d, lane * face, 1.52, 0.47 + level * 0.07 + random() * 0.14, 5.3)
    const whirl = (d, lane) => place('whirl', start + d, lane * face, 3.8 + level * 0.25)
    if (i === 0) {
      rock(34, -0.19)
      rock(71, -0.37)
    } else if (i === 1) {
      rock(20, 0.17)
      rock(51, 0)
      rock(73, -0.44)
      rock(102, 0.4)
    } else if (i === 2) {
      ice(28, 0.06)
      rock(51, 0.09)
      ice(84, -0.15)
    } else if (i === 3) {
      whirl(33, -0.19)
      rock(48, 0.3)
      whirl(79, 0)
    } else if (i === 4) {
      rock(18, 0.08)
      rock(43, 0.25)
      ice(56, -0.23)
      rock(69, 0)
      rock(94, 0.09)
    } else if (i === 5) {
      whirl(28, 0)
      ice(50, 0.16)
      rock(70, -0.18)
      ice(86, 0.22)
      rock(103, 0.37)
    } else {
      ice(25, -0.1)
      whirl(46, -0.1)
      ice(60, 0)
      rock(70, -0.23)
      whirl(84, 0.17)
      ice(103, 0.26)
    }
    if (level > 0 && i > 0 && i < 5) rock(10, -0.04)
    if (level === 2 && i > 0 && i < 5) ice(105, -0.12)
  }
  function advance(time) {
    for (const { item, x, z, speed, amplitude, offset } of moving) {
      if (!item.active) continue
      const phase = time * speed + offset
      item.x = x + amplitude * Math.sin(phase)
      item.z = z + Math.cos(phase) * (item.type === 'lamp' ? 1.25 : 0.76)
    }
  }
  advance(0)
  return {
    length: reachLength * lines.length,
    reach: rules[level].reach,
    bridges,
    items,
    center,
    half,
    flow,
    advance,
  }
}

/**
 * 新建独立的送灯航程。x 向右、z 向下游，角度从船头朝下游起向右为正，单位弧度。
 * @param {object} [options] 难度和航道种子。
 * @param {number} [options.level=0] 难度，0 至 2。
 * @param {number} [options.seed=1] 每日或自选航线的整数种子。
 * @returns {{state: object, course: object, step: Function, ward: Function}} 当前状态、航道、模拟和燃灯操作。
 */
export function createRiver({ level = 0, seed = 1 } = {}) {
  const { hp, goal, seconds } = rules[level],
    course = makeRiver(level, seed)
  const state = {
    x: course.center(0),
    z: 0,
    vx: 0,
    vz: 0,
    angle: 0,
    elapsed: 0,
    timeLeft: seconds,
    hp,
    maxHp: hp,
    energy: 1,
    cargo: 0,
    capacity: 3,
    delivered: 0,
    goal,
    passed: 0,
    lit: 0,
    gold: 0,
    hits: 0,
    score: 0,
    combo: 0,
    done: false,
    won: false,
    reason: '',
    alertId: 0,
    latest: '',
    bad: false,
    boosting: false,
    shield: 0,
    ward: 0,
    spent: false,
    saves: 0,
    vortex: false,
  }
  let frames = 0,
    carry = 0,
    coreTime = 0,
    rudder = 0,
    touchingPier = false,
    bank = false

  function alert(text, bad = false) {
    state.alertId++
    state.latest = text
    state.bad = bad
  }
  function finish(reason, won = false) {
    state.done = true
    state.won = won
    state.reason = reason
    state.boosting = false
    if (won) state.score += Math.round(state.timeLeft * 4) + state.hp * 100
  }
  /**
   * 每两座桥之间只允许燃灯一次。与受击后的短暂保护分开，按下时立即扣灯。
   * @returns {boolean} 成功开启时返回 true，保护结束前不能重复消耗。
   */
  function ward() {
    if (state.done || !state.cargo || state.spent || state.shield > 0) return false
    state.cargo--
    state.spent = true
    state.ward = 2.5
    alert(tr('燃灯护航 · 2.5 秒内可挡一次撞击'))
    return true
  }

  function damage(name) {
    if (state.shield > 0) return
    state.hits++
    state.shield = 1.65
    if (state.ward > 0) {
      state.ward = 0
      state.saves++
      alert(tr('护航挡住撞击 · 连送保留'))
      return
    }
    state.hp--
    state.combo = 0
    const lost = state.cargo > 0
    if (lost) state.cargo--
    alert(name + (lost ? tr(' · 掉落一盏灯') : tr(' · 耐久 −1')), true)
    if (!state.hp) finish(tr('木舟受损，下一趟试试在青色桥洞送灯修船'))
  }

  function collect(item) {
    item.active = false
    if (state.cargo < state.capacity) {
      state.cargo++
      alert(
        state.cargo === state.capacity ? tr('灯舱已满 · 准备过桥') : tr('捞起河灯 · ') + state.cargo + ' / 3'
      )
    } else {
      state.energy = Math.min(1, state.energy + 0.35)
      state.score += 35
      alert(tr('满舱补给 · 回气 +35 分'))
    }
  }

  function deliver(bridge, gate) {
    state.passed++
    state.ward = 0
    state.spent = false
    if (state.cargo) {
      bridge.lit = bridge.gates.indexOf(gate)
      state.delivered += state.cargo
      state.combo++
      state.lit++
      const points = (100 + 20 * (state.combo - 1)) * state.cargo * (gate.risky ? 2 : 1)
      const repair = !gate.risky && state.hp < state.maxHp
      if (gate.risky) state.gold++
      if (repair) state.hp++
      state.score += points
      alert(
        (gate.risky ? tr('金桥双倍') : repair ? tr('青桥修复') : tr('青桥送达')) +
          tr(' · {0} 盏 +{1}', state.cargo, points)
      )
      state.cargo = 0
    } else {
      state.combo = 0
      alert(tr('空舱过桥 · 连送中断'), true)
    }
    if (state.passed === course.bridges.length) {
      const missing = state.goal - state.delivered
      if (missing > 0) finish(tr('抵达终点，还差 {0} 盏河灯', missing))
      else finish(tr('七桥抵达 · 已计入余时和船体奖励'), true)
    } else {
      // 过桥后无法折返。余下各桥即使全都满载也无法达标时，直接给出重试机会。
      const left = course.bridges.length - state.passed
      const limit = state.delivered + left * state.capacity
      if (limit < state.goal)
        finish(tr('还剩 {0} 座桥，满载也只能送到 {1} 盏。下次过桥前先倒划补灯。', left, limit))
    }
  }

  // 船头先接触桥墩，碰撞后退回上游。过桥之后将倒划限制在本段，防止回收上一段未捡的灯。
  function crossBridge() {
    const bridge = course.bridges[state.passed]
    // 第一次撞击后允许沿墩横移。重新退到三米之外再驶来才算另一次撞击。
    if (state.z < bridge.z - 3) touchingPier = false
    if (state.z < bridge.z - 1.25) return
    const [left, right] = bridge.gates
    const gate = state.x < (left.x + left.half + right.x - right.half) / 2 ? left : right
    const dx = state.x - gate.x
    if (Math.abs(dx) > gate.clearance) {
      state.z = bridge.z - 1.25
      state.vz = touchingPier ? Math.min(0, state.vz) : -3.8
      if (!touchingPier) {
        state.vx = -Math.sign(dx) * 3.5
        damage(tr('撞到桥墩'))
        touchingPier = true
      }
    } else if (state.z >= bridge.z) {
      deliver(bridge, gate)
      if (state.done) state.z = bridge.z
    }
  }

  function tick(steer, thrust, boost) {
    frames++
    state.elapsed = frames * dt
    state.timeLeft = Math.max(0, seconds - state.elapsed)
    state.shield = Math.max(0, state.shield - dt)
    state.ward = Math.max(0, state.ward - dt)
    state.boosting = boost && state.energy > 0 && thrust >= 0
    // 持续按住不会自行脉冲冲刺。放开后才恢复体力，避免耗尽后在桥前突然加速。
    state.energy = clamp(state.energy + dt * (state.boosting ? -0.48 : boost ? 0 : 0.13), 0, 1)
    const { x, z, elapsed, boosting } = state
    course.advance(elapsed)
    const current = course.flow(x, z, elapsed)
    // 涡流先向中心卷入再切向带走。冲刺抵消吸力，离开涡心后不累计久留伤害。
    state.vortex = false
    let trapped = false
    for (const item of course.items) {
      if (item.type !== 'whirl' || Math.abs(z - item.z) >= item.r) continue
      const dx = item.x - x,
        dz = item.z - z
      const d = Math.hypot(dx, dz)
      if (d >= item.r) continue
      state.vortex = true
      if (boosting) continue
      const strength = Math.min(1, (item.r - d) / 1.8)
      current.x = current.x * (1 - strength) + (dx * 2.9 + dz * 1.3) * strength
      current.z = current.z * (1 - strength) + (dz * 2.9 - dx * 1.3) * strength
      trapped = d < 0.95
    }
    coreTime = trapped ? coreTime + dt : 0
    if (coreTime > 0.64) {
      damage(tr('卷入漩涡'))
      coreTime = 0
      if (state.done) return
      state.vz = 10
    }
    // 舵先转动，再由水阻逐步消除横滑。逆划时保留横向桨力，允许在桥前原地修正。
    rudder += (steer - rudder) * (1 - Math.exp(-7 * dt))
    const yaw = rudder * (boosting ? 0.57 : 0.77)
    state.angle = yaw
    const pull = (thrust < 0 ? 8.6 : 3.6) * thrust
    const across = current.x + Math.sin(yaw) * (boosting ? 11 : 8.1)
    const ahead = current.z + (pull + (boosting ? 5.7 : 0)) * Math.cos(yaw) - rudder ** 2 * 0.75
    state.vx += (across - state.vx) * (1 - Math.exp(-3.5 * dt))
    state.vz += (ahead - state.vz) * (1 - Math.exp(-(thrust < 0 ? 3.6 : 2.1) * dt))
    state.x += state.vx * dt
    state.z += state.vz * dt
    const floor = state.passed ? course.bridges[state.passed - 1].z + 1.3 : 0
    if (state.z < floor && state.vz < 0) {
      state.z = Math.min(z, floor)
      state.vz = 0
    }
    for (const item of course.items) {
      if (!item.active || item.type === 'whirl' || Math.abs(state.z - item.z) > 3) continue
      const dx = state.x - item.x,
        dz = state.z - item.z
      const d = Math.hypot(dx, dz)
      if (item.type === 'lamp') {
        if (d <= course.reach) collect(item)
      } else if (d < radius + item.r) {
        const moving = item.type === 'ice'
        // 短暂保护只免除重复扣血。船仍沿礁石表面滑开，倒划时也不能穿过障碍。
        const nx = d ? dx / d : 0,
          nz = d ? dz / d : -1
        state.x = item.x + nx * (radius + item.r)
        state.z = item.z + nz * (radius + item.r)
        const inward = Math.min(0, state.vx * nx + state.vz * nz)
        state.vx -= inward * nx
        state.vz -= inward * nz
        if (state.shield <= 0) {
          damage(moving ? tr('撞上浮冰') : tr('触礁'))
          if (state.done) return
          state.vx += Math.sign(dx || 1) * (moving ? 6.8 : 4.8)
          state.vz *= moving ? 0.56 : 0.16
        }
      }
    }
    const center = course.center(state.z),
      limit = course.half(state.z) - radius
    if (Math.abs(state.x - center) > limit) {
      if (!bank) alert(tr('擦岸减速 · 向河心转舵'), true)
      bank = true
      const side = Math.sign(state.x - center)
      state.x = center + side * limit
      state.vx = -side * 0.45
      state.vz *= 0.84
    } else if (Math.abs(state.x - center) < limit - 0.4) bank = false
    crossBridge()
    if (!state.done && !state.timeLeft) finish(tr('天亮了 · 在直道上冲刺能省下时间'))
  }

  /**
   * 按实时时长累计固定步，较慢的设备可在单帧推进多步。输入方向为船手视角。
   * @param {number} seconds 本帧耗时，单位秒。
   * @param {{steer?:number,thrust?:number,boost?:boolean}} [input] 横向转舵、前后划桨各取 -1 至 1，按住冲刺消耗体力。
   * @returns {object} 与 state 相同的可变状态对象。
   */
  function step(seconds, { steer = 0, thrust = 0, boost = false } = {}) {
    if (state.done) return state
    carry += Math.max(0, seconds) * 60
    const count = Math.floor(carry + 1e-8)
    carry -= count
    // 触屏横拨时手指略低于摇杆中心也能冲刺，主动倒划仍优先制动。
    const lateral = clamp(steer, -1, 1),
      forward = Math.abs(thrust) < 0.1 ? 0 : clamp(thrust, -1, 1)
    for (let i = 0; i < count && !state.done; i++) tick(lateral, forward, !!boost)
    return state
  }
  return { state, course, step, ward }
}
