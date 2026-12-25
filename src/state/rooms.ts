/** The four rooms, in the order they lie along the hull. Shared by the scene and the pages. */
export const ROOMS = [
  { id: 'observatory', name: 'Observatory', line: 'Characters and banners that are on their way.', path: '/upcoming', half: 5.4 },
  { id: 'news', name: 'News room', line: 'Announcements on one side, leaks on the other.', path: '/news/official', half: 5.4 },
  { id: 'archive', name: 'Archive', line: 'Every character you can play, mine in colour.', path: '/characters', half: 6.6 },
  { id: 'quarters', name: 'My quarters', line: 'The characters I own, and what I have saved for the next one.', path: '/mine', half: 4.4 },
] as const
export type RoomId = (typeof ROOMS)[number]['id']

/** Thickness of the walls between rooms. */
export const WALL_WIDTH = 0.24
/** The middle of each room along the ship. */
export const CENTRES = ROOMS.reduce<number[]>((all, r, i) => [...all, i ? all[i - 1] + ROOMS[i - 1].half + WALL_WIDTH + r.half : 0], [])

/** Which room leads to an address, or -1. */
export const roomOf = (pathname: string) => {
  const top = pathname.split('/')[1]
  return ROOMS.findIndex((r) => r.path.split('/')[1] === top)
}
