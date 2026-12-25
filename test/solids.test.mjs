/** @file 用三个镇的真实模型检验跟随镜头不会穿进房屋、树冠和车站顶棚。用空画布隔离像素绘制。 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { makeWorld } from '../src/world/world.js'
import { districts } from '../src/world/districts.js'
import { doorAt, navigatorFor } from '../src/world/paths.js'
import { solidsFor } from '../src/world/solids.js'
import { chaseCamera } from '../src/world/camera.js'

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

// 固定种子，每次检查同一批站位，失败时能按坐标复现。
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

for (let t = 0; t < 3; t++)
  test('the follow camera stays outside every building and tree, village ' + t, () => {
    const w = makeWorld(t, () => false),
      nav = navigatorFor(w.colliders),
      roots = w.solids(),
      solids = solidsFor(roots, w.heightAt),
      rand = random(20 + t)
    const meshes = []
    for (const root of roots)
      root.traverse((o) => {
        if (o.isMesh && o.material.depthWrite !== false) meshes.push(o)
      })
    const ray = new Raycaster()
    // 模型大多只有正面，来回各测一次，两侧的墙面都能查到。
    const blocked = (a, b) =>
      [
        [a, b],
        [b, a],
      ].some(([from, to]) => {
        const way = to.clone().sub(from)
        ray.far = way.length()
        ray.set(from, way.normalize())
        return ray.intersectObjects(meshes, false).length > 0
      })
    const look = (x, z, yaw, lift = 0, free = solids.free) => {
      const input = { x, y: w.heightAt(x, z), z, yaw, lift, third: true, aiming: false, free, dt: Infinity }
      return { ...chaseCamera().frame(input), at: `${x},${z} yaw ${yaw} lift ${lift}` }
    }
    const hidden = (x, z, pose) =>
      blocked(new Vector3(x, w.heightAt(x, z) + 2.2, z), new Vector3(pose.x, pose.y, pose.z))

    // 出门时背后就是自家外墙，不避让的镜头会落进屋里。
    for (let i = 0; i < 6; i++) {
      const [x, z] = doorAt(i, t),
        yaw = districts[t].houses[i][2] + Math.PI,
        pose = look(x, z, yaw)
      assert.ok(
        hidden(
          x,
          z,
          look(x, z, yaw, 0, () => true)
        ),
        'the check itself must notice house ' + i
      )
      assert.ok(!hidden(x, z, pose), 'inside house ' + i)
      assert.ok(pose.reach > 1.5 && pose.reach < 4, 'distance in front of house ' + i)
    }
    // 站台外侧要让出列车的位置。
    assert.ok(look(0, 58, 0).z < 60.2, 'on the railway')

    let distance = 0,
      count = 0
    while (count < 60) {
      const x = (rand() * 2 - 1) * 52,
        z = -40 + rand() * 96
      if (!nav.open(x, z)) continue
      const pose = look(x, z, rand() * Math.PI * 2, (rand() - 0.5) * 1.4)
      count++
      distance += pose.reach
      assert.ok(pose.y > w.heightAt(pose.x, pose.z) + 0.3, 'below the snow at ' + pose.at)
      // 靠得太近时画面已经回到第一人称，不再画出自己。
      if (pose.reach > 0.75) assert.ok(!hidden(x, z, pose), 'scenery hides the figure at ' + pose.at)
    }
    assert.ok(distance / count > 2.8, 'the camera should usually stay well behind the figure')
  })
