import { ArrowRight, ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { getLatestRevue } from '@/features/revues/api/latest-revue'
import { useCurrentRevue } from '@/features/revues/hooks/use-current-revue'
import { useCountdown } from '@/hooks/use-countdown'
import { useResource } from '@/hooks/use-resource'

export function HomePage() {
  const { state: current, retry: retryCurrent } = useCurrentRevue()
  const { state: latest, retry } = useResource(getLatestRevue)
  const revue = current.status === 'ready' ? current.data : null
  const countdown = useCountdown(revue?.details ? null : revue?.nameRevealAt)
  const archive = latest.status === 'ready' ? latest.data : null
  const imageAlbum = archive?.albums.find((album) => album.photos.length > 0)
  const image = imageAlbum?.photos[0]
  const video = archive?.featuredVideo ?? archive?.mainVideos[0]

  return (
    <div className="mx-auto max-w-6xl space-y-24 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <section className="flex flex-col items-center gap-6 text-center">
        {revue?.isPreview && <p className="text-sm text-muted-foreground">Forhåndsvisning</p>}
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {revue?.details?.name ?? 'Abakusrevyen'}
        </h1>
        {revue && <p className="text-lg font-medium">Revyen {revue.year}</p>}
        {revue?.teaser && <p className="max-w-prose text-pretty leading-7 text-muted-foreground">{revue.teaser}</p>}
        {countdown && !countdown.isPast && (
          <p>Navneslipp om {countdown.days} dager, {countdown.hours} timer, {countdown.minutes} minutter og {countdown.seconds} sekunder.</p>
        )}
        {current.status === 'error' && <div role="alert"><p>Vi fikk ikke hentet informasjon om årets revy akkurat nå.</p><button type="button" className="mt-2 text-primary underline" onClick={retryCurrent}>Prøv igjen</button></div>}
        {image && (
          <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-muted shadow-sm">
            {imageAlbum?.isPreview && <p className="p-3 text-sm text-muted-foreground">Forhåndsvisning</p>}
            <img src={image.url} alt={image.altText ?? ''} className="aspect-[16/9] w-full object-cover" />
          </div>
        )}
      </section>

      <section className="space-y-6">
        {latest.status === 'loading' && <p role="status" className="text-center text-muted-foreground">Henter revyer …</p>}
        {latest.status === 'error' && (
          <div role="alert" className="text-center">
            <p>Vi fikk ikke hentet tidligere revyer akkurat nå.</p>
            <button type="button" className="mt-2 text-primary underline" onClick={retry}>Prøv igjen</button>
          </div>
        )}
        {archive?.details && (
          <>
            <div className="text-center">
              {archive.isPreview && <p className="text-sm text-muted-foreground">Forhåndsvisning</p>}
              <p className="text-lg font-medium">Revyen <span className="text-primary">{archive.year}</span></p>
              <h2 className="mt-1 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{archive.details.name}</h2>
              {video && <a href={video.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">Se på YouTube{video.isPreview ? ' (forhåndsvisning)' : ''} <ExternalLink className="size-4" aria-hidden="true" /></a>}
            </div>
            {video && (
              <iframe
                className="mx-auto aspect-video w-full max-w-4xl rounded-lg bg-muted shadow-sm"
                src={video.embedUrl}
                title={`${video.title} – ${archive.details.name}`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            )}
            {archive.mainVideos.length > 1 && (
              <div className="flex flex-wrap justify-center gap-4">
                {archive.mainVideos.map((item) => (
                  <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">{item.title}{item.isPreview ? ' (forhåndsvisning)' : ''}</a>
                ))}
              </div>
            )}
          </>
        )}
        <div className="flex justify-center">
          <Button asChild variant="outline" size="lg">
            <Link to="/revyer">Se tidligere revyer <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-3xl rounded-lg bg-card p-6 text-center shadow-sm ring-1 ring-border sm:p-8">
        <h2 className="font-heading text-2xl font-semibold">Vil du holde kontakten?</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Følg revyen, send oss en melding, eller finn opptaket når det er åpent.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild><Link to="/kontakt">Kontakt oss</Link></Button>
          <Button asChild variant="outline"><Link to="/opptak">Les om opptak</Link></Button>
        </div>
      </section>
    </div>
  )
}
