import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalUrl = process.env.VITE_SUPABASE_URL
const originalKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
let server
let api
let fail = false
let lastUrl

const posts = Array.from({ length: 12 }, (_, index) => ({
  id: String(index).padStart(2, '0'),
  slug: `post-${index}`,
  title: `Innlegg ${index}`,
  excerpt: index === 0 ? null : 'Utdrag',
  body: `Innhold ${index}`,
  cover_image_path: index === 0 ? 'images/post.webp' : null,
  author_name: 'Forfatter',
  published_at: index === 0 ? null : '2026-01-01T00:00:00Z',
}))

before(async () => {
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
  globalThis.fetch = async (input) => {
    lastUrl = new URL(input instanceof Request ? input.url : input)
    if (fail) return Response.json({ message: 'Database unavailable' }, { status: 400 })
    const slug = lastUrl.searchParams.get('slug')
    if (slug) return Response.json(posts.filter((post) => slug === `eq.${post.slug}`))
    const order = lastUrl.searchParams.get('order')
    let rows = [...posts]
    if (order === 'published_at.desc.nullslast,id.desc') {
      rows.sort((a, b) => {
        if (a.published_at === null) return b.published_at === null ? b.id.localeCompare(a.id) : 1
        if (b.published_at === null) return -1
        return b.published_at.localeCompare(a.published_at) || b.id.localeCompare(a.id)
      })
    }
    const offset = Number(lastUrl.searchParams.get('offset') ?? 0)
    const limit = Number(lastUrl.searchParams.get('limit') ?? rows.length)
    return Response.json(rows.slice(offset, offset + limit))
  }
  server = await createServer({
    configFile: false,
    envDir: fileURLToPath(new URL('../../../../supabase/tests/', import.meta.url)),
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../../', import.meta.url)) } },
  })
  api = await server.ssrLoadModule('/src/features/blog/api/posts.ts')
})

after(async () => {
  globalThis.fetch = originalFetch
  if (originalUrl === undefined) delete process.env.VITE_SUPABASE_URL
  else process.env.VITE_SUPABASE_URL = originalUrl
  if (originalKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = originalKey
  await server?.close()
})

test('pages are ordered deterministically, do not overlap and report whether more posts exist', async () => {
  const first = await api.listPosts({ page: 1 })
  const second = await api.listPosts({ page: 2 })
  assert.deepEqual(first.posts.map((post) => post.id), ['11', '10', '09', '08', '07', '06', '05', '04', '03', '02'])
  assert.equal(first.hasNextPage, true)
  assert.deepEqual(second.posts.map((post) => post.id), ['01', '00'])
  assert.equal(second.hasNextPage, false)
  assert.equal(second.posts[1].publishedAt, null)
  assert.match(second.posts[1].coverImageUrl, /\/images\/post\.webp$/)
  assert.equal(lastUrl.searchParams.get('published_at'), null)
})

test('invalid page numbers are rejected before making a request', async () => {
  for (const page of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    await assert.rejects(api.listPosts({ page }), RangeError)
  }
})

test('getPost returns the requested post or null, including visible drafts', async () => {
  const post = await api.getPost('post-0')
  assert.equal(post.body, 'Innhold 0')
  assert.equal(post.publishedAt, null)
  assert.equal(await api.getPost('missing'), null)
})

test('database errors are propagated for list and detail', async () => {
  fail = true
  try {
    await assert.rejects(api.listPosts({ page: 1 }), (error) => error.message === 'Database unavailable')
    await assert.rejects(api.getPost('post-0'), (error) => error.message === 'Database unavailable')
  } finally {
    fail = false
  }
})
