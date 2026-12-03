import { getMediaUrl } from '@/features/media/media-url'
import { publishedPlaylistId, revueVideoColumns, selectRevueVideos, toRevueVideos, type RevueVideo } from '@/features/revues/api/videos'
import { isRevuePreview } from '@/features/revues/api/visibility'
import { getSupabaseClient } from '@/lib/supabase/client'

export type CurrentRevue = {
  id: string
  year: number
  slug: string
  teaser: string | null
  nameRevealAt: string | null
  isPreview: boolean
  /** Null until the name is revealed. */
  details: {
    name: string
    tagline: string | null
    description: string | null
    posterUrl: string | null
  } | null
  /** Published YouTube videos in editor order. */
  videos: RevueVideo[]
  /** The full show, or act 1 and act 2. Empty until they are published. */
  mainVideos: RevueVideo[]
  /** The video an editor picked for the front page, if it is published. */
  featuredVideo: RevueVideo | null
  playlistUrl: string | null
}

// The revue marked is_current. RLS hides the details before the reveal and unpublished videos.
export async function getCurrentRevue(): Promise<CurrentRevue | null> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('revues')
    .select(`id, year, slug, teaser, visible_from, name_reveal_at,
      revue_details(name, tagline, description, poster_path, full_video_id, act_one_video_id, act_two_video_id, featured_video_id),
      revue_videos(${revueVideoColumns}), revue_playlists(youtube_playlist_id, published_at)`)
    .eq('is_current', true)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  const details = data.revue_details
  const playlistId = publishedPlaylistId(data.revue_playlists)
  const preview = isRevuePreview(data.visible_from, data.name_reveal_at, details !== null)
  const videos = toRevueVideos(data.revue_videos, playlistId, preview)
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
    videos,
    mainVideos,
    featuredVideo,
    playlistUrl: playlistId ? `https://www.youtube.com/playlist?list=${playlistId}` : null,
  }
}
