/** @file 按距离和扇区批量放置雪松，并登记近处树干的碰撞范围。 */

import { course } from '../shared/ski.js'
import { spruce } from './spruce.js'
const tau = Math.PI * 2
function garland({ THREE: T, ball, box, halo, material }, g, x, z, h) {
  const r = h * 0.055,
    coords = []
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      s = i % 2 ? r * 0.44 : r
    coords.push(Math.sin(a) * s, Math.cos(a) * s, 0)
  }
  coords.push(0, 0, r * 0.39, 0, 0, -r * 0.39)
  const shape = new T.BufferGeometry(),
    indices = []
  for (let i = 0; i < 10; i++) indices.push(i, 10, (i + 1) % 10, i, (i + 1) % 10, 11)
  shape.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  const star = new T.Mesh(shape, material('glow'))
  star.position.set(x, h * 1.035, z)
  star.rotation.y = -0.22
  g.add(star)
  box(g, x, h * 0.995, z, 0.047, 0.69, 0.047, 'brass')
  halo(g, x, h * 1.03, z, r * 7, 0.98)
  const pos = (u) => {
    const y = 0.139 + u * 0.808,
      a = u * tau * 7.75
    const d = 0.249 * h * ((0.994 - y) / 0.872) ** 0.84
    return new T.Vector3(x + d * Math.cos(a), y * h - 0.065 * Math.sin(a * 5), z + d * Math.sin(a))
  }
  let prev = pos(0)
  for (let i = 1; i <= 208; i++) {
    const p = pos(i / 208),
      v = p.clone().sub(prev)
    const wire = box(
      g,
      (p.x + prev.x) / 2,
      (p.y + prev.y) / 2,
      (p.z + prev.z) / 2,
      0.018,
      0.018,
      v.length() + 0.01,
      'fir'
    )
    wire.lookAt(p)
    prev = p
    if (i % 2 === 0) {
      ball(g, p.x, p.y, p.z, 0.046, 'glow')
      halo(g, p.x, p.y, p.z, 0.84, 0.78)
    }
    if (i % 5 === 2) {
      const rad = h * (0.012 + 0.004 * Math.sin(i))
      ball(g, p.x, p.y - rad, p.z, rad, ['red', 'brass', 0xbd222e, 0xf2b742][i % 4])
      ball(g, p.x + rad * 0.4, p.y - rad * 0.54, p.z + rad * 0.78, rad * 0.17, 'glow')
    }
  }
}

/**
 * 按树型和区块复用实例几何体，让山坡树林避开住宅和上山通道。
 *
 * @param {Object} options 场景装配时传入的绘制与碰撞登记接口。
 * @param {Object} options.K 当前小镇的 Three.js 建模工具、材质和窗灯查询接口。
 * @param {import('three').Scene} options.scene 当前小镇的场景。
 * @param {Function} [options.occupied] 检查地面点是否位于山坡住宅范围内。
 * @param {import('three').Group} options.scenery 待合批的静态场景组。
 * @param {Array} options.trees 待种树木的坐标、高度和细节参数。
 * @param {Function} options.obstacle 登记带朝向的矩形碰撞体。
 * @param {number[][]} options.shade 地面阴影的参数列表。
 * @param {function():number} options.rand 返回 [0, 1) 的伪随机数生成器。
 * @param {Function} options.heightAt 按世界坐标 x、z 查询树根高度。
 * @returns {import('three').InstancedMesh[]} 已加入场景的树林批次，供镜头避让取样。
 */
export function plantForest({ K, scene, occupied, scenery, trees, obstacle, shade, rand, heightAt }) {
  const { THREE: T, town } = K
  const groups = new Map(),
    material = new T.MeshLambertMaterial({ vertexColors: true })
  const plant = (x, z, h, festive, detail) => {
    const y = heightAt(x, z)
    const variant = festive
      ? 0
      : detail === 3
        ? 1 + Math.floor(rand() * 3)
        : detail === 2
          ? 4 + Math.floor(rand() * 2)
          : 6
    const sector = Math.floor((Math.atan2(z, x) + Math.PI) * 1.27323)
    const key = variant * 10 + (detail === 3 ? 0 : sector)
    if (!groups.has(key)) groups.set(key, { variant, detail, festive, slots: [] })
    const item = new T.Object3D()
    item.position.set(x, y - (detail === 1 ? 0.5 : 0.052), z)
    item.rotation.y = rand() * tau
    const w = festive ? h : h * (0.83 + rand() * 0.36)
    item.scale.set(w, h, w)
    item.updateMatrix()
    groups.get(key).slots.push(item.matrix)
    if (festive) garland(K, scenery, x, z, h)
    if (detail === 2 && Math.abs(x) < 57 && z >= -41) {
      shade.push([x, z, h * 0.47])
      obstacle(x, z, h * 0.134, h * 0.134)
    }
  }
  for (const tree of trees) plant(...tree)
  for (let i = 0, tries = 0; i < (town === 2 ? 1730 : 1230) && tries++ < 3600; i++) {
    const a = rand() * tau,
      r = Math.sqrt(3550 + rand() * 18900)
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if (
      (Math.abs(x) < 60 && z >= -43 && z < 66) ||
      (z < 0 && Math.abs(x) < 18) ||
      (town === 1 && Math.abs(z - 10) < 5.5)
    )
      continue
    if (z < -111 && Math.abs(x - course(town).center(z)) < 14) continue
    if (z < -46 && Math.abs(x) < 32 && rand() < 0.42) continue
    if (occupied?.(x, z)) {
      i--
      continue
    }
    plant(
      x,
      z,
      3.25 + rand() ** 1.5 * (town === 2 ? 12 : 8.6),
      false,
      r < 68 || (Math.abs(x) < 22 && z < 0) ? 2 : 1
    )
  }
  // 树丛打散雪坡轮廓，同时给两侧登顶步道让路。
  const c = course(town)
  for (const side of [-1, 1])
    for (let k = 0; k < 53; k++) {
      const z = -49 - k * 2.23 + rand() * 2,
        x = c.center(z) + side * (13.9 + rand() * 9)
      if (occupied?.(x, z)) continue
      plant(x, z, 3.9 + rand() * 6.7, false, k < 12 ? 2 : 1)
    }
  const cache = new Map(),
    meshes = [],
    stats = { trees: 0, faces: 0, draws: 0 }
  for (const { slots, variant, detail, festive } of groups.values()) {
    if (!cache.has(variant)) cache.set(variant, spruce(T, 4567 + variant * 71, detail, festive))
    const geo = cache.get(variant),
      mesh = new T.InstancedMesh(geo, material, slots.length)
    slots.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.name = 'Snow spruce ' + detail
    mesh.computeBoundingSphere()
    stats.trees += slots.length
    stats.faces += (slots.length * geo.index.count) / 3
    stats.draws++
    scene.add(mesh)
    meshes.push(mesh)
  }
  scene.userData.forest = stats
  return meshes
}
