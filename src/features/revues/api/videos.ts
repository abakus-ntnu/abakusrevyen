export type RevueVideoKind = 'full' | 'act_1' | 'act_2' | 'clip' | 'trailer' | 'behind_scenes' | 'other'

export type RevueVideo = {
  id: string
  title: string
  kind: RevueVideoKind
  youtubeId: string
  url: string
  embedUrl: string
  isPreview: boolean
}

type VideoRow = {
  id: string
  title: string
  kind: string
  sort_order: number
  published_at: string | null
  video_sources: Array<{ youtube_video_id: string | null; published_at: string | null; removed_at: string | null; state: string }>
}

export const revueVideoColumns = 'id, title, kind, sort_order, published_at, video_sources(youtube_video_id, published_at, removed_at, state)'

export function publishedPlaylistId(playlist: { youtube_playlist_id: string; published_at: string | null } | null) {
  return playlist?.published_at && Date.parse(playlist.published_at) <= Date.now() ? playlist.youtube_playlist_id : null
}

export function selectRevueVideos(videos: RevueVideo[], details: {
  full_video_id: string | null
  act_one_video_id: string | null
  act_two_video_id: string | null
  featured_video_id: string | null
} | null) {
  const findVideo = (id: string | null | undefined) => videos.find((video) => video.id === id) ?? null
  return {
    mainVideos: [details?.full_video_id, details?.act_one_video_id, details?.act_two_video_id]
      .map(findVideo)
      .filter((video) => video !== null),
    featuredVideo: findVideo(details?.featured_video_id),
  }
}

// Only public YouTube sources; paid Cloudflare playback goes through the access check in #134.
export function toRevueVideos(rows: VideoRow[], playlistId?: string | null, revuePreview = false): RevueVideo[] {
  // Opening a video inside the playlist lets visitors continue to the sketches.
  const listParam = playlistId ? `&list=${playlistId}` : ''
  return rows
    .toSorted((a, b) => a.sort_order - b.sort_order)
    .flatMap((video) => video.video_sources.flatMap((source) => source.youtube_video_id ? [{
      id: video.id,
      title: video.title,
      kind: video.kind as RevueVideoKind,
      youtubeId: source.youtube_video_id,
      url: `https://www.youtube.com/watch?v=${source.youtube_video_id}${listParam}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${source.youtube_video_id}`,
      isPreview: revuePreview || !video.published_at || Date.parse(video.published_at) > Date.now()
        || !source.published_at || Date.parse(source.published_at) > Date.now()
        || source.removed_at !== null || source.state !== 'ready',
    }] : []))
}
