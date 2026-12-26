/**
 * Downloads character data and splash art into data/, which git ignores.
 * Only pictures that are new or changed are fetched.
 */
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { saveArt } from './art.ts'
import { config } from './config.ts'
import { RawCharacters, RawNames } from './game.ts'
import { digest, RawConeRanks, RawCones, RawOwners, RawRanks, RawSkills, RawTraces } from './kits.ts'

const REPO = 'Mar-7th/StarRailRes'
const RAW = `https://raw.githubusercontent.com/${REPO}/master`
const AT_ONCE = 4

async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120_000) })
      if (r.ok) return r
      if (r.status < 500 && r.status !== 429) throw Object.assign(new Error(`${url} answered ${r.status}`), { final: true })
      throw new Error(`${url} answered ${r.status}`)
    } catch (e) {
      if (attempt === 3 || (e as { final?: boolean }).final) throw e
      await new Promise((r) => setTimeout(r, 1500 * attempt))
    }
  }
}
const write = async (file: string, value: unknown) => {
  await writeFile(`${file}.part`, JSON.stringify(value, null, 1))
  await rename(`${file}.part`, file)
}

async function main() {
  await mkdir(config.game, { recursive: true })
  console.log('Reading character data')
  const json = async (path: string) => (await get(`${RAW}/${path}`)).json()
  const info = z.object({ version: z.string() }).parse(await json('info.json'))
  // everything is checked before anything is replaced
  const en = (name: string) => json(`index_new/en/${name}.json`)
  const characters = await en('characters')
  const paths = RawNames.parse(await en('paths'))
  const files = {
    'characters.json': RawCharacters.parse(characters),
    'paths.json': paths,
    'elements.json': RawNames.parse(await en('elements')),
    // abilities, for the adviser
    'kits.json': digest({
      owners: RawOwners.parse(characters), paths,
      skills: RawSkills.parse(await en('character_skills')), traces: RawTraces.parse(await en('character_skill_trees')), ranks: RawRanks.parse(await en('character_ranks')),
      cones: RawCones.parse(await en('light_cones')), coneRanks: RawConeRanks.parse(await en('light_cone_ranks')),
    }),
  }
  for (const [name, value] of Object.entries(files)) await write(join(config.game, name), value)
  await write(join(config.game, 'info.json'), { version: info.version, synced: new Date().toISOString() })
  const ids = Object.keys(files['characters.json'])
  console.log(`Data version ${info.version}, ${ids.length} character entries`)

  const list = z
    .array(z.object({ name: z.string(), sha: z.string(), size: z.number() }))
    .parse(await (await get(`https://api.github.com/repos/${REPO}/contents/image/character_portrait`)).json())
  const pictures = new Map(list.map((f) => [f.name.replace(/\.png$/, ''), f]))
  const seenFile = join(config.game, 'art.json')
  const seen: Record<string, string> = existsSync(seenFile) ? z.record(z.string(), z.string()).parse(JSON.parse(readFileSync(seenFile, 'utf8'))) : {}
  const todo = ids.filter((id) => {
    const p = pictures.get(id)
    return p && (seen[id] !== p.sha || !existsSync(join(config.art, `${id}-full.webp`)))
  })
  const without = ids.filter((id) => !pictures.has(id))
  if (without.length) console.log(`No art yet for: ${without.join(', ')}`)
  if (!todo.length) return console.log('All art is up to date.')

  console.log(`Fetching art for ${todo.length} entries, about ${Math.round(todo.reduce((n, id) => n + pictures.get(id)!.size, 0) / 1e6)} MB`)
  let done = 0
  const failed: string[] = []
  const queue = [...todo]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        await saveArt(Buffer.from(await (await get(`${RAW}/image/character_portrait/${id}.png`)).arrayBuffer()), config.art, id)
        seen[id] = pictures.get(id)!.sha
        if (++done % 10 === 0 || done === todo.length) console.log(`  ${done} of ${todo.length}`)
      } catch (e) {
        failed.push(id)
        console.log(`  ${id} failed: ${(e as Error).message}`)
      }
    }
  }))
  await write(seenFile, seen)
  if (failed.length) {
    console.log(`${failed.length} pictures are missing. Run the sync again to fetch them.`)
    process.exitCode = 1
  }
}

main().catch((e) => {
  console.error(`The sync stopped: ${e.message}`)
  process.exitCode = 1
})
