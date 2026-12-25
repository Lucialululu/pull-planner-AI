/** The four parts of the room that lead to a page. Shared by the scene and the pages. */
export const SPOTS = [
  { id: 'upcoming', name: 'Upcoming', line: 'Characters and banners that are on their way.', path: '/upcoming' },
  { id: 'news', name: 'News', line: 'Announcements on one side, leaks on the other.', path: '/news/official' },
  { id: 'archive', name: 'All characters', line: 'Everyone you can play, mine in colour.', path: '/characters' },
  { id: 'quarters', name: 'My characters', line: 'Who I own, and what I have saved for the next one.', path: '/mine' },
] as const
export type SpotId = (typeof SPOTS)[number]['id']

/** Where the camera stands: 0 sees the whole room, 1 to 4 one part of it. */
export const spotOf = (pathname: string) => SPOTS.findIndex((s) => s.path.split('/')[1] === pathname.split('/')[1].replace('update', 'news')) + 1

/** The part of the window that shows the room, in CSS pixels. The same numbers are in styles.css as --nav, --hero and --room. */
export const NAV = 60
export const heroEnd = (page: boolean, w: number, h: number) => (page ? NAV + Math.max(240, Math.min(h * 0.52, w * 0.62)) : Math.min(h - 76, w * 1.15))
