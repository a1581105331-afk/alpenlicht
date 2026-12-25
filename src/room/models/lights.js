/** @file 小屋里的局部照明。火焰、灯罩和灯珠分别随摆件亮灭，最近两件照亮周围的角色和家具。 */
import * as T from 'three'

// 光晕中心及直径均按模型局部坐标给出。火焰沿灯芯或木柴所在的高度伸缩。
const origin = { x: 0, z: 0 }
const fixtures = {
  fire: { y: 0.314, z: 0.134, size: 0.83, color: 0xff801e, wick: 0.188, power: 0.86, pool: 1.55 },
  lantern: { y: 0.433, z: 0, size: 0.84, color: 0xffab3f, wick: 0.355, power: 0.54, pool: 1.41 },
  lamp: { y: 0.72, z: 0, size: 1.49, color: 0xffc86a, power: 1.3, pool: 1.8 },
  tree: { y: 0.895, z: 0, size: 0.52, color: 0xffc74f, power: 1, pool: 1.52 },
}

/**
 * 仅依赖原始像素的渐隐贴图，同组灯具共享，不依赖图片和画布。
 * @returns {T.DataTexture} 透明边缘的白色光晕。
 */
export function haloMap() {
  const size = 32,
    bytes = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      bytes[(y * size + x) * 4 + 3] = 255 * Math.max(0, 1 - r * r) ** 3
    }
  }
  const map = new T.DataTexture(bytes, size, size)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// 同款同色只拆分一次，两个网格继续共用原始坐标。同一件物品的开关只改变自己的子节点。
function split(source, flame) {
  const body = new T.BufferGeometry(),
    glow = new T.BufferGeometry(),
    { position, normal, color } = source.attributes,
    dim = flame ? color : color.clone()
  body.setAttribute('position', position)
  body.setAttribute('normal', normal)
  body.setAttribute('color', dim)
  body.boundingBox = source.boundingBox
  glow.setAttribute('position', position)
  glow.setAttribute('color', color)
  const bright = [],
    solid = [],
    indices = source.index.array
  let cursor = 0
  for (const { start, end, first, last } of source.userData.lights) {
    for (let i = start; i < end; i++) bright.push(indices[i])
    if (flame) {
      // 熄灭后留下灯芯和木柴。火焰从实体里完全移除，不留下黑色的火苗。
      for (; cursor < start; cursor++) solid.push(indices[cursor])
      cursor = end
    } else {
      // 熄灯后仍能看清灯罩和树上的彩球，也仍能点选。
      for (let i = first; i < last; i++) dim.array[i] *= 0.22
    }
  }
  if (flame) {
    for (; cursor < indices.length; cursor++) solid.push(indices[cursor])
    body.setIndex(solid)
  } else body.setIndex(source.index)
  glow.setIndex(bright)
  return { body, glow }
}

// 固定光源数量，切换时只重用位置和亮度，不改变着色器的光源配置，也不额外生成阴影贴图。
function illuminate(point, fixture) {
  if (!fixture) {
    point.intensity = 0
    return
  }
  const { mesh, config, strength } = fixture
  const unit = T.MathUtils.clamp(Math.abs(mesh.scale.y), 0.4, 1.8)
  // 壁炉向炉膛外照射，树灯在树冠中段照亮身旁的摆件。
  point.position
    .set(0, mesh.name === 'tree' ? 0.57 : config.y, mesh.name === 'fire' ? 0.31 : 0)
    .multiply(mesh.scale)
    .applyQuaternion(mesh.quaternion)
    .add(mesh.position)
  point.color.set(mesh.name === 'fire' ? 0xff9a4f : 0xffc782)
  point.distance = 1.4 + unit
  point.intensity = config.power * unit * strength
}

