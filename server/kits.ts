import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { slug } from '../shared/facts.ts'

/** What everybody can do, made from the downloaded data: short lines for an overview and full texts with their numbers. */

const Texts = z.object({ name: z.string(), desc: z.string(), params: z.array(z.array(z.number())) })
export const RawSkills = z.record(z.string(), Texts.extend({ type: z.string(), type_text: z.string(), simple_desc: z.string() }))
export const RawTraces = z.record(z.string(), Texts.partial({ desc: true, params: true }).extend({ max_level: z.int() }))
export const RawRanks = z.record(z.string(), z.object({ name: z.string(), rank: z.int(), desc: z.string() }))
export const RawOwners = z.record(z.string(), z.object({ skills: z.array(z.string()), skill_trees: z.array(z.string()), ranks: z.array(z.string()) }))
export const RawCones = z.record(z.string(), z.object({ id: z.string(), name: z.string(), rarity: z.int(), path: z.string() }))
export const RawConeRanks = z.record(z.string(), z.object({ skill: z.string(), desc: z.string(), params: z.array(z.array(z.number())) }))

const Kit = z.object({ short: z.array(z.string()), full: z.array(z.string()), eidolons: z.array(z.string()) })
const Cone = z.object({ name: z.string(), path: z.string(), rarity: z.int(), text: z.string() })
export const Kits = z.object({ characters: z.record(z.string(), Kit), cones: z.record(z.string(), Cone) })
export type Kits = z.infer<typeof Kits>

/** Puts the numbers of one level into "#1[i]%" and its relatives. */
export function fill(desc: string, values: number[] = []) {
  return desc.replace(/#(\d+)\[([if])(\d?)\](%?)/g, (_, n, kind, digits, percent) => {
    const v = values[Number(n) - 1]
    if (v === undefined) return '?'
    return `${Number((v * (percent ? 100 : 1)).toFixed(kind === 'f' ? Number(digits || 1) : 0))}${percent}`
  }).replace(/\s*\n\s*/g, ' ').trim()
}

/** Some abilities are listed once per variant with the same words. */
const once = (lines: string[]) => [...new Set(lines)]
/** The usual highest level without eidolons: 6 for basic attacks, 10 for the rest. */
const level = (type: string, params: number[][]) => params[Math.min(params.length - 1, type === 'Normal' ? 5 : 9)]

export function digest(raw: { owners: z.infer<typeof RawOwners>; skills: z.infer<typeof RawSkills>; traces: z.infer<typeof RawTraces>; ranks: z.infer<typeof RawRanks>; cones: z.infer<typeof RawCones>; coneRanks: z.infer<typeof RawConeRanks>; paths: Record<string, { name: string }> }): Kits {
  const characters: Kits['characters'] = {}
  for (const [id, c] of Object.entries(raw.owners)) {
    // attacks outside of fights say nothing about strength
    const skills = c.skills.flatMap((k) => (raw.skills[k] && raw.skills[k].type !== 'MazeNormal' ? [raw.skills[k]] : []))
    characters[id] = {
      short: once(skills.filter((s) => s.type !== 'Maze' && s.type !== 'Normal' && s.simple_desc).map((s) => `${s.type_text}: ${fill(s.simple_desc)}`)),
      full: once([
        ...skills.map((s) => `${s.type_text || s.type}, ${s.name}: ${fill(s.desc, level(s.type, s.params))}`),
        ...c.skill_trees.flatMap((k) => { const t = raw.traces[k]; return t?.desc && t.max_level === 1 ? [`Trace, ${t.name}: ${fill(t.desc, t.params?.[0])}`] : [] }),
      ]),
      eidolons: c.ranks.flatMap((k) => (raw.ranks[k] ? [`E${raw.ranks[k].rank}, ${raw.ranks[k].name}: ${fill(raw.ranks[k].desc)}`] : [])),
    }
  }
  const cones = Object.values(raw.cones).filter((c) => raw.coneRanks[c.id]).map((c) => {
    const r = raw.coneRanks[c.id]
    return [slug(c.name), { name: c.name, path: raw.paths[c.path]?.name ?? c.path, rarity: c.rarity, text: `${r.skill}: ${fill(r.desc, r.params[0])}` }]
  })
  return { characters, cones: Object.fromEntries(cones) }
}

/** Null until `npm run sync` has fetched them. Read anew each time, so a sync needs no restart. */
export function readKits(dir: string): Kits | null {
  const file = join(dir, 'kits.json')
  return existsSync(file) ? Kits.parse(JSON.parse(readFileSync(file, 'utf8'))) : null
}
