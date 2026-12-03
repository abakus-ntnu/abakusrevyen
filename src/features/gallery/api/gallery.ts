import { getMediaUrl } from '@/features/media/media-url'
import { getSupabaseClient } from '@/lib/supabase/client'

export type GalleryPhoto = {
  id: string
  url: string
  altText: string | null
  caption: string | null
}

export type GalleryAlbum = {
  id: string
  slug: string
  title: string
  description: string | null
  publishedAt: string | null
  photos: GalleryPhoto[]
}

const columns = 'id, slug, title, description, published_at, gallery_photos!gallery_photos_album_id_fkey(id, storage_path, alt_text, caption, sort_order)'

function galleryQuery() {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured')
  return client.from('gallery_albums').select(columns)
}

type AlbumRow = {
  id: string
  slug: string
  title: string
  description: string | null
  published_at: string | null
  gallery_photos: {
    id: string
    storage_path: string
    alt_text: string | null
    caption: string | null
    sort_order: number
  }[]
}

function toAlbum(album: AlbumRow): GalleryAlbum {
  return {
    id: album.id,
    slug: album.slug,
    title: album.title,
    description: album.description,
    publishedAt: album.published_at,
    photos: album.gallery_photos.toSorted((a, b) => a.sort_order - b.sort_order).map((photo) => ({
      id: photo.id,
      url: getMediaUrl(photo.storage_path),
      altText: photo.alt_text,
      caption: photo.caption,
    })),
  }
}

export async function listAlbums(): Promise<GalleryAlbum[]> {
  const { data, error } = await galleryQuery().order('sort_order').order('title')
  if (error) throw error
  return data.map(toAlbum)
}

export async function getAlbum(slug: string): Promise<GalleryAlbum | null> {
  const { data, error } = await galleryQuery().eq('slug', slug).maybeSingle()
  if (error) throw error
  return data ? toAlbum(data) : null
}
