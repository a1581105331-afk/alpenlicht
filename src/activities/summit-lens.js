/** @file 机位取景器。步道和合影复用一个 WebGL 上下文，原图按需解码，屏幕外只留一张预读图。 */
import * as T from 'three'
import { visitors } from '../world/visitors.js'
import { creditedJPEG } from './summit-places.js'

const clamp = T.MathUtils.clamp
/**
 * 从原片计算取景窗，所有坐标均按左上角为原点归一化。先保证地标在画内，再适配屏幕。
 * @param {Object} place 含取景重心与最小保留范围的实拍资料。
 * @param {number} ratio 原图宽高比。
 * @param {number} aspect 当前窗口宽高比。
 * @param {boolean} full 是否还原整张底片。
 * @returns {Object} 原图截取范围和取景窗占屏幕的比例。
 */
export function filmGate(place, ratio, aspect, full = false) {
  // 竖屏给上方路标和底部快门留空，提高原片中纵向构图的保留率。
  const room = aspect < 0.82 ? 0.69 : 1
  const r = full ? ratio : clamp(aspect / room, ratio * place.keep[0], ratio / place.keep[1])
  const w = Math.min(1, r / ratio),
    h = Math.min(1, ratio / r)
  return {
    w,
    h,
    x: clamp(place.center[0], w / 2, 1 - w / 2),
    y: clamp(place.center[1], h / 2, 1 - h / 2),
    width: Math.min(1, (room * r) / aspect),
    height: Math.min(room, aspect / r),
  }
}

