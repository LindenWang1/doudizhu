import { chooseIntent } from '../ai/players.ts'
import { comboThatBeats } from '../engine/combo.ts'
import { createDeck, shuffle, sortCards } from '../engine/deck.ts'
import { createGame } from '../engine/game.ts'
import { applyIntent, type SeatIntent } from '../engine/intent.ts'
import { SEATS, type GameState, type Seat } from '../engine/types.ts'
import { viewFrom } from '../engine/view.ts'
import type { Command, OnlineLevel, OnlineMove, PerSeat, RoomOptions, RoomView, SeatInRoom } from './protocol.ts'
import { gameSeenFrom, seatAt, seatFrom, turnedTo } from './seatedGame.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND

export const COMPUTER_PACE = 1.3 * SECOND
/** How long someone can lose their connection before the computer plays for them. */
export const AWAY_GRACE = 20 * SECOND
/** Long enough to leave the lobby for a chat app and send the invite. */
export const LOBBY_GRACE = 10 * MINUTE
/** After one player is ready, the next hand waits this long for the others. */
export const READY_WAIT = 30 * SECOND
export const EMPTY_ROOM_LIFE = 120 * MINUTE

const STAND_IN: OnlineLevel = 'normal'

interface Person {
  kind: 'person'
  name: string
  keyHash: string
  joinedAt: number
  awaySince: number | null
}

type Occupant = Person | { kind: 'computer'; level: OnlineLevel } | null

/** Goes up when a stored room changes shape. Rooms from before the change are closed, not misread. */
const ROOM_FORMAT = 1

export const isReadable = (room: Room) => room.format === ROOM_FORMAT

export interface Room {
  format: number
  code: string
  occupants: PerSeat<Occupant>
  options: RoomOptions
  game: GameState | null
  handId: number
  /** Goes up with every turn, so a late or repeated move can't count for the wrong one. */
  turnId: number
  turnStartedAt: number
  scores: PerSeat<number>
  event: RoomView['event']
  ready: PerSeat<boolean>
  firstReadyAt: number | null
  /** Since when nobody has been connected. */
  emptySince: number | null
}

/** The clock and the dice, passed in so tests can control both. */
export interface Table {
  now: number
  /** From 0 up to 1, and impossible to predict. It shuffles the cards. */
  random: () => number
}

const NOBODY_READY: PerSeat<boolean> = [false, false, false]

export const createRoom = (code: string, now: number): Room => ({
  format: ROOM_FORMAT,
  code,
  occupants: [null, null, null],
  options: { turnSeconds: 60, allowDouble: false },
  game: null,
  handId: 0,
  turnId: 0,
  turnStartedAt: now,
  scores: [0, 0, 0],
  event: null,
  ready: NOBODY_READY,
  firstReadyAt: null,
  emptySince: now,
})

const replaceAt = <T>(values: PerSeat<T>, seat: Seat, value: T) =>
  values.map((current, index) => (index === seat ? value : current)) as PerSeat<T>

const withOccupant = (room: Room, seat: Seat, occupant: Occupant): Room => ({
  ...room,
  occupants: replaceAt(room.occupants, seat, occupant),
})

const isPresent = (occupant: Occupant): occupant is Person => occupant?.kind === 'person' && occupant.awaySince === null

const isPlaying = ({ game }: Room) => game !== null && game.phase !== 'over'

/** Whoever has been here longest runs the room, so it never gets stuck when the host drops out. */
export function hostOf({ occupants }: Room): Seat | null {
  const present = SEATS.filter((seat) => isPresent(occupants[seat]))
  const joinedAt = (seat: Seat) => (occupants[seat] as Person).joinedAt
  return present.reduce<Seat | null>((host, seat) => (host === null || joinedAt(seat) < joinedAt(host) ? seat : host), null)
}

// ---------- dealing ----------

/**
 * Practice hands grow from a deal number small enough to guess from one hand of cards,
 * so rooms shuffle with unpredictable numbers and never deal from a number at all.
 */
function dealCards(firstCaller: Seat, { allowDouble }: RoomOptions, random: Table['random']): GameState {
  const deck = shuffle(createDeck(), random)
  return {
    ...createGame(0, firstCaller, { allowDouble, mingPai: false }),
    hands: SEATS.map((seat) => sortCards(deck.slice(seat * 17, seat * 17 + 17))),
    kitty: sortCards(deck.slice(51)),
    dealSeed: Math.floor(random() * 2 ** 32),
  }
}

function dealHand(room: Room, { now, random }: Table): Room {
  const handId = room.handId + 1
  return {
    ...room,
    handId,
    game: dealCards((handId % 3) as Seat, room.options, random),
    turnId: room.turnId + 1,
    turnStartedAt: now,
    event: null,
    ready: NOBODY_READY,
    firstReadyAt: null,
  }
}

// ---------- moves ----------

