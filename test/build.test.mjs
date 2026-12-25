/** @file 检查提交的 dist 能否直接运行：页面引用主样式和主脚本，3D 小屋只在进屋时加载。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8')

test('the page links the main bundle, whose styles cover the street and the 3D room', () => {
  const html = read('index.html')
  const [, css] = html.match(/rel="stylesheet" href="\/(assets\/main-[^"]+\.css)"/)
  const [, js] = html.match(/src="\/(assets\/main-[^"]+\.js)"/)
  const styles = read(css)
  for (const name of ['#notify', '.lumi-room', '.r-walk']) assert.ok(styles.includes(name), name)
  assert.ok(read(js).length > 1000)
})

test('the 3D room is a separate chunk that the page does not load at startup', () => {
  const html = read('index.html')
  const [, main] = html.match(/src="\/(assets\/main-[^"]+\.js)"/)
  assert.doesNotMatch(html, /room3d/)
  assert.doesNotMatch(read(main), /room3d-/)
  const room = read(main).match(/room-[A-Z0-9]+\.js/)[0]
  const chunk = read('assets/' + room).match(/room3d-[A-Z0-9]+\.js/)[0]
  assert.ok(existsSync(new URL('../dist/assets/' + chunk, import.meta.url)))
})
