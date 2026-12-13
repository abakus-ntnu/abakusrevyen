import { getMediaUrl } from '@/features/media/media-url'
import { publishedPlaylistId, revueVideoColumns, toRevueVideos } from '@/features/revues/api/videos'
import { isRevuePreview } from '@/features/revues/api/visibility'
import { getSupabaseClient } from '@/lib/supabase/client'

export type Revue = {
  year: number
  slug: string
  title: string
  logo: string | null
  isPreview: boolean
  videos: Array<{ label: string; url: string; isPreview: boolean }>
}

export const videoLabels: Record<string, string> = { full: 'Se forestillingen', act_1: 'Se akt 1', act_2: 'Se akt 2' }

// Revues the visitor may see; RLS hides unrevealed names and unpublished videos.
export async function listRevues(): Promise<Revue[]> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('revues')
    .select(`year, slug, visible_from, name_reveal_at, revue_details(name, poster_path), revue_videos(${revueVideoColumns}), revue_playlists(youtube_playlist_id, published_at)`)
    .order('year', { ascending: false })
  if (error) throw error

  return data.flatMap(({ year, slug, visible_from: visibleFrom, name_reveal_at: nameRevealAt, revue_details: details, revue_videos: videos, revue_playlists: playlist }) => details ? [{
    year,
    slug,
    title: details.name,
    logo: details.poster_path ? getMediaUrl(details.poster_path) : null,
    isPreview: isRevuePreview(visibleFrom, nameRevealAt, true),
    videos: toRevueVideos(videos, publishedPlaylistId(playlist), isRevuePreview(visibleFrom, nameRevealAt, true))
      .map((video) => ({ label: videoLabels[video.kind] ?? video.title, url: video.url, isPreview: video.isPreview })),
  }] : [])
}
