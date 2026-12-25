/** @file 西侧雪山和东侧索道下的山岩。山脊、冲沟与岩阶均固定在世界坐标中。 */
import * as T from 'three'
import { spruce } from '../world/spruce.js'

const { sin, cos, abs } = Math
const ramp = (x, a, b) => T.MathUtils.smoothstep(x, a, b)

// 多尺度岩层随表面法线分配积雪。在模型局部坐标中采样，走动和变焦不会带着纹理移动。
function stone(town) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec3 p;
   varying vec3 n;
   void main(){
     p=position;
     n=normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    uniforms: {
      snow: { value: new T.Color([0x97b2e5, 0xc4bed1, 0x87a8ce][town]) },
      rock: { value: new T.Color([0x18263c, 0x302e40, 0x101f31][town]) },
      crest: { value: new T.Color([0xe6b8ac, 0xffc28d, 0xb4d9f1][town]) },
    },
    fragmentShader: `varying vec3 p;
    varying vec3 n;
    uniform vec3 snow, rock, crest;
    float hash(vec2 p) {
      vec3 a=fract(p.xyx*vec3(.123,.133,.144));
      a+=dot(a,a.yzx+23.65);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),d=fract(p);
      d=d*d*(3.-2.*d);
      return mix(mix(hash(i),hash(i+vec2(1,0)),d.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),d.x),d.y);
    }
    void main(){
      vec3 norm=normalize(n);
      if(p.x>-90.&&norm.x-norm.z<0.)norm=-norm;
      bool farPeak=p.x<-90.;
      vec2 uv=vec2(p.x*.63+p.z*.84-.27*p.y,p.y+.18*p.x+.11*p.z)*(farPeak?.33:1.);
      float cut=noise(uv*vec2(.53,.31));
      float stratum=uv.y*2.7+cut*5.3+noise(uv)*1.4;
      float seam=noise(vec2(uv.x*.94,stratum));
      float fleck=noise(uv*4.7);
      float layer=seam*.37+cut*.25+fleck*.38;
      float ice=smoothstep(.35,.73,norm.y*.45+layer*.94-.15+smoothstep(56.,107.,p.y)*.255);
      vec3 light=normalize(vec3(-.25,.86,-.64));
      float strength=.61+.32*dot(light,norm);
      vec3 albedo=mix(rock*(.65+.73*layer),snow*(.57+.57*layer),ice);
      float pink=smoothstep(87.,116.,p.y+layer*6.)*smoothstep(-.1,.91,dot(norm,light));
      vec3 result=mix(albedo*strength,crest,pink*.63);
      result=mix(result,rock*1.87,smoothstep(100.,300.,distance(cameraPosition,p))*.42);
      gl_FragColor=vec4(result,1.);
      #include <colorspace_fragment>
    }`,
  })
}

/**
 * 用剖面构造西山的前后坡；木屋街和冰湖伸向谷底的侧坡沿着索道方向收口。
 * @param {number} town 当前镇号。
 * @returns {T.Group} 一次绘制全部岩层，近崖雪松按实例合批。
 */
export function createSpurs(town) {
  const root = new T.Group(),
    positions = [],
    indices = [],
    trees = []
  root.name = 'Alpine spurs'
  function surface(cols, rows, point) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const k = positions.length / 3
        positions.push(...point(i / cols, j / rows, i, j))
        if (i && j) indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
      }
  }
  // 主脊蜿蜒穿过山口，向两侧分成背风雪坡和有折痕的岩壁。
  const edge = [
    [-230, 7],
    [-184, 52],
    [-160, 77],
    [-147, 68],
    [-115, 102],
    [-101, 95],
    [-90, 111],
    [-71, 121],
    [-62, 112],
    [-54, 118],
    [-24, 81],
    [1, 64],
    [34, 93],
    [44, 88],
    [74, 124],
    [87, 111],
    [106, 119],
    [134, 68],
    [171, 48],
    [205, 2],
  ]
  surface(224, 46, (u, v) => {
    const z = u * 435 - 230
    const k = edge.findIndex(([a]) => a >= z)
    const [a, low] = edge[Math.max(0, k - 1)],
      [b, top] = edge[k]
    const high = k === 0 ? low : low + ((top - low) * (z - a)) / (b - a)
    const t = v * 2 - 1
    const f = z + t * 8 + sin(7 * t + z * 0.083) * 2
    const fold = sin(0.082 * f) + 0.58 * cos(0.38 * f) + 0.31 * sin(0.73 * f + t) + 0.22 * cos(2.38 * f)
    const rake = sin(0.23 * z + 13 * t) * 0.73 + sin(1.68 * z + 6 * t) * 0.45
    const slope = abs(t)
    // 瀑布一侧的支脊朝谷口降低，让出峭壁下方的林线。
    const scale = town === 1 ? 0.62 + 0.16 * ramp(z, -120, -52) : 0.934
    const mass = high * scale + 3.6 * fold + 1.42 * rake
    const y = mass * (1 - Math.pow(slope, 0.96)) + fold * 5.2 * sin(slope * Math.PI) - slope * 9
    return [-213 + 93 * t + fold * (2 + 4 * slope) + 8 * cos(0.053 * z), y, z + 5 * t + rake]
  })
  if (town !== 1) {
    // 沿上缘折返的岩脊把高处的建筑基座与谷底连接。支脊朝外伸展，避开原铁路。
    surface(104, 32, (s, t, i, j) => {
      const a = s * 44,
        q = Math.max(0, a - 31)
      const nx = ramp(a, 26, 33),
        nz = 1 - ramp(a, 30, 35)
      const inset = 0.51 * sin(a * 1.72 + 4 * t) + 0.22 * cos(5 * a - 7 * t) + 0.37 * cos(0.79 * a + 2 * t)
      const wall = 0.67 + inset * 0.28
      let x = 28 + Math.min(a, 31) + nx * (1.5 + t * (8 + inset * 2) + wall * sin(10 * t))
      let z = 65.23 + q - nz * (0.1 + 1.36 * t + wall * 0.48 * sin(15 * t)) + inset * 0.37
      const rim = town === 0 ? 38.71 - 0.27 * q : 36.54
      const shoulder = ramp(a, 0, 7) * (1 - ramp(a, 39, 44))
      const y =
        (rim + 0.46 * inset + 1.05 * nx) * (1 - t) * shoulder - 1.2 * t + sin(22 * t + a * 0.66) * 0.44
      if (j === 0) {
        x -= nx * 2
        z += 1.5 * nz
      }
      if (i % 3 === 1 && j === 2 + (i % 6) && y > 15) trees.push([x, y - 1.47, z, 1.7 + abs(inset) * 2.8])
      return [x, y, z]
    })
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  root.add(new T.Mesh(geometry, stone(town)))
  if (trees.length) {
    const grove = new T.InstancedMesh(
      spruce(T, 455, 1),
      new T.MeshLambertMaterial({ vertexColors: true }),
      trees.length
    )
    const model = new T.Object3D()
    trees.forEach(([x, y, z, h], i) => {
      model.position.set(x, y, z)
      model.rotation.y = i * 2.4
      model.scale.setScalar(h)
      model.updateMatrix()
      grove.setMatrixAt(i, model.matrix)
    })
    root.add(grove)
  }
  return root
}
