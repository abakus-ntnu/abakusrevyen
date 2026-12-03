import { useEffect, useReducer, useRef, useState } from 'react'
import { PageContainer } from '@/components/layout/page-container'
import { listAlbums, type GalleryAlbum } from '@/features/gallery/api/gallery'
import { PhotoViewer } from '@/features/gallery/PhotoViewer'
import { viewerReducer } from '@/features/gallery/viewer-state'

type GalleryState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; albums: GalleryAlbum[] }

function isPreview(album: GalleryAlbum) {
  return !album.publishedAt || Date.parse(album.publishedAt) > Date.now()
}

export function GalleryPage() {
  const [state, setState] = useState<GalleryState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [viewer, dispatch] = useReducer(viewerReducer, null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    listAlbums().then(
      (albums) => { if (active) setState({ status: 'ready', albums }) },
      (error) => {
        console.error('Failed to load gallery', error)
        if (active) setState({ status: 'error' })
      },
    )
    return () => { active = false }
  }, [attempt])

  const albums = state.status === 'ready' ? state.albums : []
  const groupPhotos = albums.find((album) => album.slug === 'gruppebilder')
  const sections = albums.filter((album) => album.slug !== 'gruppebilder')

  return (
    <PageContainer title="Galleri" eyebrow="Gjennom årene" intro="Allerede publiserte bilder fra tidligere Abakusrevyer.">
      {state.status === 'loading' && <p role="status" className="text-muted-foreground">Henter bilder …</p>}
      {state.status === 'error' && (
        <div role="alert">
          <p>Vi fikk ikke hentet bildene akkurat nå.</p>
          <button type="button" className="mt-2 text-primary underline" onClick={() => {
            setState({ status: 'loading' })
            setAttempt((value) => value + 1)
          }}>Prøv igjen</button>
        </div>
      )}
      {state.status === 'ready' && albums.length === 0 && (
        <p role="status" className="text-muted-foreground">Det er ingen bilder i galleriet foreløpig.</p>
      )}
      {groupPhotos && (
        <section aria-label={groupPhotos.title}>
          {isPreview(groupPhotos) && <p className="mb-3 text-sm text-muted-foreground">Forhåndsvisning</p>}
          <div className="grid gap-5 md:grid-cols-2">
            {groupPhotos.photos.map((photo) => (
              <figure key={photo.id} className="group overflow-hidden rounded-lg border bg-card shadow-sm">
                <img src={photo.url} alt={photo.altText ?? 'Gruppebilde fra Abakusrevyen'} className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
                {photo.caption && <figcaption className="px-5 py-4 text-sm font-medium">{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
      {sections.map((album) => (
        <section key={album.id} className="mt-16">
          <div className="mb-7 flex items-center gap-5">
            <div className="h-px flex-1 bg-border" />
            <h2 className="font-heading text-2xl font-semibold">{album.title}</h2>
            <div className="h-px flex-1 bg-border" />
          </div>
          {isPreview(album) && <p className="mb-3 text-sm text-muted-foreground">Forhåndsvisning</p>}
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
        </section>
      ))}
      <PhotoViewer viewer={viewer} dispatch={dispatch} triggerRef={triggerRef} />
    </PageContainer>
  )
}
