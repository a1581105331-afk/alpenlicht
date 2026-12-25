/** @file 月光冰壶。准线、电脑试投和实战共用同一套定步长滑行、碰撞与计分规则。 */
import { tr } from './curl-copy.js'

/**
 * 冰道长度、半宽、投壶点、前掷线、圆心、得分区半径和壶半径，单位均为米。
 * 冰道中线为 x=0，向右为正；从投壶点朝营垒滑行时 z 增大。
 * @type {Readonly<Object>}
 */
export const rink = Object.freeze({
  length: 18,
  half: 2.6,
  start: 0.6,
  hog: 9,
  tee: 15,
  house: 1.8,
  radius: 0.19,
})

const hz = 100
const sweepTicks = 120
const distance = rink.tee - rink.start
const diameter = 2 * rink.radius
const friction = 1.8
const speed65 = Math.sqrt(2 * friction * distance)
const bend = 1.4
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const center = (p) => Math.hypot(p.x, p.z - rink.tee)
const inHouse = (p) => center(p) <= rink.house + rink.radius
const side = [tr('红方'), tr('蓝方')]
const point = ({ x, z }) => ({ x, z })

/**
 * 每局重置冰速和偏向，同种子、同局次可复现。试投不会消耗随机数。
 * @param {number} seed 32 位种子。
 * @returns {function():number} 生成 [0, 1) 内的数。
 */
