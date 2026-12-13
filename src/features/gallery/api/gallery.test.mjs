import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalUrl = process.env.VITE_SUPABASE_URL
const originalKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
let server
let gallery
let viewer
let responseStatus = 200

const albums = [{
  id: 'album-1',
  slug: 'test',
  title: 'Testalbum',
  description: null,
  published_at: '2026-01-01T00:00:00Z',
  sort_order: 2,
  gallery_photos: [
    { id: 'photo-2', storage_path: 'images/gallery/two.webp', alt_text: 'Andre bilde', caption: null, sort_order: 2 },
    { id: 'photo-1', storage_path: 'images/gallery/one.webp', alt_text: null, caption: 'Første bilde', sort_order: 1 },
  ],
}]

before(async () => {
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input)
    if (responseStatus !== 200) {
      return Response.json({ message: 'Database unavailable' }, { status: responseStatus })
    }
    const slug = url.searchParams.get('slug')
    return Response.json(slug ? albums.filter((album) => slug === `eq.${album.slug}`) : albums)
  }
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  gallery = await server.ssrLoadModule('/src/features/gallery/api/gallery.ts')
  viewer = await server.ssrLoadModule('/src/features/gallery/viewer-state.ts')
})

after(async () => {
  globalThis.fetch = originalFetch
  if (originalUrl === undefined) delete process.env.VITE_SUPABASE_URL
  else process.env.VITE_SUPABASE_URL = originalUrl
  if (originalKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = originalKey
  await server?.close()
})

test('albums contain ordered photos with media URLs and metadata', async () => {
  const result = await gallery.listAlbums()
  assert.equal(result.length, 1)
  assert.deepEqual(result[0].photos.map((photo) => photo.id), ['photo-1', 'photo-2'])
  assert.match(result[0].photos[0].url, /\/images\/gallery\/one\.webp$/)
  assert.equal(result[0].photos[0].caption, 'Første bilde')
  assert.equal(result[0].photos[0].altText, null)
})

test('getAlbum finds an album by slug and returns null for an unknown slug', async () => {
  assert.equal((await gallery.getAlbum('test')).title, 'Testalbum')
  assert.equal(await gallery.getAlbum('missing'), null)
})

test('database failures are propagated rather than reported as an empty gallery', async () => {
  responseStatus = 400
  try {
    await assert.rejects(gallery.listAlbums(), (error) => error.message === 'Database unavailable')
  } finally {
    responseStatus = 200
  }
})

test('viewer opens a photo and navigates only within its album', () => {
  const album = { title: 'Testalbum', photos: [{ id: 'one' }, { id: 'two' }] }
  const open = viewer.viewerReducer(null, { type: 'open', album, index: 0 })
  assert.equal(open.album.photos[open.index].id, 'one')
  assert.equal(viewer.viewerReducer(open, { type: 'previous' }).index, 0)
  const next = viewer.viewerReducer(open, { type: 'next' })
  assert.equal(next.album.photos[next.index].id, 'two')
  assert.equal(viewer.viewerReducer(next, { type: 'next' }).index, 1)
  assert.equal(viewer.viewerReducer(next, { type: 'previous' }).index, 0)
})

test('viewer resets zoom when navigating and closes', () => {
  const album = { title: 'Testalbum', photos: [{ id: 'one' }, { id: 'two' }] }
  const open = viewer.viewerReducer(null, { type: 'open', album, index: 0 })
  const zoomed = viewer.viewerReducer(open, { type: 'toggle-zoom' })
  assert.equal(zoomed.zoomed, true)
  assert.equal(viewer.viewerReducer(zoomed, { type: 'next' }).zoomed, false)
  assert.equal(viewer.viewerReducer(zoomed, { type: 'toggle-zoom' }).zoomed, false)
  assert.equal(viewer.viewerReducer(zoomed, { type: 'close' }), null)
})

test('photo rows always fill the six-column grid', async () => {
  const { photoSpan } = await server.ssrLoadModule('/src/features/gallery/photo-span.ts')
  const spans = (total) => Array.from({ length: total }, (_, index) => photoSpan(index, total))
  assert.deepEqual(spans(6), [6, 3, 3, 2, 2, 2])
  assert.deepEqual(spans(2), [6, 6])
  for (let total = 1; total <= 30; total++) {
    assert.equal(spans(total).reduce((sum, span) => sum + span, 0) % 6, 0)
  }
})
