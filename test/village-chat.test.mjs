/** @file 浏览器聊天快捷键、输入法和跨镇异步回执的回归测试。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { villageChat } from '../src/village-chat.js'

// 仅提供输入框和快捷键用到的 DOM 接口，测试无需 WebGL 或真实网络。
function setup(t) {
  const nodes = new Map()
  const query = (selector) => {
    if (!nodes.has(selector)) nodes.set(selector, new EventTarget())
    return nodes.get(selector)
  }
  const form = query('form'),
    input = query('input'),
    box = query('#townChat'),
    doc = query('document')
  const emit = (node, type) => node.dispatchEvent(new Event(type, { cancelable: true }))
  const key = (target, key = 'Enter', options = {}) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...options })
    Object.defineProperty(event, 'target', { value: target })
    return (target === input ? box : doc).dispatchEvent(event)
  }
  form.hidden = true
  form.requestSubmit = () => emit(form, 'submit')
  input.focus = () => (doc.activeElement = input)
  input.blur = () => (doc.activeElement = null)
  query('#openChat').setAttribute = () => {}
  query('#chatHistory').replaceChildren = () => {}
  Object.assign(box, {
    querySelector: query,
    classList: { toggle() {} },
    setAttribute() {},
    contains: (node) => node === input,
  })
  Object.assign(doc, {
    body: { append() {} },
    closest: () => null,
    getElementById: () => box,
    createElement: () => ({}),
  })
  const globals = {
    document: doc,
    window: {},
    ResizeObserver: class {
      observe() {}
    },
  }
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous)
      else delete globalThis[name]
    })
  }
  const sent = []
  const state = { town: 0, available: true }
  const chat = villageChat({
    available: () => state.available,
    current: () => state,
    stop() {},
    send(text) {
      sent.push(text)
      return state.response
    },
  })
  chat.connection('abc')
  const type = (text) => {
    input.value = text
    emit(input, 'input')
  }
  return { chat, sent, key, emit, doc, form, input, state, type, query }
}

test('Enter opens and sends once, IME and repeat do not submit, Escape preserves the draft', async (t) => {
  const { doc, key, emit, input, sent, type, form, state } = setup(t)
  state.available = false
  assert.ok(key(doc))
  assert.ok(form.hidden)
  state.available = true
  assert.equal(key(doc), false)
  assert.equal(doc.activeElement, input)
  type('  圣诞快乐！  ')
  emit(input, 'compositionstart')
  key(input)
  emit(input, 'compositionend')
  for (const options of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }])
    key(input, 'Enter', options)
  assert.deepEqual(sent, [])
  key(input, 'Escape')
  assert.ok(form.hidden)
  key(doc)
  key(input)
  key(input)
  await Promise.resolve()
  assert.deepEqual(sent, ['圣诞快乐！'])
  assert.equal(input.value, '')
  assert.ok(form.hidden)
  assert.equal(doc.activeElement, null)
})

test('a failed send keeps the draft and a late response cannot change another town', async (t) => {
  const { state, chat, key, doc, type, input, form, query } = setup(t)
  key(doc)
  type('🌲'.repeat(121))
  assert.ok(query('form button').disabled)
  type('test')
  state.response = Promise.reject(new Error('slow down'))
  key(input)
  await Promise.resolve()
  assert.equal(input.value, 'test')
  assert.equal(query('.chatError').textContent, 'slow down')
  const pending = Promise.withResolvers()
  state.response = pending.promise
  key(input)
  state.town++
  chat.connection('xyz')
  assert.ok(form.hidden)
  assert.equal(input.value, '')
  key(doc)
  type('test')
  pending.resolve()
  await Promise.resolve()
  assert.equal(input.value, 'test')
  assert.equal(form.hidden, false)
})
