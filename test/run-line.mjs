/** @file 为滑雪测试生成可重放的操作记录。服务端与客户端只共享控制输入。 */
import { createRace, HZ, MAX_STEPS } from '../src/shared/ski.js'
/**
 * 把相邻的相同动作合并为连续帧数，保留比赛开始前的倒计时帧。
 * @param {number} town 从 0 开始的赛道编号。
 * @returns {{course: object, body: object, tick: Function}} 赛道、可提交的控制记录和单步推进入口。
 */
export function recordLine(town) {
  const r = createRace(town),
    inputs = []
  function tick(a = 0, mask = 0, n = 1) {
    let group = inputs.at(-1)
    if (!group || group[0] !== a || group[1] !== mask) inputs.push((group = [a, mask, 0]))
    group[2] += n
    return r.step(n / HZ, a / 100, mask)
  }
  return { course: r.course, body: { town, inputs }, tick }
}

/**
 * 驱动测试滑手沿目标线过门和起跳，便于比较两次模拟的状态。
 * @param {number} town 赛道编号，范围为 0 到 2。
 * @param {number} [tricks=1] 0 为无特技，1 为基础动作，更大值为组合动作。
 * @param {Function|false} [log=false] 每步接收模拟状态的观察回调。
 * @param {boolean} [fast=false] 是否加速并尝试跨越断崖。
 * @returns {{state: object, body: object}} 最后一步的比赛状态与可供验证的完整操作记录。
 */
export function testRun(town, tricks = 1, log = false, fast = false) {
  const { course: c, body, tick } = recordLine(town)
  let s = tick(0, 0, 3 * HZ),
    airTicks = 0
  const targets = c.flags.map((g) => ({ ...g }))
  for (const rock of c.rocks) if (Math.abs(rock.u) < 1) targets.push({ ...rock, u: -Math.sign(rock.u) * 3.4 })
  targets.sort((a, b) => a.z - b.z)
  for (const r of c.ramps) {
    const g = targets.find((g) => g.z === r.z - 9)
    if (!g) continue
    if (r.gap && !fast) g.u = -Math.sign(r.u) * 3.3
    targets.push({ ...r, u: g.u })
    if (r.gap && !fast) targets.push({ ...r, z: r.z + r.gap + 2, u: g.u })
  }
  targets.unshift({ z: c.start, u: 0 })
  targets.push({ z: c.finish, u: 0 })
  targets.sort((a, b) => a.z - b.z)
  function goal(z) {
    const j = targets.findIndex((o) => o.z >= z)
    if (j < 1) return c.center(z)
    const l = targets[j - 1],
      b = targets[j],
      u = (z - l.z) / (b.z - l.z)
    return c.center(z) + l.u + (b.u - l.u) * (0.5 - 0.5 * Math.cos(u * Math.PI))
  }

  for (let i = 3 * HZ; i < MAX_STEPS && !s.finished; i++) {
    let a = 0,
      mask = 0
    if (s.airborne) {
      // 用单帧按键触发特技。进阶路线先倒滑落地，再转回正向并组合转体与翻转。
      airTicks++
      if (tricks === 1 && airTicks === 12) a = -100
      if (tricks > 1 && airTicks === 10) mask = s.landings < 2 ? 32 : 8
      if (tricks > 1 && airTicks === 12) mask = 16
      if (tricks && airTicks === 16) mask = 1
    } else {
      airTicks = 0
      const f = s.z + Math.max(2.9, s.vz * 0.48)
      const target = goal(f)
      const wish = (target - s.x - s.vx * 0.17) * 3.1
      a = Math.round(Math.max(-100, Math.min(100, (-wish / (0.742 * s.speed)) * 100)))
      // 空中会保留起跳时的横向速度，入弯前需要减速，终点前的连续跳台尤其如此。
      const r = s.nextRamp,
        d = r ? r.z - s.z : Infinity
      if (d < 25) mask = s.speed > (r.z > c.finish - 140 ? 10 : 14) ? 4 : 0
      else if (fast) mask = 2
      if (r && (!r.gap || fast) && d < 0.89 * s.vz && d > 0.095 * s.vz) mask |= 1
    }
    s = tick(a, mask)
    if (log) log(s)
  }

  return { state: s, body }
}
