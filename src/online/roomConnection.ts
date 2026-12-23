import { PING, PONG, PROTOCOL, type ClientMessage, type FinalRefusal, type ServerMessage } from './protocol.ts'

/** Where rooms live. Empty when this copy of the game was built without them. */
const ROOMS_URL: string = import.meta.env.VITE_ROOMS_URL ?? (import.meta.env.DEV ? 'http://localhost:8787' : '')

export const HAS_ROOMS = ROOMS_URL !== ''

export type OpenFailure = 'too_many' | 'unreachable'

export async function openRoom(): Promise<{ code: string } | { failure: OpenFailure }> {
  try {
    const response = await fetch(`${ROOMS_URL}/rooms`, { method: 'POST' })
    if (response.ok) return (await response.json()) as { code: string }
    return { failure: response.status === 429 ? 'too_many' : 'unreachable' }
  } catch {
    return { failure: 'unreachable' }
  }
}

/** `stuck` is lost for long enough that waiting may not be the answer. */
export type Link = 'connecting' | 'open' | 'lost' | 'stuck'

interface Listener {
  onMessage: (message: Exclude<ServerMessage, { type: 'refused' }>) => void
  onLink: (link: Link) => void
  onRefused: (reason: FinalRefusal) => void
}

const RETRY_WAITS = [300, 1000, 2000, 4000, 8000]
const STUCK_AFTER = 4
const PING_EVERY = 15_000
const SILENCE_LIMIT = 35_000

/** A line to one room that repairs itself, until the room turns us away or we hang up. */
export function connectToRoom(code: string, who: { name: string; key: string }, listener: Listener) {
  let socket: WebSocket | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let lastHeard = 0
  let finished = false

  function hangUp() {
    finished = true
    clearTimeout(retry)
    clearInterval(pinging)
    window.removeEventListener('online', reconnectNow)
    window.removeEventListener('pagehide', letGo)
    document.removeEventListener('visibilitychange', checkOnReturn)
    socket?.close()
  }

  function receive(data: string) {
    lastHeard = Date.now()
    if (data === PONG) return
    const message = JSON.parse(data) as ServerMessage
    if (message.type === 'refused') {
      hangUp()
      listener.onRefused(message.reason)
      return
    }
    failures = 0
    listener.onMessage(message)
  }

  function dropped(from: WebSocket) {
    if (finished || from !== socket) return
    socket = null
    const wait = RETRY_WAITS[Math.min(failures, RETRY_WAITS.length - 1)]
    failures += 1
    listener.onLink(failures < STUCK_AFTER ? 'lost' : 'stuck')
    clearTimeout(retry)
    retry = setTimeout(dial, wait)
  }

  function dial() {
    const next = new WebSocket(`${ROOMS_URL.replace(/^http/, 'ws')}/rooms/${code}`)
    socket = next
    lastHeard = Date.now()
    next.onopen = () => {
      next.send(JSON.stringify({ type: 'join', version: PROTOCOL, ...who } satisfies ClientMessage))
      listener.onLink('open')
    }
    next.onmessage = ({ data }) => next === socket && !finished && receive(data as string)
    next.onclose = () => dropped(next)
  }

  function reconnectNow() {
    if (socket || finished) return
    clearTimeout(retry)
    dial()
  }

  /** Phones freeze pages in the background, which can leave a line that only looks open. */
  function checkLine() {
    if (!socket) return
    if (Date.now() - lastHeard > SILENCE_LIMIT) {
      const silent = socket
      silent.close()
      dropped(silent)
    } else if (socket.readyState === WebSocket.OPEN) socket.send(PING)
  }

  /** Browsers can freeze a page you have left with its line still open, and friends would wait for you. */
  const letGo = () => socket?.close()

  function checkOnReturn() {
    if (document.visibilityState !== 'visible') return
    checkLine()
    reconnectNow()
  }

  const pinging = setInterval(checkLine, PING_EVERY)
  window.addEventListener('online', reconnectNow)
  window.addEventListener('pagehide', letGo)
  document.addEventListener('visibilitychange', checkOnReturn)
  dial()

  return {
    send(message: ClientMessage) {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
    },
    hangUp,
  }
}
