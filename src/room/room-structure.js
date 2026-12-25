/** @file 按实体户型拼接独立淡出的地面、折角窗、山墙和坡顶。 */
import * as T from 'three'
import { sections, spanAt } from './room-plan.js'
import { garland } from './models/garland.js'
import { sconce } from './models/sconce.js'
import { haloMap } from './models/lights.js'

// 每个顶点为 [x, y, z, u, v]。相邻面共用同一条轮廓，不通过放大平面遮挡接缝。
function panels() {
  const points = [],
    coords = [],
    indices = []
  function add(...vertices) {
    const start = points.length / 3
    for (const [x, y, z, u, v] of vertices) {
      points.push(x, y, z)
      coords.push(u, v)
    }
    for (let i = 2; i < vertices.length; i++) indices.push(start, start + i - 1, start + i)
  }
  function geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
    g.setIndex(indices)
    return g
  }
  return { add, geometry }
}

// 屋架之间悬两道弧形灯线。电线、灯座与灯泡复用同一个低面数球体，只变换位置和尺寸。
function festoon(plan, halo) {
  const count = Math.round(plan.width * 1.36)
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial(), 2 * count * 3)
  const pose = new T.Object3D()
  const glows = panels()
  let n = 0
  function bead(x, y, z, w, h, turn, tint) {
    pose.position.set(x, y, z)
    pose.scale.set(w, h, h)
    pose.rotation.z = turn
    pose.updateMatrix()
    bulbs.setMatrixAt(n, pose.matrix)
    bulbs.setColorAt(n++, new T.Color(tint))
  }
  const z = -plan.depth * 0.19
  for (const sign of [-1, 1]) {
    let lastX = 0,
      lastY = plan.height + plan.ridge - 0.06
    for (let i = 1; i <= count; i++) {
      const t = i / count
      const x = (sign * plan.width * t) / 2
      // 室内净高最低仍大于两米半，三人称接近灯线时让它随顶棚隐去。
      const y = plan.height + plan.ridge * (1 - t) - 0.06 - (1.16 + plan.ridge * 0.48) * t * (1 - t)
      bead(
        (x + lastX) / 2,
        (y + lastY) / 2,
        z,
        Math.hypot(x - lastX, y - lastY) * 0.53,
        0.012,
        Math.atan2(y - lastY, x - lastX),
        0x543020
      )
      const drop = i % 4 === 2 ? 0.095 : 0.053
      bead(x, y - drop * 0.5, z, drop * 0.62, 0.023, Math.PI / 2, 0xb57c3c)
      const cy = y - drop - 0.031
      const size = i % 4 === 2 ? 0.064 : 0.042
      bead(x, cy, z, size, size, 0, i % 3 === 0 ? 0xffba53 : 0xffedb0)
      const r = size * 5
      glows.add(
        [x - r, cy - r, z, 0, 0],
        [x + r, cy - r, z, 1, 0],
        [x + r, cy + r, z, 1, 1],
        [x - r, cy + r, z, 0, 1]
      )
      lastX = x
      lastY = y
    }
  }
  bulbs.add(
    new T.Mesh(
      glows.geometry(),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0xffad40,
        opacity: 0.82,
        transparent: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
  )
  return bulbs
}

/**
 * 根据主厅和窗间的折点生成网格。侧墙、窗幔和灯具在镜头穿墙时同步淡出。
 * @param {Object} plan 楼栋户型。
 * @param {number} building 楼栋编号。
 * @param {Object} maps 房间各面使用的贴图。
 * @returns {{group:T.Group,walls:Object[],floor:T.Mesh}} 场景组、需要检查遮挡的墙面和用于射线选点的地板。
 */
export function structure(plan, building, maps) {
  const { width: w, height: h, depth: d, ridge } = plan
  const group = new T.Group(),
    walls = []
  const cuts = sections(plan)
  function panel(name, sheet, map) {
    const material = new T.MeshBasicMaterial({
      map,
      side: T.DoubleSide,
      transparent: !!name,
      forceSinglePass: true,
    })
    const mesh = new T.Mesh(sheet.geometry(), material)
    group.add(mesh)
    if (name) walls.push({ name, mesh, material, level: 1, decor: [] })
    return mesh
  }
  const ground = panels(),
    roof = panels()
  const full = w + 2 * Math.max(plan.left, plan.right)
  const point = (x, y, z) => [x, y, z, 0.5 + x / full, 0.5 - z / d]
  const lights = sconce()
  const trim = garland(building === 3 || building === 4 ? 4.9 : 2.6)
  const halo = haloMap()
  for (const side of [-1, 1]) {
    const edges = panels()
    const rim = (z) => side * spanAt(plan, side, z)
    const x = (side * w) / 2
    const edge = (z, y) => [rim(z), y, z, 0.5 - (side * z) / d, y / h]
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i]
      edges.add(edge(a, 0), edge(b, 0), edge(b, h), edge(a, h))
      ground.add(point(0, 0, a), point(rim(a), 0, a), point(rim(b), 0, b), point(0, 0, b))
      roof.add(point(0, h + ridge, a), point(x, h, a), point(x, h, b), point(0, h + ridge, b))
      if (rim(a) !== x || rim(b) !== x)
        roof.add(point(x, h, a), point(rim(a), h, a), point(rim(b), h, b), point(x, h, b))
    }
    const wall = panel(side < 0 ? 'left' : 'right', edges, maps.side)
    const garlandMesh = trim.clone()
    garlandMesh.position.set(rim(0) - side * 0.008, h - 0.22, 0)
    garlandMesh.rotation.y = (-side * Math.PI) / 2
    wall.add(garlandMesh)
    // 同一幅窗幔的灯珠光晕合为一次绘制，不逐盏增加光源。
    const glows = panels()
    for (const { x, y, z } of trim.userData.bulbs) {
      const r = 0.18,
        front = z + 0.026
      glows.add(
        [x - r, y - r, front, 0, 0],
        [x + r, y - r, front, 1, 0],
        [x + r, y + r, front, 1, 1],
        [x - r, y + r, front, 0, 1]
      )
    }
    const glow = new T.Mesh(
      glows.geometry(),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0xffaf45,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      })
    )
    garlandMesh.add(glow)
    walls.at(-1).decor.push(garlandMesh)

    const facade = panels()
    const end = (x, y) => [x, y, (side * d) / 2, 0.5 - (side * x) / w, y / (h + ridge)]
    facade.add(end(-w / 2, 0), end(w / 2, 0), end(w / 2, h), end(-w / 2, h))
    if (ridge) facade.add(end(-w / 2, h), end(w / 2, h), end(0, h + ridge))
    const name = side < 0 ? 'back' : 'front'
    const face = panel(name, facade, maps[name])
    for (const sign of [-1, 1]) {
      const lamp = lights.clone()
      lamp.position.set(sign * (side < 0 ? (w + 7.6) / 4 : w * 0.23), h - 0.93, side * (d / 2 - 0.006))
      lamp.rotation.y = side < 0 ? 0 : Math.PI
      face.add(lamp)
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color: 0xffa338,
          blending: T.AdditiveBlending,
          opacity: 0.5,
          depthWrite: false,
        })
      )
      glow.position.z = 0.22
      glow.scale.setScalar(1.15)
      lamp.add(glow)
      walls.at(-1).decor.push(lamp)
    }
  }
  const ceiling = panel('ceiling', roof, maps.ceiling)
  const garlands = festoon(plan, halo)
  ceiling.add(garlands)
  walls.at(-1).decor.push(garlands)
  const floor = panel(null, ground, maps.floor)
  return { group, walls, floor }
}