// 画幅之外的区域只做暗色散焦衬底，成片只导出相框内的内容。
function emulsion() {
  const material = new T.ShaderMaterial({
    // 最后绘制。照片在人物后方，虚化衬底遮住画幅外的人物。
    depthTest: true,
    extensions: { fragDepth: true },
    depthWrite: false,
    uniforms: {
      film: { value: null },
      gate: { value: new T.Vector2() },
      windowUV: { value: new T.Vector4() },
      cover: { value: new T.Vector2() },
    },
    vertexShader: `varying vec2 st;
 void main(){st=uv-.5; gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec2 st;
 uniform sampler2D film;
 uniform vec2 gate,cover;
 uniform vec4 windowUV;
 void main(){
   vec2 q=st/gate;
   vec3 color;
   bool inside=max(abs(q.x),abs(q.y))<=.5;
   #if __VERSION__ >= 300 || defined(GL_EXT_frag_depth)
    gl_FragDepthEXT=inside?1.:0.;
   #endif
   if(inside){
     color=texture2D(film,windowUV.xy+q*windowUV.zw).rgb;
   } else {
     vec3 b=texture2D(film,st*cover+.5,5.8).rgb;
     color=b*.085+vec3(.002,.005,.011);
   }
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 100
  return mesh
}

const lightColors = {
  blue: [0xcbdcff, 0x6278ae, 0xffbb79, 1.68],
  night: [0xc8d3ff, 0x484270, 0xffb76b, 1.23],
  sun: [0xe6f3ff, 0xd7e4ff, 0xffe4bb, 2.02],
  frost: [0xc0dcff, 0x96b2f4, 0xfff5e3, 2.22],
}

/** @returns {Object} 机位照片装卸、镜头手势、合影和导出控制器。 */
export function createLens() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 25)
  const plate = emulsion(),
    u = plate.material.uniforms
  scene.add(plate)
  const sky = new T.HemisphereLight(),
    sun = new T.DirectionalLight()
  scene.add(sky, sun)
  const urls = JSON.parse(SCENERY_JSON)
  const cache = new Map()
  let people,
    place,
    texture,
    box,
    gate,
    zoom = 1,
    x,
    y,
    whole = false,
    side,
    time = 0,
    closed = false

  function load(p) {
    if (!p || closed) return
    if (cache.has(p)) return cache.get(p)
    // 新机位优先，淘汰时连同显存中的贴图释放，快速来回走也不积累。
    if (cache.size >= 2) {
      const key = [...cache.keys()].find((k) => k !== place)
      cache.get(key).texture?.dispose()
      cache.delete(key)
    }
    const entry = { failed: false }
    cache.set(p, entry)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (closed || cache.get(p) !== entry) return
      const map = new T.Texture(img)
      map.colorSpace = T.SRGBColorSpace
      map.needsUpdate = true
      entry.texture = map
    }
    img.onerror = () => {
      entry.failed = true
    }
    img.src = urls[p.file]
    return entry
  }
  function reset() {
    zoom = 1
    x = y = null
    side = place?.side
  }
  function enter(p) {
    place = p
    if (cache.get(p)?.failed) cache.delete(p)
    load(p)
    whole = false
    gate = box = null
    reset()
  }
  function leave() {
    place = null
    texture = null
    u.film.value = null
  }
  function pan(dx, dy) {
    if (!box || !gate || x === null) return
    x = clamp(x - (dx * box.w) / gate.width, box.w / 2, 1 - box.w / 2)
    y = clamp(y - (dy * box.h) / gate.height, box.h / 2, 1 - box.h / 2)
  }
  // 屏幕和导出的取景共享同一裁剪框。旋转手机时重新算边界，标准构图总能还原。
  function render(renderer, aspect, third, dt, id, ownLook) {
    texture = cache.get(place)?.texture
    if (!texture) return
    const im = texture.image,
      ratio = im.width / im.height
    const prev = gate
    gate = filmGate(place, ratio, aspect, whole)
    const w = gate.w / zoom,
      h = gate.h / zoom
    if (!prev || Math.abs(prev.w - gate.w) + Math.abs(prev.h - gate.h) > 0.0001) x = y = null
    x = clamp(x ?? gate.x, w / 2, 1 - w / 2)
    y = clamp(y ?? gate.y, h / 2, 1 - h / 2)
    box = { x: x - w / 2, y: y - h / 2, w, h }
    u.windowUV.value.set(x, 1 - y, w, h)
    u.cover.value.set(Math.min(1, aspect / ratio), Math.min(1, ratio / aspect))
    u.gate.value.set(gate.width, gate.height)
    u.film.value = texture
    if (third) {
      // 镜头前的旅人直接使用街上的模型、衣帽和动作。在画框左或右侧拍半身照，避开主峰。
      people ??= visitors(scene, () => 0, [])
      const [top, bottom, warm, exposure] = lightColors[place.light]
      sky.color.setHex(top)
      sky.groundColor.setHex(bottom)
      sky.intensity = exposure
      sun.color.setHex(warm)
      sun.intensity = exposure * 0.95
      sun.position.set(-side * 2, 3, 2)
      const size = 3.5 * Math.max(1, 0.77 / ((aspect * gate.width) / gate.height))
      const span = size / gate.height
      const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360))
      camera.aspect = aspect
      camera.position.set(0, 0.49 + size * 0.5, dist)
      camera.updateProjectionMatrix()
      const local = {
        id,
        look: ownLook(),
        x: span * aspect * gate.width * side * 0.225,
        z: 0,
        yaw: Math.PI + side * 0.21,
        action: 'idle',
        mug: true,
      }
      time += dt
      people.draw(dt, time, camera, local)
    } else people?.draw(dt, time, camera, null)
    renderer.render(scene, camera)
    return zoom < 1.055 && Math.abs(x - gate.x) < 0.028 && Math.abs(y - gate.y) < 0.028
  }
  function photo(canvas, third) {
    const im = third ? canvas : texture.image
    const { width, height } = im
    const rect = third
      ? { x: (1 - gate.width) / 2, y: (1 - gate.height) / 2, w: gate.width, h: gate.height }
      : box
    const output = document.createElement('canvas')
    output.width = Math.round(rect.w * width)
    output.height = Math.round(rect.h * height)
    const ctx = output.getContext('2d')
    ctx.drawImage(
      im,
      rect.x * width,
      rect.y * height,
      rect.w * width,
      rect.h * height,
      0,
      0,
      output.width,
      output.height
    )
    const data = creditedJPEG(output.toDataURL('image/jpeg', 0.94), place)
    output.width = output.height = 1
    return data
  }
  return {
    load,
    enter,
    leave,
    pan,
    render,
    photo,
    reset,
    get scene() {
      return scene
    },
    get place() {
      return place
    },
    get ready() {
      return !!cache.get(place)?.texture
    },
    get failed() {
      return !!cache.get(place)?.failed
    },
    get whole() {
      return whole
    },
    get zoom() {
      return zoom
    },
    magnify(factor) {
      zoom = clamp(zoom / factor, 1, 3.5)
      if (zoom === 1) x = y = null
    },
    format() {
      whole = !whole
      reset()
    },
    swap() {
      side = -side
    },
    release() {
      closed = true
      leave()
      for (const e of cache.values()) e.texture?.dispose()
      cache.clear()
    },
  }
}
