const LEVEL = { low: ['Low', 1], medium: ['Medium', 2], high: ['High', 3] } as const

/** How much to believe something: up to three bars and a word. */
export function Reliability({ level, word = ' reliability' }: { level: keyof typeof LEVEL; word?: string }) {
  const [name, n] = LEVEL[level]
  return <span className="reliability"><span aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} data-on={i <= n} />)}</span>{name}{word}</span>
}
