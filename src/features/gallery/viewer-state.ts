import type { GalleryAlbum } from '@/features/gallery/api/gallery'

export type ViewerState = {
  album: Pick<GalleryAlbum, 'title' | 'photos'>
  index: number
  zoomed: boolean
} | null

type ViewerAction =
  | { type: 'open'; album: Pick<GalleryAlbum, 'title' | 'photos'>; index: number }
  | { type: 'close' | 'previous' | 'next' | 'toggle-zoom' }

export function viewerReducer(state: ViewerState, action: ViewerAction): ViewerState {
  if (action.type === 'open') return { album: action.album, index: action.index, zoomed: false }
  if (action.type === 'close') return null
  if (!state) return state
  if (action.type === 'toggle-zoom') return { ...state, zoomed: !state.zoomed }
  if (action.type === 'previous' && state.index > 0) return { ...state, index: state.index - 1, zoomed: false }
  if (action.type === 'next' && state.index < state.album.photos.length - 1) return { ...state, index: state.index + 1, zoomed: false }
  return state
}
