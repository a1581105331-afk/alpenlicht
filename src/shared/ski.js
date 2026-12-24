/** @file 浏览器和服务端共用的雪道及定步长模拟。重放仅依赖赛道编号和输入序列。 */

/**
 * 每秒模拟步数，录制与重放必须一致。
 * @type {number}
 */
export const HZ = 60,
  /**
   * 单局最大步数，含三秒倒计时。
   * @type {number}
   */
  MAX_STEPS = 9000,
  /**
   * 控制掩码上限，低六位依次代表起跳、向前、向后、转体、空翻和半转。
   * @type {number}
   */
  MAX_BUTTONS = 63
const dt = 1 / HZ,
  pi = Math.PI,
  tau = pi * 2
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const saturate = (x) => clamp(x, 0, 1)
const smooth = (x) => {
  const t = saturate(x)
  return t * t * (3 - 2 * t)
}
const zone = (z, start, end, blend) => smooth((z - start + blend) / blend) * smooth((end + blend - z) / blend)
const error = (a) => Math.abs(a - Math.round(a / tau) * tau)
const deg = (a) => Math.round((a * 180) / pi)

/**
 * 终点 Z 坐标，单位米。下坡时 Z 递增。
 * @type {number}
 */
export const finish = -43
const cached = []

/**
 * 生成并缓存雪道。调用方应将结果视为只读。
 * @param {number} town 小镇编号 0 至 2，决定长度、弯道及难度。
 * @returns {Object} 地形函数和障碍列表。center(z) 为中心线 X 坐标，u 为横向偏移，长度均以米计。
 */
export function course(town) {
  if (cached[town]) return cached[town]
  const blocks = 4 + town,
    length = blocks * 140,
    start = finish - length,
    mirror = town === 1 ? -1 : 1
  // 终点前中心线收回到 X=0，与小镇步道对齐。
  function center(z) {
    const d = -z - 111
    if (d <= 0) return 0
    // 第一座跳台之后留出直道，便于调整落地姿态。
    const a = d,
      training = [11, -13, 12][town]
    const line =
      mirror *
      smooth(a / 116) *
      (17 + Math.sin(a * 0.039 + town) * 9.6 + Math.sin(a * 0.067 + town * 1.7) * (3.65 + town))
    return training + (line - training) * smooth((z - start - 64) / 53)
  }
  function height(z) {
    const d = -z - 41
    if (d <= 0) return 0
    const a = Math.max(0, d - 70)
    return d * 0.295 + (0.016 * town - 0.033) * a + 1.59 * Math.sin(a * 0.046) + 0.55 * Math.sin(a * 0.084)
  }
  const bridges = [],
    ramps = [],
    flags = [],
    rocks = [],
    ice = [],
    regions = []
  const tangent = (z) => (center(z + 0.2) - center(z - 0.2)) / 0.4
  const grade = (z) => (height(z + 0.2) - height(z - 0.2)) / 0.4
  const place = (d, u, extra = {}) => ({ z: start + d, x: center(start + d) + u, u, ...extra })
  function ramp(d, u, h, span, gap = 0) {
    const z = start + d,
      len = 7 + h * 0.75
    ramps.push(place(d, u, { height: h, half: span, begin: z - len, len, gap }))
  }
  const gate = (d, u, wide = 2.28) => flags.push(place(d, u, { half: wide - 0.19 * town }))
  function rock(d, u, r) {
    rocks.push(place(d, u, { radius: r }))
  }
  for (let b = 0; b < blocks; b++) {
    const d = b * 140,
      s = mirror * (b % 2 ? 1 : -1),
      last = b === blocks - 1
    if (b === 1 || (b === 4 && !last)) {
      // 栈桥两侧都是落差，桥面之外不设隐形护栏。
      regions.push('峡谷栈桥')
      gate(d + 11, -3.7 * s)
      gate(d + 35, 0.6 * s)
      bridges.push({ begin: start + d + 43, end: start + d + 90, half: 3.45 - town * 0.32 })
      gate(d + 66, 0, 2.25)
      gate(d + 102, -2.6 * s)
      ramp(d + 110, -2.65 * s, 1.85, 3.15)
    } else if (b === 2 || (b === 3 && !last)) {
      regions.push('断崖双线')
      gate(d + 13, -2.8 * s)
      rock(d + 27, 0.25 * s, 1.18)
      gate(d + 49, 3.7 * s)
      // 断崖只切断有跳台的一半雪道，另一侧可绕行。
      ramp(d + 58, 4.65 * s, 1.78, 4.65, 12 + town * 1.25)
      gate(d + 96, -2.8 * s)
      rock(d + 108, 1.6 * s, 1.24)
      gate(d + 127, -3.9 * s)
      ice.push({ begin: start + d + 85, end: start + d + 101, u: 2.9 * s, half: 4.2 })
    } else {
      regions.push(last ? '钟楼冲刺' : b ? '蓝冰陡坡' : '林海出发')
      gate(d + 18, (b ? 3.3 : 2.55) * s)
      gate(d + 41, (b ? -2.7 : -1.4) * s)
      ramp(d + 50, (b ? -2.8 : -1.4) * s, 1.57 + town * 0.12, b ? 3.17 : 4.6)
      gate(d + (last ? 81 : 86), 3 * s)
      rock(d + 94, -2.25 * s, 1.43)
      gate(d + (last ? 89 : 103), 2.45 * s)
      ramp(d + (last ? 98 : 112), 2.4 * s, last ? 1.28 : 2.08, 3.42)
      ice.push({ begin: start + d + 21, end: start + d + 34, u: 3.65 * s, half: 3.7 })
    }
  }
  function width(z) {
    let w = 7.8 + 1.5 * smooth((-z - 114) / 20)
    for (const b of bridges) w += (b.half - w) * zone(z, b.begin, b.end, 15)
    return w
  }
  const bridgeAt = (z) => bridges.find((b) => z >= b.begin && z <= b.end)
  const gapAt = (z, u) => ramps.find((r) => r.gap && z > r.z && z < r.z + r.gap && u * r.u > 0)
  function snow(z, u) {
    for (const r of ramps) {
      if (z < r.begin || z > r.z) continue
      const f = (z - r.begin) / r.len
      const side = saturate((r.half - Math.abs(u - r.u)) / 0.85)
      return r.height * f * f * side
    }
    return 0
  }
  const quota = Math.ceil(flags.length * 0.4)
  return (cached[town] = {
    town,
    length,
    start,
    finish,
    center,
    height,
    grade,
    tangent,
    width,
    ramps,
    flags,
    rocks,
    bridges,
    ice,
    regions,
    bridgeAt,
    gapAt,
    snow,
    quota,
  })
}

