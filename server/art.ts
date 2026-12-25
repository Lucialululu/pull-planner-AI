import { mkdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { SIZES } from './config.ts'

/** Makes the grid and the large WebP version of a picture. Throws when it is not a picture. */
export async function saveArt(source: Buffer, dir: string, id: string) {
  await mkdir(dir, { recursive: true })
  const names = Object.keys(SIZES) as (keyof typeof SIZES)[]
  // both are finished before either is put in place
  await Promise.all(names.map((n) =>
    sharp(source, { limitInputPixels: 80_000_000 }).rotate()
      .resize({ width: SIZES[n], height: SIZES[n], fit: 'inside', withoutEnlargement: true })
      .webp({ quality: n === 'card' ? 80 : 84, alphaQuality: 90 })
      .toFile(join(dir, `${id}-${n}.part`)),
  ))
  for (const n of names) await rename(join(dir, `${id}-${n}.part`), join(dir, `${id}-${n}.webp`))
}

export async function removeArt(dir: string, id: string) {
  for (const n of Object.keys(SIZES)) await rm(join(dir, `${id}-${n}.webp`), { force: true })
}
