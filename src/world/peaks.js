/** @file 随相机移动的雪山全景与固定在世界坐标中的多层林脊。 */

/**
 * 布置固定林脊和相机跟随的全景层，利用两者之间的视差表现远近。
 *
 * @param {typeof import('three')} T Three.js 模块。
 * @param {import('three').Scene} scene 当前小镇的场景。
 * @param {number} town 小镇索引，0 至 2。
 * @param {HTMLImageElement|HTMLCanvasElement} [source] 已加载的全景图，缺省时按镇号异步加载。
 * @returns {import('three').Group} 每帧移动到相机处的远景组。卸载时调用 detach 取消图片回调。
 */
export function addPeaks(T, scene, town, source) {
  const pi = Math.PI,
    tau = pi * 2
  const horizon = new T.Group()
  horizon.name = 'Winter skyline'
  scene.add(horizon)
  // 全景跟随相机，其网格半径只为避免裁切。用谷口的实际景深匹配山脚与林带，
  // 留出山巅和天空；异步加载期间即便玩家进入雪场，也保持原镇的光色。
  const air = scene.fog?.clone()
  let image
  function mount(im) {
    const canvas = document.createElement('canvas')
    const w = (canvas.width = Math.min(im.width, 2304))
    const h = (canvas.height = Math.round((w * im.height) / im.width))
    const c = canvas.getContext('2d')
    c.drawImage(im, 0, 0, w, h)
    const [arc, height, offset, yaw] = [
      [2.31, 0.775, 0.752, -0.125],
      [1.95, 0.646, 0.615, 0.14],
      [2.15, 0.72, 0.705, 0.045],
    ][town]
    if (air?.isFogExp2) {
      const valley = 1 - Math.exp(-((air.density * 230) ** 2))
      const mist = c.createLinearGradient(0, (offset - 0.28 / height) * h, 0, offset * h)
      const tint = air.color.getHexString()
      for (const [u, factor] of [
        [0, 0],
        [0.58, 0.35],
        [1, 1],
      ]) {
        const alpha = Math.round(255 * valley * factor)
          .toString(16)
          .padStart(2, '0')
        mist.addColorStop(u, '#' + tint + alpha)
      }
      c.fillStyle = mist
      c.fillRect(0, 0, w, h)
    }
    // 用透明渐变把全景接缝藏在两侧山脊上方的天空中。
    c.globalCompositeOperation = 'destination-in'
    const fade = (a, b, stops) => {
      const g = c.createLinearGradient(0, 0, a, b)
      for (const [u, f] of stops) g.addColorStop(u, 'rgba(0,0,0,' + f + ')')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
    fade(0, h, [
      [0, 0],
      [0.14, 1],
      [0.96, 1],
      [1, 0],
    ])
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    // 长焦取景能看到原先藏在山脚下的图片边界。保留中间 112 段的取景比例，
    // 两侧各延续一小段向下弯的山脊，再在前景林带后淡出，避免峭壁在半空消失。
    map.wrapS = T.MirroredRepeatWrapping
    const geo = new T.PlaneGeometry(1, 1, 152, 32)
    const { position, uv } = geo.attributes
    const tint = new Float32Array(position.count * 4).fill(1)
    for (let i = 0; i < position.count; i++) {
      const u = (uv.getX(i) * 152 - 20) / 112
      uv.setX(i, u)
      const tail = (Math.max(0, Math.abs(u - 0.5) - 0.5) * 112) / 20
      const lon = (u - 0.5) * arc + yaw,
        lat = (uv.getY(i) - 1 + offset) * height - 0.55 * tail * tail
      // 索道从侧方回看远山时，山顶上空的天空留出更宽的过渡区。
      const sky = T.MathUtils.smoothstep(lat, 0.21, 0.47)
      const margin = T.MathUtils.smoothstep(Math.min(u, 1 - u), -0.145, 0.14)
      tint[4 * i + 3] = Math.min(1, Math.max(0, (1 - tail) * 1.6)) * (1 - sky * (1 - margin))
      const r = 452 * Math.cos(lat)
      position.setXYZ(i, Math.sin(lon) * r, Math.sin(lat) * 452, -Math.cos(lon) * r)
    }
    geo.setAttribute('color', new T.BufferAttribute(tint, 4))
    const m = new T.MeshBasicMaterial({
      vertexColors: true,
      map,
      side: T.FrontSide,
      fog: false,
      transparent: true,
      depthWrite: false,
    })
    const mesh = new T.Mesh(geo, m)
    mesh.renderOrder = -1000
    horizon.add(mesh)
  }
  if (source) mount(source)
  else if (typeof PANORAMAS !== 'undefined' && typeof Image !== 'undefined') {
    image = new Image()
    image.onload = () => mount(image)
    image.src = PANORAMAS[town]
  }
  horizon.detach = () => {
    if (image) image.onload = null
  }
  // 按镇号切出不同谷口，两层林脊遮住全景与天空的交界。
  let seed = 2601 + town
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const clamp = (x) => Math.max(0, Math.min(1, x))
  const smooth = (x) => {
    const p = clamp(x)
    return p * p * (3 - 2 * p)
  }
  const ridgeShadow = [0x142943, 0x392f48, 0x0e213b][town]
  const ridgeSnow = [0x7e9fcf, 0xd4a29f, 0x52799c][town]
  for (let layer = 0; layer < 2; layer++) {
    const pos = [],
      rgb = [],
      idx = [],
      sections = 300
    const shadow = new T.Color(ridgeShadow),
      snow = new T.Color(ridgeSnow),
      color = new T.Color()
    const haze = layer ? 0.04 : 0.156
    function point(x, y, z, value) {
      const k = pos.length / 3
      color.copy(shadow).lerp(snow, clamp(haze + value))
      pos.push(x, y, z)
      rgb.push(color.r, color.g, color.b)
      return k
    }
    // 噪声按圆周周期采样，避免回头时出现接缝。
    const field = Array.from({ length: 512 }, () => rand() - 0.5)
    function noise(u, cells, offset) {
      const p = u * cells,
        i = Math.floor(p),
        f = smooth(p - i)
      const sample = (k) => field[(offset + (((k % cells) + cells) % cells)) % field.length]
      return sample(i) * (1 - f) + sample(i + 1) * f
    }
    const rows = [0, 0.19, 0.51, 1]
    function slope(u, t) {
      const a = (u - 0.5) * tau
      const r = (layer ? 149 : 210) + 13 * Math.sin(3 * a + town + layer) + 9 * Math.sin(7 * a - town)
      const flank = smooth((Math.abs(a) - 0.56) / 0.53)
      const d = layer ? 0.023 : 0.058
      const crest =
        d +
        flank *
          ((layer ? 0.185 : 0.235) +
            0.068 * Math.sin(4 * a + town + 1.2 * layer) +
            0.038 * Math.cos(9 * a + layer)) +
        0.022 * Math.sin(6 * a + layer + 0.9 * town) +
        0.009 * Math.sin(13 * a) +
        0.005 * Math.cos(22 * a + layer) +
        0.019 * noise(u, 31, 124) +
        0.008 * noise(u, 73, 96) +
        0.004 * noise(u, 108, 44)
      const v = u + 0.019 * t * noise(u, 10, 167)
      const folds = 0.62 * noise(v, 27, 25) + 0.27 * noise(v, 64, 182) + 0.11 * noise(v, 123, 317)
      const height = Math.max(1, r * crest)
      const radius = r - t * (29 + height * 0.36 + folds * 13)
      const y = height - (height + 12) * Math.pow(t, 1.32) + folds * t * (1 - t) * 17
      const light = 0.072 + 0.071 * noise(v, 13, 68) + 0.12 * folds + 0.024 * Math.cos(a * 4 + layer)
      return [Math.sin(a) * radius, y, -Math.cos(a) * radius, light * (1 - 0.6 * t)]
    }
    // 在山坡的实际三角面上插值树根位置，陡坡也不会悬空。
    for (let i = 0; i < sections; i++) {
      for (let j = 0; j < rows.length; j++) {
        const k = point(...slope(i / sections, rows[j]))
        if (!j) continue
        const prev = i ? k - rows.length : k + (sections - 1) * rows.length
        idx.push(prev - 1, k - 1, prev, k - 1, k, prev)
      }
    }
    function ground(u, t) {
      const a = (u - Math.floor(u)) * sections,
        i = Math.floor(a),
        j = t < rows[1] ? 0 : 1
      const dx = a - i,
        dz = (t - rows[j]) / (rows[j + 1] - rows[j])
      const k = i * rows.length + j,
        n = ((i + 1) % sections) * rows.length + j
      const mix = (axis) => {
        const val = (i) => pos[i * 3 + axis]
        return dx + dz <= 1
          ? val(k) * (1 - dx - dz) + val(n) * dx + val(k + 1) * dz
          : val(n + 1) * (dx + dz - 1) + val(n) * (1 - dz) + val(k + 1) * (1 - dx)
      }
      return [mix(0), mix(1), mix(2)]
    }
    // 树冠分三层并分别旋转，只有朝上的面覆雪。
    function fir(u, t, h) {
      const [x, y, z] = ground(u, t),
        yaw = rand() * tau,
        r = h * (0.229 + 0.119 * rand())
      const needle = 0.016 + rand() * 0.036 + 0.025 * noise(u, 55, 298)
      const frost = (layer ? 0.222 : 0.152) * (0.31 + rand() * 0.83)
      const dx = h * (rand() - 0.5) * 0.077,
        dz = h * (rand() - 0.5) * 0.077
      for (let band = 0; band < 3; band++) {
        const w = r * (1 - 0.265 * band),
          p = 0.275 * band
        const apex = point(
          x + dx * (0.4 + p),
          y + h * (0.335 + p),
          z + dz * (0.4 + p),
          needle + frost * (0.6 + 0.34 * band)
        )
        for (let k = 0; k < 5; k++) {
          const a = yaw + ((k + rand() * 0.19) * tau) / 5 + band * 0.58
          const len = w * (0.82 + 0.3 * rand())
          const light = needle + frost * (0.012 + 0.37 * Math.max(0, -Math.cos(a)) + 0.06 * band)
          point(
            x + Math.cos(a) * len + dx * p,
            y + h * (p - 0.177 + rand() * 0.092),
            z + Math.sin(a) * len + dz * p,
            light
          )
          idx.push(apex, apex + 1 + k, apex + 1 + ((k + 1) % 5))
        }
      }
    }
    // 固定树木数量以限制手机绘制开销，林间保留雪沟。
    const count = layer ? 646 : 752
    for (let i = 0; i < count; ) {
      const grove = Math.min(4 + Math.floor(rand() * 11), count - i)
      const center = (i + grove * 0.5) / count
      const width = (grove / count) * (0.52 + rand() * 0.67)
      const depth = rand() < 0.65 ? 0.01 + rand() * 0.071 : 0.1 + rand() * 0.34
      const size = (layer ? 4.96 : 5.5) * (1 + 0.49 * noise(center, 37, 144))
      for (let j = 0; j < grove; j++) {
        const u = center + width * ((j + rand()) / grove - 0.5)
        const t = Math.min(0.5, Math.max(0, depth + (rand() - 0.48) * 0.135))
        fir(u, t, size * (0.56 + rand() * 0.83))
      }
      i += grove
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.setIndex(idx)
    const m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
    const mesh = new T.Mesh(geo, m)
    mesh.name = 'Forested foothills ' + layer
    scene.add(mesh)
  }
  return horizon
}
