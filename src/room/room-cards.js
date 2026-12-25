/** @file 搭建立体摆设。仅对照片、留言、贴纸和地毯等平面内容使用贴图。 */
import { tr } from './room-copy.js'

import * as T from 'three'
import { modelGeometry } from './models/kit.js'
import { placeModel } from './models/place.js'
import { arrange, standing, outline, hidesPerson, THICK } from './room-space.js'

const SAMPLE = 112

function decode(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(tr('插画无法读取。')))
    img.src = src
  })
}

// 插画原本嵌在页面里，单独作为图片读取时要补上命名空间和像素尺寸，并去掉 XML 不允许的字符。
function standalone(svg, w, h) {
  const text = svg
    .replace(
      /^<svg (?:xmlns="[^"]*" )?(?:width="[^"]*" height="[^"]*" )?/,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `
    )
    .replace(/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|\p{Surrogate}/gu, '')
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text)
}

/**
 * 把一张插画画到画布上。照片单独画在插画下层，因为部分浏览器不显示嵌在 SVG 图片里的照片。
 * @param {string} [art] SVG 插画，省略时只画照片。
 * @param {number} w 画布宽度，单位为像素。
 * @param {number} h 画布高度，单位为像素。
 * @param {{src:string,box:number[],cover:boolean}} [shot] 照片地址、占画面的比例 [x, y, 宽, 高]，以及是否裁剪铺满。
 * @returns {Promise<HTMLCanvasElement>} 画好的画布。
 * @throws {Error} 插画或照片无法解码。
 */
export async function paint(art, w, h, shot) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const [drawing, photo] = await Promise.all([
    art && decode(standalone(art, canvas.width, canvas.height)),
    shot && decode(shot.src),
  ])
  const c = canvas.getContext('2d')
  if (photo) {
    const [x, y, bw, bh] = shot.box.map((n, i) => n * (i % 2 ? canvas.height : canvas.width)),
      iw = photo.naturalWidth || photo.width,
      ih = photo.naturalHeight || photo.height
    const k = shot.cover ? Math.max(bw / iw, bh / ih) : Math.min(bw / iw, bh / ih)
    c.save()
    c.beginPath()
    c.rect(x, y, bw, bh)
    c.clip()
    c.imageSmoothingQuality = 'high'
    c.drawImage(photo, x + (bw - iw * k) / 2, y + (bh - ih * k) / 2, iw * k, ih * k)
    c.restore()
  }
  if (drawing) c.drawImage(drawing, 0, 0, canvas.width, canvas.height)
  return canvas
}

/**
 * 用画布建立颜色正确的贴图。
 * @param {HTMLCanvasElement} canvas 画好的画布。
 * @returns {import('three').CanvasTexture} 斜看时也保持清晰的贴图。
 */
export function textureOf(canvas) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// 缩小一份用来判断轮廓、着地点和点按位置，不必逐像素检查大图。
function sample(canvas) {
  const w = SAMPLE,
    h = Math.max(8, Math.round((SAMPLE * canvas.height) / canvas.width))
  const small = document.createElement('canvas')
  small.width = w
  small.height = h
  const c = small.getContext('2d', { willReadFrequently: true })
  c.drawImage(canvas, 0, 0, w, h)
  const { data } = c.getImageData(0, 0, w, h)
  const alpha = new Uint8Array(w * h)
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]
  return { alpha, data, w, h }
}

// 正反两面各一块，分别朝外。反面看到的是左右相反的同一幅画，与真实的木板立牌相同。
function faces({ width, height }, thick) {
  const x = width / 2,
    y = height / 2,
    z = thick / 2
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-x, -y, z, x, -y, z, x, y, z, -x, y, z, x, -y, -z, -x, -y, -z, -x, y, -z, x, y, -z],
      3
    )
  )
  g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1], 2))
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
  return g
}

