import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { listRevues } from '@/features/revues/api/revues'
import { useResource } from '@/hooks/use-resource'

export function RevuesPage() {
  const { state, retry } = useResource(listRevues)

  return (
    <PageContainer title="Tidligere revyer" eyebrow="Arkivet" intro="Et tilbakeblikk på revyene vi har laget siden 2017.">
      {state.status === 'loading' && <p role="status" className="text-muted-foreground">Henter revyer …</p>}
      {state.status === 'error' && <div role="alert"><p>Vi fikk ikke hentet arkivet akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button></div>}
      {state.status === 'ready' && state.data.length === 0 && <p role="status" className="text-muted-foreground">Arkivet er tomt foreløpig.</p>}
      {state.status === 'ready' && state.data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((revue) => (
            <article key={revue.year} className="flex min-h-72 flex-col rounded-lg border bg-card p-6 shadow-sm">
              <div className="flex flex-1 items-center justify-center rounded-xl bg-muted/40 p-8">
                {revue.logo && <img src={revue.logo} alt={`${revue.title}-logo`} className="max-h-28 max-w-full object-contain" />}
              </div>
              <p className="mt-5 text-sm font-medium text-primary">{revue.year}</p>
              {revue.isPreview && <p className="text-sm text-muted-foreground">Forhåndsvisning</p>}
              <h2 className="font-heading text-xl font-semibold"><Link to={`/revyer/${revue.slug}`} className="hover:underline">{revue.title}</Link></h2>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {revue.videos.map((video) => <a key={video.url} href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">{video.label}{video.isPreview ? ' (forhåndsvisning)' : ''} <ExternalLink className="size-4" aria-hidden="true" /></a>)}
              </div>
            </article>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
