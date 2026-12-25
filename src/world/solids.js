/** @file 把街区模型压成占用格，供跟随镜头判断哪里会穿进屋檐、树冠和路灯。 */

import { t as tr } from '../i18n.js'

// 平面范围比 districtBounds 四周各宽约 6 米，镜头退到角色身后时仍在格内。
const CELL = 0.25,
  LEFT = -62,
  TOP = -118,
  W = 496,
  H = 736
// 每个平面格用 32 个位记录离地 0 至 6.4 米的占用情况，镜头不会升到更高处。
const LAYERS = 32,
  RISE = 0.2,
  STEP = 0.19
// 站台南侧留给进站的列车。列车一直在动，不写入格子，镜头改为不越过这条线。
const RAILWAY = 60.1

// 雪道旁只有两条窄步道，十几米外的山坡镜头去不了，不必取样。
const reachable = (x, z) => z > TOP && z < 66 && Math.abs(x) < (z < -47 ? 18 : -LEFT)

/**
 * 构建时对静态模型取样。浏览器拿不到预计算数据时也可用相同算法离线重建。
 *
 * @param {import('three').Object3D[]} roots 住宅、钟楼、街道与树木的网格或组，会按各自的世界矩阵取样。
 * @param {function(number,number):number} heightAt 根据 x、z 查询地面高度，单位为米。
 * @returns {Uint32Array} 每个水平格的 32 层障碍位图。
 */
export function sampleSolids(roots, heightAt) {
  const layers = new Uint32Array(W * H),
    ground = new Float32Array(W * H).fill(NaN)
  const mark = (x, y, z) => {
    const a = Math.floor((x - LEFT) / CELL),
      b = Math.floor((z - TOP) / CELL)
    if (a < 0 || b < 0 || a >= W || b >= H) return
    const i = a + b * W
    // 只为碰到模型的格子计算地面高度，空地在查询时直接放行。
    if (Number.isNaN(ground[i])) ground[i] = heightAt(LEFT + (a + 0.5) * CELL, TOP + (b + 0.5) * CELL)
    const k = Math.floor((y - ground[i]) / RISE)
    if (k >= 0 && k < LAYERS) layers[i] |= 1 << k
  }
  for (const root of roots) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      // 光晕、投影等不写深度的贴片没有体积，镜头可以穿过。
      if (o.isMesh && o.material.depthWrite !== false) sample(o, mark, heightAt)
    })
  }
  return layers
}

/**
 * 将占用格映射回世界坐标。只在有障碍的格子查询中心高度，保持与取样时的单精度一致。
 * @param {Uint32Array} layers 当前小镇的分层占用位图。
 * @param {Function} heightAt 地面高度查询。
 * @returns {{free: Function}} 查询镜头坐标是否可用。
 * @throws {RangeError} 文件长度与当前网格定义不一致。
 */
export function solidsFor(layers, heightAt) {
  if (layers.length !== W * H)
    throw new RangeError(
      tr(
        '镜头避障数据尺寸不匹配',
        'Camera collision data has the wrong size',
        'Ungültige Größe der Kameradaten',
        'Taille incorrecte des données de collision de la caméra',
        'Dimensioni errate dei dati di collisione della telecamera'
      )
    )
  return {
    free(x, y, z) {
      if (z > RAILWAY || y < heightAt(x, z) + 0.3) return false
      const a = Math.floor((x - LEFT) / CELL),
        b = Math.floor((z - TOP) / CELL)
      if (a < 0 || b < 0 || a >= W || b >= H) return true
      const i = a + b * W
      if (!layers[i]) return true
      const base = Math.fround(heightAt(LEFT + (a + 0.5) * CELL, TOP + (b + 0.5) * CELL))
      const k = Math.floor((y - base) / RISE)
      return k < 0 || k >= LAYERS || !((layers[i] >>> k) & 1)
    },
  }
}

/**
 * 按需读取一个镇的压缩位图。弱网超时、旧浏览器或资源损坏时使用场景网格重建。
 * @param {string} url 含内容指纹的静态资源路径。
 * @param {Object} world 需要避障的小镇。
 * @param {AbortSignal} signal 切镇时由场景取消，过期请求不能再访问旧模型。
 * @returns {Promise<Object|null>} 当前镇的避障查询，已切镇时返回 null。
 */
