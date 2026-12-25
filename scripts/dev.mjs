/** Runs the server and Vite together, both only on this computer. */
import { spawn } from 'node:child_process'
const run = (args, env = {}) => spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } })
const children = [
  run(['--watch-path=server', '--watch-path=shared', '--watch-preserve-output', '--disable-warning=ExperimentalWarning', 'server/index.ts'], { PORT: '4174', API_ONLY: '1' }),
  run(['node_modules/vite/bin/vite.js']),
]
const stop = () => children.forEach((c) => c.kill())
for (const c of children) c.on('exit', stop)
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
