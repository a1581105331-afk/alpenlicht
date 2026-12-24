/** @file 玩家搭建的雪人模型及分阶段实例绘制。 */

import * as T from 'three'

// 按部件共用实例批次。未完成的底座、身体和合作徽章使用独立几何体。
const MAX = 48,
  pi = Math.PI
const ROLL = 7,
  TORSO = 8,
  ORNAMENT = 9
const snow = 0xf4fbff,
  blue = 0xb8d7ef,
  coal = 0x192233,
  twigs = 0x653822,
  carrot = 0xff7926
const red = 0xed2b3e,
  cream = 0xffe8a4,
  mint = 0x18ad91,
  berry = 0xc44263
function winterParts() {
  const sphere = new T.SphereGeometry(1, 8, 5),
    small = new T.SphereGeometry(1, 6, 4)
  const rod = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
  const tube = new T.CylinderGeometry(1, 1, 1, 12)
  const box = new T.BoxGeometry(1, 1, 1),
    cone = new T.ConeGeometry(1, 1, 8)
  const up = new T.Vector3(0, 1, 0),
    o = new T.Object3D(),
    p = new T.Vector3(),
    n = new T.Vector3(),
    nt = new T.Matrix3()
  const pos = [],
    norm = [],
    colors = [],
    indices = [],
    meshes = []
  function stamp(src, x, y, z, w, h, d, col, rot = 0) {
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    if (typeof rot === 'number') o.rotation.set(0, 0, rot)
    else o.quaternion.copy(rot)
    o.updateMatrix()
    nt.getNormalMatrix(o.matrix)
    const start = pos.length / 3,
      c = new T.Color(col)
    for (let k = 0; k < src.attributes.position.count; k++) {
      p.fromBufferAttribute(src.attributes.position, k).applyMatrix4(o.matrix)
      pos.push(p.x, p.y, p.z)
      n.fromBufferAttribute(src.attributes.normal, k).applyMatrix3(nt).normalize()
      norm.push(n.x, n.y, n.z)
      colors.push(c.r, c.g, c.b)
    }
    for (const i of src.index.array) indices.push(start + i)
  }
  function finish() {
    const g = new T.BufferGeometry()
    for (const [key, data] of [
      ['position', pos],
      ['normal', norm],
      ['color', colors],
    ]) {
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3))
      data.length = 0
    }
    g.setIndex(indices.slice())
    indices.length = 0
    g.computeBoundingSphere()
    meshes.push(g)
  }
  const ball = (x, y, z, r, col, ry = r, rz = r) => stamp(r > 0.18 ? sphere : small, x, y, z, r, ry, rz, col)
  const drum = (y, r, h, col) => stamp(tube, 0, y, 0, r, h, r, col)
  function branch(a, b, r = 0.019, col = twigs) {
    const end = new T.Vector3(...b),
      dir = end.clone().sub(new T.Vector3(...a)),
      center = end.addScaledVector(dir, -0.5)
    const h = dir.length(),
      rot = new T.Quaternion().setFromUnitVectors(up, dir.normalize())
    stamp(rod, center.x, center.y, center.z, r, h, r, col, rot)
  }
  function base() {
    ball(0, 0.364, 0, 0.427, snow, 0.398)
  }
  function torso(hurt = false, low = false) {
    base()
    ball(0, 0.791, 0, 0.324, snow, 0.315)
    for (const [y, z] of [
      [0.442, 0.417],
      [0.72, 0.317],
      [0.895, 0.305],
    ])
      ball(0.008, y, z, 0.042, coal)
    for (const s of [-1, 1]) {
      const y = low ? 0.64 : hurt && s > 0 ? 0.76 : 1.05 + 0.092 * s
      branch([s * 0.234, 0.85, 0], [s * 0.505, y - 0.034, 0.035], 0.024)
      branch([s * 0.49, y - 0.03, 0.032], [s * 0.63, y + 0.035, 0.039])
      branch([s * 0.524, y - 0.018, 0.039], [s * 0.55, y + 0.087, 0.057], 0.016)
      if (!hurt || s > 0) branch([s * 0.564, y + 0.008, 0.04], [s * 0.633, y - 0.044, 0.037], 0.013)
    }
  }
  for (const hp of [1, 2, 3]) {
    const hurt = hp === 2,
      low = hp === 1
    torso(hurt, low)
    ball(0, 1.224, 0, 0.289, snow, 0.283)
    for (const s of [-1, 1]) {
      if (hurt && s === 1) {
        for (const turn of [-0.77, 0.77]) stamp(box, 0.108, 1.264, 0.261, 0.102, 0.019, 0.02, coal, turn)
      } else {
        ball(0.107 * s, 1.263, 0.256, 0.035, coal, 0.046, 0.03)
        ball(0.107 * s - 0.007, 1.28, 0.281, 0.011, snow)
      }
      ball(0.174 * s, 1.193, 0.22, 0.042, 0xff8574, 0.024, 0.023)
    }
    const nose = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), low ? 2 : 0.46 * pi)
    stamp(cone, 0, low ? 1.17 : 1.214, 0.375, 0.059, 0.222, 0.059, carrot, nose)
    if (low) {
      ball(0.006, 1.099, 0.249, 0.039, coal, 0.052, 0.025)
      drum(1.005, 0.235, 0.108, berry)
      stamp(box, -0.108, 0.87, 0.287, 0.112, 0.21, 0.055, berry, -0.23)
    } else for (let j = -2; j <= 2; j++) ball(j * 0.048, 1.1 + 0.011 * j * j, 0.257, 0.017, coal)
    if (hurt) {
      ball(0.195, 0.378, 0.36, 0.108, blue, 0.095, 0.019)
      ball(0.229, 0.388, 0.335, 0.076, 0x8aaec5, 0.062, 0.031)
      for (const s of [-1, 1]) stamp(box, -0.24, 0.247, 0.33, 0.113, 0.027, 0.032, blue, 0.74 * s)
    }
    finish()
  }
  for (let style = 0; style < 4; style++) {
    const wool = [red, 0x4665cf, mint, 0xff952e][style],
      trim = [cream, red, cream, berry][style]
    drum(1.018, 0.248, 0.145, wool)
    drum(1.034, 0.252, 0.026, trim)
    stamp(box, -0.131, 0.839, 0.286, 0.137, 0.327, 0.071, wool, -0.252)
    for (const y of [0.718, 0.776]) stamp(box, -0.154, y, 0.325, 0.138, 0.025, 0.019, trim, -0.252)
    if (style === 0) {
      ball(0, 1.431, 0, 0.261, wool, 0.222)
      drum(1.438, 0.283, 0.097, wool)
      drum(1.489, 0.28, 0.033, cream)
      ball(-0.088, 1.657, 0, 0.083, snow)
    } else if (style === 1) {
      drum(1.42, 0.338, 0.054, coal)
      drum(1.561, 0.218, 0.269, coal)
      drum(1.499, 0.226, 0.086, trim)
      ball(0.132, 1.518, 0.184, 0.042, 0x1eab55)
      ball(0.102, 1.476, 0.204, 0.033, red)
    } else if (style === 2) {
      ball(0, 1.428, 0, 0.271, wool, 0.215)
      drum(1.409, 0.277, 0.09, trim)
      drum(1.51, 0.254, 0.066, trim)
      for (const s of [-1, 1]) {
        ball(s * 0.263, 1.311, 0, 0.074, wool, 0.14, 0.137)
        ball(s * 0.287, 1.171, 0.041, 0.04, trim)
      }
      ball(0.041, 1.659, 0, 0.078, trim)
    } else {
      for (const s of [-1, 1]) {
        branch([s * 0.121, 1.416, 0], [s * 0.24, 1.634, 0], 0.035)
        branch([s * 0.214, 1.568, 0], [s * 0.32, 1.653, 0], 0.025)
        branch([s * 0.203, 1.57, 0], [s * 0.174, 1.707, 0], 0.028)
        ball(s * 0.27, 1.304, 0, 0.11, trim, 0.122, 0.123)
        branch([s * 0.246, 1.356, 0], [s * 0.181, 1.46, 0.086], 0.021, trim)
      }
      drum(1.442, 0.239, 0.057, trim)
    }
    finish()
  }
  // 底座用碎雪和螺旋压痕表现滚动痕迹。
  base()
  ball(-0.328, 0.09, 0.217, 0.114, blue, 0.098)
  ball(-0.24, 0.073, 0.335, 0.09, snow)
  ball(0.356, 0.08, 0.216, 0.103, snow, 0.094)
  let prev
  for (let i = 0; i <= 22; i++) {
    const a = i * 0.45,
      r = 0.018 + i * 0.01
    const pt = [Math.cos(a) * r, 0.364 + Math.sin(a) * r, 0.41 - 1.36 * r * r]
    if (prev) branch(prev, pt, 0.021, 0xa7cce5)
    prev = pt
  }
  finish()
  torso()
  finish()
  // 合作徽章略高于围巾表面，避免不同配色的围巾遮挡星形胸针。
  const star = new T.BufferGeometry(),
    verts = [0, 0, 0.44],
    faces = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.47 : 1,
      a = (pi * i) / 5
    verts.push(-r * Math.sin(a), r * Math.cos(a), 0)
    faces.push(0, i + 1, 1 + ((i + 1) % 10))
  }
  star.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  star.setIndex(faces)
  const facets = star.toNonIndexed()
  facets.computeVertexNormals()
  facets.setIndex(Array.from({ length: 30 }, (_, i) => i))
  for (const s of [-1, 1]) {
    stamp(cone, 0.128 + s * 0.059, 1.013, 0.245, 0.045, 0.193, 0.036, 0x08755a, -s * 0.81)
    ball(0.118 + s * 0.029, 0.965, 0.288, 0.034, red)
  }
  stamp(facets, 0.096, 0.926, 0.301, 0.107, 0.107, 0.11, 0xffb11e)
  stamp(facets, 0.096, 0.926, 0.316, 0.077, 0.077, 0.105, 0xffec8c)
  finish()
  for (const src of [star, facets, sphere, small, rod, tube, box, cone]) src.dispose()
  return meshes
}

