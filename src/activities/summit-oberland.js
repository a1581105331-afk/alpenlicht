/** @file 伯尔尼高地。山口旅馆、雪坡和少女峰都用三维网格建造，随玩家移动产生视差。 */
import * as T from 'three'
import { groundHeight } from '../world/terrain.js'

const snow = 0xf0f4ff,
  wood = 0x773f2b,
  walnut = 0x44272a,
  sage = 0x67965f,
  cream = 0xfff3cc

// 仅刻画真实旅馆的建筑字牌，立面、绿色百叶窗和木质阳台均有独立的厚度。
function lettering(group) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 80
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#532f21'
  pen.fillRect(0, 0, 640, 80)
  pen.textAlign = 'center'
  pen.fillStyle = '#fff5d5'
  pen.font = 'bold 65px sans-serif'
  pen.fillText('D E S  A L P E S', 320, 63)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(new T.BoxGeometry(2.46, 0.305, 0.066), new T.MeshBasicMaterial({ map }))
  sign.position.set(0, 1.94, 2.878)
  group.add(sign)
}

function bellevue(group, left) {
  const solids = [],
    lamps = [],
    pose = new T.Object3D()
  function box(color, x, y, z, w, h, d, roll = 0, lit = false) {
    pose.position.set(x, y, z)
    pose.rotation.set(0, 0, roll)
    pose.scale.set(w, h, d)
    pose.updateMatrix()
    ;(lit ? lamps : solids).push([pose.matrix.clone(), color])
  }
  const red = left ? 0xbc6544 : wood
  box(0xb3a591, 0, -0.91, 0, 4.28, 2.28, 4.66)
  box(0xe1c69c, 0, 1.03, 0, 4.26, 1.8, 4.64)
  box(red, 0, 3.22, 0, 4.28, 2.66, 4.66)
  box(0xc49864, 0, 1.91, 0, 4.32, 0.078, 4.7)
  // 阁楼的横向木板沿屋面收进，前后山墙之间由两块带雪檐的斜屋面闭合。
  for (let i = 0; i < 13; i++) box(red, 0, 4.6 + 0.091 * i, 0, 4.25 - 0.322 * i, 0.101, 4.65)
  for (const side of [-1, 1]) {
    box(walnut, side * 1.17, 5.08, 0, 2.71, 0.14, 5.08, -side * 0.513)
    box(snow, side * 1.17, 5.207, 0, 2.75, 0.125, 5.12, -side * 0.513)
    for (let i = 0; i < 7; i++) box(0xcd9159, side * 2.18, 4.4, i * 0.73 - 2.2, 0.37, 0.12, 0.09)
  }
  box(0x594240, 1.45, 5.08, -1.34, 0.31, 0.79, 0.36)
  box(snow, 1.45, 5.49, -1.34, 0.36, 0.094, 0.43)
  function shutterWindow(x, y, side, open) {
    function slab(color, u, v, z, w, h, d, lit = false) {
      if (side) box(color, side * (2.14 + z), y + v, x + u, d, h, w, 0, lit)
      else box(color, x + u, y + v, 2.33 + z, w, h, d, 0, lit)
    }
    slab(cream, 0, 0, 0.024, 0.346, 0.502, 0.052)
    if (open) {
      slab(0xffb966, 0, 0, 0.059, 0.273, 0.412, 0.031, true)
      slab(cream, 0, 0, 0.082, 0.027, 0.438, 0.023)
      slab(cream, 0, 0.047, 0.082, 0.295, 0.019, 0.023)
    }
    for (const k of [-1, 1]) slab(sage, k * (open ? 0.258 : 0.084), 0, 0.051, 0.16, 0.475, 0.055)
  }
  for (let row = 0; row < 5; row++) {
    const y = 0.585 + row * 0.848
    for (let col = -2; col <= 2; col++) {
      shutterWindow(col * 0.816, y, 0, !((row === 2 || row === 3) && Math.abs(col) === 1 && !left))
      shutterWindow(col * 0.85, y, 1, (row + col) % 3 !== 0)
      shutterWindow(col * 0.85, y, -1, true)
    }
    if (row === 2 || row === 3) {
      box(walnut, 0, y - 0.291, 2.544, 0.826, 0.083, 0.51)
      box(0xbe8a4b, 0, y - 0.001, 2.775, 0.826, 0.031, 0.035)
      for (let i = -4; i <= 4; i++) box(wood, 0.096 * i, y - 0.143, 2.775, 0.026, 0.281, 0.035)
      box(wood, 2.35, y - 0.295, 0, 0.46, 0.093, 4.61)
      box(wood, 2.56, y, 0, 0.04, 0.04, 4.61)
      for (let i = -13; i <= 13; i++) box(wood, 2.56, y - 0.146, i * 0.17, 0.042, 0.29, 0.033)
    }
  }
  shutterWindow(0, 4.84, 0, true)
  // 底层向雪坡伸出取暖玻璃廊。
  box(walnut, 0, 0.644, 2.929, 4.58, 1.15, 1.56)
  box(snow, 0, 1.248, 2.927, 4.7, 0.09, 1.72)
  for (let i = -3; i <= 3; i++) {
    box(i % 3 ? 0x874128 : 0xf0904c, i * 0.632, 0.672, 3.721, 0.54, 0.789, 0.042, 0, true)
    box(walnut, i * 0.632, 0.824, 3.746, 0.57, 0.055, 0.021)
  }
  box(0x986346, 0, 0.17, 3.749, 4.58, 0.19, 0.092)
  if (left) {
    // 酒店前静置的雪地长凳、窄木桌和红色折椅。
    for (const x of [0.64, 2.43, 4.22]) {
      box(0x98522f, x, 0.348, 4.03, 1.16, 0.075, 0.42)
      for (const k of [-1, 1]) {
        box(walnut, x + k * 0.41, 0.14, 4.03, 0.071, 0.42, 0.31)
        box(0xeb5228, x + k * 0.288, 0.29, 4.456, 0.41, 0.041, 0.364)
        box(0xd44520, x + k * 0.288, 0.491, 4.603, 0.404, 0.322, 0.048)
        for (const s of [-1, 1])
          box(walnut, x + k * 0.288 + s * 0.12, 0.128, 4.44, 0.035, 0.412, 0.048, s * 0.46)
      }
    }
  } else lettering(group)
  const tint = new T.Color(),
    cube = new T.BoxGeometry()
  for (const rows of [solids, lamps]) {
    const material = rows === lamps ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial()
    const batch = new T.InstancedMesh(cube, material, rows.length)
    rows.forEach(([matrix, color], i) => {
      batch.setMatrixAt(i, matrix)
      batch.setColorAt(i, tint.set(color))
    })
    group.add(batch)
  }
}

