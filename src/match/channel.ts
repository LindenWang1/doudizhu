import type { GameState, Seat } from '../engine'
import type { SeatIntent } from '../engine'
import { toWire, type WireGameState } from './wire'

/**
 * Transport for turn intents + authoritative snapshots.
 * Local SP uses MemoryTurnChannel; a future WebSocket host implements the same shape.
 */
export interface TurnChannel {
  /** Push authoritative state (full wire for host; clients may receive PublicGameView later). */
  publish(state: GameState): void
  /** Subscribe to published snapshots. */
  onState(handler: (wire: WireGameState) => void): () => void
  /** Optional: remote seats post intents here. */
  submitIntent?(seat: Seat, intent: SeatIntent): void
  onIntent?(handler: (seat: Seat, intent: SeatIntent) => void): () => void
}

/** In-memory channel for single-process SP+AI (and tests). */
export function createMemoryTurnChannel(): TurnChannel {
  const stateHandlers = new Set<(wire: WireGameState) => void>()
  const intentHandlers = new Set<(seat: Seat, intent: SeatIntent) => void>()

  return {
    publish(state) {
      const wire = toWire(state)
      for (const h of stateHandlers) h(wire)
    },
    onState(handler) {
      stateHandlers.add(handler)
      return () => stateHandlers.delete(handler)
    },
    submitIntent(seat, intent) {
      for (const h of intentHandlers) h(seat, intent)
    },
    onIntent(handler) {
      intentHandlers.add(handler)
      return () => intentHandlers.delete(handler)
    },
  }
}