function randomFor(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

/**
 * 以局内石壶的副本开一投。保留原摆位，便于守卫犯规复位及电脑评估不同战术。
 * @param {object} s 当前局面。
 * @param {{aim:number,power:number,spin:number}} shot 圆心线瞄点 x、力度百分比和旋向。
 * @param {number} id 全场不重复的壶编号。
 * @returns {object} 本投的临时物理状态。
 */
function launch(s, { aim, power, spin }, id) {
  const speed = speed65 * (0.4 + (0.6 * power) / 65)
  const scale = speed / Math.hypot(distance, aim)
  const stone = {
    id,
    team: s.turn,
    x: 0,
    z: rink.start,
    vx: aim * scale,
    vz: distance * scale,
    angle: 0,
    spin,
  }
  const stones = s.stones.map((p) => ({ ...p }))
  stones.push(stone)
  return { stones, stone, ticks: 0, swept: 0, hit: null, hits: 0, drag: friction / s.ice, drift: s.drift }
}

/**
 * 摩擦消耗动能，壶速越低，壶把旋向造成的弧线越明显。擦冰早段可增距，后段能抑制转弯。
 * @param {object} p 运动中的石壶，速度单位为米每秒。
 * @param {object} run 本投的物理参数。
 * @param {boolean} sweep 是否正在擦冰。
 * @returns {boolean} 中心是否仍在场内有效边界。
 */
function glide(p, run, sweep) {
  const v = Math.sqrt(p.vx * p.vx + p.vz * p.vz)
  if (!v) return true
  const next = Math.max(0, v - (run.drag * (sweep ? 0.78 : 1)) / hz)
  // 65 力度平掷在标准冰上滑行 4 秒。角速度按已减速比例的平方增长，
  // 乘以剩余距离后积分得到横移量，系数 30 用来使横移近似等于设定的米数。
  const slow = Math.max(0, 1 - v / speed65)
  const turn = (30 / (distance * 4 * hz)) * (p.spin * bend + run.drift) * slow * slow * (sweep ? 0.15 : 1)
  const cos = Math.cos(turn),
    sin = Math.sin(turn)
  const vx = ((p.vx * cos + p.vz * sin) * next) / v
  const vz = ((p.vz * cos - p.vx * sin) * next) / v
  p.x += (p.vx + vx) / (2 * hz)
  p.z += (p.vz + vz) / (2 * hz)
  p.vx = vx
  p.vz = vz
  p.angle += (p.spin * 3.8 * Math.min(1, v / speed65)) / hz
  if (!next) p.spin = 0
  return Math.abs(p.x) <= rink.half - rink.radius && p.z >= rink.radius && p.z <= rink.length - rink.radius
}

/**
 * 等质量石壶只沿法线交换动量，切向速度保留，偏心撞击可产生分球。
 * 先把接触点回退到相切位置，避免每步最多约 10 厘米的穿入改变击打角度。
 * @param {object} a 第一只石壶。
 * @param {object} b 第二只石壶。
 * @returns {boolean} 本步是否产生有效冲量。
 */
function collide(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d2 = dx * dx + dz * dz
  if (d2 >= diameter * diameter) return false
  const vx = a.vx - b.vx,
    vz = a.vz - b.vz
  const approach = vx * dx + vz * dz
  if (approach <= 0) return false
  const speed2 = vx * vx + vz * vz
  const back = Math.min(
    1 / hz,
    (Math.sqrt(approach * approach + speed2 * (diameter * diameter - d2)) - approach) / speed2
  )
  const x = dx + vx * back,
    z = dz + vz * back
  const normal = Math.sqrt(x * x + z * z)
  const nx = x / normal,
    nz = z / normal
  const impulse = 0.965 * (vx * nx + vz * nz)
  a.vx -= impulse * nx
  a.vz -= impulse * nz
  b.vx += impulse * nx
  b.vz += impulse * nz
  // 用碰撞后的速度补上这一小段剩余时间，轻微穿入交给下一步的接触检测。
  a.x -= impulse * nx * back
  a.z -= impulse * nz * back
  b.x += impulse * nx * back
  b.z += impulse * nz * back
  a.spin *= 0.45
  b.spin *= 0.45
  return true
}

/**
 * 前进 10 毫秒。掷壶首次碰撞后禁止继续扫冰，直到所有受撞石壶也停稳才换手。
 * @param {object} run 本次投掷状态。
 * @param {boolean} sweep 玩家或电脑此时是否要求扫冰。
 * @returns {boolean} 是否仍有运动中的石壶。
 */
function advance(run, sweep) {
  const { stones, stone } = run
  run.ticks++
  const brushing = sweep && !run.hits && run.swept < sweepTicks && !run.out
  if (brushing) run.swept++
  run.sweeping = brushing
  for (let i = stones.length - 1; i >= 0; i--) {
    const p = stones[i]
    if (!glide(p, run, brushing && p === stone)) {
      if (p === stone) run.out = true
      stones.splice(i, 1)
    }
  }
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i]
    if (!a.vx && !a.vz) continue
    for (let j = 0; j < stones.length; j++) {
      const b = stones[j]
      if (i === j || !collide(a, b)) continue
      if (!run.hits) run.hit = (a === stone ? b : a).id
      run.hits++
    }
  }
  for (const p of stones) if (p.vx || p.vz) return true
  // 壶身需要完整越过前掷线。击回线内的旧壶一起移出。
  for (let i = stones.length - 1; i >= 0; i--) {
    if (stones[i].z < rink.hog + rink.radius) {
      if (stones[i] === stone) run.out = true
      stones.splice(i, 1)
    }
  }
  return false
}

/**
 * 只计比最近对方壶更靠近圆心的本方壶。加赛双方各一壶，圈外合法停壶也比较距离。
 * @param {object[]} stones 场内停稳的石壶。
 * @param {boolean} extra 是否为一壶加赛。
 * @returns {number[]} 按红、蓝顺序排列的两方本局得分。
 */
function count(stones, extra) {
  const nearest = [Infinity, Infinity],
    result = [0, 0]
  for (const p of stones) nearest[p.team] = Math.min(nearest[p.team], center(p))
  for (const p of stones)
    if ((extra || inHouse(p)) && center(p) + 1e-6 < nearest[1 - p.team]) result[p.team]++
  return result
}

const foul = (s, stones) => s.guards.some((id) => !stones.some((p) => p.id === id))

