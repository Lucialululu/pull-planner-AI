import { execFile, spawn } from 'node:child_process'
import { accessSync, constants, readdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

/** Claude Code itself is out of reach: not installed, signed out or over its limit. The text is shown to me. */
export class ClaudeProblem extends Error {}

export type Ask = {
  model: string
  system: string
  prompt: string
  /** JSON Schema of the answer */
  schema: object
  /** may search and read the web; otherwise there are no tools at all */
  web: boolean
  signal: AbortSignal
  minutes: number
  /** every tool it uses, as it happens */
  onTool?: (name: string, input: Record<string, unknown>) => void
}
export type Answer = {
  value: unknown
  /** every web address that came up in a search or was opened, as plainUrl() writes them */
  seen: Set<string>
}

/** Runs Claude Code once on this computer, with my own Claude plan. */
export async function askClaude(ask: Ask): Promise<Answer> {
  const bin = findClaude()
  if (!bin) throw new ClaudeProblem('Claude Code is not installed on this computer. Install it, sign in, and try again.')
  await checkLogin(bin)
  // an empty folder, so there is no project to pick settings up from
  const dir = await mkdtemp(join(tmpdir(), 'planner-claude-'))
  try {
    return await run(bin, dir, ask)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export function claudeArgs(ask: Pick<Ask, 'model' | 'system' | 'schema' | 'web'>) {
  const tools = ask.web ? 'WebSearch,WebFetch' : ''
  // prettier-ignore
  return [
    '-p', '--model', ask.model,
    '--tools', tools,                    // these exist and nothing else: no shell, files or editing
    ...(ask.web ? ['--allowedTools', tools] : []),
    // nothing on this computer or its network
    '--disallowedTools', 'mcp__*,WebFetch(domain:localhost),WebFetch(domain:127.0.0.1)',
    '--permission-mode', 'dontAsk',      // anything else is refused instead of asked
    '--restricted',                      // ignores my settings files
    '--safe-mode',                       // no hooks, plugins, skills or CLAUDE.md (unlike --bare, this keeps the plan login)
    '--strict-mcp-config',
    '--no-session-persistence',
    '--max-turns', '80',
    '--system-prompt', ask.system,
    '--output-format', 'stream-json', '--verbose',
    '--json-schema', JSON.stringify(ask.schema),
  ]
}

type Block = { type: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; is_error?: boolean }
type Line = { type?: string; message?: { content?: Block[] | string }; is_error?: boolean; subtype?: string; result?: string; structured_output?: unknown; api_error_status?: number | null }

function run(bin: string, cwd: string, ask: Ask): Promise<Answer> {
  return new Promise((resolve, reject) => {
    if (ask.signal.aborted) return reject(ask.signal.reason)
    const child = spawn(bin, claudeArgs(ask), { cwd, env: planOnlyEnv(), stdio: ['pipe', 'pipe', 'pipe'] })
    const seen = new Set<string>()
    const used = new Map<string, Block>()
    let rest = '', err = '', last: Line | null = null, late = false
    const stop = () => child.kill('SIGKILL')
    const timer = setTimeout(() => { late = true; stop() }, ask.minutes * 60_000)
    ask.signal.addEventListener('abort', stop, { once: true })

    const take = (text: string) => {
      let line: Line
      try { line = JSON.parse(text) } catch { return }
      if (line.type === 'result') return void (last = line)
      if (line.type !== 'assistant' && line.type !== 'user') return
      const content = line.message?.content
      if (!Array.isArray(content)) return
      for (const b of content) {
        if (b.type === 'tool_use' && b.id && b.name && b.name !== 'StructuredOutput') {
          used.set(b.id, b)
          ask.onTool?.(b.name, b.input ?? {})
        } else if (b.type === 'tool_result' && !b.is_error) {
          const by = used.get(b.tool_use_id ?? '')
          if (by?.name === 'WebFetch') seen.add(plainUrl(String(by.input?.url)))
          else if (by?.name === 'WebSearch') for (const url of urlsIn(JSON.stringify(b))) seen.add(url)
        }
      }
    }
    child.stdout.setEncoding('utf8').on('data', (d: string) => {
      const lines = (rest + d).split('\n')
      rest = lines.pop()!
      lines.forEach(take)
    })
    child.stderr.setEncoding('utf8').on('data', (d: string) => (err = (err + d).slice(-4000)))
    child.stdin.on('error', () => {}) // reported through 'close'
    const end = () => { clearTimeout(timer); ask.signal.removeEventListener('abort', stop) }
    child.on('error', (e) => { end(); reject(new ClaudeProblem(`Claude Code could not start: ${e.message}`)) })
    child.on('close', (code) => {
      end()
      take(rest)
      if (ask.signal.aborted) return reject(ask.signal.reason)
      if (late) return reject(new ClaudeProblem(`Claude was not done after ${ask.minutes} minutes, so it was stopped.`))
      if (!last) return reject(new ClaudeProblem(explain(err) ?? `Claude Code stopped unexpectedly (code ${code}).`))
      if (last.is_error || last.structured_output === undefined) {
        const text = String(last.result || err)
        return reject(new ClaudeProblem(explain(text, last.api_error_status) ?? (last.subtype === 'error_max_turns' ? 'Claude looked at too many pages without coming to an answer. Try again.' : `Claude gave no usable answer. ${text.slice(0, 200)}`.trim())))
      }
      resolve({ value: last.structured_output, seen })
    })
    child.stdin.end(ask.prompt)
  })
}

export const plainUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/#.*$/, '').replace(/\/+$/, '').toLowerCase()
const urlsIn = (text: string) => (text.match(/https?:\/\/[^\s"'<>\\)\]]+/g) ?? []).map((u) => plainUrl(u.replace(/[.,;:]+$/, '')))

function explain(text: string, status?: number | null) {
  if (status === 429 || /usage limit|rate.?limit|limit reached|hit your .*limit/i.test(text)) return `Your Claude plan has reached its limit for now.${/reset[^.\n]{0,60}/i.exec(text)?.[0].replace(/^/, ' It ') ?? ''}`
  if (status === 401 || status === 403 || /log ?in|authenticat|oauth/i.test(text)) return 'Claude Code is signed out. Open it, sign in, and try again.'
  if (/model/i.test(text) && /not (found|available|exist)|access/i.test(text)) return 'Your plan cannot use this model. Choose another one.'
  if ((status && status >= 500) || /overloaded|network|ENOTFOUND|ECONN|connection|fetch failed/i.test(text)) return 'Claude cannot be reached right now. Check the connection and try again.'
  return undefined
}

/** The child must use the plan, never an API key, and must not think it belongs to another session. */
export function planOnlyEnv(env = process.env) {
  const keep = new Set(['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN'])
  const drop = /^(ANTHROPIC_|CLAUDE|AWS_BEARER_TOKEN_BEDROCK)/i
  return Object.fromEntries(Object.entries(env).filter(([k]) => keep.has(k) || !drop.test(k)))
}

function checkLogin(bin: string) {
  return new Promise<void>((resolve, reject) => {
    execFile(bin, ['auth', 'status'], { env: planOnlyEnv(), timeout: 20_000 }, (_e, stdout) => {
      let s: { loggedIn?: boolean; authMethod?: string }
      try { s = JSON.parse(stdout) } catch { return reject(new ClaudeProblem('Claude Code did not answer. Open it once and try again.')) }
      if (!s.loggedIn) return reject(new ClaudeProblem('Claude Code is signed out. Open it, sign in, and try again.'))
      if (s.authMethod !== 'claude.ai' && s.authMethod !== 'oauth_token') return reject(new ClaudeProblem('Claude Code is signed in with an API key, which would cost extra. Sign in with your Claude plan instead.'))
      resolve()
    })
  })
}

/** CLAUDE_PATH, then the usual install places, then the copy inside an editor's extension. */
export function findClaude(): string | null {
  // set, but wrong: say it is missing instead of quietly using another one
  const usable = (p: string) => { try { accessSync(p, constants.X_OK); return true } catch { return false } }
  if (process.env.CLAUDE_PATH) return usable(process.env.CLAUDE_PATH) ? process.env.CLAUDE_PATH : null
  const home = homedir()
  const name = process.platform === 'win32' ? 'claude.exe' : 'claude'
  const places = [
    ...(process.env.PATH ?? '').split(delimiter).filter(Boolean).map((d) => join(d, name)),
    join(home, '.local/bin', name),
    join(home, '.claude/local', name),
    '/opt/homebrew/bin/claude',
    '/usr/local/bin/claude',
  ]
  for (const editor of ['.vscode', '.vscode-insiders', '.cursor']) {
    const root = join(home, editor, 'extensions')
    try {
      const found = readdirSync(root).filter((d) => d.startsWith('anthropic.claude-code-'))
      found.sort((a, b) => b.localeCompare(a, 'en', { numeric: true })) // newest first
      places.push(...found.map((d) => join(root, d, 'resources/native-binary', name)))
    } catch {
      // that editor is not installed
    }
  }
  return places.find(usable) ?? null
}