function toIntent(game: GameState, seat: Seat, move: OnlineMove): SeatIntent | null {
  if (move.type === 'play') {
    const cards = move.cardIds.flatMap((id) => game.hands[seat].find((card) => card.id === id) ?? [])
    const combo = cards.length === move.cardIds.length ? comboThatBeats(cards, game.trick.lastCombo) : null
    return combo && { kind: 'play', action: { type: 'play', combo } }
  }
  if (move.type === 'pass') return { kind: 'play', action: move }
  if (move.type === 'double' || move.type === 'pass_double') return { kind: 'double', action: move }
  return { kind: 'bid', action: move }
}

/** The game after a move, or null when the rules don't allow it. */
function attempt(game: GameState, seat: Seat, intent: SeatIntent): GameState | null {
  try {
    return applyIntent(game, seat, intent)
  } catch {
    return null
  }
}

const nobodyCalled = (before: GameState, after: GameState) => before.bid.passedCall.length === 2 && after.bid.calledBy === null

function play(room: Room, seat: Seat, intent: SeatIntent, table: Table): Room {
  const before = room.game!
  const game = attempt(before, seat, intent)
  if (!game) return room
  const event = { id: (room.event?.id ?? 0) + 1, seat, action: intent.action }
  if (nobodyCalled(before, game)) return { ...dealHand(room, table), event: { ...event, redealt: true } }
  return {
    ...room,
    game,
    turnId: room.turnId + 1,
    turnStartedAt: table.now,
    event,
    scores: room.scores.map((score, index) => score + (game.phase === 'over' ? game.scores[index] : 0)) as PerSeat<number>,
  }
}

function playForSeat(room: Room, table: Table): Room {
  const game = room.game!
  const occupant = room.occupants[game.turn]
  const level = occupant?.kind === 'computer' ? occupant.level : STAND_IN
  return play(room, game.turn, chooseIntent(viewFrom(game, game.turn), level), table)
}

// ---------- commands ----------

type Handler<Type extends Command['type']> = (
  room: Room,
  seat: Seat,
  command: Extract<Command, { type: Type }>,
  table: Table,
) => Room

const inLobby = (room: Room, seat: Seat) => room.game === null && hostOf(room) === seat

const isSameOptions = (one: RoomOptions, other: RoomOptions) =>
  one.turnSeconds === other.turnSeconds && one.allowDouble === other.allowDouble

/** Mid-hand, a computer takes over the cards of whoever goes. */
const vacate = (room: Room, seat: Seat) =>
  withOccupant(room, seat, room.game ? { kind: 'computer', level: STAND_IN } : null)

const HANDLERS: { [Type in Command['type']]: Handler<Type> } = {
  seat_computer(room, seat, { seat: relative, level }) {
    const target = seatAt(seat, relative)
    const current = room.occupants[target]
    if (!inLobby(room, seat) || current?.kind === 'person' || current?.level === level) return room
    return withOccupant(room, target, { kind: 'computer', level })
  },
  clear_seat: (room, seat, command) => (inLobby(room, seat) ? vacate(room, seatAt(seat, command.seat)) : room),
  options: (room, seat, { options }) =>
    inLobby(room, seat) && !isSameOptions(room.options, options)
      ? { ...room, options: { turnSeconds: options.turnSeconds, allowDouble: options.allowDouble } }
      : room,
  start: (room, seat, _command, table) =>
    inLobby(room, seat) && room.occupants.every(Boolean) ? dealHand(room, table) : room,
  act(room, seat, { turnId, move }, table) {
    if (!isPlaying(room) || room.game!.turn !== seat || turnId !== room.turnId) return room
    const intent = toIntent(room.game!, seat, move)
    return intent ? play(room, seat, intent, table) : room
  },
  next_hand: (room, seat, _command, { now }) =>
    room.game?.phase === 'over' && !room.ready[seat]
      ? { ...room, ready: replaceAt(room.ready, seat, true), firstReadyAt: room.firstReadyAt ?? now }
      : room,
  leave: (room, seat) => vacate(room, seat),
}

/** Deal as soon as everyone who is here has asked for the next hand. */
function dealWhenReady(room: Room, table: Table): Room {
  if (room.game?.phase !== 'over' || room.firstReadyAt === null) return room
  const everyoneReady = SEATS.every((seat) => room.ready[seat] || !isPresent(room.occupants[seat]))
  return everyoneReady || table.now >= room.firstReadyAt + READY_WAIT ? dealHand(room, table) : room
}

/** Notes when the room empties, and gives the player to move a full turn when someone is back. */
function noteAttendance(room: Room, now: number): Room {
  const empty = !room.occupants.some(isPresent)
  if (empty) return room.emptySince === null ? { ...room, emptySince: now } : room
  return room.emptySince === null ? room : { ...room, emptySince: null, turnStartedAt: now }
}

const settle = (room: Room, table: Table) => {
  const noted = noteAttendance(room, table.now)
  return noted.emptySince === null ? dealWhenReady(noted, table) : noted
}

/** Carries out what a player asked for. Anything they may not do leaves the room as it was. */
export function applyCommand(room: Room, seat: Seat, command: Command, table: Table): Room {
  const handle = HANDLERS[command.type] as Handler<Command['type']>
  return settle(handle(room, seat, command, table), table)
}

