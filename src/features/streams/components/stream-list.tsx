import { useEffect, useState } from 'react'
import type { StreamStatus } from '@/features/streams/api/streams'
import type { StreamsState } from '@/features/streams/hooks/use-streams'
import { formatOsloTime } from '@/lib/format-oslo-time'

const labels: Record<StreamStatus, string> = {
  scheduled: 'Planlagt',
  live: 'Direkte',
  ended: 'Avsluttet',
  cancelled: 'Avlyst',
}

export function StreamList({ state, onRetry }: { state: StreamsState; onRetry: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  if (state.status === 'loading') return <p className="mt-2 text-sm text-muted-foreground">Henter sendinger …</p>
  if (state.status === 'error') return (
    <div role="status" className="mt-2 text-sm text-muted-foreground">
      <p>{state.message ?? 'Kunne ikke hente sendinger. Prøv igjen litt senere.'}</p>
      <button type="button" onClick={onRetry} className="mt-2 rounded-sm font-medium text-primary underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Prøv igjen</button>
    </div>
  )

  return (
    <div className="mt-2 text-sm leading-6 text-muted-foreground">
      {state.realtimeError ? <p role="status">Sendestatus kan ikke oppdateres automatisk. Last siden på nytt for å sjekke status.</p> : null}
      {state.streams.length === 0 ? <p>Ingen sendinger er annonsert akkurat nå.</p> : (
        <ul className="space-y-5">
          {state.streams.map((stream) => {
            const preview = !stream.visibleFrom || Date.parse(stream.visibleFrom) > now || (stream.visibleUntil !== null && Date.parse(stream.visibleUntil) <= now)
            return (
              <li key={stream.id}>
                <h3 className="font-medium text-foreground">{stream.title}</h3>
                {preview ? <p>Forhåndsvisning – ikke offentlig nå</p> : null}
                <p>{labels[stream.status]} · {formatOsloTime(stream.startsAt, { dateStyle: 'long', timeStyle: 'short' })}</p>
                {stream.description ? <p className="mt-1 max-w-2xl whitespace-pre-line">{stream.description}</p> : null}
                {stream.prices.length > 0 ? (
                  <div className="mt-2">
                    <p>Pris for hele revyen:</p>
                    <ul>
                      {stream.prices.map((price) => (
                        <li key={price.userType}>
                          {price.userType === 'student' ? 'Student' : 'Ordinær'}: {new Intl.NumberFormat('nb-NO', { style: 'currency', currency: price.currency.toUpperCase() }).format(price.amount / 100)}
                        </li>
                      ))}
                    </ul>
                    <p>Studentpris krever bekreftet studentstatus. Endelig pris fastsettes ved kjøp.</p>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
