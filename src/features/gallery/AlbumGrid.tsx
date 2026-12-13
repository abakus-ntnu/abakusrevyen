import { useReducer, useRef } from 'react'
import type { GalleryAlbum } from '@/features/gallery/api/gallery'
import { PhotoViewer } from '@/features/gallery/PhotoViewer'
import { viewerReducer } from '@/features/gallery/viewer-state'

export function AlbumGrid({ album }: { album: Pick<GalleryAlbum, 'title' | 'photos'> }) {
  const [viewer, dispatch] = useReducer(viewerReducer, null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
        {album.photos.map((photo, index) => (
          <button key={photo.id} type="button" aria-label={photo.altText ? `Se bildet: ${photo.altText}` : `Se bilde fra ${album.title}`} className="group mb-3 block w-full cursor-pointer break-inside-avoid overflow-hidden rounded-xl bg-muted" onClick={(event) => {
            triggerRef.current = event.currentTarget
            dispatch({ type: 'open', album, index })
          }}>
            <img src={photo.url} alt={photo.altText ?? `Bilde fra ${album.title}`} loading="lazy" className="w-full transition duration-300 group-hover:scale-[1.03]" />
          </button>
        ))}
      </div>
      <PhotoViewer viewer={viewer} dispatch={dispatch} triggerRef={triggerRef} />
    </>
  )
}
