import { useCallback, useEffect, useRef, useState } from 'react'
import { listStreams, StreamConfigurationError, subscribeStreamStatus, type Stream } from '@/features/streams/api/streams'
import { watchStreamStatuses } from '@/features/streams/hooks/watch-stream-statuses'

export type StreamsState =
  | { status: 'loading' }
  | { status: 'error'; message?: string }
  | { status: 'ready'; streams: Stream[]; realtimeError: boolean }

export function useStreams() {
  const [state, setState] = useState<StreamsState>({ status: 'loading' })
  const sequence = useRef(0)
  const active = useRef(false)
  const cleanupFailed = useRef(false)
  const refresh = useCallback(() => {
    const request = ++sequence.current
    listStreams().then(
      (streams) => {
        if (active.current && request === sequence.current) {
          setState((previous) => ({
            status: 'ready', streams,
            realtimeError: cleanupFailed.current || (previous.status === 'ready' && previous.realtimeError),
          }))
        }
      },
      (error: unknown) => {
        console.error('Kunne ikke hente sendinger.')
        if (active.current && request === sequence.current) {
          setState(error instanceof StreamConfigurationError
            ? { status: 'error', message: error.message }
            : { status: 'error' })
        }
      },
    )
  }, [])

  useEffect(() => {
    active.current = true
    const requestSequence = sequence
    refresh()
    return () => { active.current = false; requestSequence.current++ }
  }, [refresh])

  const ids = state.status === 'ready' ? state.streams.map((stream) => stream.id).join(',') : ''
  useEffect(() => {
    if (!ids) return
    let watching = true
    const failed = new Set<string>()
    const setConnectionError = () => setState((previous) => {
      const realtimeError = failed.size > 0 || cleanupFailed.current
      return previous.status === 'ready' && previous.realtimeError !== realtimeError ? { ...previous, realtimeError } : previous
    })
    const stop = watchStreamStatuses(ids.split(','), subscribeStreamStatus, refresh,
      (id, error) => {
        console.error(error.message)
        failed.add(id)
        queueMicrotask(() => {
          if (!watching) cleanupFailed.current = true
          if (active.current) setConnectionError()
        })
      },
      (id) => {
        failed.delete(id)
        setConnectionError()
        refresh()
      },
    )
    return () => { watching = false; stop() }
  }, [ids, refresh])

  const windows = state.status === 'ready'
    ? state.streams.flatMap((stream) => [stream.visibleFrom, stream.visibleUntil]).filter((time) => time !== null).join(',')
    : ''
  useEffect(() => {
    if (!windows) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      const now = Date.now()
      const next = windows.split(',').map(Date.parse).filter((time) => time > now).sort((a, b) => a - b)[0]
      if (next === undefined) return
      const delay = next - Date.now() + 1_000
      timer = setTimeout(() => {
        if (Date.now() >= next) refresh()
        schedule()
      }, Math.min(Math.max(delay, 0), 2 ** 31 - 1))
    }
    schedule()
    return () => clearTimeout(timer)
  }, [windows, refresh])

  return { state, refresh }
}
