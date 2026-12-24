/** @file 根据同镇点火人数、共享种子和经过时间，在浏览器重建烟花表演。 */

import * as T from 'three'

const TAU = 2 * Math.PI
const gold = 0xffac39,
  ice = 0x68ddff,
  ruby = 0xff2851,
  mint = 0x32ffab,
  rose = 0xfa59a1,
  lilac = 0xad7cff,
  pearl = 0xffefbf
const palettes = [
  [ruby, gold],
  [mint, pearl],
  [ice, lilac],
  [rose, ice],
  [gold, pearl],
]

const duration = 9.6
// 第 3 人触发烟花。后续烟花按人数追加，升级时只扩大绘制区间。
function choreography() {
  const shells = []
  function add(at, x, y, z, r, kind, palette, level = 3) {
    shells.push({ at, x, y, z, r, kind, palette, level })
  }
  add(0.88, 0, 26, -2, 6.6, 'peony', 0)
  add(2.26, -6.8, 27, -1, 6.25, 'rings', 1)
  add(3.6, 6.65, 26, -1, 6.1, 'flake', 2)
  add(5.16, 0, 31, -5, 7.35, 'star', 4)
  add(6.61, -11, 23, -1, 4.6, 'peony', 0)
  add(6.66, 11, 23, -1, 4.6, 'peony', 1)
  add(7.2, 0, 26, -1, 9, 'willow', 4)
  for (let level = 4; level <= 32; level++) {
    const i = level - 4,
      side = i % 2 ? -1 : 1,
      pair = Math.floor(i / 2)
    const lane = [7.12, 4.93, 1.79, 3.24, 6.02, 2.63, 4.26, 6.84, 1.23, 5.67, 3.66, 2.05, 6.39, 4.66, 3.95][
      pair
    ]
    const outer = pair < 7
    const x = side * (outer ? 11 + (pair % 3) * 1.25 : 5 + (pair % 4) * 1.55)
    const y = outer ? 22 + (pair % 3) * 2.6 : pair % 2 ? 31 : 21
    add(
      lane + (side > 0 ? 0.03 : 0),
      x,
      y,
      outer ? -4 : 2,
      4.45,
      pair === 0 ? 'willow' : pair % 3 ? 'peony' : 'rings',
      (pair + 1) % 5,
      level
    )
  }
  return shells
}

// 整场烟花共用点云，尾迹延迟采样同一条轨迹。每帧只需推进着色器时钟。
const vertexShader = `
attribute vec4 motion;
attribute vec4 light;
attribute vec4 timing;
uniform float clockTime;
uniform float pixels;
uniform float quiet;
varying vec4 tint;
void main(){
 float age=clockTime-timing.x,life=timing.y;
 if(age<0.0 || age>=life){
   gl_Position=vec4(0.,0.,2.,1.);
   gl_PointSize=1.;
   tint=vec4(0.);
   return;
 }
 float u=age/life, size=timing.z, fade=1.0;
 vec3 p=position;
 if(motion.w<0.0){
   // The launch shell starts fast and slows as it rises.
   p+=motion.xyz*u;
   p.y+=u*(1.0-u)*11.0;
   fade=smoothstep(0.,.16,u);
 }else if(motion.w==0.0){
   size*=.5+u;
   fade=1.0-u;
 }else{
   float drag=1.0-exp(-age*mix(3.2,2.35,quiet));
   p+=motion.xyz*drag;
   p.y-=motion.w*age*age;
   float flicker=.8+.2*sin(14.*age+timing.w);
   float ignite=smoothstep(.0,.18,age);
   fade=(1.0-smoothstep(.47,1.0,u))*ignite*mix(flicker,1.,quiet);
   size*=.78+.22*(1.0-u);
 }
 vec4 view=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=clamp(size*pixels*projectionMatrix[1][1]/max(.1,-2.*view.z),2.,180.);
 tint=vec4(light.rgb,light.a*fade);
}`
const fragmentShader = `
varying vec4 tint;
void main(){
 vec2 uv=2.*gl_PointCoord-1.;
 float r=dot(uv,uv);
 if(r>=1.)discard;
 float core=exp(-r*23.);
 float glow=exp(-r*4.);
 gl_FragColor=vec4(mix(tint.rgb,vec3(1.),.57*core),tint.a*(.84*core+.44*glow));
}`

