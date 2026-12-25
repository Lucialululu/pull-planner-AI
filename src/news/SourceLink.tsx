import { isOfficial } from '../../shared/facts.ts'

/** Opens in a new tab. Pages by the makers of the game are marked, everything else is second hand. */
export function SourceLink({ url, name }: { url: string; name: string }) {
  return <a className="source" href={url} target="_blank" rel="noreferrer">{name}{isOfficial(url) && <span className="quiet">, official</span>}</a>
}
export const siteOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')
