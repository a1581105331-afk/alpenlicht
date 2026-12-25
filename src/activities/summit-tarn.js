/** @file 雪峰镇山脊上的冰碛湖。沿着真实视线反查远山全景，避免额外渲染一遍小镇。 */
import * as T from 'three'
import { spruce } from '../world/spruce.js'
import { groundHeight } from '../world/terrain.js'

// 反射向量从水面指向山峰，球面经纬度与 world/peaks.js 雪峰镇的展开参数相同。
// 冰缘比湖心粗糙，越靠岸越偏青白。只反射远山，近岸使用静态遮蔽。
function water(geometry) {
  const fixed = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const uniforms = { peaks: { value: null }, time: { value: 0 } }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 world;
      varying float r;
      void main(){
        r=uv.x;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `uniform sampler2D peaks;
      uniform float time;
      varying vec3 world;
      varying float r;
      void main(){
        vec3 ray=world-cameraPosition;
        vec2 p=world.xz;
        float f=p.y*34.+p.x*1.7+sin(p.x*4.2+time*.7);
        float wave=sin(f+time)+.59*sin(f*2.36-time*.87)+.44*sin(p.y*14.+time);
        float lon=atan(ray.x,-ray.z);
        float lat=atan(-ray.y,length(ray.xz));
        vec2 st=vec2(.5+(lon+.125)/2.31,.248+lat/.775);
        st.y+=.0019*wave;
        vec3 deep=vec3(.009,.035,.062);
        vec3 sky=texture2D(peaks,st).rgb;
        float coverage=(1.-smoothstep(.95,1.35,abs(lon)))*(1.-smoothstep(.51,.63,lat));
        vec3 blue=mix(deep,sky*vec3(.54,.62,.76)+.005,.92*coverage);
        vec3 color=mix(blue,deep,.7*smoothstep(.86,.985,r));
        float ice=smoothstep(.94,1.02,r+.004*sin(3.*p.x+1.2*p.y)+.001*wave);
        gl_FragColor=vec4(mix(color,vec3(.34,.54,.69),ice),1.);
        #include <colorspace_fragment>
      }`,
  })
  const lake = new T.Mesh(geometry, material)
  // 借用场景现有的纹理，异步加载完成后再挂接。纹理由小镇持有，离开步道时不释放它。
  lake.onBeforeRender = (_, scene) => {
    if (!uniforms.peaks.value)
      uniforms.peaks.value = scene
        .getObjectByName('Winter skyline')
        ?.children.find((o) => o.material?.map)?.material.map
    if (!fixed) uniforms.time.value = performance.now() * 0.00055
  }
  return lake
}

/**
 * 从第三机位朝前布置湖盆。退让下坡发卡弯，岸石外圈向下接回地面。
 * @param {{x:number,y:number,z:number,yaw:number}} stop 第三处机位的脚底坐标和朝向。
 * @returns {T.Group} 带雪岸、反射水面和针叶林的山湖。
 */
