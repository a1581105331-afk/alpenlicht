/** @file 从 src 构建浏览器资源和街道碰撞数据。请在项目根目录通过 npm run build 执行。 */
import { places, attribution } from './src/activities/summit-places.js'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
// 分享爬虫直接读取静态 HTML。只接受部署方显式指定的站点地址，避免把主机信息写入源码。
const shareOrigin = process.env.SHARE_ORIGIN?.trim() || ''
if (shareOrigin && (!shareOrigin.startsWith('https://') || new URL(shareOrigin).origin !== shareOrigin))
  throw new Error('SHARE_ORIGIN 需为完整 HTTPS 站点地址，末尾不加斜杠')
await rm('dist', { force: true, recursive: true })
await mkdir('dist/assets', { recursive: true })
/**
 * 为图片和配乐添加内容指纹。多个客户端可以长期缓存未变化的同名文件。
 * @param {string} file 相对 src/assets 的文件名，不含后缀。
 * @param {string} [ext] 资源后缀，默认为 .webp。
 * @returns {Promise<string>} 可写入浏览器入口的站内绝对路径。
 * @throws {Error} 素材缺失或写入构建目录失败。
 */
async function asset(file, ext = '.webp') {
  const bytes = await readFile('src/assets/' + file + ext)
  return writeAsset(file.split('/').pop(), ext, bytes)
}

/**
 * 写入预处理过的静态资源，避免客户端缓存混用不同版本。
 * @param {string} base 资源名称。
 * @param {string} ext 含点的扩展名。
 * @param {Buffer} bytes 文件内容。
 * @returns {Promise<string>} 带内容指纹的站内路径。
 */
async function writeAsset(base, ext, bytes) {
  const name = 'assets/' + base + '-' + createHash('sha256').update(bytes).digest('hex').slice(0, 12) + ext
  await writeFile('dist/' + name, bytes)
  return '/' + name
}
const panoramas = await Promise.all(['spitz', 'tal', 'wald'].map((n) => asset('mountains/' + n)))
// 实拍只在走到对应机位时请求。归属清单与取景器共用来源，打包时写入实际文件名。
const scenery = {}
const credits = [
  'Alpenlicht | Swiss photo locations',
  'Individual photo licenses apply separately from the MIT code.',
]
for (const place of places.flat()) {
  const url = await asset('views/' + place.file)
  scenery[place.file] = url
  credits.push(url + ' · ' + place.name + '\n' + attribution(place))
}
await writeFile('dist/PHOTOGRAPHS.txt', credits.join('\n\n') + '\n')
const posters = await Promise.all(['lookout', 'bridge', 'rink'].map((n) => asset(n)))
const cover = await asset('share', '.jpg')
const tracks = {}
for (const name of ['summit', 'valley', 'pines', 'cabin', 'ski', 'river', 'curl']) {
  tracks[name] = await asset('music/' + name, '.mp3')
}
/*
 * 在构建机上执行一次街景生成。碰撞范围只依赖几何数据，画布在这里无需绘制纹理。
 * 服务端读取同一批障碍物的矩形和朝向，即可判定雪球是否撞墙，无需加载 Three.js。
 */
const noop = () => {}
const ctx = new Proxy(
  {
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: [] }),
  },
  { get: (o, k) => o[k] ?? noop }
)
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
const { makeWorld } = await import('./src/world/world.js')
const { sampleSolids } = await import('./src/world/solids.js')
const streets = [],
  grids = []
for (let t = 0; t < 3; t++) {
  const world = makeWorld(t, () => false)
  // 数组顺序与 snow-flight.js 的 clearLength 一致，依次为中心、半边长、朝向余弦和正弦。
  const bounds = world.colliders.map(({ x, z, rx, rz, cs, sn }) =>
    [x, z, rx, rz, cs, sn].map((v) => +v.toFixed(5))
  )
  streets.push(bounds)
  // 浏览器按镇加载一份压缩位图，避免用户首次切到第三人称时遍历整个场景。
  const grid = gzipSync(sampleSolids(world.solids(), world.heightAt), { level: 9 })
  grids.push(await writeAsset('camera', '.grid', grid))
  world.dispose()
}
await writeFile('dist/street-bounds.dat', JSON.stringify(streets))
const res = await build({
  entryPoints: ['src/main.js'],
  outdir: 'dist/assets',
  bundle: true,
  minify: true,
  format: 'esm',
  splitting: true,
  target: 'es2022',
  loader: { '.wasm': 'binary' },
  legalComments: 'inline',
  entryNames: '[name]-[hash]',
  chunkNames: '[name]-[hash]',
  metafile: true,
  define: {
    // 常量字符串留在按需加载的观景模块，避免打包器把目录提升到首页公共块。
    SCENERY_JSON: JSON.stringify(JSON.stringify(scenery)),
    POSTERS: JSON.stringify(posters),
    PANORAMAS: JSON.stringify(panoramas),
    CAMERA_GRIDS: JSON.stringify(grids),
    MUSIC_TRACKS: JSON.stringify(tracks),
  },
})
const keys = Object.keys(res.metafile.outputs)
// 按需加载的模块也会产出样式文件，次序随模块数量变化，因此按入口名称查找。
const [js, css] = ['.js', '.css'].map((ext) => keys.find((k) => k.includes('/main-') && k.endsWith(ext)))
const html = (await readFile('src/index.html', 'utf8'))
  .replaceAll('SHARE_ORIGIN/', () => shareOrigin + '/')
  .replaceAll('SHARE_FILE', cover.slice(1))
  .replace('SCRIPT_FILE', js.slice(4))
  .replace('STYLE_FILE', css.slice(4))
await writeFile('dist/index.html', html)
await writeFile('dist/robots.txt', 'User-agent: *\nDisallow: /api/\n')
// 部署包只需携带 dist 目录中的静态文件，因此项目和第三方许可一并复制到这里。
await copyFile('LICENSE', 'dist/LICENSE.txt')
await copyFile('node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt')
await copyFile('node_modules/@jsquash/webp/LICENSE', 'dist/JSQUASH-LICENSE.txt')
await copyFile('node_modules/@jsquash/webp/codec/LICENSE.codec.md', 'dist/LIBWEBP-LICENSE.txt')
for (const file of [...keys, 'dist/index.html']) {
  const b = await readFile(file),
    gz = gzipSync(b, { level: 9 })
  await writeFile(file + '.gz', gz)
  console.log(file, b.length, 'bytes, gzipped', gz.length)
}