/**
 * 按与雪道模型一致的岩石截面判定能否通过。
 * @param {{radius:number}} rock 岩石及其半径，单位米。
 * @param {number} distance 滑手到石心的水平距离，单位米。
 * @param {number} bootHeight 雪靴离地高度，单位米。
 * @returns {boolean} 雪靴在岩石范围外或高于对应截面时为 true。
 */
export function clearsRock(rock, distance, bootHeight) {
  const u = distance / (rock.radius + 0.26)
  return u >= 1 || bootHeight > rock.radius * (0.39 + 1.04 * Math.sqrt(1 - u * u))
}

/**
 * 创建一局独立比赛，封装计时、动作和分数。
 * @param {number} town 小镇编号 0 至 2。
 * @param {Function} [_heightAt] 兼容已有调用，实际统一采样共享赛道。
 * @param {boolean} [practice=false] 练习模式不参与排位。
 * @returns {{step:Function,course:Object}} step 推进模拟并返回快照，course 提供地形参数。
 */
export function createRace(town, _heightAt, practice = false) {
  const c = course(town),
    { start, center, height, width, grade, ramps, flags } = c
  let wait = 3 * HZ,
    frames = 0,
    accum = 0,
    x = center(start),
    z = start,
    vx = 0,
    vz = 0,
    edge = 0,
    charge = 0,
    held = false,
    boost = 0,
    boostFrames = 0
  let speed = 5.6,
    wy = height(z),
    vy = 0,
    airborne = false,
    spin = 0,
    flip = 0,
    yawRate = 0,
    pitchRate = 0,
    grab = 0,
    gripTime = 0
  let jumps = 0,
    passed = 0,
    gates = 0,
    landings = 0,
    trick = 0,
    crashes = 0,
    finishFlag = false,
    failed = false,
    fall = 0,
    stun = 0,
    compress = 0
  let score = 0,
    gateScore = 0,
    trickScore = 0,
    bonus = 0,
    combo = 0,
    streak = 0,
    matched = 0,
    points = 0,
    latest = '',
    alertId = 0
  let lastLanding = null,
    lastHit = null,
    lastTurns = 0,
    lastMove = '',
    launch = null,
    airTime = 0,
    ice = false,
    braking = false,
    launchQuality = 0
  let ground = 0,
    profile = grade(z),
    grabHeld = false
  let backward = false,
    turn = null,
    somersault = null,
    gripEnd = 0,
    prevAxis = 0,
    prevPitch = 0,
    prevKeys = 0
  let request = 0,
    cooldown = 0,
    overRock = false,
    cleared = 0,
    lastPop = -Infinity
  function resetMotion() {
    turn = somersault = null
    gripEnd = 0
    request = 0
    boost = boostFrames = 0
  }
  // 从标准动作时长向下试探。给收势留出三步，并用未来位置的跳台高度判断能否转完。
  function gesture(from, delta, seconds) {
    for (let n = Math.round(seconds * HZ); n >= Math.round(seconds * 0.72 * HZ); n -= 2) {
      const t = (n + 3) * dt,
        k = z + vz * t
      if (k < finish && wy + vy * t - 4.905 * t * t > height(k) + c.snow(k, x + vx * t - center(k)))
        return { from, delta, n, i: 0 }
    }
    return null
  }
  function initiate(key, dx = 0, dy = 0) {
    if (!turn && (key & 40 || dx))
      turn = gesture(spin, key & 32 ? pi : (dx || 1) * tau, key & 32 ? 0.43 : 0.69)
    if (!somersault && (key & 16 || dy)) somersault = gesture(flip, (dy || -1) * tau, 0.77)
  }
  function angle(move) {
    return move.from + move.delta * smooth(++move.i / move.n)
  }

  function announce(text, n = 0) {
    latest = text
    points = n
    alertId++
  }
  function chain(base, type, text) {
    combo = Math.min(combo + 1, 9)
    streak = Math.max(combo, streak)
    const worth = Math.round(base * (1 + (combo - 1) * 0.125))
    if (type === 'gate') gateScore += worth
    else trickScore += worth
    score += worth
    announce(text, worth)
  }
  function crash(reason) {
    if (fall) return
    if (airborne) landings++
    airborne = false
    lastLanding = 'fall'
    combo = 0
    crashes++
    fall = 65
    stun = 0
    speed = 3.6
    edge = vx = vz = charge = vy = grab = spin = flip = yawRate = pitchRate = 0
    launch = null
    resetMotion()
    backward = false
    overRock = false
    held = false
    announce(reason)
    if (!practice && crashes >= 3) {
      failed = true
      finishFlag = true
    }
  }
  function returnToPiste() {
    const gap = ramps.find((r) => r.gap && z >= r.z - 3 && z < r.z + r.gap)
    x = center(z) + (gap ? -Math.sign(gap.u) * 3 : 0)
    const rock = c.rocks.find((o) => Math.abs(o.z - z) < 3)
    if (rock) x = center(z) + (rock.u > 0 ? -3 : 3)
    ground = c.snow(z, x - center(z))
    wy = height(z) + ground
    edge = vx = 0
    stun = 48
    profile = grade(z)
    spin = flip = 0
  }
  // 起跳速度包含顺坡分量。终点前按剩余滑行时间限制升力。
  function takeoff(r, h, quality) {
    airborne = true
    launch = r
    launchQuality = quality
    wy = height(z) + h
    const lift = r
      ? Math.max(6.85 + 2.1 * quality, (2 * h * vz) / r.len + 3.6 * quality)
      : 4.15 + Math.min(3.1, 0.18 * speed) + 1.24 * quality
    const runway = Math.max(0, finish - z - 1) / vz
    vy = grade(z) * vz + Math.min(lift, 4.905 * runway - h / Math.max(runway, 0.1))
    airTime = gripTime = grab = yawRate = pitchRate = spin = flip = 0
    overRock = false
    charge = 0
    ground = 0
    grabHeld = held
    const action = request
    resetMotion()
    initiate(action)
    announce(
      r
        ? quality > 0.76
          ? '完美起跳'
          : quality > 0.15
            ? '蓄力腾空'
            : '跳台腾空'
        : quality > 0.5
          ? '蓄力起跳'
          : '平地起跳'
    )
  }
  // 水平每半转都能落地，奇数次会切换倒滑状态。空翻需要回到整圈。
  function land() {
    const yawErr = error(spin * 2) * 0.5,
      flipErr = error(flip)
    const spins = Math.abs(Math.round(spin / pi)) * 0.5,
      flips = Math.abs(Math.round(flip / tau))
    const impact = Math.abs(vy - grade(z) * vz)
    if (
      yawErr > 0.83 ||
      flipErr > 0.76 ||
      grab > 0.72 ||
      Math.abs(yawRate) > 4.1 ||
      Math.abs(pitchRate) > 3.8
    ) {
      crash(grab > 0.72 ? '抓板没有松开' : '落地失衡')
      return
    }
    const clean = yawErr < 0.31 && flipErr < 0.31 && Math.abs(yawRate) + Math.abs(pitchRate) < 1.75
    const grip = gripTime > 0.24
    const wasSwitch = backward
    if (spins % 1) backward = !backward
    if (overRock) cleared++
    const moves = [
      spins
        ? (spin > 0 ? '左旋' : '右旋') + spins * 360 + '°' + (spins % 1 ? (backward ? ' 倒滑' : ' 正滑') : '')
        : '',
      flips ? (flip > 0 ? '后空翻' : '前空翻') + (flips > 1 ? ' ×' + flips : '') : '',
      grip ? '抓板' : '',
    ].filter(Boolean)
    const key = [
      spins,
      flips,
      grip,
      Math.sign(Math.round(spin / tau)),
      Math.sign(Math.round(flip / tau)),
    ].join(',')
    const repeating = moves.length && key === lastMove
    lastMove = key
    lastTurns = spins
    landings++
    airborne = false
    lastLanding = clean ? 'clean' : 'scrape'
    compress = saturate(impact / 8)
    if (!clean) {
      speed *= 0.74
      combo = 0
    }
    const gap = launch?.gap && launch.u * (x - center(z)) > 0 && z > launch.z + launch.gap
    const stunt =
      spins * 235 +
      flips * 360 +
      (spins && flips ? 240 : 0) +
      (grip ? 100 + Math.round(gripTime * 90) : 0) +
      (gap ? 280 : 0)
    // 平地动作在同一区段只获得一次风格分，避免反复小跳刷分。
    const limited = !launch && !overRock && z - lastPop < 34
    const base =
      (overRock ? 220 : 0) +
      (launch ? stunt : Math.min(stunt * 0.36, 145)) +
      (wasSwitch && moves.length ? 60 : 0)
    if (moves.length) trick++
    const label = [overRock ? '跃过岩石' : gap ? '飞越断崖' : '', moves.join(' + ')]
      .filter(Boolean)
      .join(' · ')
    if (base && !limited) {
      if (!launch) lastPop = z
      chain(
        Math.round(
          (base + Math.round(launchQuality * (launch ? 80 : 15))) *
            (clean ? 1 : 0.55) *
            (repeating ? 0.56 : 1)
        ),
        'air',
        label + (repeating ? ' · 重复' : clean ? ' · 稳落' : ' · 踉跄')
      )
    } else announce(limited && label ? label + ' · 近距离连跳' : clean ? '平稳落地' : '落地踉跄')
    resetMotion()
    overRock = false
    cooldown = 15
    launch = null
    grab = flip = spin = yawRate = pitchRate = vy = 0
  }
  function tick(axis, keys) {
    if (wait) {
      wait--
      return
    }
    if (++frames >= MAX_STEPS - 3 * HZ) {
      failed = finishFlag = true
      announce('超过限时')
      return
    }
    const press = !!(keys & 1),
      up = !!(keys & 2),
      down = !!(keys & 4),
      u = x - center(z)
    const horizontal = Math.abs(axis) > 0.38 ? -Math.sign(axis) : 0,
      pitchInput = Number(down) - Number(up)
    const tap = keys & ~prevKeys & 56,
      dx = horizontal !== prevAxis ? horizontal : 0,
      dy = pitchInput !== prevPitch ? pitchInput : 0
    prevAxis = horizontal
    prevPitch = pitchInput
    prevKeys = keys
    if (fall) {
      if (--fall === 0) returnToPiste()
      return
    }
    if (stun) stun--
    if (cooldown) cooldown--
    compress *= 0.884
    const oldX = x,
      oldZ = z
    const pad = ramps[jumps]
    ice = !airborne && c.ice.some((k) => z > k.begin && z < k.end && Math.abs(u - k.u) < k.half)
    braking = !airborne && down
    if (!airborne) {
      if (press) charge = saturate(charge + dt * 2.15)
      if ((!press && held) || tap) {
        // 跳板末端允许提前松键。横向偏出跳板时仍按普通雪面起跳。
        const toLip = pad ? (pad.z - z) / Math.max(4, vz) : 2
        const onRamp = toLip <= 0.57 && z >= pad.begin && Math.abs(u - pad.u) < pad.half
        boost = Math.max(boost, charge * (onRamp ? 1 - 0.28 * Math.abs(toLip - 0.1) : 1))
        request |= tap
        boostFrames = onRamp ? 40 : 1
        charge = 0
      }
      // 压刃产生的侧向速度逐渐累积，蓝冰上抓地力更低。
      const grip = ice ? 0.34 : 1
      edge += (axis - edge) * dt * (ice ? 4.35 : 8.6)
      const drag = 0.0114 - (up ? 0.0032 : 0) - 0.0014 * charge
      const slope = -grade(z),
        accel =
          (9.81 * slope) / Math.sqrt(1 + slope * slope) -
          drag * speed * speed -
          0.28 -
          1.04 * edge * edge -
          (down ? 7.55 * grip : 0)
      speed = clamp(speed + accel * dt, 5.15, 21.5)
      const maxAccel = grip * (down ? 21.5 : 16.9)
      const target = -edge * speed * 0.742
      vx += clamp((target - vx) * dt * (down ? 6.8 : 4.85) * grip, -maxAccel * dt, maxAccel * dt)
      vx = clamp(vx, -speed * 0.79, speed * 0.79)
      vz = Math.sqrt(speed * speed - vx * vx)
    } else {
      airTime += dt
      if (!press) grabHeld = false
      if (press && !held && !grabHeld && vy - grade(z) * vz + (wy - height(z)) * 2.16 > -0.15)
        gripEnd = airTime + 0.32
      grab += (((press && !grabHeld) || airTime < gripEnd ? 1 : 0) - grab) * 0.19
      if (grab > 0.52) gripTime += dt
      // 空中没有横向推力，持续按住的俯冲键也不会自动触发空翻。
      initiate(tap, dx, dy)
      const a = spin,
        b = flip
      if (turn) {
        spin = angle(turn)
        if (turn.i >= turn.n) turn = null
      }
      if (somersault) {
        flip = angle(somersault)
        if (somersault.i >= somersault.n) somersault = null
      }
      yawRate = (spin - a) / dt
      pitchRate = (flip - b) / dt
      wy += vy * dt - 4.905 * dt * dt
      vy -= 9.81 * dt
    }
    held = press
    z = Math.min(finish, z + vz * dt)
    x += vx * dt
    const lane = x - center(z),
      edgeLimit = width(z) - 0.32
    const gap = c.gapAt(z, lane),
      bridge = c.bridgeAt(z)
    if (Math.abs(lane) > edgeLimit && !stun) {
      crash(bridge ? '滑出栈桥' : '撞上护网')
      return
    }
    for (const rock of c.rocks)
      if (Math.abs(z - rock.z) < 2.5 && !stun) {
        const dist = Math.hypot(z - rock.z, x - rock.x)
        if (dist >= rock.radius + 0.26) continue
        if (!airborne || !clearsRock(rock, dist, wy - height(rock.z))) {
          crash('撞上岩石')
          return
        }
        if (oldZ < rock.z && z >= rock.z) overRock = true
      }
    ground = c.snow(z, lane)
    const floor = height(z) + ground
    if (airborne) {
      if (wy <= floor && vy <= 0) {
        wy = floor
        if (gap) {
          crash('没能越过断崖')
          return
        }
        land()
        if (fall) return
      }
    } else {
      if (gap && gap !== pad) {
        crash('滑入断崖')
        return
      }
      wy = floor
      if (pad && z >= pad.z && oldZ < pad.z) {
        const at = oldX + ((x - oldX) * (pad.z - oldZ)) / (z - oldZ) - center(pad.z)
        const h = c.snow(pad.z, at)
        if (h > 0.22) {
          takeoff(pad, h, Math.max(charge * 0.94, boostFrames ? boost : 0))
        }
      }
    }
    if (!airborne && boostFrames) {
      if (boostFrames > 1 && (!pad || z >= pad.z || Math.abs(lane - pad.u) > pad.half)) boostFrames = 1
      if (boostFrames === 1 && !cooldown) {
        if (finish - z > Math.max(3, vz * 0.88)) takeoff(null, ground, boost)
        else resetMotion()
      } else if (boostFrames > 1) boostFrames--
    }
    while (ramps[jumps] && z >= ramps[jumps].z) jumps++
    const gate = flags[passed]
    if (gate && z >= gate.z) {
      const offset = Math.abs(oldX + ((x - oldX) * (gate.z - oldZ)) / (z - oldZ) - gate.x)
      lastHit = offset <= gate.half
      if (lastHit) {
        gates++
        const perfect = offset < gate.half * 0.36
        if (perfect) matched++
        chain(perfect ? 125 : 80, 'gate', perfect ? '精准过门' : '过门')
      } else {
        combo = 0
        announce('漏门 · 连击中断')
        if (offset < gate.half + 0.28) speed *= 0.81
      }
      passed++
    }
    profile = grade(z)
    if (z >= finish) {
      finishFlag = true
      bonus = Math.max(0, Math.round((c.length / 11.6 - frames / HZ) * 29))
      score += bonus
    }
  }
  /**
   * 累加经过的时间，只推进完整的模拟步，零头留至下一次调用。
   * @param {number} [seconds] 输入持续秒数，默认一个模拟步。
   * @param {number} [axis=0] 转向量，限制在 -1 至 1。
   * @param {number} [mask=0] 低六位记录按键状态。
   * @returns {Object} 本步结束后的运动与计分快照，qualified 表示能否提交排位。
   */
  function step(seconds = dt, axis = 0, mask = 0) {
    if (Number.isFinite(seconds) && seconds > 0) accum += seconds * HZ
    axis = Number.isFinite(axis) ? clamp(axis, -1, 1) : 0
    while (!finishFlag && accum >= 1 - 1e-9) {
      accum--
      tick(axis, Number(mask))
    }
    const y = height(z),
      u = x - center(z),
      altitude = Math.max(0, wy - y)
    const air = airborne ? Math.max(0, altitude - ground) : 0
    const relVy = vy - profile * vz
    const left = airborne ? (relVy + Math.sqrt(relVy * relVy + 19.62 * air)) / 9.81 : 0
    const spinStop = spin + yawRate * 0.102 * (1 - Math.exp(-left * 9))
    const flipStop = flip + pitchRate * 0.105 * (1 - Math.exp(-left * 9))
    const aligned = !turn && !somersault && error(spinStop * 2) < 1.24 && error(flipStop) < 0.58
    const pitch = Math.atan(profile)
    const ramp = ramps[jumps]
    const fallLine = Math.atan2(vx, vz || 1)
    const skiPitch = airborne
      ? pitch + clamp(relVy * 0.058, -0.31, 0.46) * saturate(air / 0.95)
      : Math.atan(
          profile * Math.cos(fallLine) + (ground && ramp ? (2 * ground) / Math.max(0.1, z - ramp.begin) : 0)
        )
    const danger = c.rocks.find((o) => o.z > z && o.z - z < 32 && Math.abs(o.x - x) < 3.1)
    const crossing = c.bridges.find((o) => o.begin - z < 41 && o.end >= z)
    return {
      x,
      z,
      y,
      speed,
      vx,
      vz,
      pitch,
      skiPitch,
      yaw: pi + fallLine,
      remaining: wait / HZ,
      elapsed: frames / HZ,
      finished: finishFlag,
      length: c.length,
      distance: z - start,
      region: c.regions[Math.min(c.regions.length - 1, Math.floor((z - start) / 140))],
      passed,
      gates,
      matched,
      total: flags.length,
      quota: c.quota,
      lastHit,
      next: flags[passed] ?? null,
      score,
      bonus,
      trickScore,
      gateScore,
      combo,
      streak,
      altitude,
      air,
      airborne,
      verticalSpeed: relVy,
      spin: spin + (backward ? pi : 0),
      flip,
      grab,
      charge,
      braking,
      ice,
      lean: edge,
      compression: compress,
      backward,
      cleared,
      overRock,
      queued: !!boostFrames,
      launchQuality,
      aligned,
      left,
      spinDeg: deg(spin),
      flipDeg: deg(flip),
      grabbed: gripTime > 0.24,
      trick,
      landings,
      lastLanding,
      lastTurns,
      points,
      latest,
      alertId,
      tumble: fall / 65,
      crashes,
      failed,
      practice,
      isGap: !!c.gapAt(z, u),
      bridge: !!crossing,
      danger,
      nextRamp: ramp ?? null,
      // 排位需要正常完赛、达到过门数量并落稳至少一次特技。
      qualified: finishFlag && !failed && !practice && gates >= c.quota && trick > 0,
    }
  }
  return { step, course: c }
}
