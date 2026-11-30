// Starts the backend and frontend dev servers together. Ctrl+C stops both.
import { spawn } from 'node:child_process'

const apps = [
  { name: 'be', dir: 'backend', color: 36 },
  { name: 'fe', dir: 'frontend', color: 35 },
]

const children = apps.map(({ name, dir, color }) => {
  const child = spawn('npm', ['run', 'dev'], { cwd: dir, shell: true })
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `
  const pipe = (stream, out) => stream.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/).filter(Boolean)
    for (const line of lines) out.write(prefix + line + '\n')
  })
  pipe(child.stdout, process.stdout)
  pipe(child.stderr, process.stderr)
  child.on('exit', (code) => {
    console.log(`${prefix}exited with code ${code}`)
    shutdown(code ?? 0)
  })
  return child
})

let stopping = false
function shutdown(code) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode !== null) continue
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'])
    else child.kill('SIGTERM')
  }
  setTimeout(() => process.exit(code), 500)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