// 沿轮廓立起一圈侧边，颜色取边缘内侧的画面颜色再压暗，看起来是同一块板。
function rim(mask, { width, height }, thick) {
  const position = [],
    color = [],
    ink = new T.Color()
  const { alpha, data, w, h } = mask
  for (const [x1, y1, x2, y2] of outline(mask)) {
    const dx = (x2 - x1) * w,
      dy = (y2 - y1) * h,
      len = Math.hypot(dx, dy) || 1
    // 线段两侧各试一点，不透明的那一侧就是板子内部。
    const [inner, other] = [1.5, -1.5].map((s) => {
      const i = Math.floor(((x1 + x2) / 2) * w - (dy / len) * s),
        j = Math.floor(((y1 + y2) / 2) * h + (dx / len) * s)
      return Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))
    })
    const best = (alpha[inner] >= alpha[other] ? inner : other) * 4
    ink.setRGB(data[best] / 255, data[best + 1] / 255, data[best + 2] / 255, T.SRGBColorSpace)
    ink.multiplyScalar(0.55)
    const [ax, ay, bx, by] = [
      (x1 - 0.5) * width,
      (0.5 - y1) * height,
      (x2 - 0.5) * width,
      (0.5 - y2) * height,
    ]
    const z = thick / 2
    position.push(ax, ay, z, bx, by, z, bx, by, -z, ax, ay, z, bx, by, -z, ax, ay, -z)
    for (let k = 0; k < 6; k++) color.push(ink.r, ink.g, ink.b)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return g
}

function shadeGeometry() {
  const disk = new T.CircleGeometry(1, 24),
    color = [0.13, 0.05, 0.07, 0.42]
  for (let i = 1; i < disk.attributes.position.count; i++) color.push(0.13, 0.05, 0.07, 0)
  disk.setAttribute('color', new T.Float32BufferAttribute(color, 4))
  return disk.rotateX(-Math.PI / 2)
}

/**
 * 创建摆件、墙饰和地毯。某件插画读取失败时跳过它，其余照常显示。
 * @param {Object[]} pieces 摆件列表，除存档字段外还有 art（SVG 插画）、shot（照片）和 hung（是否挂在墙上）。
 * @param {Object} [plan] 楼栋户型。
 * @returns {Promise<Object>} group 为全部摆设，spots 为位置，fade 逐帧更新透明度，pick 返回射线点中的位置。
 */