// 用同一个地面高程把旅馆地基接入雪坡。面向山脊的一侧在步道前收住。
function saddle(stop) {
  const root = new T.Group()
  root.rotation.y = stop.yaw
  // 以观景点为中心调整雪台进深，保持旅馆和艾格峰的角尺寸，避让远端教堂。
  const scale = 0.86
  root.scale.setScalar(scale)
  root.position.set(stop.x, stop.y + 1.64 - 2.23 * scale, stop.z)
  root.updateMatrix()
  for (const left of [false, true]) {
    const lodge = new T.Group()
    lodge.position.set(left ? -8.13 : -0.97, 0, left ? -17.4 : -20.35)
    lodge.rotation.y = left ? 0.133 : -0.29
    if (left) lodge.scale.setScalar(1.05)
    bellevue(lodge, left)
    root.add(lodge)
  }
  const geo = new T.PlaneGeometry(29, 28, 48, 46).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position,
    point = new T.Vector3(),
    color = new T.Color(),
    tones = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - 2.6,
      z = pos.getZ(i) - 20.7
    const apron = Math.max(Math.abs(x + 2.6) / 14.5, Math.abs(z + 20.7) / 14)
    const edge = Math.min(1, T.MathUtils.smoothstep(apron, 0.81, 1))
    const offset = 0.34 * Math.sin(0.87 * x - 0.31 * z) + 0.25 * Math.cos(1.66 * z)
    const slope = Math.max(0, -z - 23.4 + offset, -x - 11.6 + offset)
    point.set(x, 0, z).applyMatrix4(root.matrix)
    const ground = (groundHeight(point.x, point.z, 1) - root.position.y - 0.5) / scale
    const y =
      0.048 * Math.sin(2 * x + 0.8 * z) +
      0.3 * Math.max(0, x - 2) +
      0.082 * Math.max(0, z + 15) +
      0.12 * Math.max(0, -23 - z) -
      slope * (2.5 + 0.8 * offset)
    // 右侧坡面沿步道的走向降低，避免埋住山腰栈道。
    const bank = T.MathUtils.smoothstep(z + 1.4 * x, -9, -1) * 4.1
    pos.setXYZ(i, x, T.MathUtils.lerp(y - bank, ground, edge), z)
    // 背坡的岩缝与门廊前的压雪阴影共用顶点颜色。
    const track = Math.exp(-((x + 0.28 * (z + 13) - 1) ** 2) * 1.18)
    const shadow =
      Math.exp(-((x + 1.74) ** 2) * 0.16 - (z + 16.15) ** 2 * 0.82) +
      Math.exp(-((x + 5.5) ** 2) * 0.23 - (z + 13.72) ** 2 * 0.81)
    color
      .set(snow)
      .multiplyScalar(
        (0.97 + 0.039 * Math.cos(3.8 * x + 0.42 * z) - 0.12 * track - 0.38 * shadow) *
          (1 - 0.6 * T.MathUtils.smoothstep(slope, 0, 1.97))
      )
    tones.push(color.r, color.g, color.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  geo.computeVertexNormals()
  root.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })))
  return root
}