function stars(seed, reduce) {
  const sizes = new Uint16Array(33)
  const positions = [],
    motions = [],
    lights = [],
    timings = []
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function dot(x, y, z, dx, dy, dz, gravity, color, power, at, life, size, phase) {
    positions.push(x, y, z)
    motions.push(dx, dy, dz, gravity)
    lights.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, power)
    timings.push(at, life, size, phase)
  }
  function launch({ x, y, z, at }) {
    const start = x < 0 ? -3.4 : 3.4,
      flight = 0.77 + random() * 0.085
    const n = reduce ? 8 : 30
    for (let i = 0; i < n; i++) {
      const u = i / n
      const a = start + u * (random() - 0.5) * 0.42
      dot(
        a,
        2,
        3,
        x - start,
        y - 2,
        z - 3,
        -1,
        i ? gold : pearl,
        1 - u,
        at - flight + u * 0.29,
        flight,
        i ? 0.6 - u * 0.32 : 1.55,
        0
      )
    }
  }
  for (const shell of choreography()) {
    const { x, y, z, r, at, kind, palette } = shell
    const [outer, inner] = palettes[palette]
    const willow = kind === 'willow',
      flake = kind === 'flake',
      star = kind === 'star'
    const n = Math.round((flake ? 180 : star ? 170 : r * 18 + 22) * (reduce ? 0.72 : 1))
    launch(shell)
    if (!reduce) dot(x, y, z, 0, 0, 0, 0, outer, 0.39, at, 0.42, 8, 0)
    function ray(dx, dy, dz, color, fall, trail) {
      const phase = random() * TAU,
        spread = 0.97 + random() * 0.06
      const size = 0.53 + random() * 0.22,
        life = (willow ? 1.83 : 1.31) + random() * 0.38
      const tails = reduce ? 0 : trail
      for (let j = 0; j <= tails; j++) {
        const u = j / (tails + 1)
        const delay = u * (willow ? 0.48 : 0.24)
        dot(
          x,
          y,
          z,
          dx * r * spread,
          dy * r * spread,
          dz * r * spread,
          fall,
          j && willow ? gold : color,
          (j ? 0.53 * (1 - u) : 1) * (reduce ? 0.79 : 1),
          at + delay,
          life - delay,
          size * (1 - u * 0.6),
          phase
        )
      }
    }
    for (let i = 0; i < n; i++) {
      const f = i / n,
        a = TAU * f
      if (star) {
        // 交替连接五个外顶点和五个内顶点，构成五角星。
        const u = f * 10,
          k = Math.floor(u),
          alpha = (k * TAU) / 10,
          beta = alpha + TAU / 10
        const w = (k % 2 ? 0.44 : 1) * (1 - u + k),
          v = (k % 2 ? 1 : 0.44) * (u - k)
        ray(
          w * Math.sin(alpha) + v * Math.sin(beta),
          w * Math.cos(alpha) + v * Math.cos(beta),
          random() * 0.04,
          i % 4 ? outer : inner,
          0.5,
          0
        )
      } else if (flake) {
        const arm = ((i % 6) * TAU) / 6,
          j = Math.floor(i / 6) % 5,
          s = random()
        const h = j === 0 ? s * 0.98 : j < 3 ? 0.62 + s * 0.25 : 0.38 + s * 0.2
        const b = j === 0 ? 0 : (j % 2 ? 1 : -1) * s * (j < 3 ? 0.24 : 0.17)
        ray(
          Math.sin(arm) * h + Math.cos(arm) * b,
          Math.cos(arm) * h - Math.sin(arm) * b,
          0.1 * random(),
          i % 4 ? outer : pearl,
          0.47,
          0
        )
      } else if (kind === 'rings') {
        const ring = i % 2 === 0
        ray(
          Math.cos(a),
          Math.sin(a) * (ring ? 0.81 : 0.57) + Math.cos(a) * (ring ? 0.4 : -0.4),
          Math.sin(a) * (ring ? 0.35 : -0.45),
          ring ? outer : inner,
          0.78,
          0
        )
      } else {
        // 球面均匀取样，垂柳状烟花下坠时保留亮度。
        const h = willow ? 1 - 1.26 * f : 1 - 2 * f,
          b = i * 2.3999632
        const width = Math.sqrt(1 - h * h)
        const k = i % 5 === 0 ? 0.52 : 1
        ray(
          k * width * Math.sin(b),
          h * k,
          k * width * Math.cos(b),
          k === 1 ? outer : inner,
          willow ? 1.7 + random() * 0.58 : 0.82 + random() * 0.23,
          willow ? 10 : i % 3 ? 4 : 0
        )
      }
    }
    // 即使前一发已过峰值，新增参与者仍能为最后的金色天幕添星。
    if (shell.level > 3) {
      for (let j = 0; j < (reduce ? 8 : 23); j++) {
        const a = random() * TAU,
          k = 7 + 2.7 * random()
        dot(
          0,
          26,
          -1,
          Math.sin(a) * k,
          Math.cos(a) * k,
          random() * 2,
          1.75,
          j % 2 ? gold : inner,
          0.88,
          7.2 + random() * 0.18,
          1.85 + random() * 0.35,
          0.59,
          a
        )
      }
    }
    sizes[shell.level] = positions.length / 3
  }
  const geo = new T.BufferGeometry()
  for (const [name, a] of [
    ['position', positions],
    ['motion', motions],
    ['light', lights],
    ['timing', timings],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(a, name === 'position' ? 3 : 4))
  return { geo, sizes }
}

