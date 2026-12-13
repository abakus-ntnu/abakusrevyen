import { useReducer, useRef } from 'react'
import type { GalleryAlbum } from '@/features/gallery/api/gallery'
import { photoSpan } from '@/features/gallery/photo-span'
import { PhotoViewer } from '@/features/gallery/PhotoViewer'
import { viewerReducer } from '@/features/gallery/viewer-state'
import { cn } from '@/lib/utils'

export function AlbumGrid({ album, layout = 'columns' }: { album: Pick<GalleryAlbum, 'title' | 'photos'>; layout?: 'columns' | 'rows' }) {
  const [viewer, dispatch] = useReducer(viewerReducer, null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const rows = layout === 'rows'

  return (
    <>
      <div className={rows ? 'grid grid-cols-6 gap-1' : 'columns-2 gap-3 sm:columns-3 lg:columns-4'}>
        {album.photos.map((photo, index) => (
          <button key={photo.id} type="button" aria-label={photo.altText ? `Se bildet: ${photo.altText}` : `Se bilde fra ${album.title}`} style={rows ? { gridColumn: `span ${photoSpan(index, album.photos.length)}` } : undefined} className={cn('group block w-full cursor-pointer overflow-hidden bg-muted', rows ? 'focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white' : 'mb-3 break-inside-avoid rounded-xl')} onClick={(event) => {
            triggerRef.current = event.currentTarget
            dispatch({ type: 'open', album, index })
          }}>
            <img src={photo.url} alt={photo.altText ?? `Bilde fra ${album.title}`} loading="lazy" className={cn('w-full transition duration-300 motion-safe:group-hover:scale-[1.03]', rows && 'h-full object-cover', rows && index % 6 === 0 ? 'aspect-[2/1]' : rows && 'aspect-[3/2]')} />
          </button>
        ))}
      </div>
      <PhotoViewer viewer={viewer} dispatch={dispatch} triggerRef={triggerRef} />
    </>
  )
}