// 太阳位于峰后，实体山脊会挡住光盘。尖芒和薄雾以同一次透明绘制完成。
function sunlight() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float spoke=pow(abs(cos(a*8.)),14.)+.31*pow(abs(sin(a*8.)),28.);
        float halo=.64*exp(-5.*r)+.21*exp(-2.*r);
        float k=1.-smoothstep(.046,.075,r)+spoke*exp(-6.*r)+halo;
        gl_FragColor=vec4(mix(vec3(1.,.88,.57),vec3(1.,.39,.1),smoothstep(.04,.46,r)),clamp(k*(1.-smoothstep(.71,1.,r)),0.,1.));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(42, 42), material)
  mesh.position.set(-4.15, 78.8, -2)
  mesh.rotation.x = -0.42
  return mesh
}

// 按山体坐标采样岩层与积雪，细节固定在山坡上。风蚀沟里的阴面以蓝紫色过渡到晚霞。
function rockSnow() {
  return new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `varying vec3 hill;
     varying vec3 tint;
     void main(){
       hill=position;tint=color;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `varying vec3 hill;
     varying vec3 tint;
     float hash(vec2 p) {
       vec3 q=fract(p.xyx*vec3(.1031,.1082,.0973));
       q+=dot(q,q.yzx+19.19);
       return fract((q.x+q.y)*q.z);
     }
     float field(vec2 p){
       vec2 i=floor(p),q=fract(p);
       q=q*q*(3.-2.*q);
       return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),
         mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),q.x),q.y);
     }
     void main(){
       vec2 p=vec2(hill.x+.39*hill.y,hill.y-.24*hill.x+.15*hill.z);
       float slope=field(p*vec2(.17,.21));
       p+=vec2(slope,slope*.9)*1.17+field(p*.88)*.65;
       float g=.31*field(p*vec2(1.43,1.05))+.36*field(p*3.29)+.33*field(p*7.6);
       float seams=sin(1.1*p.y+5.*slope+g*9.)*.056;
       float mask=smoothstep(.34,.49,slope*.33+g*.74+seams+.15*tint.b-.163*smoothstep(31.,62.,hill.y));
       float sunset=smoothstep(57.,77.,hill.y+g*4.);
       vec3 snow=mix(vec3(.31,.32,.51),vec3(1.,.63,.42),sunset);
       vec3 rock=mix(vec3(.04,.033,.061),vec3(.31,.144,.095),sunset);
       vec3 albedo=mix(rock,snow,mask)*(.41+.59*g);
       gl_FragColor=vec4(albedo*(.51+1.07*tint)+tint*.23,1.);
       #include <colorspace_fragment>
     }`,
  })
}

// 以横向剖面确定双峰、鞍部和北壁台阶。山脊纵向错动，在沟谷内留住蓝紫阴影。
function massif(stop) {
  const root = new T.Group(),
    d = 94
  root.rotation.y = stop.yaw
  root.position.set(stop.x - Math.sin(stop.yaw) * d, 0, stop.z - Math.cos(stop.yaw) * d)
  const ridge = [
    [-78, 0],
    [-50, 54],
    [-35, 60],
    [-28, 69],
    [-18, 65],
    [-14, 66],
    [-4, 76],
    [1, 73],
    [5, 75],
    [8, 74],
    [15, 69],
    [19, 70],
    [28, 57],
    [34, 51],
    [39, 53],
    [45, 48],
    [65, 28],
    [82, 0],
  ]
  function height(x) {
    const k = ridge.findIndex((p) => p[0] >= x)
    if (k <= 0) return 0
    const [a, b] = ridge[k - 1],
      [u, v] = ridge[k]
    return T.MathUtils.lerp(b, v, (x - a) / (u - a))
  }
  const cols = 164,
    rows = 74,
    xyz = [],
    colors = [],
    faces = []
  const shade = new T.Color(0x9393bc),
    glow = new T.Color(0xffb781),
    ice = new T.Color(0xddd4dd),
    rock = new T.Color(0x3a3047)
  const tint = new T.Color()
  for (let j = 0; j <= rows; j++) {
    const h = (j - 22) / 52
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols - 0.5) * 146
      const t = Math.abs(h)
      const crest = height(x)
      const spur = x - 9 * h + 3 * Math.sin(5 * h + x * 0.1)
      const broad = 2.3 * Math.cos(spur * 0.32) + 1.42 * Math.sin(spur * 0.83) + 0.78 * Math.cos(spur * 1.76)
      const detail = Math.sin(16.1 * x + j * 3.97) * 0.21 + Math.cos(1.4 * x + j * 2.37) * 0.23
      const y =
        crest * (1 - Math.pow(t, 1.23) * 1.15) - Math.max(0, -h) * 137 + detail + broad * Math.min(1, t * 5)
      const z = h * 42 + Math.sin(x * 0.175) * 2 + broad * Math.min(1, t * 8)
      xyz.push(x, y, z)
      const face = 0.42 * Math.sin(0.44 * x + h * 4) + 0.4 * Math.cos(0.28 * x + 0.68 * y) + 0.32 * detail
      const band = Math.sin(0.94 * y - 0.23 * x + detail) * 0.28
      const exposed = T.MathUtils.smoothstep(face + band + 0.7 * h, 0.03, 0.55)
      const light = T.MathUtils.smoothstep(y + 0.47 * broad, 52, 75)
      tint
        .copy(rock)
        .lerp(shade, exposed)
        .lerp(ice, exposed * light * 0.84)
      tint
        .lerp(glow, Math.min(1, light * (0.1 + 0.55 * exposed)))
        .multiplyScalar(0.83 + 0.13 * detail + face * 0.17)
      colors.push(tint.r, tint.g, tint.b)
      const a = i + j * (cols + 1)
      if (i && j) faces.push(a - cols - 2, a - 1, a, a - cols - 2, a, a - cols - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(faces)
  root.add(new T.Mesh(geo, rockSnow()), sunlight())
  return root
}

/**
 * 组装霞谷镇第二、三机位可从不同角度观看的伯尔尼高地。
 * @param {Object[]} stops 按游览顺序排列的观景点，含世界坐标和镜头朝向。
 * @returns {T.Group} 可随步道一同装卸的静态场景。
 */
export function createOberland(stops) {
  const group = new T.Group()
  group.add(saddle(stops[1]), massif(stops[2]))
  return group
}
