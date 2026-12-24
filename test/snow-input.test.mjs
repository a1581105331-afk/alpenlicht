/** @file 通过模拟键盘和触摸事件验证快投、瞄准、取消及重复输入。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { throwControl } from '../src/activities/snow-input.js'

function setup(t) {
  const previous = [globalThis.window, globalThis.document]
  const button = new EventTarget(),
    win = (globalThis.window = new EventTarget())
  globalThis.document = { getElementById: () => ({ classList: { remove() {} } }) }
  t.after(() => {
    ;[globalThis.window, globalThis.document] = previous
  })
  button.setPointerCapture = () => {}
  const fired = [],
    turned = []
  let now = 0
  const control = throwControl({
    button,
    allowed: () => true,
    prepare: () => true,
    fire: (p) => fired.push(p),
    turn: (x, y) => turned.push([x, y]),
    now: () => now,
  })
  const down = (code = 'Space', repeat = false) => control.key({ code, repeat, preventDefault() {} })
  const send = (target, name, extra) => target.dispatchEvent(Object.assign(new Event(name), extra))
  const release = () => send(win, 'keyup', { code: 'Space' })
  const pointer = (type, x = 50, y = 60, id = 4) =>
    send(type === 'pointermove' ? win : button, type, {
      pointerType: 'touch',
      pointerId: id,
      clientX: x,
      clientY: y,
      button: 0,
    })
  return {
    control,
    fired,
    turned,
    down,
    release,
    pointer,
    advance: (ms) => (now += ms),
    click: () => send(button, 'click', { detail: 1 }),
  }
}

test('space tap fires on release and a long hold aims without automatic repeats', (t) => {
  const { control, fired, down, release, advance } = setup(t)
  down()
  advance(62)
  release()
  assert.deepEqual(fired, [false])
  down()
  advance(400)
  down('Space', true)
  assert.ok(control.aiming())
  assert.deepEqual(fired, [false])
  release()
  release()
  assert.deepEqual(fired, [false, true])
  down()
  advance(400)
  down('Escape')
  release()
  assert.deepEqual(fired, [false, true])
})
test('touch drag changes aim, firing once on release and never after cancellation', (t) => {
  const { control, fired, turned, pointer, click } = setup(t)
  pointer('pointerdown')
  pointer('pointermove', 72, 39)
  pointer('pointerup', 0, 0, 2)
  assert.ok(control.aiming())
  assert.ok(turned[0][0] < 0 && turned[0][1] > 0)
  pointer('pointerup')
  click()
  pointer('pointerdown')
  pointer('pointercancel')
  pointer('pointerup')
  pointer('pointerdown')
  control.cancel()
  pointer('pointerup')
  assert.deepEqual(fired, [true])
})
