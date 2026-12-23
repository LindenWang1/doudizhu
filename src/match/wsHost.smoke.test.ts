import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { spawn, type ChildProcess } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../..')

describe('ws-host smoke', () => {
  let child: ChildProcess | null = null
  const port = 4179

  beforeAll(async () => {
    child = spawn(process.execPath, ['server/ws-host.mjs'], {
      cwd: root,
      env: { ...process.env, DDZ_WS_PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('ws host start timeout')), 5000)
      child!.stdout?.on('data', (b: Buffer) => {
        if (String(b).includes('listening')) {
          clearTimeout(t)
          resolve()
        }
      })
      child!.stderr?.on('data', () => {
        /* ignore */
      })
    })
  })

  afterAll(() => {
    child?.kill()
  })

  it('hello → create → fill_ai → lobby seats', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`)
    await new Promise<void>((res, rej) => {
      ws.once('open', () => res())
      ws.once('error', rej)
    })
    const next = () =>
      new Promise<Record<string, unknown>>((res) => {
        ws.once('message', (d: WebSocket.RawData) => res(JSON.parse(String(d))))
      })
    ws.send(JSON.stringify({ type: 'hello', clientId: 'test-host' }))
    const welcome = await next()
    expect(welcome.type).toBe('welcome')
    ws.send(JSON.stringify({ type: 'create', name: 'Host', difficulty: 'normal' }))
    const lobby = await next()
    expect(lobby.type).toBe('lobby')
    ws.send(JSON.stringify({ type: 'fill_ai' }))
    const filled = await next()
    expect(filled.type).toBe('lobby')
    const seats = (filled.room as { seats: { kind: string }[] }).seats
    expect(seats.filter((s) => s.kind === 'ai')).toHaveLength(2)
    ws.close()
  })
})
