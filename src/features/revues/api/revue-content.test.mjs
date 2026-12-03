import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalUrl = process.env.VITE_SUPABASE_URL
const originalKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
let server
let getRevueContent
let getRevue
let getLatestRevue
let isRevuePreview
let responseStatus = 200
let archiveEmpty = false

const revue = {
  id: 'revue-1', year: 2025, slug: 'test', teaser: null, visible_from: '2025-01-01', name_reveal_at: '2025-01-01',
  revue_details: { name: 'Testrevy', tagline: 'En tagline', description: 'En beskrivelse', poster_path: 'images/poster.webp', full_video_id: 'video-1', act_one_video_id: null, act_two_video_id: null, featured_video_id: 'video-1' },
  revue_leaders: [
    { id: 'leader-2', name: 'Testperson To', role: 'Nestleder', sort_order: 2 },
    { id: 'leader-1', name: 'Testperson En', role: 'Revysjef', sort_order: 1 },
  ],
  revue_videos: [{ id: 'video-1', title: 'Forestilling', kind: 'full', sort_order: 1, published_at: '2025-01-01', video_sources: [{ youtube_video_id: 'test-video', published_at: '2025-01-01', removed_at: null, state: 'ready' }] }],
  revue_playlists: { youtube_playlist_id: 'test-list', published_at: '2025-01-01' },
  gallery_albums: [{
    id: 'album-1', slug: 'testalbum', title: 'Testalbum', description: null, sort_order: 1, published_at: '2025-01-01',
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
    if (url.searchParams.get('slug') === 'eq.test') return Response.json([revue])
    if (url.searchParams.get('year') === 'eq.2027') {
      return Response.json([{ ...revue, year: 2027, revue_details: null, revue_leaders: [], revue_videos: [], revue_playlists: null, gallery_albums: [] }])
    }
    if (!url.searchParams.has('year') && !url.searchParams.has('slug')) return Response.json(archiveEmpty ? [] : [revue])
    return Response.json([])
  }
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  ;({ getRevueContent, getRevue } = await server.ssrLoadModule('/src/features/revues/api/revue-content.ts'))
  ;({ getLatestRevue } = await server.ssrLoadModule('/src/features/revues/api/latest-revue.ts'))
  ;({ isRevuePreview } = await server.ssrLoadModule('/src/features/revues/api/visibility.ts'))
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
  assert.equal(content.featuredVideo.id, 'video-1')
  assert.equal(content.mainVideos[0].id, 'video-1')
  assert.equal(content.videos[0].isPreview, false)
})

test('returns an unrevealed revue without inventing details and null for a missing year', async () => {
  const content = await getRevueContent(2027)
  assert.equal(content.details, null)
  assert.deepEqual(content.leaders, [])
  assert.deepEqual(content.albums, [])
  assert.equal(content.featuredVideo, null)
  assert.deepEqual(content.mainVideos, [])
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

test('finds a revue by slug and returns null for an unknown slug', async () => {
  const content = await getRevue('test')
  assert.equal(content.year, 2025)
  assert.equal(content.details.name, 'Testrevy')
  assert.equal(await getRevue('missing'), null)
})

test('finds the newest revealed revue for the front page', async () => {
  const content = await getLatestRevue()
  assert.equal(content.year, 2025)
  assert.equal(content.details.name, 'Testrevy')
  assert.equal(content.videos[0].youtubeId, 'test-video')
})

test('returns no latest revue when the archive is empty', async () => {
  archiveEmpty = true
  try {
    assert.equal(await getLatestRevue(), null)
  } finally {
    archiveEmpty = false
  }
})

test('marks hidden revues and unrevealed details as previews', () => {
  assert.equal(isRevuePreview('2020-01-01', null, false), false)
  assert.equal(isRevuePreview('2020-01-01', '2020-01-01', true), false)
  assert.equal(isRevuePreview(null, '2020-01-01', true), true)
  assert.equal(isRevuePreview('2020-01-01', null, true), true)
  assert.equal(isRevuePreview('2020-01-01', '2999-01-01', true), true)
})

test('marks unpublished or unready video sources as previews and does not attach a draft playlist', async () => {
  const video = revue.revue_videos[0]
  video.video_sources[0].state = 'processing'
  revue.revue_playlists.published_at = '2999-01-01'
  try {
    const content = await getRevueContent(2025)
    assert.equal(content.videos[0].isPreview, true)
    assert.doesNotMatch(content.videos[0].url, /list=/)
  } finally {
    video.video_sources[0].state = 'ready'
    revue.revue_playlists.published_at = '2025-01-01'
  }
})

test('marks unpublished albums as previews', async () => {
  revue.gallery_albums[0].published_at = null
  try {
    const content = await getRevueContent(2025)
    assert.equal(content.albums[0].isPreview, true)
  } finally {
    revue.gallery_albums[0].published_at = '2025-01-01'
  }
})

test('reports missing configuration instead of treating it as empty content', async () => {
  const unconfigured = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  unconfigured.config.env.VITE_SUPABASE_URL = ''
  unconfigured.config.env.VITE_SUPABASE_PUBLISHABLE_KEY = ''
  try {
    const current = await unconfigured.ssrLoadModule('/src/features/revues/api/current-revue.ts')
    const archive = await unconfigured.ssrLoadModule('/src/features/revues/api/revues.ts')
    const shows = await unconfigured.ssrLoadModule('/src/features/revues/api/shows.ts')
    await assert.rejects(current.getCurrentRevue(), /Supabase is not configured/)
    await assert.rejects(archive.listRevues(), /Supabase is not configured/)
    await assert.rejects(shows.listShows('test'), /Supabase is not configured/)
    await assert.rejects(shows.listTicketLinks('test'), /Supabase is not configured/)
  } finally {
    await unconfigured.close()
  }
})