/**
 * 将烟花绑定到场景，表演结束后回收点云及材质。
 * @param {import("three").Scene} scene 当前小镇的场景。
 * @param {boolean} [reduce=false] 是否减少动态效果。
 * @returns {{start:Function,tick:Function,remaining:Function}} 开始或升级表演、推进时间和查询剩余秒数的控制器。
 */
export function createFireworks(scene, reduce = false) {
  let cloud,
    sizes,
    currentSeed,
    time = 0,
    end = 0
  function stop() {
    if (!cloud) return
    scene.remove(cloud)
    cloud.geometry.dispose()
    cloud.material.dispose()
    cloud = null
  }
  /**
   * 同步当前场次，中途入镇时从已过时刻开始。
   * @param {Object} show 服务端下发的场次信息。
   * @param {number} show.seed 同场玩家共用的随机种子。
   * @param {number} show.count 同时点火的人数。
   * @param {number} [show.elapsed=0] 已播放秒数。
   * @returns {import("three").Points|undefined} 有效场次的点云，不足三人或场次已结束时不返回。
   */
  function start({ seed, count, elapsed = 0 }) {
    count = Math.min(32, Math.floor(count) || 0)
    if (count < 3) return
    seed = seed >>> 0
    const same = cloud && currentSeed === seed
    time = Math.max(same ? time : 0, elapsed)
    end = duration
    if (time >= end) {
      stop()
      return
    }
    if (same) {
      // 同场次的重复包或乱序包不能让表演倒退或减少已显示的烟花。
      cloud.geometry.setDrawRange(0, Math.max(cloud.geometry.drawRange.count, sizes[count]))
      cloud.material.uniforms.clockTime.value = time
      return cloud
    }
    stop()
    currentSeed = seed
    const batch = stars(seed, reduce)
    sizes = batch.sizes
    batch.geo.setDrawRange(0, sizes[count])
    const uniforms = { clockTime: { value: time }, pixels: { value: 800 }, quiet: { value: Number(reduce) } }
    cloud = new T.Points(
      batch.geo,
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    )
    cloud.name = 'Clock tower fireworks'
    cloud.frustumCulled = false
    cloud.onBeforeRender = (renderer) => {
      uniforms.pixels.value = renderer.domElement.height
    }
    scene.add(cloud)
    return cloud
  }
  function tick(dt) {
    if (!cloud) return
    time += Math.max(0, dt)
    if (time >= end) stop()
    else cloud.material.uniforms.clockTime.value = time
  }
  return { start, tick, remaining: () => Math.max(0, end - time) }
}
