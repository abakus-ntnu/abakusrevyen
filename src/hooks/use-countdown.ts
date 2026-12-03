import { useEffect, useState } from 'react'

export type Countdown = {
  days: number
  hours: number
  minutes: number
  seconds: number
  isPast: boolean
}

// Time left until `target` (ISO string), updated every second. Null without a target.
export function useCountdown(target: string | null | undefined): Countdown | null {
  const targetMs = target ? Date.parse(target) : Number.NaN
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (Number.isNaN(targetMs)) return
    const interval = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= targetMs) clearInterval(interval)
    }, 1_000)
    return () => clearInterval(interval)
  }, [targetMs])

  if (Number.isNaN(targetMs)) return null
  const totalSeconds = Math.max(Math.ceil((targetMs - now) / 1_000), 0)
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor(totalSeconds / 3_600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    isPast: totalSeconds === 0,
  }
}
