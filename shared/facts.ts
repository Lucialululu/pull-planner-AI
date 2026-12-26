import { z } from 'zod'

/** What is announced, what is only said to be coming, and where each fact was read. */

export const Id = z.string().regex(/^[a-z0-9-]{1,40}$/)
const text = (max: number) => z.string().trim().min(1).max(max)
const Version = z.string().regex(/^\d{1,2}\.\d{1,2}$/)
/** Only real web addresses: they become links. */
export const Link = z.url({ protocol: /^https?$/ }).max(500)

/** A whole day, or an exact moment in UTC. Banners often have only a day at first. */
export const When = z.union([z.iso.date(), z.iso.datetime()])

export const Source = z.strictObject({
  url: Link,
  name: text(80),
  date: z.iso.date().nullable(),
  /** the fields of the entry that this page supports */
  facts: z.array(z.string().max(30)).max(12),
})
const Sources = z.array(Source).min(1).max(8)
const Names = z.array(text(60)).max(8)

export const Banner = z.strictObject({
  kind: z.enum(['character', 'lightCone']),
  /** names of the 5-star characters or light cones */
  featured: Names.min(1),
  fourStars: Names,
  version: Version.nullable(),
  start: When.nullable(),
  end: When.nullable(),
  /** runs with another game; may have its own rules for pity */
  collaboration: z.boolean(),
  /** whether pity is shared with the normal banners or counted apart; null when no page says so */
  counter: z.enum(['shared', 'own']).nullable().default(null),
  /** light cones only: the character whose signature it is */
  signatureOf: text(60).nullable().default(null),
  sources: Sources,
})

/** Someone who is announced but not playable yet, or whose data we do not have yet. */
export const Announced = z.strictObject({
  name: text(60),
  path: text(30).nullable(),
  element: text(30).nullable(),
  rarity: z.int().min(4).max(5).nullable(),
  version: Version.nullable(),
  /** how much of the abilities is officially published */
  kit: z.enum(['none', 'partly', 'full']),
  notes: z.array(z.strictObject({ text: text(600), url: Link })).max(16),
  sources: Sources,
})

export const News = z.strictObject({
  kind: z.enum(['official', 'leak']),
  title: text(120),
  summary: text(600),
  date: z.iso.date(),
  url: Link,
  source: text(80),
  /** leaks only: how much to believe it, and one line why */
  reliability: z.enum(['low', 'medium', 'high']).nullable(),
  reason: text(240).nullable(),
  /** leaks only: what became of it once something was announced */
  outcome: z.enum(['open', 'confirmed', 'wrong']).nullable(),
  outcomeUrl: Link.nullable(),
}).refine((n) => (n.kind === 'leak' ? n.reliability && n.reason && n.outcome : !n.reliability && !n.reason && !n.outcome), 'A leak needs a reliability, a reason and an outcome; an announcement has none of them.')
  .refine((n) => !!n.outcomeUrl === (n.outcome === 'confirmed' || n.outcome === 'wrong'), 'A confirmed or wrong leak needs a link to the announcement.')

export const FACTS = { banner: Banner, character: Announced, news: News } as const
export type FactType = keyof typeof FACTS
export const FactType = z.enum(['banner', 'character', 'news'])
export type Banner = z.infer<typeof Banner>
export type Announced = z.infer<typeof Announced>
export type News = z.infer<typeof News>
export type Source = z.infer<typeof Source>

export const Facts = z.strictObject({ banner: z.record(Id, Banner), character: z.record(Id, Announced), news: z.record(Id, News) })
export type Facts = z.infer<typeof Facts>
export const NO_FACTS: Facts = { banner: {}, character: {}, news: {} }

/** One proposed change, waiting for my yes or no. `value` is null when an entry should go. */
export const Change = z.discriminatedUnion('type', [
  z.strictObject({ id: Id, type: z.literal('banner'), value: Banner.nullable(), why: z.string().max(400) }),
  z.strictObject({ id: Id, type: z.literal('character'), value: Announced.nullable(), why: z.string().max(400) }),
  z.strictObject({ id: Id, type: z.literal('news'), value: News.nullable(), why: z.string().max(400) }),
])
export type Change = z.infer<typeof Change>
export const changeKey = (c: { type: FactType; id: string }) => `${c.type}/${c.id}`

export const Review = z.strictObject({
  made: z.iso.datetime(),
  changes: z.array(Change),
  /** proposals the checks refused, with the reason */
  refused: z.array(z.strictObject({ what: z.string(), why: z.string() })),
  /** a backup was made before the first accepted change */
  saved: z.boolean(),
})
export type Review = z.infer<typeof Review>

/** The one job that may run. */
export type Job =
  | { state: 'idle' }
  | (Task & { state: 'running'; started: string; step: string; pages: number })
  | (Task & { state: 'failed'; message: string })
/** What it is about: looking for news, or advice about someone; `path` is the page that shows it. */
export type Task = { kind: 'update' | 'advice'; name: string; path: string }

export const slug = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '')

/** Milliseconds since 1970. A day begins and ends by the clock of the European server, which is UTC+1 all year. */
export const moment = (when: string, edge: 'start' | 'end') => (when.length > 10 ? Date.parse(when) : Date.parse(`${when}T00:00:00+01:00`) + (edge === 'end' ? 86_400_000 : 0))
export const isExact = (when: string) => when.length > 10

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }
/** Pages only the makers of the game can write. HoYoLAB is not one: anyone can post there. */
export const isOfficial = (url: string) => /(^|\.)(hoyoverse|mihoyo)\.com$/.test(host(url)) || (/^(x|twitter)\.com$/.test(host(url)) && /^\/honkaistarrail(\/|$)/i.test(new URL(url).pathname))
/** Pages that say themselves that they are about leaks. They can never support an announcement. */
export const isLeakPage = (url: string) => /leak|datamin|homdgcat|hakush/i.test(url)