export async function buildCards(pieces, plan) {
  const group = new T.Group(),
    spots = arrange(pieces, plan),
    cards = [],
    made = new Map()
  const edge = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  // 同一幅画只解码一次。贺卡和照片要看清内容，用更大的画布。
  const load = (p, spot) => {
    const px = p.shot || p.id === 'card' || spot.width > 1.3 ? 512 : 384
    const key = [px, p.art, p.shot?.src].join('\n')
    if (!made.has(key))
      made.set(
        key,
        paint(p.art, px, (px * spot.height) / spot.width, p.shot)
          .then((canvas) => ({ mask: sample(canvas), map: textureOf(canvas) }))
          .catch(() => null)
      )
    return made.get(key)
  }
  // 同款物品共用几何，但保留独立材质，以便只让挡住人物的那一件变淡。
  const shapes = new Map()
  const sheets = await Promise.all(
    spots.map((spot) => {
      const p = pieces[spot.index]
      const key = p.id + ':' + (p.tone || 0)
      if (!shapes.has(key)) shapes.set(key, modelGeometry(p.id, p.tone))
      const geometry = shapes.get(key)
      return geometry ? { geometry } : load(p, spot)
    })
  )
  const stands = [],
    pose = new T.Object3D()
  for (const spot of spots) {
    const sheet = sheets[spot.index]
    if (!sheet) continue
    if (sheet.geometry) {
      const material = new T.MeshLambertMaterial({ vertexColors: true })
      const face = new T.Mesh(sheet.geometry, material)
      face.userData = { spot }
      face.name = pieces[spot.index].id
      face.castShadow = face.receiveShadow = true
      placeModel(face, spot, spots, pieces, plan)
      group.add(face)
      cards.push({ spot, face, material, level: 1 })
      if (spot.kind === 'floor' || (spot.kind === 'top' && spot.bottom > 0 && spot.id !== 'stocking')) {
        stands.push({ spot, x: spot.x, w: spot.half * 2 })
      }
      continue
    }
    const { map, mask } = sheet,
      rug = spot.kind === 'rug',
      thick = spot.kind === 'wall' ? 0.03 : THICK
    if (spot.kind === 'floor') {
      const foot = standing(mask, spot)
      spot.y = foot.y
      stands.push({
        spot,
        x: spot.x + (foot.from + foot.to) / 2,
        w: Math.max(0.24, foot.to - foot.from) + 0.08,
      })
    } else if (spot.kind === 'top') spot.y = spots[spot.host].y + spot.lift
    const material = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5 })
    const face = new T.Mesh(rug ? new T.PlaneGeometry(spot.width, spot.height) : faces(spot, thick), material)
    const body = new T.Group()
    face.userData = { spot, mask }
    // 地毯先画，影子和落点标记才能盖在它上面。
    if (rug) face.renderOrder = -0.5
    body.add(face)
    body.position.set(spot.x, spot.y, spot.z)
    body.rotation.set(rug ? -Math.PI / 2 : 0, 0, spot.angle)
    if (spot.flip) body.scale.x = -1
    let side = null
    if (!rug) body.add((side = new T.Mesh(rim(mask, spot, thick), edge)))
    group.add(body)
    cards.push({ spot, face, side, material, level: 1 })
  }
  if (stands.length) {
    const shade = new T.InstancedMesh(
      shadeGeometry(),
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
      stands.length
    )
    stands.forEach(({ spot, x, w }, i) => {
      pose.position.set(x, (spot.bottom || 0) + 0.034, spot.z)
      pose.scale.set(w * 0.78, 1, spot.depth ? spot.depth * 1.65 : 0.36)
      pose.updateMatrix()
      shade.setMatrixAt(i, pose.matrix)
    })
    shade.frustumCulled = false
    group.add(shade)
  }
  const levels = new Map()
  return {
    group,
    // 寻路只避让成功画出的摆件，保留原始序号以便查找承托家具。
    spots: cards.map((c) => c.spot),
    /**
     * 挡住角色的物件逐渐变淡，墙饰跟随后墙的透明度。
     * @param {number} k 本帧向目标靠近的比例，0 至 1。
     * @param {number} wall 后墙当前的不透明度。
     * @param {{x:number,y:number,z:number}} cam 镜头位置。
     * @param {{x:number,z:number}|null} person 看得见的角色，第一人称时为空。
     * @param {Object} [seat] 当前座椅和其上摆件不参与遮挡淡出。
     * @returns {void}
     */
    fade(k, wall, cam, person, seat) {
      for (const card of cards) {
        const { spot, material, side } = card
        let goal = 1
        if (spot.kind === 'wall') goal = wall
        else if (spot.kind === 'top' && levels.get(spot.host) < 1) goal = levels.get(spot.host)
        else if (
          person &&
          spot.kind !== 'rug' &&
          spot !== seat &&
          (!seat || spot.host !== seat.index) &&
          hidesPerson(spot, cam, person)
        )
          goal = 0.24
        levels.set(spot.index, goal)
        card.level += (goal - card.level) * (spot.kind === 'wall' ? 1 : k)
        if (Math.abs(goal - card.level) < 0.01) card.level = goal
        material.opacity = card.level
        // 透明度检测按乘过不透明度的值比较，变淡时同步降低，边缘才不会缩进去。
        const faded = card.level < 1
        if (material.map) material.alphaTest = 0.5 * card.level
        else if (material.transparent !== faded) {
          material.transparent = faded
          material.needsUpdate = true
        }
        material.depthWrite = card.level > 0.95
        if (side) side.visible = card.level > 0.95
      }
    },
    /**
     * 找出射线点中的摆件，忽略贴图的透明处和已经变淡的物件。墙饰后面只有墙，点中花环中间的空洞也算点中。
     * @param {import('three').Raycaster} ray 从镜头发出的射线。
     * @returns {Object|null} 点中的位置，没有点中时为空。
     */
    pick(ray) {
      const list = []
      for (const { level, face } of cards) {
        if (level <= 0.6) continue
        list.push(face)
        // 只允许点中灯芯或灯罩的实体部分，光晕不能挡住旁边的物件。
        for (const child of face.children) if (child.isMesh && child.visible) list.push(child)
      }
      for (const { object, uv } of ray.intersectObjects(list, false)) {
        const { spot, mask } = object.userData.spot ? object.userData : object.parent.userData
        if (!mask) return spot
        const i = Math.min(mask.w - 1, Math.floor(uv.x * mask.w)),
          j = Math.min(mask.h - 1, Math.floor((1 - uv.y) * mask.h))
        if (spot.kind === 'wall' || mask.alpha[j * mask.w + i] >= 128) return spot
      }
      return null
    },
  }
}
