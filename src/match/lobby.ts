import { createGame, type Difficulty, type GameState, type Seat } from '../engine'
import {
  createAiAdapter,
  createHumanAdapter,
  createRemoteAdapter,
  type SeatAdapter,
} from './adapters'
import { createMemoryTurnChannel, type TurnChannel } from './channel'
import { createMatchHost, type MatchHost } from './host'
import { fromWire, publicView, spectatorView, toWire, type WireGameState } from './wire'

export type LobbySeatKind = 'open' | 'human' | 'ai' | 'remote'

export interface LobbySeat {
  kind: LobbySeatKind
  name: string
  ready: boolean
  clientId: string | null
}

export interface LobbyRoom {
  code: string
  seats: [LobbySeat, LobbySeat, LobbySeat]
  hostClientId: string
  difficulty: Difficulty
  started: boolean
  wire: WireGameState | null
}

const rooms = new Map<string, LobbyRoom>()

function code6(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += alphabet[(Math.random() * alphabet.length) | 0]
  return s
}

export function createLobbyRoom(
  hostClientId: string,
  hostName: string,
  difficulty: Difficulty = 'normal',
): LobbyRoom {
  let code = code6()
  while (rooms.has(code)) code = code6()
  const room: LobbyRoom = {
    code,
    hostClientId,
    difficulty,
    started: false,
    wire: null,
    seats: [
      { kind: 'human', name: hostName, ready: true, clientId: hostClientId },
      { kind: 'open', name: '', ready: false, clientId: null },
      { kind: 'open', name: '', ready: false, clientId: null },
    ],
  }
  rooms.set(code, room)
  return room
}

export function getLobbyRoom(code: string): LobbyRoom | null {
  return rooms.get(code.toUpperCase()) ?? null
}

export function joinLobbyRoom(
  code: string,
  clientId: string,
  name: string,
): { room: LobbyRoom; seat: Seat } | { error: string } {
  const room = getLobbyRoom(code)
  if (!room) return { error: 'Room not found' }
  if (room.started) return { error: 'Deal already started' }
  const open = room.seats.findIndex((s) => s.kind === 'open')
  if (open < 0) return { error: 'Room full' }
  room.seats[open] = { kind: 'remote', name, ready: false, clientId }
  return { room, seat: open as Seat }
}

export function setSeatReady(code: string, clientId: string, ready: boolean): LobbyRoom | null {
  const room = getLobbyRoom(code)
  if (!room || room.started) return room
  room.seats = room.seats.map((s) =>
    s.clientId === clientId ? { ...s, ready } : { ...s },
  ) as LobbyRoom['seats']
  const next = { ...room, seats: [...room.seats] as LobbyRoom['seats'] }
  rooms.set(code, next)
  return next
}

/** Fill remaining open seats with AI and mark ready. */
export function fillOpenWithAi(code: string): LobbyRoom | null {
  const room = getLobbyRoom(code)
  if (!room || room.started) return room
  room.seats = room.seats.map((s, i) =>
    s.kind === 'open'
      ? { kind: 'ai', name: `AI-${i}`, ready: true, clientId: null }
      : { ...s },
  ) as LobbyRoom['seats']
  // New object so React state updates see a changed reference
  const next = { ...room, seats: [...room.seats] as LobbyRoom['seats'] }
  rooms.set(code, next)
  return next
}

export function allSeatsReady(room: LobbyRoom): boolean {
  return room.seats.every((s) => s.kind !== 'open' && s.ready)
}

export function buildAdapters(room: LobbyRoom, localClientId: string): SeatAdapter[] {
  return room.seats.map((s, i) => {
    const seat = i as Seat
    if (s.kind === 'ai') return createAiAdapter(seat)
    if (s.clientId === localClientId) return createHumanAdapter(seat)
    return createRemoteAdapter(seat)
  })
}

export function startLobbyDeal(
  code: string,
  seed?: number,
): { room: LobbyRoom; state: GameState; channel: TurnChannel; host: MatchHost } | { error: string } {
  if (!getLobbyRoom(code)) return { error: 'Room not found' }
  fillOpenWithAi(code)
  const room = getLobbyRoom(code)
  if (!room) return { error: 'Room not found' }
  if (!allSeatsReady(room)) return { error: 'Not all seats ready' }
  const state = createGame(seed)
  const channel = createMemoryTurnChannel()
  const adapters = buildAdapters(room, room.hostClientId)
  const host = createMatchHost({
    adapters,
    channel,
    difficulty: room.difficulty,
    human: 0,
  })
  room.started = true
  room.wire = toWire(state)
  rooms.set(code, room)
  channel.publish(state)
  return { room, state, channel, host }
}

/** Reconnect: return last WireGameState (+ public fog for a seat). */
export function reconnectLobby(
  code: string,
  clientId: string,
):
  | { wire: WireGameState; seat: Seat; public: ReturnType<typeof publicView> }
  | { error: string } {
  const room = getLobbyRoom(code)
  if (!room) return { error: 'Room not found' }
  if (!room.wire) return { error: 'No deal snapshot yet' }
  const seatIdx = room.seats.findIndex((s) => s.clientId === clientId)
  if (seatIdx < 0) return { error: 'Not seated in room' }
  const seat = seatIdx as Seat
  const state = fromWire(room.wire)
  return { wire: room.wire, seat, public: publicView(state, seat) }
}

export function updateRoomWire(code: string, state: GameState): void {
  const room = getLobbyRoom(code)
  if (room) room.wire = toWire(state)
}

export function spectateLobby(code: string): ReturnType<typeof spectatorView> | { error: string } {
  const room = getLobbyRoom(code)
  if (!room?.wire) return { error: 'No deal to spectate' }
  return spectatorView(fromWire(room.wire))
}

/** Test helper — clear in-memory rooms. */
export function _resetLobbyForTests(): void {
  rooms.clear()
}