export function createTarn(stop) {
  const group = new T.Group()
  group.name = 'Matterhorn tarn'
  group.rotation.y = stop.yaw
  group.position.set(stop.x, stop.y - 4.35, stop.z)
  group.updateMatrix()
  const n = 128,
    ring = [],
    center = [-2.4, 0, -27.75]
  const lake = [...center],
    uv = [0, 0],
    waterFaces = []
  const land = [],
    tint = [],
    indices = [],
    trees = [],
    scree = []
  const site = new T.Vector3(),
    color = new T.Color()
  for (let i = 0; i < n; i++) {
    const t = (i * Math.PI * 2) / n
    const relief = 0.5 * Math.sin(7 * t) + 0.25 * Math.sin(13 * t) + 0.16 * Math.cos(29 * t)
    const radius = 1 + 0.119 * relief + 0.025 * Math.sin(4 * t)
    const x = 17.9 * Math.cos(t) * radius,
      z = 12.35 * Math.sin(t) * radius
    const point = (scale, h) => [center[0] + x * scale, h, center[2] + z * scale]
    lake.push(...point(1, 0))
    uv.push(1, 0)
    waterFaces.push(0, ((i + 1) % n) + 1, i + 1)
    const far = Math.max(0, -Math.sin(t))
    const ridge = 0.43 + 0.29 * relief + far * (0.85 + 0.7 * Math.sin(4 * t))
    // 下坡路在近岸右侧，靠步道的侧坡收陡，树冠避开水中倒影。
    const width = T.MathUtils.lerp(0.71, 0.26, T.MathUtils.smoothstep(z, 0, 8.5))
    // 外坡上段是突出的花岗岩，下段是碎石堆。三段不同起伏的岩层之间留出有积雪的窄台。
    // 在原有湖盆范围内雕刻，最外圈仍在原落脚点，避免压住回头的山道和桥梁。
    const exposed = 1 - T.MathUtils.smoothstep(z, -1, 4)
    const crag = 0.58 * Math.sin(5 * t + 0.9) + 0.34 * Math.cos(11 * t) + 0.17 * Math.sin(21 * t)
    const lip = -0.16 + 0.33 * relief + exposed * (0.85 + crag * 1.77)
    const cut = 0.076 * Math.cos(t * 8) + 0.035 * Math.sin(t * 22 + 0.6)
    const step = 0.093 * Math.sin(t * 6 + 2) + 0.035 * Math.cos(t * 19)
    const base = point(1 + width, 0)
    site.set(...base).applyMatrix4(group.matrix)
    const ground = groundHeight(site.x, site.z, 0) - group.position.y - 0.52
    // 横距和落差分开控制。缓坡留雪，陡面露岩，岩壁走向不随水岸轮廓等距重复。
    // 近岸平缓地过渡到山道下的积雪，避免石头底部从陡面穿出。
    const bank = T.MathUtils.smoothstep(z, 2, 8)
    const flank = (u, drop, shade) => [
      1.12 + (width - 0.12) * T.MathUtils.lerp(u, Math.sqrt(u), bank),
      T.MathUtils.lerp(lip, ground, T.MathUtils.lerp(drop, drop * drop, bank)),
      shade,
    ]
    const knots = [
      [0.986, -0.12, 0x647d95],
      [1.011, 0.11, 0xc1dffa],
      [1.054, 0.24 + 0.045 * Math.cos(11 * t), 0xf0f6ff],
      [1.12, ridge, 0xcbdff5],
      flank(0.128 + 0.075 * relief, 0, 0xe3f3ff),
      flank(0.175 + 0.074 * relief, 0.038, 0xb3d1ff),
      flank(0.24 + 0.055 * crag, 0.205 + cut, 0x172336),
      flank(0.35 + 0.07 * crag, 0.207 + cut, 0xeef9ff),
      flank(0.38 + 0.07 * crag, 0.265 + cut, 0xb5c8dd),
      flank(0.46 + 0.048 * relief, 0.459 + step, 0x15263e),
      flank(0.58 + 0.05 * relief, 0.478 + step, 0xf2faff),
      flank(0.625 + 0.05 * relief, 0.535 + step, 0xb7c9ef),
      flank(0.71 + 0.028 * crag, 0.702 + cut * 0.7, 0x465575),
      flank(0.81 + 0.035 * crag, 0.774 + cut * 0.7, 0x93b0c5),
      flank(1, 1, 0x465a73),
    ]
    const inset = (1 + Math.sin(i * 78.32)) * 0.43
    ring.push(point(1.12 - 0.066 * inset, T.MathUtils.lerp(ridge, knots[2][1], inset)))
    for (let j = 0; j < knots.length; j++) {
      const [s, h, shade] = knots[j]
      const v = point(s, h)
      // 直接使用岩台网格顶点放置树根和碎石。近岸与步道间不另外种树。
      if ((z < -1 || (x > 13 && z < 5)) && (j === 4 || j === 7 || j === 10 || j === 13)) {
        const seed = i * 31.47 + j * 4.12
        const chance = Math.sin(seed * 1.85) + Math.cos(t * 15 + j)
        if (chance > (x > 1 ? 0.53 : 1.62) && j !== 13)
          trees.push([v, seed, 1.43 + Math.sin(seed * 4.65) ** 2 * 2.53])
        else if (chance < -0.64) scree.push([v, seed, 0.75 + 1.18 * Math.sin(seed * 2.81) ** 2])
      }
      land.push(...v)
      color
        .set(shade)
        .multiplyScalar(
          j < 4
            ? 0.99 + 0.14 * relief
            : (j === 7 || j === 10 || j === 13 ? 1.95 : 1) *
                (0.88 + 0.27 * crag + 0.43 * Math.cos(i * 3.91 + j * 1.75))
        )
      tint.push(color.r, color.g, color.b)
      if (j) {
        const a = i * knots.length + j,
          b = ((i + 1) % n) * knots.length + j
        indices.push(a - 1, b - 1, a, a, b - 1, b)
      }
    }
    if ((z < 0 || Math.abs(x) > 13) && Math.sin(i * 4.36) + Math.cos(i * 0.65) > -0.88)
      trees.push([ring[i], i, (1.13 + 3.1 * Math.sin(i * 11.213) ** 2) * (0.77 + 0.23 * Math.cos(i * 0.53))])
  }
  // 岸边碎石和小块积雪随地形一起合批。底圈沉入坡内，冰雪只落在石顶。
  for (let i = 0; i < n; i++) {
    if (Math.sin(i * 23.5) < 0.18) continue
    scree.push([ring[i], i, 0.17 + 0.37 * Math.sin(i * 7.28) ** 2])
  }
  for (const [[x, y, z], i, size] of scree) {
    const first = land.length / 3
    for (let j = 0; j < 3; j++) {
      const radius = size * (size > 0.6 ? [0.28, 1, 0.68] : [0.79, 1, 0.57])[j]
      color.set([0x35435d, 0x697687, 0xe9f7ff][j])
      for (let k = 0; k < 6; k++) {
        const angle = i + (k * Math.PI) / 3
        land.push(
          x + Math.cos(angle) * radius * (1.08 + 0.17 * Math.sin(i + k)),
          y + ([size > 0.6 ? -1.23 : -0.83, 0.068, 0.48][j] + 0.118 * Math.cos(angle)) * size,
          z + Math.sin(angle) * radius * 0.82
        )
        tint.push(color.r, color.g, color.b)
        if (j) {
          const a = first + j * 6 + k,
            b = first + j * 6 + ((k + 1) % 6)
          indices.push(a - 6, a, b, a - 6, b, b - 6)
        }
      }
    }
    for (let k = 1; k < 5; k++) indices.push(first + 12, first + 13 + k, first + 12 + k)
  }
  const geo = (pos, faces) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(faces)
    return g
  }
  const lakeGeo = geo(lake, waterFaces)
  lakeGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const snow = geo(land, indices)
  snow.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  snow.computeVertexNormals()
  const lit = new T.MeshLambertMaterial({ vertexColors: true })
  const forest = new T.InstancedMesh(spruce(T, 217, 1), lit, trees.length)
  const pose = new T.Object3D()
  trees.forEach(([[x, y, z], id, height], i) => {
    pose.position.set(x, y - 0.19, z)
    pose.scale.setScalar(height)
    pose.rotation.y = id * 2.6
    pose.updateMatrix()
    forest.setMatrixAt(i, pose.matrix)
  })
  group.add(
    water(lakeGeo),
    new T.Mesh(snow, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    forest
  )
  return group
}
