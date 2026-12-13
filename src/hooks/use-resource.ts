import { useCallback, useEffect, useState } from 'react'

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

// Show the last result right away on return visits, so the page is tall enough to restore scroll.
// shortcut: only works for loaders with a stable identity, and must be cleared on sign-in/out once auth exists.
const lastData = new WeakMap<() => Promise<unknown>, unknown>()

function initialState<T>(load: () => Promise<T>): ResourceState<T> {
  return lastData.has(load) ? { status: 'ready', data: lastData.get(load) as T } : { status: 'loading' }
}

export function useResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{ load: () => Promise<T>; state: ResourceState<T> }>(() => ({
    load,
    state: initialState(load),
  }))
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setResult({ load, state: { status: 'loading' } })
    setAttempt((value) => value + 1)
  }, [load])

  useEffect(() => {
    let active = true
    load().then(
      (data) => {
        if (!active) return
        lastData.set(load, data)
        setResult({ load, state: { status: 'ready', data } })
      },
      (error) => {
        console.error('Failed to load content', error)
        if (active) setResult({ load, state: { status: 'error' } })
      },
    )
    return () => { active = false }
  }, [load, attempt])

  const state: ResourceState<T> = result.load === load ? result.state : initialState(load)
  return { state, retry }
}
