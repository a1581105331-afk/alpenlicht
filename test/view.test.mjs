/** @file 验证街上和小屋共用同一个视角选择，并兼容禁用本地存储的浏览器。 */
import test from 'node:test'
import assert from 'node:assert/strict'

const load = (name) => import('../src/world/view.js?' + name)

test('the choice starts in first person and is remembered', async (t) => {
  const saved = new Map()
  globalThis.localStorage = {
    getItem: (k) => saved.get(k) ?? null,
    setItem: (k, v) => saved.set(k, String(v)),
  }
  t.after(() => delete globalThis.localStorage)
  const first = await load('fresh')
  assert.equal(first.thirdPerson(), false)
  assert.equal(first.chooseView(true), true)
  assert.equal(first.thirdPerson(), true)
  const again = await load('again')
  assert.equal(again.thirdPerson(), true)
  again.chooseView(false)
  assert.equal((await load('back')).thirdPerson(), false)
})

test('a browser without storage can still switch', async (t) => {
  const refuse = () => {
    throw new Error('blocked')
  }
  globalThis.localStorage = { getItem: refuse, setItem: refuse }
  t.after(() => delete globalThis.localStorage)
  const view = await load('blocked')
  assert.equal(view.thirdPerson(), false)
  assert.equal(view.chooseView(true), true)
  assert.equal(view.thirdPerson(), true)
})
