import { resolve } from 'node:path'

const data = resolve(process.env.DATA_DIR ?? 'data')
export const config = {
  port: Number(process.env.PORT ?? 4173),
  database: resolve(data, 'roster.db'),
  backups: resolve(data, 'backups'),
  game: resolve(data, 'game'),
  art: resolve(data, 'art'),
  ownArt: resolve(data, 'own-art'),
  notes: resolve('notes'),
}
export type Config = typeof config

/** Widths of the two WebP versions made from each picture. */
export const SIZES = { card: 640, full: 1400 } as const
