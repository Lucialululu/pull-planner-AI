import { z } from 'zod'
import { Analysis } from './advice.ts'
import { Facts, Id, type Job, type Review } from './facts.ts'
import { Team, type MyTeam } from './teams.ts'

export { Id }

/** What the server stores and the export file contains. Shared by server, page and tests. */

export const Build = z.enum(['not_built', 'usable', 'finished'])

export const Entry = z.strictObject({
  owned: z.boolean(),
  eidolon: z.int().min(0).max(6),
  signature: z.boolean(),
  build: Build.nullable(),
  /** when it was first marked as owned */
  added: z.iso.datetime().nullable(),
})
export const EntryChange = Entry.omit({ added: true }).partial()
export const NO_ENTRY: Entry = { owned: false, eidolon: 0, signature: false, build: null, added: null }

const amount = z.int().min(0).max(9_999_999)
const Banner = z.strictObject({ pity: z.int().min(0).max(200), guaranteed: z.boolean() })
export const Pulls = z.strictObject({
  jades: amount,
  passes: amount,
  /** rough jades earned per game version */
  income: amount,
  character: Banner,
  lightCone: Banner,
  /** the Fate collaboration counts for itself */
  fate: z.strictObject({ character: Banner, lightCone: Banner }).default({ character: { pity: 0, guaranteed: false }, lightCone: { pity: 0, guaranteed: false } }),
})
export const NO_PULLS: Pulls = {
  jades: 0, passes: 0, income: 0,
  character: { pity: 0, guaranteed: false },
  lightCone: { pity: 0, guaranteed: false },
  fate: { character: { pity: 0, guaranteed: false }, lightCone: { pity: 0, guaranteed: false } },
}

/** Names that Claude Code understands; each means the newest model of that family. */
export const MODELS = ['haiku', 'sonnet', 'opus', 'fable'] as const
export const Settings = z.strictObject({
  /** which of the two Trailblazers to show */
  trailblazer: z.enum(['a', 'b']),
  /** the model that looks things up and gives advice */
  model: z.enum(MODELS).default('sonnet'),
})
export const NO_SETTINGS: Settings = { trailblazer: 'a', model: 'sonnet' }

export const ExportFile = z.strictObject({
  app: z.literal('pull-planner'),
  format: z.literal(1),
  exported: z.iso.datetime(),
  roster: z.record(Id, Entry),
  pulls: Pulls,
  settings: Settings,
  /** missing in files from before there was news; what I have then stays */
  facts: Facts.optional(),
  /** missing in files from before there was advice */
  advice: z.array(Analysis).max(2000).optional(),
  /** missing in files from before I could build teams */
  teams: z.array(Team).max(200).optional(),
})

export type Build = z.infer<typeof Build>
export type Entry = z.infer<typeof Entry>
export type EntryChange = z.infer<typeof EntryChange>
export type Pulls = z.infer<typeof Pulls>
export type Settings = z.infer<typeof Settings>
export type ExportFile = z.infer<typeof ExportFile>

export type Character = {
  id: string
  name: string
  path: string
  element: string
  rarity: number
  /** game version, such as "4.7"; null when unknown */
  release: string | null
  /** addresses of the art, or null when there is none yet */
  art: Art | null
  /** the second version of the same character: only the Trailblazer has one */
  other?: Art | null
  /** the art was added by hand */
  ownArt: boolean
}
export type Art = { card: string; full: string }

export type State = {
  characters: Character[]
  roster: Record<string, Entry>
  pulls: Pulls
  settings: Settings
  teams: MyTeam[]
  /** null until `npm run sync` has run */
  data: { version: string; synced: string } | null
  facts: Facts
  /** pictures I added for characters that are only announced */
  portraits: Record<string, Art | null>
  /** when Claude last looked for news */
  updated: string | null
  job: Job
  review: Review | null
}
