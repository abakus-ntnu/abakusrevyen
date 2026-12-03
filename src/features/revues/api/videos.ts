export type RevueVideoKind = 'full' | 'act_1' | 'act_2' | 'clip' | 'trailer' | 'behind_scenes' | 'other'

export type RevueVideo = {
  id: string
  title: string
  kind: RevueVideoKind
  youtubeId: string
  url: string
  embedUrl: string
}

type VideoRow = {
  id: string
  title: string
  kind: string
  sort_order: number
  video_sources: Array<{ youtube_video_id: string | null }>
}

export const revueVideoColumns = 'id, title, kind, sort_order, video_sources(youtube_video_id)'

// Only public YouTube sources; paid Cloudflare playback goes through the access check in #134.
export function toRevueVideos(rows: VideoRow[], playlistId?: string | null): RevueVideo[] {
  // Opening a video inside the playlist lets visitors continue to the sketches.
  const listParam = playlistId ? `&list=${playlistId}` : ''
  return rows
    .toSorted((a, b) => a.sort_order - b.sort_order)
    .flatMap((video) => video.video_sources.flatMap(({ youtube_video_id: youtubeId }) => youtubeId ? [{
      id: video.id,
      title: video.title,
      kind: video.kind as RevueVideoKind,
      youtubeId,
      url: `https://www.youtube.com/watch?v=${youtubeId}${listParam}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
    }] : []))
}
