/** @file 使用真实摆件验证灯光独立开关、遮挡、减少动态效果和房间资源回收。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { palettes } from '../src/room/lumi-objects.js'
import { buildCards } from '../src/room/room-cards.js'
import { roomLights } from '../src/room/models/lights.js'
import { release } from '../src/room/room3d.js'

const fixtures = ['fire', 'lantern', 'lamp', 'tree']
const core = (mesh) => mesh.children.find((o) => o.isMesh && !o.material.map)
const pool = (mesh) => mesh.children.find((o) => o.isMesh && o.material.map)
const points = (group) => group.children.filter((o) => o.isPointLight)
const halo = (mesh) => mesh.children.find((o) => o.isSprite)

// 同色的两件物品共用原几何，旋转和翻转不同，开关仍需各自生效。
async function furnish(ids, tone = 0) {
  const pieces = ids.map((id, i) => ({ id, x: 17 + i * 21, y: 65, w: 17, tone, flip: !!i, rot: 15 * i }))
  return buildCards(pieces)
}

for (const id of fixtures) {
  test(id + ' switches independently in every palette and keeps its unlit body', async () => {
    for (let tone = 0; tone < palettes.length; tone++) {
      const { group } = await furnish([id, id], tone)
      const [a, b] = group.children
      const original = a.geometry
      const savedColors = original.attributes.color.array.slice()
      const { toggle, update, lit } = roomLights(group)
      assert.ok(lit(a) && lit(b))
      assert.equal(a.geometry, b.geometry)
      assert.equal(core(a).geometry, core(b).geometry)
      assert.notEqual(core(a).material, core(b).material)
      assert.notEqual(halo(a).material, halo(b).material)
      assert.ok(a.geometry.boundingBox.equals(original.boundingBox))
      assert.ok(core(a).geometry.index.count > 0)
      assert.equal(toggle(a), false)
      update(1)
      assert.ok(!lit(a) && lit(b))
      assert.ok(a.visible && !core(a).visible && !halo(a).visible && !pool(a).visible)
      assert.ok(core(b).visible && halo(b).visible && pool(b).visible)

      // 火苗需要完整消失。灯罩和树珠留在原处，颜色变暗，避免留下空壳。
      if (id === 'fire' || id === 'lantern') {
        const indices = new Set(a.geometry.index.array)
        assert.ok(core(a).geometry.index.array.every((i) => !indices.has(i)))
        assert.equal(a.geometry.index.count + core(a).geometry.index.count, original.index.count)
      } else {
        assert.equal(a.geometry.index.count, original.index.count)
        const colors = a.geometry.attributes.color.array
        assert.ok(colors.some((v, i) => v < savedColors[i] * 0.5))
        assert.ok(colors.some((v, i) => v > 0 && v === savedColors[i]))
      }
      assert.equal(toggle(a), true)
      assert.ok(lit(a) && core(a).visible && halo(a).visible && pool(a).visible)
      assert.deepEqual(original.attributes.color.array, savedColors)
      release(group)
    }
  })
}

test('a fixed clock freezes the flames and shimmer while occlusion still fades the whole fixture', async () => {
  const { group } = await furnish(fixtures)
  const { update } = roomLights(group)
  const sample = (mesh) => [core(mesh).scale.y, core(mesh).material.color.r, halo(mesh).material.opacity]
  const initial = fixtures.map((_, i) => sample(group.children[i]))
  update(0.7)
  for (const [i, id] of fixtures.entries()) {
    const mesh = group.children[i]
    const moving = sample(mesh)
    if (id === 'lamp') assert.deepEqual(moving, initial[i])
    else assert.notDeepEqual(moving, initial[i])
    update(0.7)
    assert.deepEqual(sample(mesh), moving)
    const strength = pool(mesh).material.opacity
    mesh.material.opacity = 0.24
    update(0.7)
    assert.equal(core(mesh).material.opacity, mesh.material.opacity)
    assert.equal(core(mesh).material.depthWrite, false)
    assert.ok(pool(mesh).material.opacity > 0 && pool(mesh).material.opacity < strength)
    assert.ok(halo(mesh).material.opacity > 0 && halo(mesh).material.opacity < moving[2])
    mesh.material.opacity = 1
    update(0.7)
    assert.equal(core(mesh).material.depthWrite, true)
    assert.deepEqual(sample(mesh), moving)
  }
  release(group)
})

test('only two warm lights follow the nearest enabled fixtures without rebuilding the scene', async () => {
  const { group } = await furnish(fixtures)
  const original = group.children.slice()
  const [fire, lantern, lamp, tree] = original
  const { toggle, update } = roomLights(group)
  const lights = points(group)
  assert.equal(lights.length, 2)
  original.forEach((mesh, i) => assert.equal(group.children[i], mesh))
  assert.ok(lights.every((p) => !p.castShadow && p.distance > 0 && p.color.r > p.color.b))
  const active = () =>
    lights
      .filter((p) => p.intensity > 0)
      .map((p) => p.position.x)
      .sort((a, b) => a - b)
  update(1, fire.position)
  assert.deepEqual(active(), [fire.position.x, lantern.position.x])
  update(1, tree.position)
  assert.deepEqual(active(), [lamp.position.x, tree.position.x])
  toggle(lamp)
  assert.deepEqual(active(), [lantern.position.x, tree.position.x])
  toggle(tree)
  toggle(lantern)
  assert.deepEqual(active(), [fire.position.x])
  toggle(fire)
  assert.deepEqual(active(), [])
  toggle(lamp)
  assert.deepEqual(active(), [lamp.position.x])
  assert.ok(points(group).every((p, i) => p === lights[i]))
  release(group)
})

test('the fireplace casts its pool forwards and the lantern on a shelf still lights the floor', async () => {
  const { group } = await furnish(['fire', 'lantern'])
  const [fire, lantern] = group.children
  fire.rotation.y = Math.PI / 2
  lantern.position.y = 1.2
  roomLights(group)
  group.updateMatrixWorld(true)
  const patch = pool(fire)
  assert.ok(patch.matrixWorld.elements[12] > fire.position.x)
  assert.ok(points(group).some((p) => p.position.x > fire.position.x && p.position.x < lantern.position.x))
  const height = pool(lantern).matrixWorld.elements[13]
  assert.ok(height > 0 && height < 0.06)
  assert.equal(patch.material.map, halo(lantern).material.map)
  assert.equal(patch.material.depthWrite, false)
  release(group)
})

test('leaving the room disposes both lit and unlit effects and a new room starts lit', async () => {
  const { group } = await furnish(['fire', 'lamp', 'chair'])
  const [fire, lamp, chair] = group.children
  const lights = roomLights(group)
  assert.equal(lights.toggle(chair), false)
  assert.equal(lights.lit(chair), false)
  assert.equal(halo(fire).material.map, halo(lamp).material.map)
  const resources = new Set()
  group.traverse((o) => {
    if (o.isLight) assert.ok(o.isPointLight && !o.castShadow && o.distance > 0)
    for (const resource of [o.geometry, o.material, o.material?.map]) {
      if (resource) resources.add(resource)
    }
  })
  // 从开关前开始跟踪，熄灭时从场景脱离又漏掉释放的资源也能被发现。
  function disposed({ target }) {
    resources.delete(target)
    target.removeEventListener('dispose', disposed)
  }
  for (const resource of resources) resource.addEventListener('dispose', disposed)
  lights.toggle(fire)
  release(group)
  assert.equal(resources.size, 0)
  const next = await furnish(['fire'])
  assert.ok(roomLights(next.group).lit(next.group.children[0]))
  release(next.group)
})
