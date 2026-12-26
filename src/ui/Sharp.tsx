import { useEffect, useState } from 'react'
import type { Art } from '../../shared/schema.ts'
import { Placeholder } from '../roster/Card'

/** The small picture is there at once; the sharp one takes its place as soon as it can be shown. */
export function Sharp({ art, name, seen = true }: { art: Art | null; name: string; seen?: boolean }) {
  const [sharp, setSharp] = useState<string>()
  const [broken, setBroken] = useState<string>()
  const full = art?.full
  useEffect(() => {
    if (!full) return
    let gone = false
    const img = new Image()
    img.src = full
    void img.decode().then(() => { if (!gone) setSharp(full) }, () => {})
    return () => { gone = true }
  }, [full])
  if (!art || broken === art.card) return <Placeholder name={name} />
  return <img src={sharp === art.full ? art.full : art.card} alt={seen ? `${name}, splash art` : ''} draggable={false} onError={() => setBroken(art.card)} />
}
