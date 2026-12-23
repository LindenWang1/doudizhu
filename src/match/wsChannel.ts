import type { GameState, Seat } from '../engine'
import type { SeatIntent } from '../engine'
import type { TurnChannel } from './channel'
import { toWire, type WireGameState } from './wire'

export type WsWireMessage =
  | { type: 'state'; wire: WireGameState }
  | { type: 'intent'; seat: Seat; intent: SeatIntent }
  | { type: 'ping' }
  | { type: 'pong' }
  | { type: 'hello'; clientId: string }
  | { type: 'resync'; wire: WireGameState }

/**
 * Mock WebSocket pair for local/dev — same framing a real WS host would use.
 * No network; MessagePort-like EventTarget bridge.
 */
export function createMockWebSocketPair(): {
  host: MockSocket
  client: MockSocket
} {
  const host = new MockSocket('host')
  const client = new MockSocket('client')
  host._peer = client
  client._peer = host
  return { host, client }
}

export class MockSocket {
  readonly id: string
  readyState: 0 | 1 | 2 | 3 = 1
  _peer: MockSocket | null = null
  private listeners = new Set<(data: string) => void>()
  latencyMs = 0

  constructor(id: string) {
    this.id = id
  }

  send(data: string) {
    if (this.readyState !== 1 || !this._peer) return
    const peer = this._peer
    const deliver = () => {
      if (peer.readyState === 1) peer._emit(data)
    }
    if (this.latencyMs > 0) setTimeout(deliver, this.latencyMs)
    else deliver()
  }

  onMessage(handler: (data: string) => void): () => void {
    this.listeners.add(handler)
    return () => this.listeners.delete(handler)
  }

  close() {
    this.readyState = 3
    if (this._peer) this._peer.readyState = 3
  }

  _emit(data: string) {
    for (const h of this.listeners) h(data)
  }
}

/** TurnChannel backed by a MockSocket (or any send/onMessage pair). */
export function createWebSocketTurnChannel(
  socket: Pick<MockSocket, 'send' | 'onMessage'>,
  role: 'host' | 'client' = 'host',
): TurnChannel & { lastWire: WireGameState | null; resync: (state: GameState) => void } {
  const stateHandlers = new Set<(wire: WireGameState) => void>()
  const intentHandlers = new Set<(seat: Seat, intent: SeatIntent) => void>()
  let lastWire: WireGameState | null = null

  socket.onMessage((raw) => {
    let msg: WsWireMessage
    try {
      msg = JSON.parse(raw) as WsWireMessage
    } catch {
      return
    }
    if (msg.type === 'state' || msg.type === 'resync') {
      lastWire = msg.wire
      for (const h of stateHandlers) h(msg.wire)
    } else if (msg.type === 'intent') {
      for (const h of intentHandlers) h(msg.seat, msg.intent)
    } else if (msg.type === 'ping') {
      socket.send(JSON.stringify({ type: 'pong' } satisfies WsWireMessage))
    }
  })

  return {
    get lastWire() {
      return lastWire
    },
    publish(state) {
      const wire = toWire(state)
      lastWire = wire
      const msg: WsWireMessage = { type: 'state', wire }
      socket.send(JSON.stringify(msg))
      if (role === 'host') {
        for (const h of stateHandlers) h(wire)
      }
    },
    resync(state) {
      const wire = toWire(state)
      lastWire = wire
      socket.send(JSON.stringify({ type: 'resync', wire } satisfies WsWireMessage))
      for (const h of stateHandlers) h(wire)
    },
    onState(handler) {
      stateHandlers.add(handler)
      return () => stateHandlers.delete(handler)
    },
    submitIntent(seat, intent) {
      socket.send(JSON.stringify({ type: 'intent', seat, intent } satisfies WsWireMessage))
      if (role === 'host') {
        for (const h of intentHandlers) h(seat, intent)
      }
    },
    onIntent(handler) {
      intentHandlers.add(handler)
      return () => intentHandlers.delete(handler)
    },
  }
}
