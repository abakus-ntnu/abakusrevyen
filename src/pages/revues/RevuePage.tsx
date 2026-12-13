import { useCallback } from 'react'
import { ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { AlbumGrid } from '@/features/gallery/AlbumGrid'
import { getRevue } from '@/features/revues/api/revue-content'
import { useResource } from '@/hooks/use-resource'

export function RevuePage() {
  const { slug = '' } = useParams()
  const load = useCallback(() => getRevue(slug), [slug])
  const { state, retry } = useResource(load)

  if (state.status === 'loading') {
    return <PageContainer title="Revy"><p role="status" className="text-muted-foreground">Henter revyen …</p></PageContainer>
  }

  if (state.status === 'error') {
    return <PageContainer title="Revy"><div role="alert"><p>Vi fikk ikke hentet revyen akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button></div></PageContainer>
  }

  const revue = state.data
  if (!revue) {
    return <PageContainer title="Fant ikke revyen" intro="Revyen finnes ikke, eller er ikke tilgjengelig."><Link to="/revyer" className="font-medium text-primary hover:underline">Tilbake til arkivet</Link></PageContainer>
  }

  const { details, leaders, videos } = revue
  const albums = revue.albums.filter((album) => album.photos.length > 0)

  return (
    <PageContainer title={details?.name ?? `Abakusrevyen ${revue.year}`} eyebrow={String(revue.year)} intro={details?.tagline ?? revue.teaser}>
      {revue.isPreview && <p className="mb-6 text-sm font-medium text-primary">Forhåndsvisning</p>}
      <div className="space-y-14">
        {details?.posterUrl && (
          <div className="flex justify-center rounded-lg border bg-card p-8 shadow-sm">
            <img src={details.posterUrl} alt={`${details.name}-logo`} className="max-h-64 max-w-full object-contain" />
          </div>
        )}
        {details?.description && <p className="max-w-3xl whitespace-pre-line leading-7">{details.description}</p>}
        {videos.length > 0 && (
          <section aria-labelledby="revue-videos">
            <h2 id="revue-videos" className="font-heading text-2xl font-semibold">Videoer</h2>
            <ul className="mt-4 space-y-3">
              {videos.map((video) => (
                <li key={video.url}>
                  <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-medium text-primary hover:underline">{video.title}{video.isPreview ? ' (forhåndsvisning)' : ''} <ExternalLink className="size-4" aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {leaders.length > 0 && (
          <section aria-labelledby="revue-leaders">
            <h2 id="revue-leaders" className="font-heading text-2xl font-semibold">Revystyret</h2>
            <ul className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {leaders.map((leader) => (
                <li key={leader.id}>
                  <p className="font-medium">{leader.name}</p>
                  <p className="text-sm text-muted-foreground">{leader.role}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {albums.map((album) => (
          <section key={album.id} aria-labelledby={`album-${album.id}`}>
            <h2 id={`album-${album.id}`} className="font-heading text-2xl font-semibold">{album.title === details?.name ? 'Bilder' : album.title}</h2>
            {album.isPreview && <p className="mt-1 text-sm text-muted-foreground">Forhåndsvisning</p>}
            {album.description && <p className="mt-2 text-muted-foreground">{album.description}</p>}
            <div className="mt-4"><AlbumGrid album={album} /></div>
          </section>
        ))}
        <Link to="/revyer" className="inline-block font-medium text-primary hover:underline">Tilbake til arkivet</Link>
      </div>
    </PageContainer>
  )
}
