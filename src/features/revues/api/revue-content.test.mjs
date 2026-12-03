import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalUrl = process.env.VITE_SUPABASE_URL
const originalKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
let server
let getRevueContent
let responseStatus = 200

const revue = {
  id: 'revue-1', year: 2025, slug: 'test', teaser: null, name_reveal_at: '2025-01-01',
  revue_details: { name: 'Testrevy', tagline: 'En tagline', description: 'En beskrivelse', poster_path: 'images/poster.webp' },
  revue_leaders: [
    { id: 'leader-2', name: 'Testperson To', role: 'Nestleder', sort_order: 2 },
    { id: 'leader-1', name: 'Testperson En', role: 'Revysjef', sort_order: 1 },
  ],
  revue_videos: [{ id: 'video-1', title: 'Forestilling', kind: 'full', sort_order: 1, video_sources: [{ youtube_video_id: 'test-video' }] }],
  revue_playlists: { youtube_playlist_id: 'test-list' },
  gallery_albums: [{
    id: 'album-1', slug: 'testalbum', title: 'Testalbum', description: null, sort_order: 1,
    gallery_photos: [
      { id: 'photo-2', storage_path: 'images/two.webp', alt_text: null, caption: null, sort_order: 2 },
      { id: 'photo-1', storage_path: 'images/one.webp', alt_text: 'Et bilde', caption: 'Bildetekst', sort_order: 1 },
    ],
  }],
}

before(async () => {
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
  globalThis.fetch = async (input) => {
    if (responseStatus !== 200) return Response.json({ message: 'Database unavailable' }, { status: responseStatus })
    const url = new URL(input instanceof Request ? input.url : input)
    if (url.searchParams.get('year') === 'eq.2025') return Response.json([revue])
    if (url.searchParams.get('year') === 'eq.2027') {
      return Response.json([{ ...revue, year: 2027, revue_details: null, revue_leaders: [], revue_videos: [], revue_playlists: null, gallery_albums: [] }])
    }
    return Response.json([])
  }
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  ;({ getRevueContent } = await server.ssrLoadModule('/src/features/revues/api/revue-content.ts'))
})

after(async () => {
  globalThis.fetch = originalFetch
  if (originalUrl === undefined) delete process.env.VITE_SUPABASE_URL
  else process.env.VITE_SUPABASE_URL = originalUrl
  if (originalKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = originalKey
  await server?.close()
})

test('returns a revue with ordered board, photos and public videos', async () => {
  const content = await getRevueContent(2025)
  assert.equal(content.details.name, 'Testrevy')
  assert.match(content.details.posterUrl, /\/images\/poster\.webp$/)
  assert.deepEqual(content.leaders.map((leader) => leader.id), ['leader-1', 'leader-2'])
  assert.deepEqual(content.albums[0].photos.map((photo) => photo.id), ['photo-1', 'photo-2'])
  assert.match(content.albums[0].photos[0].url, /\/images\/one\.webp$/)
  assert.equal(content.albums[0].photos[0].altText, 'Et bilde')
  assert.equal(content.videos[0].url, 'https://www.youtube.com/watch?v=test-video&list=test-list')
})

test('returns an unrevealed revue without inventing details and null for a missing year', async () => {
  const content = await getRevueContent(2027)
  assert.equal(content.details, null)
  assert.deepEqual(content.leaders, [])
  assert.deepEqual(content.albums, [])
  assert.equal(await getRevueContent(2010), null)
})

test('propagates database failures', async () => {
  responseStatus = 400
  try {
    await assert.rejects(getRevueContent(2025), (error) => error.message === 'Database unavailable')
  } finally {
    responseStatus = 200
  }
})
