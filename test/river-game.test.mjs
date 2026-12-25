/** @file 七桥护灯的水流、碰撞、交付与从起点到终点的操船回归测试。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRiver } from '../src/activities/river-game.js'

const frame = 1 / 60

test('daily river varies by seed and all bridges have a wide repair gate and a narrow gold gate', () => {
  const { course: c } = createRiver({ seed: 1224 })
  const same = createRiver({ seed: 1224 }).course
  assert.deepEqual(same.items, c.items)
  assert.deepEqual(same.bridges, c.bridges)
  assert.notDeepEqual(createRiver({ seed: 1225 }).course.items, c.items)
  assert.equal(c.bridges.length, 7)
  assert.equal(c.bridges.at(-1).z, c.length)
  assert.equal(c.items.filter((i) => i.type === 'lamp').length, 28)
  for (const { z, gates, lit } of c.bridges) {
    assert.equal(lit, -1)
    const [a, b] = gates
    assert.ok(a.x - a.half > c.center(z) - c.half(z))
    assert.ok(b.x + b.half < c.center(z) + c.half(z))
    assert.ok(a.x + a.half < b.x - b.half)
    assert.equal(gates.filter((g) => g.risky).length, 1)
    assert.ok(gates.find((g) => g.risky).half < gates.find((g) => !g.risky).half)
  }
})

test('five and sixty frames per second give the same steering, currents and moving ice', () => {
  const slow = createRiver(),
    fast = createRiver()
  const ice = slow.course.items.find((i) => i.type === 'ice')
  const start = ice.x
  for (const input of [{ steer: -1 }, { steer: 1, thrust: 1 }, { boost: true }, { thrust: -1 }]) {
    for (let i = 0; i < 5; i++) slow.step(0.2, input)
    for (let i = 0; i < 60; i++) fast.step(frame, input)
    assert.deepEqual(slow.state, fast.state)
    assert.deepEqual(slow.course.items, fast.course.items)
  }
  assert.notEqual(ice.x, start)
  assert.ok(slow.state.vz < 0)
})

test('boost escapes a vortex, drains until released and cannot regenerate by holding the button', () => {
  // 从涡心起步，避免混入上游障碍造成的伤害。
  function trapped() {
    const game = createRiver()
    const { x, z } = game.course.items.find((i) => i.type === 'whirl')
    Object.assign(game.state, { x, z, passed: 3 })
    return game
  }
  const stuck = trapped()
  assert.equal(stuck.step(frame).vortex, true)
  assert.equal(stuck.step(0.8).hits, 1)
  const escape = trapped()
  const s = escape.step(1, { boost: true })
  assert.ok(s.boosting && !s.vortex && s.hits === 0)
  const g = createRiver()
  assert.equal(g.step(2.5, { boost: true }).energy, 0)
  assert.equal(g.step(1, { boost: true }).energy, 0)
  assert.ok(g.step(1).energy > 0)
  assert.ok(g.step(frame, { steer: 0.95, thrust: -0.08, boost: true }).boosting)
  assert.ok(!g.step(frame, { thrust: -1, boost: true }).boosting)
})

test('lamps only count once, including surplus energy, and reversing does not farm rewards', () => {
  const { state: s, course: c, step } = createRiver()
  s.energy = 0.2
  const lamps = c.items.filter((i) => i.type === 'lamp')
  for (const lamp of lamps.slice(0, 4)) {
    Object.assign(s, { x: lamp.x, z: lamp.z })
    step(frame)
    assert.equal(lamp.active, false)
  }
  assert.equal(s.cargo, 3)
  assert.equal(s.score, 35)
  assert.ok(s.energy > 0.54 && s.energy < 0.57)
  step(0.3, { thrust: -1 })
  assert.equal(s.score, 35)
  assert.equal(s.cargo, 3)
})

test('rocks and floating ice knock the boat away, dropping one lamp and breaking a streak', () => {
  for (const type of ['rock', 'ice']) {
    const { state: s, course: c, step } = createRiver()
    const obj = c.items.find((i) => i.type === type)
    Object.assign(s, {
      x: obj.x,
      z: obj.z - obj.r,
      vz: 6,
      cargo: 2,
      combo: 3,
      passed: type === 'rock' ? 0 : 2,
    })
    step(frame)
    assert.equal(s.cargo, 1)
    assert.equal(s.combo, 0)
    assert.equal(s.hp, s.maxHp - 1)
    assert.ok(Math.hypot(s.x - obj.x, s.z - obj.z) >= obj.r + 0.69)
    assert.ok(Math.abs(s.vx) > 4)
    step(0.3, { thrust: 1 })
    assert.equal(s.hits, 1)
  }
})

test('a pier holds the boat upstream until it turns; damage cannot repeat while brushing the pier', () => {
  const { state: s, course: c, step } = createRiver()
  const b = c.bridges[0]
  Object.assign(s, { z: b.z - 1.3, x: c.center(b.z), vz: 8, cargo: 2 })
  step(frame)
  assert.equal(s.hits, 1)
  assert.equal(s.passed, 0)
  assert.equal(s.cargo, 1)
  assert.ok(s.vz < 0)
  for (let i = 0; i < 130; i++) {
    Object.assign(s, { x: c.center(b.z), vx: 0 })
    step(frame, { thrust: 1 })
  }
  assert.equal(s.hits, 1)
  assert.equal(s.passed, 0)
  s.x = b.gates[0].x
  step(0.7, { thrust: 1 })
  assert.equal(s.passed, 1)
  step(2, { thrust: -1 })
  assert.ok(s.z > b.z)
  assert.equal(s.delivered, 1)
})

test('gold doubles the delivery, green repairs, empty passes reset the streak and cannot repair', () => {
  const { state: s, course: c, step } = createRiver()
  function pass(risky, cargo) {
    const b = c.bridges[s.passed],
      gate = b.gates.find((g) => g.risky === risky)
    Object.assign(s, { x: gate.x, z: b.z - 0.02, vz: 6, cargo })
    step(frame)
    assert.equal(b.lit, cargo ? b.gates.indexOf(gate) : -1)
  }
  s.hp -= 2
  pass(true, 2)
  assert.equal(s.hp, s.maxHp - 2)
  assert.equal(s.score, 400)
  pass(false, 2)
  assert.equal(s.hp, s.maxHp - 1)
  assert.equal(s.score, 640)
  assert.equal(s.cargo, 0)
  assert.equal(s.delivered, 4)
  pass(false, 0)
  assert.equal(s.hp, s.maxHp - 1)
  assert.equal(s.combo, 0)
  assert.equal(s.lit, 2)
  for (let i = 0; i < 4; i++) pass(false, 0)
  assert.ok(s.done && !s.won && s.hp > 0 && s.timeLeft > 0)
})

test('the last feasible delivery stays playable until the boat crosses short of the required cargo', () => {
  const { state: s, course, step } = createRiver({ level: 2 })
  function cross(cargo) {
    const b = course.bridges[s.passed]
    Object.assign(s, { x: b.gates[0].x, z: b.z - 0.02, vz: 6, cargo })
    step(frame)
  }
  cross(0)
  cross(0)
  assert.equal(s.delivered + (7 - s.passed) * s.capacity, s.goal)
  assert.equal(s.done, false)
  cross(2)
  assert.ok(s.done && !s.won)
  assert.match(s.reason, /14 盏/)
})

test('time expires upstream and exhausted hull or clock freezes the final result', () => {
  const g = createRiver()
  const s = g.step(220, { thrust: -1 })
  assert.ok(s.done && !s.won && s.timeLeft === 0 && s.z === 0)
  const damage = createRiver()
  const rock = damage.course.items.find((o) => o.type === 'rock')
  Object.assign(damage.state, { x: rock.x, z: rock.z, hp: 1 })
  const end = { ...damage.step(frame) }
  assert.ok(end.done && !end.won && end.hp === 0)
  assert.deepEqual(damage.step(4, { boost: true }), end)
})

// 四分之一秒才调整一次方向，模拟键盘用户追下一盏灯、绕开正前方的冰礁、满载后择洞过桥。
// 不改写游戏状态，保证测试的通关航线可直接用真实输入重放。
function helm(s, c) {
  const bridge = c.bridges[s.passed]
  const gate = bridge.gates.find((g) => g.risky === (s.hp === s.maxHp))
  const target = c.items.find(
    (i) => i.type === 'lamp' && i.active && i.z > s.z - 0.5 && i.z < bridge.z && s.cargo < 3
  ) || { x: gate.x, z: bridge.z }
  let dest = target.x - c.center(target.z)
  const lateral = s.x - c.center(s.z)
  const near = c.items.find(
    (i) => ['ice', 'rock'].includes(i.type) && i.z > s.z - 1 && i.z - s.z < 12 && i.z < target.z + 3
  )
  if (near) {
    const danger = near.x - c.center(near.z)
    const width = near.r + 1.8
    if (lateral + dest > danger * 2) dest = Math.max(dest, danger + width)
    else dest = Math.min(dest, danger - width)
  }
  const ahead = s.vx - c.flow(s.x, s.z, s.elapsed).x
  return { steer: Math.sign(Math.round((dest - lateral) * 0.6 - ahead * 0.22)), thrust: 1, boost: s.vortex }
}

for (const level of [0, 1, 2]) {
  test(
    'keyboard pilot can deliver at all seven bridges while coasting and straight sprinting fail on level ' +
      level,
    () => {
      const options = { level, seed: 1224 }
      const { state: s, course: c, step } = createRiver(options)
      while (!s.done) step(0.25, helm(s, c))
      assert.ok(s.won && s.delivered >= s.goal && s.lit === 7 && s.gold >= 1)
      assert.equal(s.z, c.length)
      assert.ok(s.elapsed > 90 && s.timeLeft > 0)
      for (const input of [{}, { thrust: 1 }, { thrust: 1, boost: true }]) {
        const straight = createRiver(options).step(220, input)
        assert.ok(straight.done && !straight.won)
      }
    }
  )
}

test('a lantern ward protects a single collision without bypassing the obstacle or refilling before a bridge', () => {
  const { state: s, step, course, ward } = createRiver()
  assert.equal(ward(), false)
  Object.assign(s, { cargo: 3, combo: 2 })
  assert.equal(ward(), true)
  assert.equal(ward(), false)
  assert.equal(s.cargo, 2)
  const rock = course.items.find((i) => i.type === 'rock')
  Object.assign(s, { x: rock.x, z: rock.z - rock.r, vz: 6 })
  step(frame)
  assert.equal(s.saves, 1)
  assert.equal(s.hits, 1)
  assert.equal(s.ward, 0)
  assert.equal(s.cargo, 2)
  assert.equal(s.hp, s.maxHp)
  assert.equal(s.combo, 2)
  assert.ok(s.z < rock.z - rock.r)
  step(1.8)
  assert.equal(ward(), false)
  const b = course.bridges[0]
  Object.assign(s, { x: b.gates[0].x, z: b.z - 0.02, vz: 6 })
  step(frame)
  assert.equal(s.delivered, 2)
  assert.equal(s.spent, false)
  assert.equal(s.combo, 3)
})

test('mistimed lantern ward expires and never protects a later collision', () => {
  const { state: s, course, step, ward } = createRiver()
  s.cargo = 2
  assert.ok(ward())
  step(2.6, { thrust: -1 })
  assert.equal(s.ward, 0)
  const rock = course.items.find((i) => i.type === 'rock')
  Object.assign(s, { x: rock.x, z: rock.z - rock.r, vz: 6 })
  step(frame)
  assert.equal(s.saves, 0)
  assert.equal(s.cargo, 0)
  assert.equal(s.hp, s.maxHp - 1)
})
