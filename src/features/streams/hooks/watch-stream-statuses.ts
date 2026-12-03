import type { subscribeStreamStatus } from '@/features/streams/api/streams'

export function watchStreamStatuses(
  ids: string[],
  subscribe: typeof subscribeStreamStatus,
  onChange: () => void,
  onError: (id: string, error: Error) => void,
  onSubscribed: (id: string) => void,
): () => void {
  const unsubscribe: (() => void)[] = []
  for (const id of ids) {
    try {
      unsubscribe.push(subscribe(id, onChange, (error) => onError(id, error), () => onSubscribed(id)))
    } catch (cause) {
      onError(id, new Error('Kunne ikke starte abonnementet på sendestatus.', { cause }))
    }
  }
  return () => { unsubscribe.forEach((stop) => stop()) }
}
