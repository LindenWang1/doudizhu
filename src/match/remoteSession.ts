import type { GameState, Seat } from '../engine'
import type { SeatIntent } from '../engine'
import { DdzNetClient, type NetMessage } from './netClient'
import { fromWire, toWire, type WireGameState } from './wire'

/**
 * Mid-deal remote sync: host publishes wire snapshots; guests apply them.
 * Intent relay: remote seats send intents to the host client for apply + rebroadcast.
 */
export type RemoteRole = 'host' | 'guest' | null

export interface RemoteSession {
  role: RemoteRole
  seat: Seat
  code: string
  client: DdzNetClient
  publish(state: GameState): void
  sendIntent(seat: Seat, intent: SeatIntent): void
  close(): void
}

export function createRemoteSession(opts: {
  client: DdzNetClient
  role: 'host' | 'guest'
  seat: Seat
  code: string
  onState: (state: GameState) => void
  onIntent?: (seat: Seat, intent: SeatIntent) => void
}): RemoteSession {
  const unsub = opts.client.onMessage((msg: NetMessage) => {
    if (msg.type === 'state' || msg.type === 'resync') {
      const wire = msg.wire as WireGameState | null
      if (!wire || typeof wire !== 'object') return
      try {
        opts.onState(fromWire(wire))
      } catch {
        /* ignore bad wire */
      }
    }
    if (msg.type === 'intent' && opts.role === 'host' && opts.onIntent) {
      opts.onIntent(msg.seat as Seat, msg.intent as SeatIntent)
    }
  })

  return {
    role: opts.role,
    seat: opts.seat,
    code: opts.code,
    client: opts.client,
    publish(state: GameState) {
      if (opts.role !== 'host') return
      opts.client.send({ type: 'state', wire: toWire(state) })
    },
    sendIntent(seat: Seat, intent: SeatIntent) {
      if (opts.role !== 'guest') return
      opts.client.send({ type: 'intent', seat, intent })
    },
    close() {
      unsub()
    },
  }
}
