/** Browser client for local WS multiplayer host (server/ws-host.mjs). */

export type NetLobbySeat = {
  kind: string
  name: string
  ready: boolean
  clientId: string | null
}

export type NetLobbyRoom = {
  code: string
  hostClientId: string
  difficulty: string
  started: boolean
  wire: unknown
  seats: NetLobbySeat[]
}

export type NetMessage =
  | { type: 'welcome'; clientId: string; token: string }
  | { type: 'lobby'; room: NetLobbyRoom }
  | { type: 'start'; room: NetLobbyRoom; seed: number | null }
  | { type: 'state'; wire: unknown }
  | { type: 'resync'; room?: NetLobbyRoom; seat?: number; wire: unknown }
  | { type: 'intent'; seat: number; intent: unknown; from?: string }
  | { type: 'error'; error: string }
  | { type: 'pong' }

const DEFAULT_URL = 'ws://127.0.0.1:4174'

export function defaultWsUrl(): string {
  try {
    const q = new URLSearchParams(window.location.search).get('ws')
    if (q) return q
  } catch {
    /* ignore */
  }
  return DEFAULT_URL
}

export class DdzNetClient {
  ws: WebSocket | null = null
  clientId = ''
  token = ''
  private handlers = new Set<(msg: NetMessage) => void>()
  url: string

  constructor(url = defaultWsUrl()) {
    this.url = url
  }

  onMessage(handler: (msg: NetMessage) => void): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  private emit(msg: NetMessage) {
    for (const h of this.handlers) h(msg)
  }

  connect(preferredClientId?: string): Promise<{ clientId: string; token: string }> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url)
      } catch (e) {
        reject(e)
        return
      }
      const ws = this.ws
      const timer = window.setTimeout(() => {
        reject(new Error('WS connect timeout'))
        ws.close()
      }, 4000)
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'hello',
            clientId: preferredClientId || localStorage.getItem('ddz-client-id') || undefined,
          }),
        )
      }
      ws.onerror = () => {
        window.clearTimeout(timer)
        reject(new Error('WS connection failed — is node server/ws-host.mjs running on :4174?'))
      }
      ws.onmessage = (ev) => {
        let msg: NetMessage
        try {
          msg = JSON.parse(String(ev.data)) as NetMessage
        } catch {
          return
        }
        if (msg.type === 'welcome') {
          window.clearTimeout(timer)
          this.clientId = msg.clientId
          this.token = msg.token
          try {
            localStorage.setItem('ddz-client-id', msg.clientId)
          } catch {
            /* ignore */
          }
          resolve({ clientId: msg.clientId, token: msg.token })
        }
        this.emit(msg)
      }
    })
  }

  send(msg: Record<string, unknown>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify(msg))
  }

  close() {
    this.ws?.close()
    this.ws = null
  }
}
