import { getMediaUrl } from '@/features/media/media-url'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/supabase/database.types'

type PostRow = Pick<Database['public']['Tables']['posts']['Row'],
  'id' | 'slug' | 'title' | 'excerpt' | 'body' | 'cover_image_path' | 'author_name' | 'published_at'>

export type Post = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  body: string
  coverImageUrl: string | null
  authorName: string | null
  publishedAt: string | null
}

const pageSize = 10
export const maxPostPage = Math.floor((2147483647 - pageSize) / pageSize) + 1
const columns = 'id, slug, title, excerpt, body, cover_image_path, author_name, published_at'

function postsQuery() {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured')
  return client.from('posts').select(columns)
}

function toPost(row: PostRow): Post {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverImageUrl: row.cover_image_path ? getMediaUrl(row.cover_image_path) : null,
    authorName: row.author_name,
    publishedAt: row.published_at,
  }
}

export async function listPosts({ page }: { page: number }): Promise<{ posts: Post[]; hasNextPage: boolean }> {
  if (!Number.isSafeInteger(page) || page < 1 || page > maxPostPage) throw new RangeError('Invalid page')
  const offset = (page - 1) * pageSize
  const { data, error } = await postsQuery()
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .range(offset, offset + pageSize)
  if (error) throw error
  return { posts: data.slice(0, pageSize).map(toPost), hasNextPage: data.length > pageSize }
}

export async function getPost(slug: string): Promise<Post | null> {
  const { data, error } = await postsQuery().eq('slug', slug).maybeSingle()
  if (error) throw error
  return data ? toPost(data) : null
}
