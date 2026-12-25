/** The four rooms, each with a page. Shared by the scene and the pages. */
export const SPOTS = [
  { id: 'upcoming', name: 'Upcoming', line: 'Characters and banners that are on their way.', path: '/upcoming' },
  { id: 'news', name: 'News', line: 'Announcements on one side, leaks on the other.', path: '/news/official' },
  { id: 'archive', name: 'All characters', line: 'Everyone you can play, mine in colour.', path: '/characters' },
  { id: 'quarters', name: 'My characters', line: 'Who I own, and what I have saved for the next one.', path: '/mine' },
] as const
export type SpotId = (typeof SPOTS)[number]['id']

/** Where the camera stands: 0 is the lobby, 1 to 4 a room. */
export const spotOf = (pathname: string) => SPOTS.findIndex((s) => s.path.split('/')[1] === pathname.split('/')[1].replace('update', 'news')) + 1

/** The part of the window that shows the scene, in CSS pixels. The same numbers are in styles.css as --nav and --hero. */
export const NAV = 60
/** It fills the window; only a window that is much taller than wide shows some of the page below it. */
export const heroEnd = (w: number, h: number) => Math.min(h, w * 1.15)
/** How far to scroll until the page has the whole window. */
export const pageTop = () => heroEnd(window.innerWidth, window.innerHeight) - NAV
