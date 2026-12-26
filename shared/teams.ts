import { z } from 'zod'
import { Id, slug } from './facts.ts'

/** Teams I put together myself, with anyone in them: mine, not mine yet, or only announced. */
export const Team = z.strictObject({
  name: z.string().trim().max(60),
  /** the best version of a team, which I would like to reach */
  premium: z.boolean(),
  members: z.array(Id).max(4).refine((m) => new Set(m).size === m.length, 'Nobody can be in a team twice.'),
})
export type Team = z.infer<typeof Team>
/** A saved one, with its number. */
export type MyTeam = Team & { key: number }
export const NEW_TEAM: Team = { name: '', premium: false, members: [] }
/** One without a name goes by its first member. */
export const nameOf = (t: Pick<Team, 'name' | 'members'>, who: (id: string) => string | undefined) => t.name || (t.members[0] && who(t.members[0]) ? `${who(t.members[0])!.slice(0, 54)} team` : 'Team without a name')

/** Someone who was only announced when I chose them may have an official ID by now. */
export const current = (id: string, characters: { id: string; name: string }[]) => (characters.some((c) => c.id === id) ? id : (characters.find((c) => slug(c.name) === id)?.id ?? id))