/**
 * 评价一次电脑试投。末投按实际得分决策，早段额外考虑营垒内兵力和前方保护。
 * @param {object} s 蓝方出手前的局面。
 * @param {object[]} stones 候选落点。
 * @returns {number} 蓝方收益，分数越高越有利。
 */
function value(s, stones) {
  if (foul(s, stones)) return -Infinity
  const [red, blue] = count(stones, s.limit === 1)
  const final = s.used[0] === s.limit
  let score = (blue - red) * (final ? 50 : 6)
  const behind = s.scores[1] < s.scores[0]
  for (const p of stones) {
    const sign = p.team ? 1 : -1
    const d = center(p)
    if (inHouse(p) || s.limit === 1) {
      score += sign * ((behind ? 2.4 : 1.6) + 2.6 / (0.26 + d))
      if (
        !final &&
        stones.some(
          (q) =>
            q.z < p.z - diameter && Math.abs(q.x - (p.x * (q.z - rink.start)) / (p.z - rink.start)) < 0.33
        )
      ) {
        score += sign * 3
      }
    } else if (!final && p.z < rink.tee && Math.abs(p.x) < 1.5) score += sign * 0.65
  }
  return score
}

/**
 * 电脑按局势生成进营、掩护、贴靠、击出和传击方案，所有落点都通过实战求解器试算。
 * 高难度搜索偏心击打与更多弧线，降低出手误差。只在电脑轮到时运行一次。
 * @param {object} s 局面快照，试投期间不修改。
 * @param {number} level 难度 0、1 或 2。
 * @param {function():number} random 本场随机数源。
 * @returns {object} 决定的投掷参数、扫冰时段和战术说明。
 */
function choose(s, level, random) {
  const candidates = []
  const spins = level === 0 ? [0] : [-1, 0, 1]
  const placing = s.used[0] + s.used[1]
  const extra = s.limit === 1
  // 先用估算的无碰撞滑行距离反推力度，再交给试投检查碰撞和最终分数。
  function target(x, z, spin, carry, label, sweep = 0, guard = false) {
    const dz = z - rink.start
    const range = Math.hypot(x, dz) + carry
    const ratio = range / (s.ice * distance)
    const power = (65 * (Math.sqrt(ratio) - 0.4)) / 0.6 + 0.3 * spin * spin - sweep * 0.045
    const curve = ((s.drift + spin * bend) * s.ice ** 2 * Math.min(1, ratio ** 1.35)) / (1 + carry * 0.56)
    const aim = ((x - curve) * distance) / dz
    if (Math.abs(aim) <= 4 && power <= 100) candidates.push({ aim, power, spin, sweep, label, guard })
  }
  for (const spin of spins) {
    target(0, rink.tee, spin, 0, spin ? tr('绕线进营') : tr('直取圆心'))
    if (level === 2) target(0, rink.tee, spin, 0, tr('擦冰进营'), 48)
    if (extra) continue
    for (const sign of [-1, 1]) {
      target(sign * 0.52, 14.83, spin, 0, tr('贴靠占位'))
      if (level === 2) {
        target(sign * 1.06, 15.1, spin, 0, tr('侧翼占位'))
        target(sign * 0.23, 14.6, spin, 0, tr('封住圆心'))
      }
    }
    if (placing < 5) for (const x of [-0.62, 0, 0.62]) target(x, 11.7, spin, 0, tr('布置守卫'), 0, true)
  }
  for (const p of s.stones) {
    if (p.team === 0 && !s.guards.includes(p.id)) {
      for (const offset of level === 2 ? [-0.16, -0.07, 0, 0.07, 0.16] : [0]) {
        target(p.x + offset, p.z, 0, 5.2, offset ? tr('击打后滚入') : tr('击出红壶'))
        if (level > 0) target(p.x + offset, p.z, 0, Math.max(1, 17.95 - p.z), tr('轻推清场'))
      }
      if (level === 2) for (const spin of [-1, 1]) target(p.x, p.z, spin, 3.8, tr('绕开守卫击打'))
    }
    if (level > 0 && p.z < rink.tee - 0.4) {
      const offset = clamp((p.x * diameter) / (rink.tee - p.z), -0.24, 0.24)
      target(
        p.x + offset,
        p.z - diameter,
        0,
        (rink.tee - p.z) * 1.09,
        p.team ? tr('传击进营') : tr('移开守卫')
      )
    }
  }
  let best,
    high = -Infinity
  for (const plan of candidates) {
    const run = launch(s, plan, -1)
    while (advance(run, run.ticks < plan.sweep)) {}
    let score = value(s, run.stones)
    // 先手开局用受保护的中心守卫留出绕线机会。末局落后时优先朝圆心进攻。
    if (
      level &&
      !placing &&
      !extra &&
      plan.guard &&
      Math.abs(run.stone.x) < 0.4 &&
      !(s.end === 3 && s.scores[1] < s.scores[0])
    )
      score += 18
    score += random() * [4, 0.6, 0.12][level]
    if (score > high || !best) {
      best = plan
      high = score
    }
  }
  const noise = () => random() * 2 - 1
  best.aim = clamp(best.aim + noise() * [0.34, 0.115, 0.035][level], -4, 4)
  best.power = clamp(best.power + noise() * [2.5, 0.95, 0.32][level], 0, 100)
  return best
}