function styleOf(key) {
  let h = 5381
  for (let i = 0; i < key.length; i++) h = (h * 33) ^ key.charCodeAt(i)
  return h & 3
}

/**
 * 创建雪人部件的实例网格。仅在位置、朝向、阶段或外观信息变化时重写矩阵。
 * @param {import("three").Scene} scene 接收实例网格的场景。
 * @param {Function} heightAt 按水平坐标查询地面高度，单位米。
 * @returns {Function} 按服务端雪人列表刷新可见部件的绘制函数。
 */
export function snowFriends(scene, heightAt) {
  const paint = new T.MeshLambertMaterial({ vertexColors: true })
  const slots = winterParts().map((geo, i) => {
    const mesh = new T.InstancedMesh(geo, paint, MAX)
    mesh.name = 'Village snowman ' + i
    mesh.count = 0
    mesh.visible = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  })
  const previous = Array.from({ length: MAX }, () => ({}))
  const pivot = new T.Object3D()
  let count = 0
  return function draw(list, time, cam) {
    const n = Math.min(MAX, list.length)
    let changed = n !== count
    for (let i = 0; !changed && i < n; i++) {
      const a = list[i],
        b = previous[i]
      changed =
        a.id !== b.id ||
        a.hp !== b.hp ||
        a.x !== b.x ||
        a.z !== b.z ||
        a.yaw !== b.yaw ||
        a.stage !== b.stage ||
        a.big !== b.big
    }
    if (!changed) return
    count = n
    for (const slot of slots) slot.count = 0
    for (let i = 0; i < n; i++) {
      const { id, hp, x, z, yaw, stage, big } = list[i],
        cache = previous[i]
      cache.id = id
      cache.hp = hp
      cache.x = x
      cache.z = z
      cache.yaw = yaw
      cache.stage = stage
      cache.big = big
      const size = [0, 0.612, 0.823, 1][hp] * (big ? 1.6 : 1)
      pivot.position.set(x, heightAt(x, z) + 0.017, z)
      pivot.scale.setScalar(size)
      pivot.rotation.set(0, yaw, hp === 2 ? -0.079 : 0, 'YXZ')
      pivot.updateMatrix()
      const body = slots[stage === 1 ? ROLL : stage === 2 ? TORSO : hp - 1]
      body.setMatrixAt(body.count++, pivot.matrix)
      if (stage === 1 || stage === 2) continue
      if (hp > 1) {
        const cap = slots[3 + styleOf(id)]
        cap.setMatrixAt(cap.count++, pivot.matrix)
      }
      if (big) slots[ORNAMENT].setMatrixAt(slots[ORNAMENT].count++, pivot.matrix)
    }
    for (const m of slots) {
      m.visible = m.count > 0
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true
        m.computeBoundingSphere()
      }
    }
  }
}
