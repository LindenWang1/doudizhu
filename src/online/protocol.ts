import type { BidAction, DoubleAction, GameState, Seat, SeatAction } from '../engine/types.ts'
import { EMOTE_IDS, type EmoteId } from '../game/emotes.ts'

/** Goes up when messages change shape, so a page left open through an update is told to reload. */
export const PROTOCOL = 1

/** Levels quick enough for the room server to think through. */
export const ONLINE_LEVELS = ['easy', 'normal'] as const
export type OnlineLevel = (typeof ONLINE_LEVELS)[number]

export const TURN_SECONDS = [30, 60, 120] as const
export type TurnSeconds = (typeof TURN_SECONDS)[number]

export interface RoomOptions {
  turnSeconds: TurnSeconds
  allowDouble: boolean
}

/** Only card numbers travel to the server, which looks the cards up in the hand it dealt. */
export type OnlineMove = BidAction | DoubleAction | { type: 'pass' } | { type: 'play'; cardIds: number[] }

/** Seats here are counted from the sender, who is always seat 0. */
export type Command =
  | { type: 'seat_computer'; seat: Seat; level: OnlineLevel }
  | { type: 'clear_seat'; seat: Seat }
  | { type: 'options'; options: RoomOptions }
  | { type: 'start' }
  | { type: 'act'; turnId: number; move: OnlineMove }
  | { type: 'next_hand' }
  | { type: 'leave' }

export type ClientMessage =
  | { type: 'join'; version: typeof PROTOCOL; name: string; key: string }
  | { type: 'emote'; id: EmoteId }
  | Command

/** Someone knocking with a page from another version of the game. */
export type OutdatedJoin = { type: 'outdated' }

export type SeatInRoom =
  | { kind: 'empty' }
  | { kind: 'computer'; level: OnlineLevel }
  | { kind: 'person'; name: string; away: boolean; host: boolean; ready: boolean }

export type PerSeat<T> = [T, T, T]

/** Everything one player may know about the room, with that player as seat 0. */
export interface RoomView {
  code: string
  seats: PerSeat<SeatInRoom>
  options: RoomOptions
  handId: number
  turnId: number
  /** What's left on the clock of the person to move, or null when nobody is being timed. */
  clockMs: number | null
  scores: PerSeat<number>
  /** Hidden cards are blanks. Null while everyone is still in the lobby. */
  game: GameState | null
  /** The latest thing anyone did. `redealt` when it led to a new deal because nobody called. */
  event: { id: number; seat: Seat; action: SeatAction; redealt?: boolean } | null
}

/** Reasons that end the connection for good. */
export const FINAL_REFUSALS = [
  'no_room',
  'room_full',
  'bad_name',
  'removed',
  'opened_elsewhere',
  'update_needed',
  'too_fast',
] as const
export type FinalRefusal = (typeof FINAL_REFUSALS)[number]

export type ServerMessage =
  | { type: 'room'; view: RoomView }
  | { type: 'emote'; seat: Seat; id: EmoteId }
  | { type: 'refused'; reason: FinalRefusal }

export const PING = 'ping'
export const PONG = 'pong'

/** No I, O, 0 or 1, which are easy to mix up when read aloud. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
const CODE = new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`)

export const isRoomCode = (text: string) => CODE.test(text)

export const NAME_LENGTH = 14

/** A name without control or invisible characters, or null if nothing usable is left. */
export function cleanName(name: string): string | null {
  const clean = name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim()
  return clean.length > 0 && clean.length <= NAME_LENGTH ? clean : null
}

const LONGEST_MESSAGE = 2000
const PLAIN_MOVES = ['call', 'pass_call', 'grab', 'pass_grab', 'double', 'pass_double', 'pass']
const MOST_CARDS = 20

type Fields = Record<string, unknown>

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isOneOf = (options: readonly unknown[], value: unknown) => options.includes(value)
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0
const isOtherSeat = (value: unknown) => value === 1 || value === 2

const areCardIds = (value: unknown) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= MOST_CARDS &&
  value.every(isCount) &&
  new Set(value).size === value.length

function isMove(move: unknown): boolean {
  if (!isObject(move)) return false
  return move.type === 'play' ? areCardIds(move.cardIds) : isOneOf(PLAIN_MOVES, move.type)
}

const areOptions = (options: unknown) =>
  isObject(options) && isOneOf(TURN_SECONDS, options.turnSeconds) && typeof options.allowDouble === 'boolean'

const always = () => true

const CHECKS: Record<ClientMessage['type'], (message: Fields) => boolean> = {
  join: ({ name, key }) => typeof name === 'string' && typeof key === 'string' && /^[a-f0-9]{32}$/.test(key),
  emote: ({ id }) => isOneOf(EMOTE_IDS, id),
  seat_computer: ({ seat, level }) => isOtherSeat(seat) && isOneOf(ONLINE_LEVELS, level),
  clear_seat: ({ seat }) => isOtherSeat(seat),
  options: ({ options }) => areOptions(options),
  start: always,
  act: ({ turnId, move }) => isCount(turnId) && isMove(move),
  next_hand: always,
  leave: always,
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const isOutdated = ({ type, version }: Fields) => type === 'join' && version !== PROTOCOL

/** Reads what a browser sent. Anything unexpected comes back as null. */
export function readClientMessage(data: unknown): ClientMessage | OutdatedJoin | null {
  if (typeof data !== 'string' || data.length > LONGEST_MESSAGE) return null
  const message = parseJson(data)
  if (!isObject(message) || typeof message.type !== 'string' || !Object.hasOwn(CHECKS, message.type)) return null
  if (isOutdated(message)) return { type: 'outdated' }
  return CHECKS[message.type as ClientMessage['type']](message) ? (message as unknown as ClientMessage) : null
}
