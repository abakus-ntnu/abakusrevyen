import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let streams
let section
let requests
let failure
const id = '11111111-1111-4111-8111-111111111111'
const row = {
  id, revue_id: 'revue-1', slug: 'premiere', title: 'Premiere',
  description: null, thumbnail_path: null, status: 'scheduled',
  starts_at: '2026-03-01T18:00:00Z', ends_at: null,
  visible_from: '2026-01-01T00:00:00Z', visible_until: null,
  revues: { revue_prices: [
    { user_type: 'student', amount: 12500, currency: 'nok' },
    { user_type: 'external', amount: 20000, currency: 'nok' },
  ] },
}

before(async () => {
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  streams = await server.ssrLoadModule('/src/features/streams/api/streams.ts')
  section = await server.ssrLoadModule('/src/features/streams/components/stream-list.tsx')
})

after(async () => { await server?.close() })

function client() {
  requests = []
  failure = false
  return createClient('https://test.supabase.co', 'sb_publishable_test', {
    global: { fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : input)
      requests.push(url)
      if (failure) return Response.json({ message: 'Database unavailable' }, { status: 500 })
      const slug = url.searchParams.get('slug')
      return Response.json(slug && slug !== 'eq.premiere' ? [] : [row])
    } },
  })
}

test('reads public metadata and both revue price categories without inferring eligibility', async () => {
  const api = streams.createStreamsApi(client())
  const [stream] = await api.listStreams()
  assert.equal(stream.title, 'Premiere')
  assert.deepEqual(stream.prices, [
    { userType: 'student', amount: 12500, currency: 'nok' },
    { userType: 'external', amount: 20000, currency: 'nok' },
  ])
  assert.match(requests[0].searchParams.get('select'), /revue_prices/)
  assert.doesNotMatch(requests[0].searchParams.get('select'), /playback|token|profile/)
  assert.equal(requests[0].searchParams.has('visible_from'), false)
})

test('getStream handles missing or RLS-hidden rows and absent price data', async () => {
  const api = streams.createStreamsApi(client())
  assert.equal(await api.getStream('missing'), null)
  const original = row.revues
  row.revues = null
  try { assert.deepEqual((await api.getStream('premiere')).prices, []) }
  finally { row.revues = original }
})

test('database errors are not mistaken for an empty list or missing stream', async () => {
  const api = streams.createStreamsApi(client())
  failure = true
  await assert.rejects(api.listStreams(), /Kunne ikke hente sendinger/)
  await assert.rejects(api.getStream('premiere'), /Kunne ikke hente sendingen/)
})

test('subscription filters the stream, signals changes and errors, and cleans up once', () => {
  let handler
  let onStatus
  let removed = 0
  let filter
  const channel = {
    on(_event, config, callback) { filter = config; handler = callback; return this },
    subscribe(callback) { onStatus = callback; return this },
  }
  const api = streams.createStreamsApi({
    channel() { return channel },
    removeChannel(value) { assert.equal(value, channel); removed++; return Promise.resolve('ok') },
  })
  let changes = 0
  const errors = []
  const unsubscribe = api.subscribeStreamStatus(id, () => changes++, (error) => errors.push(error.message))
  assert.equal(filter.filter, `id=eq.${id}`)
  assert.equal(filter.event, 'UPDATE')
  handler({ new: { id, status: 'live' } })
  assert.equal(changes, 1)
  onStatus('CHANNEL_ERROR')
  onStatus('TIMED_OUT')
  assert.equal(errors.length, 2)
  unsubscribe()
  unsubscribe()
  handler({ new: { id, status: 'ended' } })
  onStatus('CHANNEL_ERROR')
  assert.equal(changes, 1)
  assert.equal(errors.length, 2)
  assert.equal(removed, 1)
})

test('unconfigured client reports configuration errors instead of empty results', async () => {
  const api = streams.createStreamsApi(null)
  await assert.rejects(api.listStreams(), /Supabase er ikke konfigurert/)
  await assert.rejects(api.getStream('premiere'), /Supabase er ikke konfigurert/)
  assert.throws(() => api.subscribeStreamStatus(id, () => {}), /Supabase er ikke konfigurert/)
  assert.throws(() => streams.createStreamsApi({}).subscribeStreamStatus('bad,filter', () => {}), /Ugyldig/)
})

