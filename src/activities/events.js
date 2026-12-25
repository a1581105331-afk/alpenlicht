/** @file 手捧热可可与放河灯的本地动画。 */

import * as T from 'three'

/**
 * 在本镇场景中创建一组可重复使用的道具，与场景一起释放。
 * @param {import("three").Scene} scene 道具所属的场景。
 * @param {number} town 小镇编号 0 至 2。
 * @param {Function} canvasMap 由画布绘制函数生成材质贴图。
 * @returns {{start?:Function,tick?:Function,stop?:Function,held?:Function}} 启停及逐帧回调，held 查询是否端着热可可。
 * 松岭镇的滑冰由漫游模块处理，返回空对象。
 */
export function festival(scene, town, canvasMap) {
  if (town === 2) return {}
  const root = new T.Group()
  const amber = new T.MeshBasicMaterial({ color: 0xffdb81 })
  const porcelain = new T.MeshBasicMaterial({ color: 0xfff2cd })
  const berry = new T.MeshLambertMaterial({ color: 0xd52621 })
  const haze = canvasMap(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
    g.addColorStop(0, '#fff4e0')
    g.addColorStop(0.42, '#fffbef55')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  function add(g, geometry, material, x, y, z) {
    const o = new T.Mesh(geometry, material)
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  function fog(g, color, w, h, opacity) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    )
    o.scale.set(w, h, 1)
    g.add(o)
    return o
  }
  const steam = [],
    lanterns = []
  if (town === 0) {
    add(root, new T.CylinderGeometry(0.071, 0.055, 0.114, 32), berry, 0, 0, 0)
    add(
      root,
      new T.CylinderGeometry(0.069, 0.066, 0.006, 32),
      new T.MeshBasicMaterial({ color: 0x582c21 }),
      0,
      0.056,
      0
    )
    add(root, new T.TorusGeometry(0.04, 0.009, 8, 32), berry, 0.07, 0, 0)
    for (const y of [-0.039, 0.037, 0.057])
      add(root, new T.TorusGeometry(0.063 + 0.139 * y, 0.0024, 6, 40), porcelain, 0, y, 0).rotation.x =
        Math.PI / 2
    for (let i = 0; i < 4; i++) {
      const o = add(
        root,
        new T.BoxGeometry(0.021, 0.015, 0.019),
        porcelain,
        0.029 * Math.cos(i * 1.7),
        0.061,
        0.025 * Math.sin(i * 1.7)
      )
      o.rotation.set(i * 0.14, i * 0.9, 0)
    }
    const icon = canvasMap(128, 128, (c) => {
      c.fillStyle = '#fff7ec'
      c.translate(64, 64)
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3)
        c.fillRect(-3, -55, 6, 55)
        for (const s of [-1, 1]) {
          c.save()
          c.translate(0, -27)
          c.rotate(0.78 * s)
          c.fillRect(-2.5, -25, 5, 25)
          c.restore()
        }
      }
    })
    add(
      root,
      new T.PlaneGeometry(0.067, 0.067),
      new T.MeshBasicMaterial({ map: icon, transparent: true }),
      0,
      0,
      0.067
    )
    for (let i = 0; i < 7; i++) steam.push(fog(root, 0xffeacb, 0.042, 0.048, 0.27))
  } else {
    const candle = new T.MeshBasicMaterial({ color: 0xff7b35 })
    const core = new T.MeshBasicMaterial({ color: 0xfff4b7 })
    const reflection = new T.MeshBasicMaterial({
      color: 0xff9942,
      map: haze,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.8,
      depthWrite: false,
    })
    for (let i = 0; i < 6; i++) {
      const g = new T.Group()
      add(g, new T.CylinderGeometry(0.32, 0.19, 0.105, 8), berry, 0, 0.06, 0)
      add(g, new T.CylinderGeometry(0.185, 0.17, 0.33, 8), i % 2 ? amber : candle, 0, 0.26, 0)
      for (const y of [0.123, 0.43]) add(g, new T.CylinderGeometry(0.203, 0.203, 0.023, 8), berry, 0, y, 0)
      add(g, new T.OctahedronGeometry(0.093), core, 0, 0.485, 0).scale.y = 1.6
      const glow = fog(g, 0xff932c, 2.05, 1.96, 0.86)
      glow.position.y = 0.34
      const shine = add(g, new T.PlaneGeometry(2.6, 0.84), reflection, -0.52, 0.021, 0)
      shine.rotation.x = -Math.PI / 2
      root.add(g)
      lanterns.push(g)
    }
  }
  root.visible = false
  // 动态光晕不参与静态灯光批处理，以便逐帧修改亮度。
  const host = new T.Object3D()
  host.add(root)
  scene.add(host)
  let elapsed = 0
  function start() {
    elapsed = 0
    root.visible = true
  }
  // figure 是画面里的自己，第一人称时为空，杯子跟随镜头。
  function tick(dt, cam, figure) {
    if (!root.visible) return
    elapsed += dt
    if (!town) {
      if (elapsed > 15) {
        root.visible = false
        return
      }
      if (figure?.mug) {
        root.position.copy(figure.mugHand)
        root.position.y += 0.15
        root.rotation.set(0, figure.yaw + Math.PI, 0)
        root.scale.setScalar(1.45)
      } else {
        const down = Math.max(0, 1 - elapsed * 1.65, elapsed - 14)
        root.position.set(
          Math.min(0.238, cam.aspect * 0.185),
          -0.189 - 0.22 * down + 0.002 * Math.sin(4 * elapsed),
          -0.515
        )
        root.position.applyQuaternion(cam.quaternion).add(cam.position)
        root.quaternion.copy(cam.quaternion)
        root.rotateX(0.27)
        root.rotateY(-0.18)
        root.scale.setScalar(1)
      }
      steam.forEach((s, i) => {
        const p = (elapsed * 0.67 + i * 0.153) % 1
        s.material.opacity = 0.23 * (1 - p)
        s.position.set(Math.sin(elapsed * 2 + i) * 0.021, 0.08 + p * 0.148, 0)
      })
    } else {
      if (elapsed > 19) {
        root.visible = false
        return
      }
      lanterns.forEach((g, i) => {
        const age = elapsed - i * 1.24
        g.visible = age >= 0 && age < 12
        g.position.set(
          3.28 + age * 0.76,
          0.059 + 0.008 * Math.sin(i + elapsed * 3),
          9.94 + Math.sin(i * 1.82 + age * 0.17) * 1.38
        )
        g.rotation.y = 0.22 * age + i
        g.scale.setScalar(Math.max(0.001, Math.min(1, age * 3, (12 - age) * 3)))
      })
    }
  }
  return {
    start,
    tick,
    held: () => !town && root.visible,
    stop: () => {
      root.visible = false
    },
  }
}
