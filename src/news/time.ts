import { useEffect, useState } from 'react'
import { isExact, moment } from '../../shared/facts.ts'

/** The time, refreshed twice a minute so countdowns move on. */
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

const DAY = 86_400_000
const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** "19 days", "1 day 4 h" or "3 h 20 min". When only the day is known, no hours are pretended. */
export function left(when: string, edge: 'start' | 'end', now: number) {
  const ms = moment(when, edge) - now
  if (!isExact(when)) return ms > DAY ? many(Math.ceil(ms / DAY), 'day') : 'less than a day'
  const days = Math.floor(ms / DAY), hours = Math.floor((ms % DAY) / 3_600_000), minutes = Math.max(1, Math.floor((ms % 3_600_000) / 60_000))
  if (days >= 3) return many(days, 'day')
  if (days >= 1) return `${many(days, 'day')} ${hours} h`
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`
}

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const dayTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
/** Exact moments are shown in the time of this computer. */
export const date = (when: string) => (isExact(when) ? dayTime.format(new Date(when)) : day.format(new Date(`${when}T12:00:00`)))
/** "today at 14:05", "yesterday" or a date. */
export function ago(when: string, now: number) {
  const d = new Date(when), t = new Date(now)
  if (d.toDateString() === t.toDateString()) return `today at ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
  if (d.toDateString() === new Date(now - DAY).toDateString()) return 'yesterday'
  return `on ${day.format(d)}`
}