export async function loadSolids(url, world, signal) {
  if (signal.aborted) return null
  const request = new AbortController()
  const cancel = () => request.abort()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 4000)
  try {
    const inflate = new DecompressionStream('gzip')
    const response = await fetch(url, { signal: request.signal })
    if (!response.ok)
      throw new Error(
        tr(
          '镜头避障数据读取失败',
          'Could not load camera collision data',
          'Kameradaten konnten nicht geladen werden',
          'Impossible de charger les données de collision de la caméra',
          'Impossibile caricare i dati di collisione della telecamera'
        )
      )
    const bytes = await new Response(response.body.pipeThrough(inflate)).arrayBuffer()
    return signal.aborted ? null : solidsFor(new Uint32Array(bytes), world.heightAt)
  } catch {
    if (signal.aborted) return null
    return solidsFor(sampleSolids(world.solids(), world.heightAt), world.heightAt)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

// 用列优先的 4×4 矩阵把 n 个顶点变换到 out。
function transform(m, source, n, out) {
  for (let i = 0; i < n * 3; i += 3) {
    const x = source[i],
      y = source[i + 1],
      z = source[i + 2]
    for (let k = 0; k < 3; k++) out[i + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]
  }
}

function sample(mesh, mark, heightAt) {
  const { geometry, matrixWorld } = mesh,
    source = geometry.attributes.position.array,
    vertices = source.length / 3,
    index = geometry.index?.array,
    count = index ? index.length : vertices
  const points = new Float32Array(source.length)
  for (let copy = 0; copy < (mesh.isInstancedMesh ? mesh.count : 1); copy++) {
    let m = matrixWorld
    if (mesh.isInstancedMesh) {
      m = matrixWorld.clone()
      m.fromArray(mesh.instanceMatrix.array, copy * 16).premultiply(matrixWorld)
      // 山坡远处的树只看树根位置就能排除，不必遍历枝叶。
      if (!reachable(m.elements[12], m.elements[14])) continue
    }
    transform(m.elements, source, vertices, points)
    for (let i = 0; i < count; i += 3) {
      const a = (index ? index[i] : i) * 3,
        b = (index ? index[i + 1] : i + 1) * 3,
        c = (index ? index[i + 2] : i + 2) * 3
      if (reachable(points[a], points[a + 2])) triangle(points, a, b, c, mark, heightAt)
    }
  }
}

// 从最短边的对角顶点逐行向外取点。细长的梁和灯串只需一两列，不会浪费取样。
function triangle(p, a, b, c, mark, heightAt) {
  const length = (i, j) => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2])
  let ab = length(a, b),
    bc = length(b, c),
    ca = length(c, a)
  while (bc > ab || bc > ca) {
    ;[a, b, c] = [b, c, a]
    ;[ab, bc, ca] = [bc, ca, ab]
  }
  // 灯串等细长条只有一列取样点，沿长度方向要更密，才不会漏掉它擦过的格角。
  const rows = Math.ceil(Math.max(ab, ca) / (bc < STEP ? 0.1 : STEP))
  // 贴地的铺装和高处的屋脊、树梢占了大半面积，却都在镜头的活动范围之外。
  if (rows > 4) {
    const above = (i) => p[i + 1] - heightAt(p[i], p[i + 2])
    const x = above(a),
      y = above(b),
      z = above(c)
    if (Math.max(x, y, z) < RISE || Math.min(x, y, z) > LAYERS * RISE + 0.5) return
  }
  // 下面的取样点都在三角形内部，枝梢和檐角这样的尖端单独补上。
  for (const i of [a, b, c]) mark(p[i], p[i + 1], p[i + 2])
  for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows,
      columns = Math.max(1, Math.ceil((u * bc) / STEP))
    for (let k = 0; k < columns; k++) {
      const v = (u * (k + 0.5)) / columns,
        s = u - v
      mark(
        p[a] + (p[b] - p[a]) * s + (p[c] - p[a]) * v,
        p[a + 1] + (p[b + 1] - p[a + 1]) * s + (p[c + 1] - p[a + 1]) * v,
        p[a + 2] + (p[b + 2] - p[a + 2]) * s + (p[c + 2] - p[a + 2]) * v
      )
    }
  }
}