/**
 * 新建三局制比赛。两人共用设备时双方轮流操作，否则玩家执红、电脑执蓝。
 * @param {object} [options] 对局参数。
 * @param {number} [options.level=1] 电脑强度，0 至 2。
 * @param {boolean} [options.local=false] 同屏双人模式。
 * @param {number} [options.seed=1] 冰况及电脑出手误差的种子。
 * @returns {object} state 为同一可读对象，另提供 preview、throwStone、throwAI、step、nextEnd。
 */
export function createCurlGame({ level = 1, local = false, seed = 1 } = {}) {
  const difficulty = clamp(Math.round(level) || 0, 0, 2)
  const random = randomFor(seed)
  const s = { end: 0, hammer: 1, scores: [0, 0], winner: null }
  let id = 0,
    run,
    prior,
    carry = 0,
    round = 0

  function prepare() {
    s.ai = !local && s.turn === 1
    s.guards =
      s.used[0] + s.used[1] < 3 && s.limit > 1
        ? s.stones.filter((p) => p.team !== s.turn && p.z < rink.tee && !inHouse(p)).map((p) => p.id)
        : []
  }

  /** 重新布置冰面。空局保留后手，得分方下一局先投。 */
  function start() {
    const ice = randomFor((Number(seed) + Math.imul(++round, 0x9e3779b9)) >>> 0)
    s.end = Math.min(4, s.end + 1)
    Object.assign(s, {
      phase: 'aim',
      limit: s.end === 4 ? 1 : 4,
      turn: 1 - s.hammer,
      used: [0, 0],
      count: [0, 0],
      stones: [],
      activeId: null,
      sweep: 1,
      sweeping: false,
      hits: 0,
      shot: null,
      ice: 0.94 + ice() * 0.12,
      drift: (ice() * 2 - 1) * 0.35,
      last: s.end === 4 ? tr('各投一壶，离圆心近的队伍胜出') : tr('观察冰速和侧偏，先瞄准再投壶'),
    })
    prepare()
  }
  start()

  /**
   * 计算不擦冰时的轨迹，在首次接触、停稳或出界处截止。
   * @param {object} shot aim 为圆心线横向偏移米数，power 为 0 至 100，spin 为 -1 至 1。
   * @returns {object} points 与 stop 为冰道坐标，hit 为被撞壶编号，guard 表示它是否受保护。
   */
  function preview(shot) {
    const path = launch(s, clean(shot), id + 1)
    const points = [point(path.stone)]
    while (advance(path, false) && path.hit === null) if (path.ticks % 8 === 0) points.push(point(path.stone))
    const stop = point(path.stone)
    points.push(stop)
    const hit = path.hit
    return { points, stop, hit, guard: s.guards.includes(hit), out: !!path.out }
  }

  function clean({ aim = 0, power = 65, spin = 0 } = {}) {
    return {
      aim: clamp(Number(aim) || 0, -4, 4),
      power: clamp(Number(power) || 0, 0, 100),
      spin: clamp(Number(spin) || 0, -1, 1),
    }
  }

  function release(plan) {
    s.shot = clean(plan)
    prior = s.stones
    run = launch(s, s.shot, ++id)
    run.brush = s.ai ? plan.sweep : 0
    carry = 0
    Object.assign(s, {
      phase: 'moving',
      stones: run.stones,
      activeId: id,
      sweep: 1,
      sweeping: false,
      hits: 0,
      last: s.ai ? tr('蓝方 · ') + plan.label : tr('{0}出手 · 早擦增距，晚擦减弧', side[s.turn]),
    })
    return true
  }

  function settle() {
    const illegal = foul(s, run.stones)
    if (illegal) s.stones = prior
    const removed = prior.some((p) => !s.stones.some((q) => q.id === p.id) && p.team !== s.turn)
    s.used[s.turn]++
    s.count = count(s.stones, s.limit === 1)
    s.sweeping = false
    s.activeId = null
    s.last = illegal
      ? tr('打飞受保护守卫，复位并失去本投')
      : removed
        ? tr('击出对方石壶')
        : run.out
          ? tr('石壶出界或未过线')
          : inHouse(run.stone)
            ? tr('进营 · 距圆心 {0} 厘米', Math.round(center(run.stone) * 100))
            : run.stone.z < rink.tee
              ? tr('前场守卫就位')
              : tr('停在得分区外')
    if (s.used[0] + s.used[1] === s.limit * 2) {
      s.ai = false
      s.guards = []
      const [red, blue] = s.count
      s.scores[0] += red
      s.scores[1] += blue
      const result = red + blue ? tr('{0}得 {1} 分', side[red ? 0 : 1], red + blue) : tr('本局双方未得分')
      s.last = illegal ? s.last + ' · ' + result : result
      s.phase = 'end'
      if (s.end >= 3 && s.scores[0] !== s.scores[1]) {
        s.phase = 'finished'
        s.winner = s.scores[0] > s.scores[1] ? 0 : 1
      }
    } else {
      s.turn = 1 - s.turn
      s.phase = 'aim'
      prepare()
    }
    run = prior = null
  }

  /**
   * 按实际耗时推进物理。输入仅作用于当前一投，切换到电脑或下一位玩家时停止。
   * @param {number} dt 自上一帧过了多少秒。
   * @param {boolean} [sweep=false] 玩家是否按住扫冰。
   * @returns {object} 最新局面。
   */
  function step(dt, sweep = false) {
    if (s.phase !== 'moving' || !Number.isFinite(dt) || dt <= 0) return s
    carry += dt * hz
    while (carry >= 1 - 1e-8 && run) {
      carry -= 1
      const moving = advance(run, s.ai ? run.ticks < run.brush : !!sweep)
      if (run.hits > s.hits) s.last = run.hits > 1 ? tr('连环碰撞') : tr('撞壶')
      if (run.out && s.activeId !== null) s.last = tr('投出的石壶已出界')
      if (run.out) s.activeId = null
      s.hits = run.hits
      s.sweep = run.hits || run.out ? 0 : 1 - run.swept / sweepTicks
      s.sweeping = run.sweeping && s.sweep > 0
      if (!moving) settle()
    }
    return s
  }

  function nextEnd() {
    if (s.phase !== 'end') return false
    if (s.count[0]) s.hammer = 1
    if (s.count[1]) s.hammer = 0
    start()
    return true
  }

  return {
    state: s,
    preview,
    step,
    nextEnd,
    throwStone: (shot) => s.phase === 'aim' && !s.ai && release(shot),
    throwAI: () => s.phase === 'aim' && s.ai && release(choose(s, difficulty, random)),
  }
}
