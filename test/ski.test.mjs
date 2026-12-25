/** @file 验证雪道地形、起跳与落地、空中特技、倒滑和逐帧重放。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { course, createRace, HZ, MAX_STEPS } from '../src/shared/ski.js'
import { groundHeight } from '../src/world/terrain.js'
import { makeWorld } from '../src/world/world.js'
import { testRun, recordLine } from './run-line.mjs'
import { downhillCamera } from '../src/activities/skicam.js'
const dt = 1 / HZ

function replay(body, expected) {
  const race = createRace(body.town)
  let s
  for (const [axis, keys, count] of body.inputs) s = race.step(count / HZ, axis / 100, keys)
  assert.deepEqual(s, expected)
  return race
}
function land(tick) {
  let s = tick()
  while (s.airborne && !s.finished) s = tick()
  assert.equal(s.lastLanding, 'clean')
  return s
}

test('three-second start, weight transfer, skid braking and charged release', () => {
  const r = createRace(0),
    start = r.step(0)
  assert.deepEqual(r.step(3, 1, 1), { ...start, remaining: 0 })
  const a = r.step(0.5, 1, 1)
  assert.ok(a.x < start.x && a.vx < 0 && a.charge > 0.7 && a.z > start.z)
  const b = r.step(dt, -1, 1)
  assert.ok(b.vx < 0 && b.x < a.x)
  const brake = r.step(0.3, 0, 5)
  assert.ok(brake.braking && brake.speed < b.speed)
  const release = r.step(dt)
  assert.ok(release.airborne && release.charge === 0 && release.launchQuality > 0.9)
})

for (let t = 0; t < 3; t++) {
  test(
    'a straight start reaches an unassisted jump, and holding or releasing early charges it in town ' + t,
    () => {
      for (const kind of ['coast', 'hold', 'queue', 'tuck']) {
        const { course: c, body, tick } = recordLine(t)
        const ramp = c.ramps[0]
        let s = tick(0, 0, 3 * HZ),
          queued = false
        while (!s.airborne && s.z < ramp.z && !s.finished) {
          const hold = kind === 'hold' || (kind === 'queue' && ramp.z - s.z > 4)
          s = tick(0, hold ? 1 : kind === 'tuck' ? 2 : 0)
          if (s.queued) queued = true
        }
        assert.equal(queued, kind === 'queue')
        assert.ok(s.airborne && s.z >= ramp.z && s.crashes === 0)
        const charged = kind === 'queue' || kind === 'hold'
        assert.equal(s.launchQuality > 0.8, charged)
        const start = s.elapsed
        // 压住地面起跳或加速键离开跳台，不能误触空中抓板或翻转。
        s = tick(0, kind === 'hold' ? 1 : kind === 'tuck' ? 2 : 0, 30)
        assert.ok(s.airborne && s.flip === 0 && s.grab === 0 && s.air > 3)
        s = land(tick)
        assert.ok(s.elapsed - start > (charged ? 1.8 : 1.5) && !s.trick && !s.crashes)
        replay(body, s)
      }
    }
  )
  test('timed tricks and linked combinations work with exact replay in town ' + t, () => {
    const c = course(t)
    assert.equal(c.length, 560 + t * 140)
    const idle = createRace(t).step(125)
    assert.ok(idle.failed && !idle.qualified && idle.crashes === 3 && idle.distance < c.length)
    const noTrick = testRun(t, 0).state
    assert.ok(!noTrick.qualified && !noTrick.failed && noTrick.trick === 0 && noTrick.crashes === 0)
    const normal = testRun(t, 1).state
    const { state: combo, body } = testRun(t, 3)
    assert.ok(normal.qualified && !normal.crashes && combo.qualified && combo.score > normal.score)
    assert.ok(combo.trick >= 4 && combo.crashes === 0 && combo.gates >= c.quota)
    assert.ok(combo.elapsed > 35 && combo.elapsed < 90 && combo.streak >= 4)
    assert.equal(combo.score, combo.trickScore + combo.gateScore + combo.bonus)
    const race = replay(body, combo)
    assert.deepEqual(race.step(0.25, 1, 1), combo)
    assert.ok(!combo.airborne && combo.distance === c.length && combo.passed === c.flags.length)
    for (const bit of [8, 16, 32]) {
      const taps = body.inputs.filter(([, mask]) => mask & bit)
      assert.ok(taps.length && taps.every(([, , count]) => count === 1))
    }
    assert.ok(body.inputs.reduce((n, a) => n + a[2], 0) <= MAX_STEPS)
  })
  test('the canyon can be jumped, and the intact side can be skied in town ' + t, () => {
    let jumps = 0,
      sky = 0,
      airtime = 0,
      bypassed = 0
    const c = course(t)
    const r = testRun(
      t,
      3,
      (s) => {
        if (s.isGap && s.airborne) {
          jumps++
          sky = Math.max(sky, s.air)
        }
        if (s.airborne) airtime++
      },
      true
    )
    assert.ok(jumps > 5 && sky > 1 && airtime > 200 && r.state.qualified)
    assert.equal(r.state.crashes, 0)
    assert.equal(r.state.trick, c.ramps.length)
    replay(r.body, r.state)
    testRun(t, 1, (s) => {
      const split = c.ramps.find((g) => g.gap && s.z > g.z && s.z < g.z + g.gap)
      if (split && !s.airborne && !s.isGap) bypassed++
    })
    assert.ok(bypassed > 10)
  })
}

test('one space tap on open snow gives real airtime and a clean landing', () => {
  const { tick, body } = recordLine(0)
  tick(0, 0, 3 * HZ)
  assert.equal(tick(0, 1).airborne, false)
  const pop = tick()
  assert.ok(pop.airborne && pop.verticalSpeed > 4 && pop.z < pop.nextRamp.begin)
  assert.ok(tick(0, 0, 30).altitude > 1)
  const s = land(tick)
  assert.ok(s.elapsed - pop.elapsed > 0.9 && s.trick === 0 && !s.crashes)
  replay(body, s)
})

test('single direction taps after a human reaction delay complete both spins and flips', () => {
  for (const [axis, key, spin, flip] of [
    [-100, 0, 360, 0],
    [100, 0, -360, 0],
    [0, 2, 0, -360],
    [0, 4, 0, 360],
  ]) {
    const { tick, body } = recordLine(0)
    let s = tick(0, 0, 3 * HZ)
    while (!s.airborne && s.distance < 55) s = tick()
    assert.ok(s.airborne)
    tick(0, 0, 21)
    tick(axis, key)
    const motion = tick(0, 0, 15)
    assert.ok(!motion.aligned && Math.abs(motion.spinDeg + motion.flipDeg) > 30)
    const aligned = tick(0, 0, 34)
    assert.ok(aligned.airborne && aligned.aligned)
    assert.equal(aligned.spinDeg, spin)
    assert.equal(aligned.flipDeg, flip)
    s = land(tick)
    assert.ok(s.trick === 1 && s.trickScore > 0 && !s.crashes)
    replay(body, s)
  }
})

test('J and K both launch a complete trick directly from flat snow', () => {
  for (const [key, spin, flip] of [
    [8, 360, 0],
    [16, 0, -360],
  ]) {
    const { tick, body } = recordLine(0)
    tick(0, 0, 3 * HZ)
    assert.ok(tick(0, key).airborne)
    const motion = tick(0, 0, 50)
    assert.ok(motion.airborne && motion.aligned)
    assert.equal(motion.spinDeg, spin)
    assert.equal(motion.flipDeg, flip)
    const s = land(tick)
    assert.ok(s.trick === 1 && s.trickScore > 0 && !s.crashes && s.z < s.nextRamp.begin)
    replay(body, s)
  }
})

test('X lands switch, the rendered spin holds its half turn, and X again returns to regular', () => {
  const { tick, body } = recordLine(0)
  tick(0, 0, 3 * HZ)
  for (let i = 0; i < 2; i++) {
    const start = tick(0, 32)
    assert.equal(start.spin, i * Math.PI)
    const air = tick(0, 0, 33)
    assert.ok(air.airborne && air.aligned && air.spinDeg === 180)
    assert.equal(air.spin, (i + 1) * Math.PI)
    const s = land(tick)
    assert.equal(s.backward, i === 0)
    assert.equal(s.lastTurns, 0.5)
    assert.equal(s.trick, i + 1)
    const glide = tick(0, 0, 20)
    assert.equal(glide.spin, (1 - i) * Math.PI)
    assert.equal(glide.spinDeg, 0)
    replay(body, glide)
  }
})

test('a charged jump over the same rock clears at speed and hits under braking, including replay', () => {
  for (const throttle of [2, 4]) {
    const { course: c, tick, body } = recordLine(2),
      rock = c.rocks[0]
    let s = tick(0, 0, 3 * HZ),
      takeoff
    // 两次试滑都用 3% 的左转量对准石头中心，在距碰撞 0.68 秒时松开。
    while (s.z < rock.z + 22 && !s.cleared && !s.crashes && !s.finished) {
      const dz = rock.z - s.z,
        charge = dz < 18 && dz > s.vz * 0.68
      const wasAirborne = s.airborne
      s = tick(s.distance < 42 ? -3 : 0, throttle | Number(charge))
      if (!wasAirborne && s.airborne && dz < 18) takeoff = s
    }
    assert.ok(takeoff && takeoff.launchQuality > 0.99)
    assert.ok(Math.abs(takeoff.x - rock.x) < 0.1 && Math.abs(s.x - rock.x) < 0.1)
    if (throttle === 2) {
      assert.ok(takeoff.speed > 12 && s.cleared === 1 && s.crashes === 0 && s.trickScore > 0)
      assert.match(s.latest, /跃过岩石/)
    } else {
      assert.ok(takeoff.speed < 6 && s.cleared === 0 && s.crashes === 1 && s.tumble)
      assert.match(s.latest, /撞上岩石/)
    }
    replay(body, s)
  }
})

test('unlimited recoveries in practice cannot enter rankings', () => {
  const r = createRace(0, undefined, true)
  const s = r.step(144)
  assert.ok(s.practice && !s.qualified && s.crashes > 3)
})
test('air controls turn the body without side thrust and a late release causes a fall', () => {
  const a = createRace(0),
    b = createRace(0)
  let start
  for (const [axis, keys, n] of testRun(0).body.inputs) {
    for (let k = 0; k < n; k++) {
      const s = a.step(dt, axis / 100, keys)
      b.step(dt, axis / 100, keys)
      if (s.airborne) {
        start = s
        break
      }
    }
    if (start) break
  }
  assert.ok(start.launchQuality > 0.75)
  const p = a.step(0.35, 1, 2),
    q = b.step(0.35, -1, 4)
  assert.ok(p.spin * q.spin < 0 && p.flip * q.flip < 0)
  assert.equal(p.x, q.x)
  assert.equal(p.z, q.z)
  assert.equal(p.air, q.air)
  let outcome = p
  while (outcome.airborne) outcome = a.step(dt, -1, 1)
  assert.ok(outcome.tumble > 0 && outcome.combo === 0)
})

test('rendered ramps, narrow bridges, gaps and the simulation agree spatially', () => {
  const noop = () => {}
  const ctx = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop: noop }),
      createLinearGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data: [] }),
    },
    { get: (o, k) => o[k] ?? noop }
  )
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  for (let t = 0; t < 3; t++) {
    const w = makeWorld(t, () => false),
      c = course(t)
    const camera = downhillCamera(w, true)
    const treeline = w.scene.getObjectByName('Upper treeline')
    const townAir = w.scene.fog.clone()
    assert.ok(treeline.visible)
    assert.ok(w.scene.getObjectByName('Forested foothills 0').material.fog)
    assert.ok(townAir.isFogExp2)
    // 山顶望向最远排的旅店，约 210 米处应保留七成以上的窗灯反差。
    const contrast = Math.exp(-((210 * townAir.density) ** 2))
    assert.ok(contrast > 0.7 && contrast < 0.95)
    assert.ok(!w.scene.children.some((o) => o.name.startsWith('Downhill ')))
    const state = createRace(t).step(0)
    const frame = camera.frame(state, c, dt, false)
    assert.ok(frame.every(Number.isFinite))
    assert.ok(!treeline.visible)
    assert.ok(w.scene.fog.density >= 0.0075)
    const parts = w.scene.children.filter((o) => o.name.startsWith('Downhill '))
    const sources = [
      ...parts,
      ...w.scene.getObjectByName('Village and lower piste').children.filter((o) => o.isMesh),
    ]
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
    w.scene.updateMatrixWorld(true)
    function ground(z, u) {
      ray.ray.origin.set(c.center(z) + u, c.height(z) + 3, z)
      return ray
        .intersectObjects(sources, true)
        .filter((h) => h.object.isMesh)
        .map((h) => h.point.y - c.height(z))
    }
    for (const r of c.ramps) {
      const z = r.begin + r.len * 0.79
      assert.ok(ground(z, r.u).some((y) => Math.abs(y - c.snow(z, r.u)) < 0.045))
      if (r.gap) {
        assert.equal(ground(r.z + 4, r.u).length, 0)
        assert.ok(ground(r.z + 4, -r.u).some((y) => Math.abs(y) < 0.05))
      }
    }
    for (const b of c.bridges) {
      assert.ok(ground(b.begin + 7, 0).some((y) => Math.abs(y) < 0.05))
      assert.ok(!ground(b.begin + 7, 6).length)
    }
    camera.clear()
    assert.ok(treeline.visible)
    assert.equal(w.scene.fog.density, townAir.density)
    assert.ok(w.scene.fog.color.equals(townAir.color))
    assert.ok(parts.every((o) => !o.visible))
    assert.equal(w.panorama.rotation.y, 0)
    w.dispose()
  }
})

test('the town terrain never covers the course and both footpaths meet the lower piste', () => {
  for (let town = 0; town < 3; town++) {
    const c = course(town)
    for (let z = -208; z <= c.finish; z += 0.5) {
      for (const u of [-1, -0.5, 0, 0.5, 1]) {
        const h = groundHeight(c.center(z) + u * c.width(z), z, town)
        assert.ok(h <= c.height(z) + 1e-6)
        if (z >= -169) assert.ok(Math.abs(h - c.height(z)) < 1e-6)
      }
      if (z >= -111)
        for (const x of [-10, 10]) assert.ok(Math.abs(groundHeight(x, z, town) - c.height(z)) < 1e-6)
    }
  }
})