// ---------- coming and going ----------

export const seatOfKey = ({ occupants }: Room, keyHash: string) =>
  SEATS.find((seat) => {
    const occupant = occupants[seat]
    return occupant?.kind === 'person' && occupant.keyHash === keyHash
  }) ?? null

/** An empty seat, or else one a computer is keeping warm. */
const openSeat = ({ occupants }: Room) =>
  SEATS.find((seat) => occupants[seat] === null) ?? SEATS.find((seat) => occupants[seat]?.kind === 'computer') ?? null

/**
 * Sits someone down, or puts them back in the seat they had. Null when the room is full.
 * A seat's points stay with it, so the three totals always add up to zero.
 */
export function takeSeat(room: Room, who: { name: string; keyHash: string }, table: Table): { room: Room; seat: Seat } | null {
  const oldSeat = seatOfKey(room, who.keyHash)
  const seat = oldSeat ?? openSeat(room)
  if (seat === null) return null
  const joinedAt = oldSeat === null ? table.now : (room.occupants[oldSeat] as Person).joinedAt
  const seated = withOccupant(room, seat, { kind: 'person', ...who, joinedAt, awaySince: null })
  return { room: settle(seated, table), seat }
}

export function markAway(room: Room, seat: Seat, table: Table): Room {
  const occupant = room.occupants[seat]
  return isPresent(occupant) ? settle(withOccupant(room, seat, { ...occupant, awaySince: table.now }), table) : room
}

// ---------- things that happen on their own ----------

const turnEndsAt = ({ turnStartedAt, options }: Room) => turnStartedAt + options.turnSeconds * SECOND

/** When the server will move for the seat whose turn it is. */
function moveDueAt(room: Room): number {
  const occupant = room.occupants[room.game!.turn]
  const paced = room.turnStartedAt + COMPUTER_PACE
  if (occupant?.kind !== 'person') return paced
  if (occupant.awaySince === null) return turnEndsAt(room)
  return Math.min(turnEndsAt(room), Math.max(paced, occupant.awaySince + AWAY_GRACE))
}

const isLongGone = (occupant: Occupant, now: number) =>
  occupant?.kind === 'person' && occupant.awaySince !== null && now >= occupant.awaySince + LOBBY_GRACE

const lobbyDeadlines = ({ occupants }: Room) =>
  occupants.flatMap((occupant) => (occupant?.kind === 'person' && occupant.awaySince !== null ? [occupant.awaySince + LOBBY_GRACE] : []))

export const isExpired = ({ emptySince }: Room, now: number) => emptySince !== null && now >= emptySince + EMPTY_ROOM_LIFE

/** The next moment something is due to happen without anyone asking, or null. */
export function nextWake(room: Room): number | null {
  if (room.emptySince !== null) return room.emptySince + EMPTY_ROOM_LIFE
  if (isPlaying(room)) return moveDueAt(room)
  if (room.game) return room.firstReadyAt === null ? null : room.firstReadyAt + READY_WAIT
  const deadlines = lobbyDeadlines(room)
  return deadlines.length > 0 ? Math.min(...deadlines) : null
}

/** Does whatever has come due: a computer's move, a turn that ran out, a seat to free up. */
export function wake(room: Room, table: Table): Room {
  if (room.emptySince !== null) return room
  if (isPlaying(room)) return table.now >= moveDueAt(room) ? playForSeat(room, table) : room
  if (room.game) return dealWhenReady(room, table)
  if (!room.occupants.some((occupant) => isLongGone(occupant, table.now))) return room
  return {
    ...room,
    occupants: room.occupants.map((occupant) => (isLongGone(occupant, table.now) ? null : occupant)) as Room['occupants'],
  }
}

// ---------- what each player sees ----------

function seatInRoom(room: Room, seat: Seat): SeatInRoom {
  const occupant = room.occupants[seat]
  if (!occupant) return { kind: 'empty' }
  if (occupant.kind === 'computer') return { kind: 'computer', level: occupant.level }
  return {
    kind: 'person',
    name: occupant.name,
    away: occupant.awaySince !== null,
    host: hostOf(room) === seat,
    ready: room.ready[seat],
  }
}

function clockLeft(room: Room, now: number): number | null {
  if (!isPlaying(room) || room.occupants[room.game!.turn]?.kind !== 'person') return null
  return Math.max(0, turnEndsAt(room) - now)
}

export function roomSeenFrom(room: Room, viewer: Seat, now: number): RoomView {
  return {
    code: room.code,
    seats: turnedTo(viewer, SEATS.map((seat) => seatInRoom(room, seat))),
    options: room.options,
    handId: room.handId,
    turnId: room.turnId,
    clockMs: clockLeft(room, now),
    scores: turnedTo(viewer, room.scores),
    game: room.game && gameSeenFrom(room.game, viewer),
    event: room.event && { ...room.event, seat: seatFrom(viewer, room.event.seat) },
  }
}
