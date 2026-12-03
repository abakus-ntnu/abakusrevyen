import { getMediaUrl } from '@/features/media/media-url'
import { publishedPlaylistId, revueVideoColumns, selectRevueVideos, toRevueVideos } from '@/features/revues/api/videos'
import { isRevuePreview } from '@/features/revues/api/visibility'
import { getSupabaseClient } from '@/lib/supabase/client'

async function findRevue(filter: { year: number } | { slug: string }) {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const query = supabase
    .from('revues')
    .select(`id, year, slug, teaser, visible_from, name_reveal_at,
      revue_details(name, tagline, description, poster_path, full_video_id, act_one_video_id, act_two_video_id, featured_video_id),
      revue_leaders(id, name, role, sort_order),
      revue_videos(${revueVideoColumns}), revue_playlists(youtube_playlist_id, published_at),
      gallery_albums(id, slug, title, description, sort_order, published_at,
        gallery_photos!gallery_photos_album_id_fkey(id, storage_path, alt_text, caption, sort_order))`)
  const { data, error } = await ('year' in filter
    ? query.eq('year', filter.year)
    : query.eq('slug', filter.slug)).maybeSingle()
  if (error) throw error
  if (!data) return null

  const details = data.revue_details
  const preview = isRevuePreview(data.visible_from, data.name_reveal_at, details !== null)
  const videos = toRevueVideos(data.revue_videos, publishedPlaylistId(data.revue_playlists), preview)
  const { mainVideos, featuredVideo } = selectRevueVideos(videos, details)
  return {
    id: data.id,
    year: data.year,
    slug: data.slug,
    teaser: data.teaser,
    nameRevealAt: data.name_reveal_at,
    isPreview: preview,
    details: details ? {
      name: details.name,
      tagline: details.tagline,
      description: details.description,
      posterUrl: details.poster_path ? getMediaUrl(details.poster_path) : null,
    } : null,
    leaders: data.revue_leaders
      .toSorted((a, b) => a.sort_order - b.sort_order)
      .map(({ id, name, role }) => ({ id, name, role })),
    videos,
    mainVideos,
    featuredVideo,
    albums: data.gallery_albums.toSorted((a, b) => a.sort_order - b.sort_order).map((album) => ({
      id: album.id,
      slug: album.slug,
      title: album.title,
      description: album.description,
      isPreview: !album.published_at || Date.parse(album.published_at) > Date.now(),
      photos: album.gallery_photos.toSorted((a, b) => a.sort_order - b.sort_order).map((photo) => ({
        id: photo.id,
        url: getMediaUrl(photo.storage_path),
        altText: photo.alt_text,
        caption: photo.caption,
      })),
    })),
  }
}

export function getRevueContent(year: number) {
  return findRevue({ year })
}

export function getRevue(slug: string) {
  return findRevue({ slug })
}

export type RevueContent = NonNullable<Awaited<ReturnType<typeof getRevueContent>>>
