/** @file 河灯与冰壶共用的实例绘制批次、局内贴图和几何资源管理。 */

import * as T from 'three'

/**
 * 为一局创建共享几何体和材质。按形状合并相同材质的不同颜色，动态物件复用已分配的实例缓存。
 * @param {import('three').Scene} scene 当前局的独立场景。
 * @returns {object} 贴图、批次和场景资源回收方法。
 */
export function winterKit(scene) {
  const resources = new Set()
  function use(asset) {
    resources.add(asset)
    return asset
  }
  function paint(w, h, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d'), w, h)
    const map = use(new T.CanvasTexture(canvas))
    map.colorSpace = T.SRGBColorSpace
    return map
  }
  const soft = paint(64, 64, (c) => {
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [v, a] of [
      [0, 1],
      [0.17, 0.78],
      [0.43, 0.32],
      [1, 0],
    ])
      gradient.addColorStop(v, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = gradient
    c.fillRect(0, 0, 64, 64)
  })
  const box = use(new T.BoxGeometry())
  const plain = use(new T.MeshLambertMaterial())
  const light = use(new T.MeshBasicMaterial())
  const sheet = use(new T.PlaneGeometry())
  const flat = use(new T.PlaneGeometry().rotateX(-Math.PI / 2))
  const bloom = use(
    new T.MeshBasicMaterial({ map: soft, transparent: true, blending: T.AdditiveBlending, depthWrite: false })
  )
  const shade = use(
    new T.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.69, depthWrite: false })
  )
  const pebble = use(new T.DodecahedronGeometry(1))
  const shapes = {
    box: [box, plain],
    light: [box, light],
    rock: [pebble, plain],
    ball: [use(new T.SphereGeometry(1, 10, 7)), plain],
    gem: [use(new T.OctahedronGeometry(1)), light],
    // 覆雪树冠从上方看不到底盖，省去封底的三角形。
    pine: [use(new T.ConeGeometry(1, 1, 9, 1, true)), plain],
    glow: [sheet, bloom],
    pool: [flat, bloom],
    shade: [flat, shade],
  }
  const dummy = new T.Object3D()
  const color = new T.Color()
  // 批内每种形状只绘制一次。动态批次仅在可见物件数首次超过容量时扩容。
  function batch(parent = scene, dynamic = false) {
    const group = new T.Group()
    parent.add(group)
    const buckets = new Map()
    const faded = new Map()
    function put(shape, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      let b = buckets.get(shape)
      if (!b) {
        b = { list: [], size: 0 }
        buckets.set(shape, b)
      }
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.rotation.set(rx, ry, rz, 'YXZ')
      dummy.updateMatrix()
      let entry = b.list[b.size++]
      if (!entry) {
        entry = { matrix: new T.Matrix4() }
        b.list.push(entry)
      }
      entry.matrix.copy(dummy.matrix)
      entry.tint = tint
    }
    function finish() {
      for (const [shape, b] of buckets) {
        if (!b.mesh || b.size > b.mesh.instanceMatrix.count) {
          const [geo, m] = shapes[shape]
          if (b.mesh) {
            group.remove(b.mesh)
            b.mesh.dispose()
          }
          const size = dynamic ? 2 ** Math.ceil(Math.log2(Math.max(8, b.size))) : b.size
          const mesh = new T.InstancedMesh(geo, m, size)
          if (dynamic) {
            mesh.frustumCulled = false
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          }
          if (m === bloom) mesh.renderOrder = 4
          group.add(mesh)
          b.mesh = mesh
        }
        const mesh = b.mesh
        mesh.count = b.size
        mesh.visible = b.size > 0
        for (let i = 0; i < b.size; i++) {
          const entry = b.list[i]
          mesh.setMatrixAt(i, entry.matrix)
          mesh.setColorAt(i, color.setHex(entry.tint))
        }
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        b.size = 0
      }
      if (!dynamic) buckets.clear()
      return group
    }
    // 桥上部隐去时不改变同种材质的桥墩和小镇。每座桥的透明材质只创建一次。
    function fade(opacity) {
      group.visible = opacity > 0.02
      if (!group.visible || (opacity >= 1 && !faded.size)) return
      for (const mesh of group.children) {
        if (!faded.has(mesh)) {
          const m = use(mesh.material.clone())
          m.transparent = true
          m.depthWrite = false
          faded.set(mesh, { original: mesh.material, ghost: m })
        }
        const { original, ghost } = faded.get(mesh)
        mesh.material = opacity >= 1 ? original : ghost
        ghost.opacity = opacity * original.opacity
      }
    }
    return { put, finish, fade }
  }
  function dispose() {
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
    for (const resource of resources) resource.dispose()
    scene.clear()
  }
  return { batch, use, paint, dispose }
}
