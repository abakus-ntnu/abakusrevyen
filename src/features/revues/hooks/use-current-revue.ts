import { useEffect } from 'react'
import { getCurrentRevue } from '@/features/revues/api/current-revue'
import { useResource } from '@/hooks/use-resource'

// The server clock decides when RLS opens the details, so keep retrying briefly after the reveal.
const retryAfterRevealMs = 5_000
const stopRetryingAfterMs = 60_000

export function useCurrentRevue() {
  const { state, retry } = useResource(getCurrentRevue)

  // Fetch again when the name is revealed, so it shows up without a reload.
  const revue = state.status === 'ready' ? state.data : null
  const revealAt = revue && !revue.details && revue.nameRevealAt ? Date.parse(revue.nameRevealAt) : null

  useEffect(() => {
    if (revealAt === null) return
    const untilReveal = revealAt - Date.now()
    if (untilReveal < -stopRetryingAfterMs) return
    const delay = untilReveal > 0 ? untilReveal + 1_000 : retryAfterRevealMs
    // setTimeout overflows above ~24.8 days; an early wake-up just schedules again.
    const timer = setTimeout(retry, Math.min(delay, 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [revealAt, retry])

  return { state, retry }
}
