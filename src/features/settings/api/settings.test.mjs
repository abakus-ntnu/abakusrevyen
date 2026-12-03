import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalUrl = process.env.VITE_SUPABASE_URL
const originalKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
let server
let getSettings
let requests
let respond

before(async () => {
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input)
    requests.push(url)
    return respond(url)
  }
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  ;({ getSettings } = await server.ssrLoadModule('/src/features/settings/api/settings.ts'))
})

beforeEach(() => {
  requests = []
  respond = () => Response.json([])
})

after(async () => {
  globalThis.fetch = originalFetch
  if (originalUrl === undefined) delete process.env.VITE_SUPABASE_URL
  else process.env.VITE_SUPABASE_URL = originalUrl
  if (originalKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = originalKey
  await server?.close()
})

test('preserves JSON values including null and omits missing or RLS-hidden keys', async () => {
  respond = () => Response.json([
    { key: 'test.object', value: { text: 'Test', nested: [1, false, null] } },
    { key: 'test.null', value: null },
    { key: 'test.false', value: false },
    { key: 'test.zero', value: 0 },
    { key: 'test.empty', value: '' },
  ])
  const settings = await getSettings([
    'test.object', 'test.null', 'test.false', 'test.zero', 'test.empty', 'test.missing',
  ])
  assert.deepEqual(settings, {
    'test.object': { text: 'Test', nested: [1, false, null] },
    'test.null': null,
    'test.false': false,
    'test.zero': 0,
    'test.empty': '',
  })
  assert.equal(Object.hasOwn(settings, 'test.missing'), false)
  assert.equal(requests[0].pathname, '/rest/v1/site_settings')
  assert.equal(requests[0].searchParams.get('select'), 'key,value')
  assert.deepEqual([...requests[0].searchParams.keys()].sort(), ['key', 'select'])
})

test('queries each requested key set independently without retaining earlier values', async () => {
  respond = (url) => {
    if (url.searchParams.get('key') === 'in.(test.first)') {
      return Response.json([{ key: 'test.first', value: 'First' }])
    }
    if (url.searchParams.get('key') === 'in.(test.second)') {
      return Response.json([{ key: 'test.second', value: ['Second'] }])
    }
    return Response.json([])
  }
  assert.deepEqual(await getSettings(['test.first']), { 'test.first': 'First' })
  assert.deepEqual(await getSettings(['test.second']), { 'test.second': ['Second'] })
  assert.deepEqual(await getSettings(['test.missing']), {})
})

test('deduplicates keys without mutating caller input', async () => {
  const keys = Object.freeze(['test.first', 'test.first'])
  assert.deepEqual(await getSettings(keys), {})
  assert.equal(requests[0].searchParams.get('key'), 'in.(test.first)')
})

test('returns an empty result without a request for an empty key set', async () => {
  assert.deepEqual(await getSettings([]), {})
  assert.equal(requests.length, 0)
})

test('rejects invalid key sets before making a request', async () => {
  for (const keys of [
    null, undefined, 'test.first', {}, [null], [12], [''], [' test.first'],
    ['Test.first'], ['test.first,private'], ['test.first', 'bad-key'], ['test.first\n'],
    ['test.first\r\n'], Array(1),
  ]) {
    await assert.rejects(getSettings(keys), TypeError)
  }
  assert.equal(requests.length, 0)
})

test('does not return unrequested rows or prototype properties', async () => {
  respond = () => Response.json([
    { key: '__proto__', value: { unexpected: true } },
    { key: 'test.unrequested', value: 'Not requested' },
  ])
  const settings = await getSettings(['__proto__', 'constructor'])
  assert.deepEqual(Object.keys(settings), ['__proto__'])
  assert.deepEqual(settings.__proto__, { unexpected: true })
  assert.equal(Object.hasOwn(settings, 'constructor'), false)
  assert.equal(Object.getPrototypeOf(settings), Object.prototype)
})

test('propagates database errors instead of treating failures as missing settings', async () => {
  respond = () => Response.json(
    { message: 'Settings unavailable', code: '42501' },
    { status: 403 },
  )
  await assert.rejects(getSettings(['test.first']), (error) =>
    error.message === 'Settings unavailable' && error.code === '42501')
})

test('rejects a successful response without row data instead of hiding a backend failure', async () => {
  respond = () => Response.json(null)
  await assert.rejects(getSettings(['test.first']), /settings.*data/i)
})

test('reports missing configuration but still supports an empty key set', async () => {
  const unconfiguredServer = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  unconfiguredServer.config.env.VITE_SUPABASE_URL = ''
  unconfiguredServer.config.env.VITE_SUPABASE_PUBLISHABLE_KEY = ''
  try {
    const { getSettings: unconfiguredGetSettings } = await unconfiguredServer.ssrLoadModule(
      '/src/features/settings/api/settings.ts',
    )
    await assert.rejects(unconfiguredGetSettings(['test.first']), /Supabase is not configured/)
    assert.deepEqual(await unconfiguredGetSettings([]), {})
    assert.equal(requests.length, 0)
  } finally {
    await unconfiguredServer.close()
  }
})
