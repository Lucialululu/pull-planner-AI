/** The places to go to from the control room, each with a page. Shared by the scene and the pages. */
export const SPOTS = [
  { id: 'upcoming', name: 'Upcoming', path: '/upcoming' },
  { id: 'news', name: 'News', path: '/news/official' },
  { id: 'leaks', name: 'Leaks', path: '/news/leaks' },
  { id: 'archive', name: 'All characters', path: '/characters' },
  { id: 'quarters', name: 'My characters', path: '/mine' },
] as const
export type SpotId = (typeof SPOTS)[number]['id']

/** Where the camera is for a page; null is the control room itself. */
export function spotOf(pathname: string): SpotId | null {
  const [, first, second] = pathname.split('/')
  if (first === 'update' || first === 'news') return second === 'leaks' ? 'leaks' : 'news'
  return SPOTS.find((s) => s.path === `/${first}`)?.id ?? null
}

/** The part of the window that shows the scene, in CSS pixels. The same numbers are in styles.css as --nav and --hero. */
export const NAV = 60
/** It fills the window; only a window that is much taller than wide shows some of the page below it. */
export const heroEnd = (w: number, h: number) => Math.min(h, w * 1.15)
/** How far to scroll until the page has the whole window. */
export const pageTop = () => heroEnd(window.innerWidth, window.innerHeight) - NAV
