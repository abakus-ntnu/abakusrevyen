import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { listRevues } from '@/features/revues/api/revues'
import { getPoster } from '@/features/revues/data/posters'
import { useResource } from '@/hooks/use-resource'

export function RevuesPage() {
  const { state, retry } = useResource(listRevues)

  return (
    <PageContainer title="Tidligere revyer" intro="Et tilbakeblikk på revyene vi har laget siden 2017.">
      {state.status === 'loading' && <p role="status" className="text-muted-foreground">Henter revyer …</p>}
      {state.status === 'error' && <div role="alert"><p>Vi fikk ikke hentet arkivet akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button></div>}
      {state.status === 'ready' && state.data.length === 0 && <p role="status" className="text-muted-foreground">Arkivet er tomt foreløpig.</p>}
      {state.status === 'ready' && state.data.length > 0 && (
        <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((revue) => (
            <li key={revue.year}>
              <Link to={`/revyer/${revue.slug}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-4">
                <div style={{ backgroundColor: getPoster(revue.slug).colors.background }} className="aspect-[4/5] p-6">
                  {revue.logo && <img src={revue.logo} alt="" loading="lazy" className="size-full object-contain" />}
                </div>
                <h2 className="mt-4 text-xl font-semibold leading-tight underline-offset-4 group-hover:underline">{revue.title}</h2>
                <p className="mt-1 text-muted-foreground">{revue.year}{revue.isPreview ? ' (forhåndsvisning)' : ''}</p>
              </Link>
              <div className="mt-1 flex flex-wrap gap-x-5">
                {revue.videos.map((video) => <a key={video.url} href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 py-1 text-sm underline underline-offset-4 hover:decoration-2">{video.label}{video.isPreview ? ' (forhåndsvisning)' : ''} <ExternalLink className="size-4" aria-hidden="true" /><span className="sr-only">på YouTube</span></a>)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  )
}
