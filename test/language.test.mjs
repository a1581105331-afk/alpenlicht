/** @file 地区推荐、用户选择和动态插值的边界条件。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseLanguage, t, messages, locale } from '../src/i18n.js'

test('language override takes precedence over region, browser resolves multilingual regions', () => {
  assert.equal(locale, 'zh-Hans')
  assert.equal(chooseLanguage(null, 'it', ['de'], ['fr']), 'it')
  assert.equal(chooseLanguage('de-CH', null, ['zh-Hant'], ['fr']), 'de')
  assert.equal(chooseLanguage(null, null, ['fr-CA'], ['it']), 'it')
  assert.equal(chooseLanguage(null, null, ['en', 'it-CH'], ['de', 'fr', 'it']), 'it')
  assert.equal(chooseLanguage(null, null, ['nl-NL'], ['de', 'fr', 'it']), 'de')
  assert.equal(chooseLanguage('bad', '?', ['zh-TW'], []), 'zh-Hans')
  assert.equal(chooseLanguage(null, null, ['es-MX'], ['bad']), 'en')
})
test('user text stays literal and substitution works for zeroes and reordered arguments', () => {
  const raw = '🎄 雪狐 · {1} $& <3'
  assert.equal(t('{1} · {0}', '', '', '', '', raw, 0), '0 · ' + raw)
  const lookup = messages([['{0}', '{0}', '{0}', '{0}', '{0}']])
  assert.equal(lookup('{0}', raw), raw)
  assert.equal(lookup('untouched'), 'untouched')
})
test('manual choice is saved without a lookup and resuming the town is one-time', async (t) => {
  const data = new Map()
  const store = {
    setItem: (key, value) => data.set(key, value),
    getItem: (key) => data.get(key) || null,
    removeItem: (key) => data.delete(key),
  }
  const prev = globalThis.window
  const original = globalThis.fetch
  t.after(() => {
    if (prev === undefined) delete globalThis.window
    else globalThis.window = prev
    globalThis.fetch = original
  })
  let url = new URL('https://example.invalid/?via=hello')
  globalThis.window = {
    navigator: { languages: ['it-IT'] },
    localStorage: store,
    sessionStorage: store,
    location: {
      search: url.search,
      href: url.href,
      replace: (next) => {
        url = next
      },
    },
  }
  let calls = 0
  globalThis.fetch = async (path, options) => {
    calls++
    assert.equal(path, '/api/language')
    assert.equal(options.credentials, 'omit')
    return Response.json({ languages: ['fr'] })
  }
  const first = await import('../src/i18n.js?first')
  assert.equal(first.locale, 'fr')
  first.changeLanguage('de', 2, true)
  assert.equal(url.searchParams.get('via'), 'hello')
  assert.equal(url.searchParams.get('lang'), 'de')
  const second = await import('../src/i18n.js?second')
  assert.equal(second.locale, 'de')
  assert.equal(calls, 1)
  assert.deepEqual(second.resumeLanguage(), { town: 2, walking: true, next: 'de' })
  assert.equal(second.resumeLanguage(), null)
  store.removeItem('alpen.language.v1')
  globalThis.fetch = async () => {
    throw Error('offline')
  }
  const offline = await import('../src/i18n.js?offline')
  assert.equal(offline.locale, 'it')
})
