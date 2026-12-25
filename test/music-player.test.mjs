/** @file 场景配乐回归测试。使用可控的解码时序和播放记录，无需音频设备。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as settle } from 'node:timers/promises'
import { createPlayer, musicScene } from '../src/music-player.js'

const tracks = Object.fromEntries(
  ['summit', 'valley', 'pines', 'cabin', 'ski', 'river', 'curl'].map((name) => [name, '/' + name + '.mp3'])
)

// 只记录浏览器接口的调用，不创建真实音频上下文。
function rig(options = {}) {
  const sources = [],
    loads = [],
    events = [],
    storage = new Map()
  const context = {
    state: 'suspended',
    currentTime: 0,
    async resume() {
      this.state = 'running'
    },
    async suspend() {
      this.state = 'suspended'
    },
    async decodeAudioData(file) {
      return { file, duration: 40 }
    },
    createGain() {
      return {
        connect() {},
        disconnect() {},
        gain: {
          cancelScheduledValues() {},
          setTargetAtTime(value) {
            this.value = value
          },
          setValueAtTime(value) {
            this.value = value
          },
          linearRampToValueAtTime(value, time) {
            this.ramp = [value, time]
          },
        },
      }
    },
    createBufferSource() {
      const source = {
        connect(node) {
          this.node = node
        },
        disconnect() {},
        start(time, offset) {
          this.offset = offset
          sources.push(this)
        },
        stop(time) {
          this.stopTime = time
        },
      }
      return source
    },
  }
  const player = createPlayer({
    tracks,
    notify: (state) => events.push(state),
    createContext: () => context,
    getStorage: () => ({
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    }),
    request: async (file, { signal }) => {
      loads.push({ file, signal })
      return { ok: true, arrayBuffer: async () => file }
    },
    ...options,
  })
  return { player, context, events, sources, loads, storage }
}

test('town, room, ski and winter activities have separate music', () => {
  assert.deepEqual(
    [0, 1, 2].map((town) => musicScene({ town })),
    ['summit', 'valley', 'pines']
  )
  assert.equal(musicScene({ town: 2, room: true }), 'cabin')
  assert.equal(musicScene({ town: 1, race: true }), 'ski')
  assert.equal(musicScene({ town: 1, winter: true }), 'river')
  assert.equal(musicScene({ town: 2, winter: true }), 'curl')
})

test('first interaction starts only the selected music, then crossfades and resumes the old position', async () => {
  const { player, loads, sources, context, events } = rig()
  player.sync('summit')
  player.sync('valley')
  assert.equal(loads.length, 0)
  assert.equal(player.status(), 'waiting')
  player.unlock()
  player.unlock()
  await settle()
  assert.deepEqual(
    loads.map((l) => l.file),
    ['/valley.mp3']
  )
  assert.equal(sources[0].loop, true)
  assert.equal(events.at(-1).title, '霞谷灯影')
  context.currentTime = 43
  player.sync('river')
  await settle()
  assert.equal(sources[0].stopTime, 44.4)
  assert.deepEqual(sources[0].node.gain.ramp, [0, 44.4])
  assert.deepEqual(sources[1].node.gain.ramp, [1, 44.4])
  context.currentTime = 43.7
  player.sync('valley')
  player.sync('valley')
  await settle()
  assert.equal(loads.length, 2)
  assert.equal(sources.length, 3)
  assert.equal(sources[2].offset, 3)
  assert.equal(sources[2].buffer, sources[0].buffer)
})

test('late decoding cannot play a previous scene or override mute', async () => {
  const { player, sources, context, loads } = rig()
  const deferred = []
  context.decodeAudioData = (file) =>
    new Promise((resolve) => deferred.push(() => resolve({ file, duration: 42 })))
  player.sync('cabin')
  player.unlock()
  await settle()
  player.sync('curl')
  assert.ok(loads[0].signal.aborted)
  await settle()
  deferred[1]()
  await settle()
  deferred[0]()
  await settle()
  assert.deepEqual(
    sources.map((s) => s.buffer.file),
    ['/curl.mp3']
  )
  player.sync('ski')
  await settle()
  player.toggle()
  deferred[2]()
  await settle()
  assert.equal(sources.length, 1)
  assert.equal(player.status(), 'muted')
  assert.equal(context.state, 'suspended')
})

test('page hiding suspends playback and quiet mode changes do not reload the current track', async () => {
  const { player, context, loads, sources } = rig()
  player.sync('curl')
  player.unlock()
  await settle()
  player.sync('curl', false, true)
  player.sync('curl', true, true)
  assert.equal(context.state, 'suspended')
  assert.equal(player.status(), 'paused')
  player.sync('curl', false, false)
  await settle()
  assert.equal(context.state, 'running')
  assert.equal(loads.length, 1)
  assert.equal(sources.length, 1)
  player.sync('pines', true)
  assert.equal(loads.length, 1)
  player.sync('pines')
  await settle()
  assert.equal(sources[1].buffer.file, '/pines.mp3')
})

test('saved mute, zero volume, data saver and unavailable storage do not force playback', async () => {
  const { player, events, loads } = rig({
    getStorage: () => ({ getItem: () => '{"volume":0.25,"enabled":false}' }),
  })
  player.sync('ski')
  player.unlock()
  assert.equal(loads.length, 0)
  assert.equal(events.at(-1).volume, 0.25)
  player.setVolume(0.44)
  await settle()
  assert.equal(player.status(), 'playing')
  player.setVolume(0)
  assert.equal(player.status(), 'muted')
  const guest = rig({
    saveData: true,
    getStorage() {
      throw new Error('disabled')
    },
  })
  guest.player.sync('summit')
  guest.player.unlock()
  assert.equal(guest.loads.length, 0)
  guest.player.toggle()
  await settle()
  assert.equal(guest.player.status(), 'playing')
})

test('failed fetch can be retried explicitly and missing Web Audio never blocks gameplay', async () => {
  let calls = 0
  const { player } = rig({ request: async (file) => ({ ok: ++calls > 1, arrayBuffer: async () => file }) })
  player.sync('summit')
  player.unlock()
  await settle()
  assert.equal(player.status(), 'error')
  player.sync('summit')
  assert.equal(calls, 1)
  player.toggle()
  await settle()
  assert.equal(player.status(), 'playing')
  const unsupported = rig({
    createContext() {
      throw new Error('no audio')
    },
  })
  unsupported.player.sync('ski')
  unsupported.player.unlock()
  assert.equal(unsupported.player.status(), 'error')
  assert.equal(unsupported.loads.length, 0)
})
