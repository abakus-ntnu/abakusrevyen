import { PageContainer } from '@/components/layout/page-container'
import { AlbumGrid } from '@/features/gallery/AlbumGrid'
import { listAlbums, type GalleryAlbum } from '@/features/gallery/api/gallery'
import { useResource } from '@/hooks/use-resource'

function isPreview(album: GalleryAlbum) {
  return !album.publishedAt || Date.parse(album.publishedAt) > Date.now()
}

export function GalleryPage() {
  const { state, retry } = useResource(listAlbums)

  const albums = state.status === 'ready' ? state.data : []
  const groupPhotos = albums.find((album) => album.slug === 'gruppebilder')
  const sections = albums.filter((album) => album.slug !== 'gruppebilder')

  return (
    <PageContainer title="Galleri" eyebrow="Gjennom årene" intro="Allerede publiserte bilder fra tidligere Abakusrevyer.">
      {state.status === 'loading' && <p role="status" className="text-muted-foreground">Henter bilder …</p>}
      {state.status === 'error' && (
        <div role="alert">
          <p>Vi fikk ikke hentet bildene akkurat nå.</p>
          <button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button>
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
          <AlbumGrid album={album} />
        </section>
      ))}
    </PageContainer>
  )
}
