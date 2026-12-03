import { useEffect, useState } from 'react'
import { getCurrentRevue, type CurrentRevue } from '@/features/revues/api/current-revue'

export type CurrentRevueState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; revue: CurrentRevue | null }

// The server clock decides when RLS opens the details, so keep retrying briefly after the reveal.
const retryAfterRevealMs = 5_000
const stopRetryingAfterMs = 60_000

export function useCurrentRevue(): CurrentRevueState {
  const [state, setState] = useState<CurrentRevueState>({ status: 'loading' })
  const [fetchCount, setFetchCount] = useState(0)

  useEffect(() => {
    let active = true
    getCurrentRevue().then(
      (revue) => { if (active) setState({ status: 'ready', revue }) },
      () => { if (active) setState({ status: 'error' }) },
    )
    return () => { active = false }
  }, [fetchCount])

  // Fetch again when the name is revealed, so it shows up without a reload.
  const revue = state.status === 'ready' ? state.revue : null
  const revealAt = revue && !revue.details && revue.nameRevealAt ? Date.parse(revue.nameRevealAt) : null

  useEffect(() => {
    if (revealAt === null) return
    const untilReveal = revealAt - Date.now()
    if (untilReveal < -stopRetryingAfterMs) return
    const delay = untilReveal > 0 ? untilReveal + 1_000 : retryAfterRevealMs
    // setTimeout overflows above ~24.8 days; an early wake-up just schedules again.
    const timer = setTimeout(() => setFetchCount((count) => count + 1), Math.min(delay, 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [revealAt, fetchCount])

  return state
}
