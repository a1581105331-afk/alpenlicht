/** @file 验证月光冰壶的投掷、擦冰、守卫保护、碰撞、后手、加赛与电脑决策。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createCurlGame, rink } from '../src/activities/curl-game.js'

// 本种子的首局接近标准冰速，天然横移小于 1 厘米，便于测试直线连撞。
const pair = () => createCurlGame({ local: true, seed: 624 })
const center = (p) => Math.hypot(p.x, p.z - rink.tee)

function shoot(g, power, aim = 0, spin = 0) {
  assert.equal(g.throwStone({ power, aim, spin }), true)
  assert.equal(g.state.phase, 'moving')
  g.step(12)
  assert.notEqual(g.state.phase, 'moving')
  return g.state
}

test('月光冰壶 · 无擦冰的预览等于实际停点，转向在行程后半段更明显', () => {
  const g = pair()
  const before = structuredClone(g.state)
  const right = g.preview({ power: 65, spin: 1 }),
    left = g.preview({ power: 65, spin: -1 })
  assert.deepEqual(g.state, before)
  assert.equal(right.hit, null)
  assert.ok(right.stop.x > 1.2 && left.stop.x < -1.2)
  assert.ok(Math.abs(right.points.find((p) => p.z > 8).x) < 0.15)
  const s = shoot(g, 65, 0, 1)
  const { x, z, angle } = s.stones[0]
  assert.deepEqual({ x, z }, right.stop)
  assert.ok(angle > Math.PI * 2)
})

test('月光冰壶 · 低力度未过线，大力出后界和侧线出界都会移除石壶', () => {
  const g = pair()
  for (const shot of [{ power: 30 }, { power: 99 }, { power: 70, aim: 4 }]) {
    assert.equal(g.preview(shot).out, true)
    assert.equal(shoot(g, shot.power, shot.aim).stones.length, 0)
  }
  assert.deepEqual(g.state.used, [2, 1])
  assert.deepEqual(g.state.count, [0, 0])
})

test('月光冰壶 · 早擦增距，中后段擦冰减弧，每壶最多 1.2 秒且不能叠加出手', () => {
  function swept(start) {
    const g = pair()
    g.throwStone({ power: 65, spin: 1 })
    assert.equal(g.throwStone({}), false)
    g.step(start)
    g.step(0.6, true)
    assert.equal(g.state.sweep, 0.5)
    assert.equal(g.state.sweeping, true)
    g.step(0.6, true)
    assert.equal(g.state.sweep, 0)
    assert.equal(g.state.sweeping, false)
    g.step(10, true)
    assert.equal(g.state.activeId, null)
    return g.state.stones[0]
  }
  const dry = pair().preview({ power: 65, spin: 1 }).stop
  const early = swept(0),
    late = swept(1.65)
  assert.ok(early.z > dry.z + 1 && early.z > late.z)
  assert.ok(late.x < dry.x - 0.25 && late.x < early.x)
})

test('月光冰壶 · 不同显示帧率的物理结果一致，分段擦冰可复现', () => {
  function play(fps) {
    const g = pair()
    for (const power of [65, 59, 85]) {
      g.throwStone({ power, aim: 0.08, spin: -0.1 })
      for (let i = 0; i < fps * 10 && g.state.phase === 'moving'; i++) {
        g.step(1 / fps, i >= fps && i < fps * 1.5)
      }
      assert.equal(g.state.phase, 'aim')
    }
    return g.state
  }
  assert.deepEqual(play(30), play(144))
})

test('月光冰壶 · 首三投击出受保护守卫整投回滚，第四投可将它清走', () => {
  const g = pair(),
    s = shoot(g, 52)
  const setup = structuredClone(s.stones)
  assert.deepEqual(s.guards, [1])
  const line = g.preview({ power: 99 })
  assert.equal(line.guard, true)
  assert.equal(line.hit, 1)
  assert.ok(line.stop.z < setup[0].z)
  shoot(g, 99)
  assert.deepEqual(s.stones, setup)
  assert.match(s.last, /复位/)
  assert.deepEqual(s.used, [1, 1])
  shoot(g, 0)
  assert.deepEqual(s.guards, [])
  assert.equal(g.preview({ power: 99 }).guard, false)
  shoot(g, 99)
  assert.equal(
    s.stones.some((p) => p.id === 1),
    false
  )
  assert.ok(s.hits > 0)
})

test('月光冰壶 · 调整旋向和起始角度可以绕过中区守卫直达圆心', () => {
  const g = pair()
  shoot(g, 52)
  assert.equal(g.preview({ power: 65 }).hit, 1)
  const curve = g.preview({ power: 65, spin: -1, aim: 1.4 })
  assert.equal(curve.hit, null)
  assert.ok(center(curve.stop) < 0.2)
  const s = shoot(g, 65, 1.4, -1)
  assert.equal(s.stones.length, 2)
  assert.deepEqual(s.count, [0, 1])
})

test('月光冰壶 · 中线石壶连锁碰撞传递动量，出界的最远一壶不计分', () => {
  const g = pair()
  for (const power of [65, 65, 65]) shoot(g, power)
  assert.equal(g.state.hits, 2)
  assert.equal(g.preview({ power: 95 }).hit, 3)
  const s = shoot(g, 95)
  assert.equal(s.hits, 3)
  assert.deepEqual(
    s.stones.map((p) => p.id),
    [2, 3, 4]
  )
  assert.ok(s.stones.every((p) => p.vx === 0 && p.vz === 0))
  assert.deepEqual(s.count, [0, 1])
})

test('月光冰壶 · 计分只取比对方最近壶更靠近圆心的同色壶，局末结算一次', () => {
  const g = pair(),
    s = g.state
  assert.equal(g.nextEnd(), false)
  for (const aim of [-0.8, 1.5, 0.1]) shoot(g, 65, aim)
  assert.deepEqual(s.count, [2, 0])
  shoot(g, 65, 0.75)
  assert.deepEqual(s.count, [1, 0])
  for (let i = 0; i < 4; i++) shoot(g, 0)
  assert.equal(s.phase, 'end')
  assert.deepEqual(s.scores, [1, 0])
  assert.equal(g.throwStone({}), false)
  assert.equal(g.throwAI(), false)
  g.step(10)
  assert.deepEqual(s.scores, [1, 0])
  g.nextEnd()
  assert.equal(s.turn, 0)
  assert.equal(s.hammer, 1)
  assert.deepEqual(s.count, [0, 0])
  assert.deepEqual(s.stones, [])
})

test('月光冰壶 · 蓝方得分后先手，空局保留后手，三局总分决胜', () => {
  const g = pair(),
    s = g.state
  const ice = s.ice
  for (let i = 0; i < 8; i++) shoot(g, i === 1 ? 65 : 0)
  assert.equal(g.nextEnd(), true)
  assert.notEqual(s.ice, ice)
  for (let end = 2; end <= 3; end++) {
    assert.equal(s.end, end)
    assert.equal(s.hammer, 0)
    assert.equal(s.turn, 1)
    for (let i = 0; i < 8; i++) shoot(g, 0)
    if (end === 2) assert.equal(g.nextEnd(), true)
  }
  assert.equal(s.phase, 'finished')
  assert.equal(s.winner, 1)
  assert.equal(g.nextEnd(), false)
})

test('月光冰壶 · 三局平分后各投一壶，双双出界重赛，圈外合法壶仍可胜出', () => {
  const g = pair(),
    s = g.state
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 8; j++) shoot(g, 0)
    g.nextEnd()
  }
  assert.equal(s.end, 4)
  assert.equal(s.limit, 1)
  shoot(g, 0)
  shoot(g, 0)
  assert.equal(s.phase, 'end')
  assert.equal(g.nextEnd(), true)
  shoot(g, 51)
  assert.ok(center(s.stones[0]) > rink.house + rink.radius)
  assert.deepEqual(s.guards, [])
  shoot(g, 0)
  assert.equal(s.winner, 0)
  assert.equal(s.phase, 'finished')
})

test('月光冰壶 · 电脑需轮到才能出手，玩家不能干涉电脑擦冰，默认直线对阵有难度差异', () => {
  function match(level, interfere) {
    const g = createCurlGame({ seed: 1, level }),
      s = g.state
    const choices = []
    assert.equal(g.throwAI(), false)
    for (let turns = 0; s.phase !== 'finished'; turns++) {
      assert.ok(turns < 30)
      if (s.phase === 'end') g.nextEnd()
      if (s.ai) {
        assert.equal(g.throwStone({ power: 0 }), false)
        assert.equal(g.throwAI(), true)
        assert.equal(g.throwAI(), false)
        choices.push(s.shot)
        g.step(12, interfere)
      } else shoot(g, 65)
      assert.notEqual(s.phase, 'moving')
    }
    return { winner: s.winner, scores: s.scores, choices }
  }
  const easy = match(0, false),
    normal = match(1, false),
    hard = match(2, false)
  assert.ok(easy.choices.every((p) => p.spin === 0))
  assert.equal(normal.winner, 1)
  assert.equal(hard.winner, 1)
  assert.ok(hard.choices.some((p) => p.spin !== 0))
  assert.notDeepEqual(normal.choices, hard.choices)
  assert.deepEqual(hard, match(2, true))
})
