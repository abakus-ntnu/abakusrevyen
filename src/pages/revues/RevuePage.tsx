import { useCallback, useEffect } from 'react'
import { ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PageContainer } from '@/components/layout/page-container'
import { AlbumGrid } from '@/features/gallery/AlbumGrid'
import { getRevue, type RevueContent } from '@/features/revues/api/revue-content'
import { listRevues, videoLabels, type Revue } from '@/features/revues/api/revues'
import { getPoster } from '@/features/revues/data/posters'
import { useResource } from '@/hooks/use-resource'
import { cn } from '@/lib/utils'

export function RevuePage() {
  const { slug = '' } = useParams()
  const load = useCallback(() => getRevue(slug), [slug])
  const { state, retry } = useResource(load)
  const { state: archive } = useResource(listRevues)
  const revue = state.status === 'ready' ? state.data : null
  const name = revue ? revue.details?.name ?? `Abakusrevyen ${revue.year}` : null

  useEffect(() => {
    if (name) document.title = `${name} | Abakusrevyen`
  }, [name])

  if (state.status === 'loading') {
    return <PageContainer className="min-h-svh"><p role="status" className="text-muted-foreground">Henter revyen …</p></PageContainer>
  }

  if (state.status === 'error') {
    return <PageContainer title="Revy"><div role="alert"><p>Vi fikk ikke hentet revyen akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button></div></PageContainer>
  }

  if (!revue || !name) {
    return <PageContainer title="Fant ikke revyen" intro="Revyen finnes ikke, eller er ikke tilgjengelig."><Link to="/revyer" className="font-medium text-primary hover:underline">Se alle revyene</Link></PageContainer>
  }

  const { details } = revue
  const { groupPhotoUrl } = getPoster(revue.slug)
  const intro = details?.tagline ?? revue.teaser
  const extraVideos = revue.videos.filter((video) => !revue.mainVideos.includes(video))
  const albums = revue.albums.filter((album) => album.photos.length > 0)

  return (
    <article>
      <PosterHeader revue={revue} name={name} />
      {groupPhotoUrl && <img src={groupPhotoUrl} alt={`Gruppebilde fra ${name}`} className="max-h-svh w-full object-cover" />}

      {(intro || details?.description || extraVideos.length > 0) && (
        <div className="mx-auto max-w-2xl space-y-6 px-4 pt-16 sm:px-6 sm:pt-24">
          {intro && <p className="text-balance text-2xl font-medium leading-snug sm:text-3xl">{intro}</p>}
          {details?.description && <p className="whitespace-pre-line text-pretty text-lg leading-8">{details.description}</p>}
          {extraVideos.length > 0 && (
            <section aria-labelledby="revue-videos">
              <h2 id="revue-videos" className="text-xl font-semibold">Flere videoer</h2>
              <ul className="mt-3 space-y-2">
                {extraVideos.map((video) => (
                  <li key={video.url}>
                    <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 py-1 underline underline-offset-4 hover:decoration-2">{video.title}{video.isPreview ? ' (forhåndsvisning)' : ''} <ExternalLink className="size-4" aria-hidden="true" /><span className="sr-only">på YouTube</span></a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {revue.leaders.length > 0 && <Credits leaders={revue.leaders} />}

      {albums.map((album) => (
        <section key={album.id} aria-label={`Bilder fra ${album.title}`} className="mx-auto max-w-[96rem] pb-16 sm:pb-24">
          {album.isPreview && <p className="px-4 pb-3 text-sm text-muted-foreground">Forhåndsvisning</p>}
          {album.description && <p className="mx-auto max-w-2xl px-4 pb-6 text-pretty sm:px-6">{album.description}</p>}
          <AlbumGrid album={album} layout="rows" />
        </section>
      ))}

      {archive.status === 'ready' && <RevueNavigation revues={archive.data} year={revue.year} />}
    </article>
  )
}

function PosterHeader({ revue, name }: { revue: RevueContent; name: string }) {
  const { colors } = getPoster(revue.slug)
  const posterUrl = revue.details?.posterUrl

  return (
    <header style={{ backgroundColor: colors.background, color: colors.foreground }}>
      <div className="flex flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-12">
        {posterUrl && <img src={posterUrl} alt="" className="mx-auto aspect-square max-h-[min(62svh,40rem)] w-full object-contain" />}
        <div className={cn('flex flex-wrap items-end justify-between gap-x-10 gap-y-6', !posterUrl && 'min-h-[60svh]')}>
          <div>
            {revue.isPreview && <p className="mb-2 font-medium">Forhåndsvisning</p>}
            <h1 className={cn('text-balance font-semibold tracking-tight', posterUrl ? 'text-3xl leading-tight sm:text-4xl' : 'text-[clamp(2.5rem,11vw,10rem)] leading-[0.95]')}>{name}</h1>
            {posterUrl && <p className="mt-1 text-lg">Abakusrevyen {revue.year}</p>}
          </div>
          {revue.mainVideos.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {revue.mainVideos.map((video) => (
                <a key={video.url} href={video.url} target="_blank" rel="noreferrer" style={{ backgroundColor: colors.foreground, color: colors.background, outlineColor: colors.foreground }} className="inline-flex min-h-12 items-center gap-2 px-5 text-lg font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4">
                  {videoLabels[video.kind] ?? video.title}{video.isPreview ? ' (forhåndsvisning)' : ''}
                  <ExternalLink className="size-5" aria-hidden="true" /><span className="sr-only">på YouTube</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

// Set like closing credits: roles and names meet along one centre line.
function Credits({ leaders }: { leaders: RevueContent['leaders'] }) {
  const roles = new Map<string, RevueContent['leaders']>()
  for (const leader of leaders) roles.set(leader.role, [...(roles.get(leader.role) ?? []), leader])

  return (
    <section aria-labelledby="revue-leaders" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
      <h2 id="revue-leaders" className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Revystyret</h2>
      <dl className="mt-8 space-y-2 leading-snug sm:mt-10 sm:text-xl">
        {[...roles].map(([role, people]) => (
          <div key={role} className="grid grid-cols-2 gap-x-4 sm:gap-x-6">
            <dt className="hyphens-auto text-end text-muted-foreground">{role}</dt>
            <div>{people.map((person) => <dd key={person.id} className="font-medium">{person.name}</dd>)}</div>
          </div>
        ))}
      </dl>
    </section>
  )
}

function RevueNavigation({ revues, year }: { revues: Revue[]; year: number }) {
  // listRevues returns the newest revue first.
  const neighbours = [
    { label: 'Forrige revy', revue: revues.find((revue) => revue.year < year) },
    { label: 'Neste revy', revue: revues.findLast((revue) => revue.year > year) },
  ]

  return (
    <nav aria-label="Flere revyer">
      <div className="flex flex-col sm:flex-row">
        {neighbours.map(({ label, revue }) => {
          if (!revue) return null
          const { colors } = getPoster(revue.slug)
          return (
            <Link key={label} to={`/revyer/${revue.slug}`} style={{ backgroundColor: colors.background, color: colors.foreground, outlineColor: colors.foreground }} className="group flex flex-1 items-center gap-5 px-4 py-8 focus-visible:outline-2 focus-visible:-outline-offset-8 sm:px-6 lg:px-12">
              {revue.logo && <img src={revue.logo} alt="" loading="lazy" className="size-28 object-contain sm:size-40" />}
              <span>
                <span className="block">{label}</span>
                <span className="block text-balance text-xl font-semibold leading-tight underline-offset-4 group-hover:underline sm:text-2xl">{revue.title}</span>
                <span className="block">{revue.year}</span>
              </span>
            </Link>
          )
        })}
      </div>
      <p className="py-8 text-center"><Link to="/revyer" className="inline-block py-2 font-medium underline underline-offset-4 hover:decoration-2">Se alle revyene</Link></p>
    </nav>
  )
}
