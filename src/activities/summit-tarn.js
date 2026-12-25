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
    trees = []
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
    const knots = [
      [0.986, -0.12],
      [1.011, 0.11],
      [1.054, 0.24 + 0.045 * Math.cos(11 * t)],
      [1.12, ridge],
      [1 + width * 0.72, ridge * 0.21 - 0.23 + relief * 0.8],
      [1 + width * 0.9, 0],
      [1 + width, 0],
    ]
    const inset = (1 + Math.sin(i * 78.32)) * 0.43
    ring.push(point(1.12 - 0.066 * inset, T.MathUtils.lerp(ridge, knots[2][1], inset)))
    for (let j = 0; j < knots.length; j++) {
      const [s, h] = knots[j]
      const v = point(s, h)
      if (j >= 5) {
        site.set(...v).applyMatrix4(group.matrix)
        const ground = groundHeight(site.x, site.z, 0) - group.position.y - 0.45
        v[1] = j === 5 ? ground * 0.43 : ground
      }
      land.push(...v)
      color
        .set([0x647d95, 0xc1dffa, 0xf0f6ff, 0xcbdff5, 0xc3dafa, 0x576985, 0x33415d][j])
        .multiplyScalar(0.99 + 0.14 * relief)
      tint.push(color.r, color.g, color.b)
      if (j) {
        const a = i * knots.length + j,
          b = ((i + 1) % n) * knots.length + j
        indices.push(a - 1, b - 1, a, a, b - 1, b)
      }
    }
    if ((z < 0 || Math.abs(x) > 13) && Math.sin(i * 4.36) + Math.cos(i * 0.65) > -0.88) trees.push(i)
  }
  // 岸边碎石和小块积雪随地形一起合批。底圈沉入坡内，冰雪只落在石顶。
  for (let i = 0; i < n; i++) {
    if (Math.sin(i * 23.5) < 0.18) continue
    const [x, y, z] = ring[i],
      size = 0.17 + 0.37 * Math.sin(i * 7.28) ** 2
    const first = land.length / 3
    for (let j = 0; j < 3; j++) {
      const radius = size * [0.79, 1, 0.57][j]
      color.set([0x35435d, 0x697687, 0xe9f7ff][j])
      for (let k = 0; k < 6; k++) {
        const angle = i + (k * Math.PI) / 3
        land.push(
          x + Math.cos(angle) * radius * (1.08 + 0.17 * Math.sin(i + k)),
          y + ([-2, 0.068, 0.48][j] + 0.118 * Math.cos(angle)) * size,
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
  trees.forEach((id, i) => {
    const [x, y, z] = ring[id]
    pose.position.set(x, y - 0.19, z)
    pose.scale.setScalar((1.13 + 3.1 * Math.sin(id * 11.213) ** 2) * (0.77 + 0.23 * Math.cos(id * 0.53)))
    pose.rotation.y = id * 2.6
    pose.updateMatrix()
    forest.setMatrixAt(i, pose.matrix)
  })
  group.add(water(lakeGeo), new T.Mesh(snow, lit), forest)
  return group
}
