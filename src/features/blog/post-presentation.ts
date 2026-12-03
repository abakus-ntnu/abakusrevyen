import type { Post } from '@/features/blog/api/posts'

export function isPostPreview(post: Post) {
  return !post.publishedAt || Date.parse(post.publishedAt) > Date.now()
}

export function formatPostDate(date: string) {
  return new Intl.DateTimeFormat('nb-NO', {
    dateStyle: 'long',
    timeZone: 'Europe/Oslo',
  }).format(new Date(date))
}
