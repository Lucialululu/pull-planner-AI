import { z } from 'zod'

/** Advice about one character for my account: what is calculated, what Claude thinks of it, and what we keep. */

const text = (max: number) => z.string().trim().min(1).max(max)
const Verdict = z.enum(['pull', 'pull_if_liked', 'skip'])
const Level = z.enum(['low', 'medium', 'high'])
const Who = z.string().regex(/^[a-z0-9-]{1,40}$/)
const Share = z.number().min(0).max(1)

/** An official character by name, or a leak by the ID of its news entry. */
export const Subject = z.strictObject({ type: z.enum(['character', 'leak']), id: Who })

/** One thing I could do, with its odds. All numbers come from odds.ts. */
export const Option = z.strictObject({
  /** "new", "new-cone", "e1:1304", "cone:1304" or "skip" */
  id: z.string().max(60),
  name: text(140),
  /** the banner runs now, is announced with a date, or has no date yet */
  when: z.enum(['now', 'next', 'open']).nullable(),
  until: z.string().nullable(),
  pulls: z.strictObject({ typical: z.int(), likely: z.int(), worst: z.int() }).nullable(),
  /** with what I have, and with what I will have by the end of the banner */
  chance: z.strictObject({ now: Share, then: Share }).nullable(),
  budget: z.strictObject({ now: z.int(), then: z.int() }).nullable(),
  /** what to know about these numbers */
  notes: z.array(text(240)).max(4),
})

/** What Claude is asked to fill in. Characters are given by ID, so there is no doubt who is meant. */
export const Reply = z.object({
  verdict: Verdict.describe('for my account, by strength and use alone'),
  best_option: z.string().describe('the id of one of the options'),
  score: z.int().min(0).max(100).describe('how much the best option would help this account; 50 is a small gain, above 80 is rare'),
  confidence: Level,
  summary: z.string().describe('one or two sentences: what to do and why'),
  reasons: z.array(z.object({ text: z.string(), mine: z.array(z.string()).describe('IDs of the characters I own that this reason depends on') })).min(3).max(5),
  teams: z.array(z.object({ name: z.string(), members: z.array(z.object({ id: z.string(), owned: z.boolean() })).min(2).max(4), premium: z.boolean().describe('true for the best version you can see, even if members are missing'), note: z.string() })).max(4),
  my_teams: z.array(z.object({
    team: z.int().describe('the "team" number from my_teams'),
    effect: z.enum(['completes', 'step', 'better']).describe('completes: this character is the last one missing. step: a member, but others are missing too. better: not a member, but would improve it'),
    instead_of: z.string().nullable().describe('for "better": ID of the member whose place it takes; null when there is a free place, and for the others'),
    why: z.string().describe('what the team gains, and whether that is worth the pulls'),
  })).max(6).describe('only teams from my_teams that this character changes'),
  overlap: z.array(z.object({ id: z.string(), why: z.string() })).max(6).describe('characters I own who already do this job'),
  eidolon_vs_new: z.string().nullable().describe('a short comparison with eidolons or light cones for someone I own, only when it makes sense'),
  no_banner: z.array(z.object({ id: z.string(), what: z.enum(['eidolon', 'light cone']), why: z.string() })).max(3).describe('something for a character I own that would be better, but for which no banner is known'),
  unknowns: z.array(z.string()).max(6).describe('what is missing or may change'),
})
export type Reply = z.infer<typeof Reply>

const Person = z.strictObject({ id: Who, name: text(80) })
const Line = text(900)
/** The checked answer, with names filled in, as it is kept and shown. */
export const Opinion = z.strictObject({
  verdict: Verdict,
  best: z.string().max(60),
  score: z.int().min(0).max(100),
  confidence: Level,
  summary: Line,
  reasons: z.array(z.strictObject({ text: Line, mine: z.array(Person).max(12) })).min(3).max(5),
  teams: z.array(z.strictObject({ name: text(120), members: z.array(z.strictObject({ ...Person.shape, owned: z.boolean() })).min(2).max(4), premium: z.boolean().default(false), note: z.string().max(900) })).max(4),
  /** what it would do for the teams I built; empty in advice from before there were any */
  myTeams: z.array(z.strictObject({ name: text(60), premium: z.boolean(), effect: z.enum(['completes', 'step', 'better']), instead: Person.nullable(), missing: z.array(Person).max(4), why: Line })).max(6).default([]),
  overlap: z.array(z.strictObject({ ...Person.shape, why: Line })).max(6),
  eidolonVsNew: Line.nullable(),
  noBanner: z.array(z.strictObject({ ...Person.shape, what: z.enum(['eidolon', 'light cone']), why: Line })).max(3),
  unknowns: z.array(Line).max(8),
})

export const Analysis = z.strictObject({
  subject: Subject,
  name: text(140),
  made: z.iso.datetime(),
  model: z.string().max(20),
  /** "I just like them": changes the verdict that is shown, never the strength */
  like: z.boolean(),
  options: z.array(Option).max(60),
  opinion: Opinion,
  /** what it was based on, to notice when that has changed */
  basis: z.strictObject({ roster: z.string(), pulls: z.string(), character: z.string(), banners: z.string(), teams: z.string().default('') }),
})
export type Verdict = z.infer<typeof Verdict>
export type Subject = z.infer<typeof Subject>
export type Option = z.infer<typeof Option>
export type Opinion = z.infer<typeof Opinion>
export type Analysis = z.infer<typeof Analysis>
export type Basis = Analysis['basis']

/** A saved one, with its number and what has changed since. */
export type Saved = Omit<Analysis, 'basis'> & { key: number; changed: (keyof Basis)[] }
/** Everything the page about one character needs. */
export type Look = {
  name: string
  options: Option[]
  /** how many of them, from the first, are about this character */
  own: number
  /** how much Claude can know about the abilities */
  kit: 'none' | 'partly' | 'full'
  /** why no advice is possible now, if so */
  problem: string | null
  saved: Saved[]
}

/** Liking someone moves the verdict up by one step. Claude never hears of it, so it cannot colour the rest. */
export const verdictFor = (v: Verdict, like: boolean): Verdict => (!like ? v : v === 'skip' ? 'pull_if_liked' : 'pull')