/**
 * 为已摆放好的灯具和壁炉创建独立开关。离开小屋后不保留开关状态，资源随场景释放。
 * @param {T.Group} group buildCards 返回的物件组。
 * @returns {{toggle: function(T.Mesh): boolean, lit: function(T.Mesh): boolean, update: function(number, {x: number, z: number}=): void}}
 *   toggle 返回切换后是否亮起，lit 查询当前状态，update 接收累计秒数与人物位置，默认以屋心为准。
 */
export function roomLights(group) {
  const cache = new Map(),
    lights = new Map()
  let map, disk
  for (const mesh of group.children) {
    const config = fixtures[mesh.name],
      source = mesh.geometry
    if (!config || !source?.userData.lights) continue
    const flame = !!config.wick
    if (!cache.has(source)) cache.set(source, split(source, flame))
    const { body, glow } = cache.get(source)
    mesh.geometry = body
    const core = new T.Mesh(
      glow,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        polygonOffset: !flame,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: (map ??= haloMap()),
        color: config.color,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
    halo.position.set(0, config.y, config.z)
    halo.scale.setScalar(config.size)
    halo.renderOrder = 1
    // 地面使用无光照材质。用和光晕共用的渐隐贴图补出被照亮的区域，壁炉光斑向炉前延伸。
    const pool = new T.Mesh(
      (disk ??= new T.PlaneGeometry().rotateX(-Math.PI / 2)),
      new T.MeshBasicMaterial({
        map,
        color: 0xffa841,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
    const fire = mesh.name === 'fire'
    pool.position.z = fire ? 0.47 : 0
    pool.scale.set(config.pool, 1, config.pool * (fire ? 0.77 : 1))
    pool.renderOrder = 0.5
    // 点在光斑上应当走向那处地面。
    pool.raycast = () => {}
    mesh.add(core, halo, pool)
    lights.set(mesh, { mesh, core, halo, pool, config, phase: lights.size * 2.4 })
  }
  const points = []
  for (let i = 0; i < Math.min(2, lights.size); i++) {
    const point = new T.PointLight(0xffc782, 0, 2, 1.5)
    group.add(point)
    points.push(point)
  }
  let elapsed = 0,
    observer = origin

  function update(time, person = origin) {
    elapsed = time
    observer = person
    let first, second
    for (const fixture of lights.values()) {
      const { mesh, core, halo, pool, config, phase } = fixture
      if (!core.visible || !mesh.visible || !mesh.material.visible) continue
      const opacity = mesh.material.opacity
      let level = 1
      if (config.wick) {
        level += 0.084 * Math.sin(8 * time + phase) + 0.053 * Math.sin(15 * time + phase)
        core.scale.y = level
        core.position.y = config.wick * (1 - level)
      } else if (mesh.name === 'tree') level += 0.12 * Math.sin(2.5 * time + phase)
      core.material.color.setScalar(level * 1.84)
      core.material.opacity = opacity
      core.material.depthWrite = opacity > 0.95
      halo.material.opacity = 0.68 * level * opacity * opacity
      // 高于地毯，提灯即使放在桌上也只在地面留光斑。
      pool.position.y = (0.04 - mesh.position.y) / mesh.scale.y
      fixture.strength = level * opacity
      pool.material.opacity = fixture.strength * (mesh.name === 'fire' ? 0.43 : 0.32)
      if (!opacity) continue
      const dx = mesh.position.x - person.x,
        dz = mesh.position.z - person.z
      fixture.distance = dx * dx + dz * dz
      if (!first || fixture.distance < first.distance) {
        second = first
        first = fixture
      } else if (!second || fixture.distance < second.distance) second = fixture
    }
    if (points[0]) illuminate(points[0], first)
    if (points[1]) illuminate(points[1], second)
  }
  function toggle(mesh) {
    const light = lights.get(mesh)
    if (!light) return false
    const enabled = !light.core.visible
    light.core.visible = light.halo.visible = light.pool.visible = enabled
    update(elapsed, observer)
    return enabled
  }
  update(0)
  return { toggle, update, lit: (mesh) => lights.get(mesh)?.core.visible ?? false }
}
