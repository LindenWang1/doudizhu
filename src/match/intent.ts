import type { BidAction, DoubleAction, PlayAction } from '../engine'

/** Seat-authored action for the match host (UI, AI, or future remote client). */
export type SeatIntent =
  | { kind: 'bid'; action: BidAction }
  | { kind: 'double'; action: DoubleAction }
  | { kind: 'play'; action: PlayAction }
