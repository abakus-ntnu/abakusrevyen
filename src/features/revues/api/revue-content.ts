import { getMediaUrl } from '@/features/media/media-url'
import { revueVideoColumns, toRevueVideos } from '@/features/revues/api/videos'
import { getSupabaseClient } from '@/lib/supabase/client'

export async function getRevueContent(year: number) {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('revues')
    .select(`id, year, slug, teaser, name_reveal_at,
      revue_details(name, tagline, description, poster_path),
      revue_leaders(id, name, role, sort_order),
      revue_videos(${revueVideoColumns}), revue_playlists(youtube_playlist_id),
      gallery_albums(id, slug, title, description, sort_order,
        gallery_photos!gallery_photos_album_id_fkey(id, storage_path, alt_text, caption, sort_order))`)
    .eq('year', year)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  const details = data.revue_details
  return {
    id: data.id,
    year: data.year,
    slug: data.slug,
    teaser: data.teaser,
    nameRevealAt: data.name_reveal_at,
    details: details ? {
      name: details.name,
      tagline: details.tagline,
      description: details.description,
      posterUrl: details.poster_path ? getMediaUrl(details.poster_path) : null,
    } : null,
    leaders: data.revue_leaders
      .toSorted((a, b) => a.sort_order - b.sort_order)
      .map(({ id, name, role }) => ({ id, name, role })),
    videos: toRevueVideos(data.revue_videos, data.revue_playlists?.youtube_playlist_id),
    albums: data.gallery_albums.toSorted((a, b) => a.sort_order - b.sort_order).map((album) => ({
      id: album.id,
      slug: album.slug,
      title: album.title,
      description: album.description,
      photos: album.gallery_photos.toSorted((a, b) => a.sort_order - b.sort_order).map((photo) => ({
        id: photo.id,
        url: getMediaUrl(photo.storage_path),
        altText: photo.alt_text,
        caption: photo.caption,
      })),
    })),
  }
}

export type RevueContent = NonNullable<Awaited<ReturnType<typeof getRevueContent>>>