test('cleanup reports rejected and unsuccessful removeChannel results after unsubscribe', async () => {
  for (const result of ['error', 'timed out', new Error('network failure')]) {
    const channel = {
      on() { return this },
      subscribe() { return this },
    }
    const errors = []
    const api = streams.createStreamsApi({
      channel() { return channel },
      removeChannel() { return result instanceof Error ? Promise.reject(result) : Promise.resolve(result) },
    })
    api.subscribeStreamStatus(id, () => {}, (error) => errors.push(error.message))()
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(errors, ['Kunne ikke avslutte abonnementet på sendestatus.'])
  }
})

test('cleanup reports failures even without an error callback', async () => {
  const channel = { on() { return this }, subscribe() { return this } }
  const originalError = console.error
  const errors = []
  console.error = (...args) => errors.push(args)
  try {
    const api = streams.createStreamsApi({
      channel() { return channel },
      removeChannel() { return Promise.reject(new Error('network failure')) },
    })
    api.subscribeStreamStatus(id, () => {})()
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(errors.length, 1)
  } finally { console.error = originalError }
})

test('a failed subscription setup still removes its channel and reports cleanup errors', async () => {
  const channel = { on() { return this }, subscribe() { throw new Error('setup failed') } }
  const errors = []
  let removed = 0
  const api = streams.createStreamsApi({
    channel() { return channel },
    removeChannel() { removed++; return Promise.reject(new Error('cleanup failed')) },
  })
  assert.throws(() => api.subscribeStreamStatus(id, () => {}, (error) => errors.push(error.message)), /setup failed/)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(removed, 1)
  assert.deepEqual(errors, ['Kunne ikke avslutte abonnementet på sendestatus.'])
})

test('stream watcher reports setup failures and late cleanup errors', async () => {
  const { watchStreamStatuses } = await server.ssrLoadModule('/src/features/streams/hooks/watch-stream-statuses.ts')
  const errors = []
  let reportLateError
  let stopped = 0
  const stop = watchStreamStatuses(
    ['first', 'second'],
    (_id, _onChange, onError) => {
      if (_id === 'second') throw new Error('setup failed')
      reportLateError = onError
      return () => { stopped++ }
    },
    () => {},
    (id, error) => errors.push([id, error.message]),
    () => {},
  )
  assert.deepEqual(errors, [['second', 'Kunne ikke starte abonnementet på sendestatus.']])
  stop()
  reportLateError(new Error('cleanup failed'))
  assert.equal(stopped, 1)
  assert.deepEqual(errors[1], ['first', 'cleanup failed'])
})

test('stream list distinguishes loading, empty and failed requests', () => {
  const render = (state) => renderToStaticMarkup(React.createElement(section.StreamList, { state, onRetry() {} }))
  assert.match(render({ status: 'loading' }), /Henter sendinger/)
  assert.match(render({ status: 'ready', streams: [], realtimeError: false }), /Ingen sendinger/)
  assert.match(render({ status: 'error' }), /Kunne ikke hente sendinger/)
  assert.match(render({ status: 'error', message: 'Supabase er ikke konfigurert.' }), /Supabase er ikke konfigurert/)
})

test('stream list shows Norwegian time, public price categories and preview markers', async () => {
  const [stream] = await streams.createStreamsApi(client()).listStreams()
  stream.visibleFrom = null
  const html = renderToStaticMarkup(React.createElement(section.StreamList, {
    state: { status: 'ready', streams: [stream], realtimeError: true }, onRetry() {},
  }))
  assert.match(html, /Premiere/)
  assert.match(html, /19:00/)
  assert.match(html, /Student/)
  assert.match(html, /Ordinær/)
  assert.match(html, /Forhåndsvisning/)
  assert.match(html, /ikke oppdateres automatisk/)
  assert.doesNotMatch(html, /Kjøp tilgang/)
})
