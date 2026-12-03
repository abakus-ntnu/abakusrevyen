import { useCallback, useEffect, useState } from 'react'

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

export function useResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{ load: () => Promise<T>; state: ResourceState<T> }>(() => ({
    load,
    state: { status: 'loading' },
  }))
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setResult({ load, state: { status: 'loading' } })
    setAttempt((value) => value + 1)
  }, [load])

  useEffect(() => {
    let active = true
    load().then(
      (data) => { if (active) setResult({ load, state: { status: 'ready', data } }) },
      (error) => {
        console.error('Failed to load content', error)
        if (active) setResult({ load, state: { status: 'error' } })
      },
    )
    return () => { active = false }
  }, [load, attempt])

  const state: ResourceState<T> = result.load === load ? result.state : { status: 'loading' }
  return { state, retry }
}
