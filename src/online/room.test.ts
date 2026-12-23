import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../engine/deck'
import { SEATS, type Card, type Seat } from '../engine/types'
import type { Command } from './protocol'
import {
  applyCommand,
  AWAY_GRACE,
  COMPUTER_PACE,
  createRoom,
  EMPTY_ROOM_LIFE,
  hostOf,
  isExpired,
  LOBBY_GRACE,
  markAway,
  nextWake,
  READY_WAIT,
  roomSeenFrom,
  takeSeat,
  wake,
  type Room,
  type Table,
} from './room'

const tableAt = (now: number, seed = 7): Table => ({ now, random: mulberry32(seed) })

const sit = (room: Room, name: string, now: number) => takeSeat(room, { name, keyHash: `key-${name}` }, tableAt(now))!.room

const send = (room: Room, seat: Seat, command: Command, now = 100, seed = 7) =>
  applyCommand(room, seat, command, tableAt(now, seed))

const fullRoom = () => ['Ann', 'Bo', 'Cy'].reduce((room, name, index) => sit(room, name, index), createRoom('ABC234', 0))

const startedRoom = (seed = 7) => send(fullRoom(), 0, { type: 'start' }, 100, seed)

/** Everyone calls and lets the timer play, so only the clock moves the hand along. */
function playOut(room: Room, eachStep: (room: Room) => void = () => {}): Room {
  let current = room
  let seed = 1
  while (current.game!.phase !== 'over') {
    current = wake(current, tableAt(nextWake(current)!, seed++))
    eachStep(current)
  }
  return current
}

const oneOnlineHand = () => {
  const withComputers = [1, 2].reduce(
    (room, seat) => send(room, 0, { type: 'seat_computer', seat: seat as Seat, level: 'normal' }),
    sit(createRoom('ABC234', 0), 'Ann', 0),
  )
  return send(withComputers, 0, { type: 'start' })
}

describe('the lobby', () => {
  it('seats three people and turns away a fourth', () => {
    const room = fullRoom()
    expect(roomSeenFrom(room, 1, 5).seats.map((seat) => seat.kind === 'person' && seat.name)).toEqual(['Bo', 'Cy', 'Ann'])
    expect(takeSeat(room, { name: 'Di', keyHash: 'key-Di' }, tableAt(9))).toBeNull()
  })

  it('lets only the host start, and only with every seat filled', () => {
    const two = sit(sit(createRoom('ABC234', 0), 'Ann', 0), 'Bo', 1)
    expect(send(two, 0, { type: 'start' }).game).toBeNull()
    expect(send(fullRoom(), 1, { type: 'start' }).game).toBeNull()
    expect(startedRoom().game?.phase).toBe('call')
  })

  it('lets only the host seat computers, never on top of a person', () => {
    const two = sit(sit(createRoom('ABC234', 0), 'Ann', 0), 'Bo', 1)
    expect(send(two, 1, { type: 'seat_computer', seat: 1, level: 'easy' })).toBe(two)
    expect(send(two, 0, { type: 'seat_computer', seat: 1, level: 'easy' })).toBe(two)
    expect(send(two, 0, { type: 'seat_computer', seat: 2, level: 'easy' }).occupants[2]).toEqual({ kind: 'computer', level: 'easy' })
  })

  it('gives a friend who arrives late the seat a computer was keeping', () => {
    const room = sit(oneOnlineHand(), 'Bo', 300)
    expect(room.occupants[1]).toMatchObject({ kind: 'person', name: 'Bo' })
    expect(room.game?.phase).toBe('call')
  })

  it('changes nothing when a setting is sent again', () => {
    const room = sit(createRoom('ABC234', 0), 'Ann', 0)
    expect(send(room, 0, { type: 'options', options: { ...room.options } })).toBe(room)
    const seated = send(room, 0, { type: 'seat_computer', seat: 1, level: 'easy' })
    expect(send(seated, 0, { type: 'seat_computer', seat: 1, level: 'easy' })).toBe(seated)
  })

  it('passes the room on when the host drops out and back when they return', () => {
    const dropped = markAway(fullRoom(), 0, tableAt(50))
    expect(hostOf(dropped)).toBe(1)
    expect(hostOf(sit(dropped, 'Ann', 60))).toBe(0)
  })

  it('frees the seat of someone who never came back', () => {
    const dropped = markAway(fullRoom(), 2, tableAt(50))
    expect(nextWake(dropped)).toBe(50 + LOBBY_GRACE)
    expect(wake(dropped, tableAt(50 + LOBBY_GRACE)).occupants[2]).toBeNull()
  })
})

const isCard = (value: object): value is Card => 'rank' in value && 'suit' in value

function cardsIn(value: unknown): Card[] {
  if (typeof value !== 'object' || value === null) return []
  return isCard(value) ? [value] : Object.values(value).flatMap(cardsIn)
}

describe('what a player is sent', () => {
  it('never includes a card they shouldn’t know about, at any point in a hand', () => {
    for (const seed of [3, 8, 21]) {
      playOut(startedRoom(seed), (room) => {
        const game = room.game!
        if (game.phase === 'over') return
        const bidding = game.phase === 'call' || game.phase === 'grab'
        for (const viewer of SEATS) {
          const view = roomSeenFrom(room, viewer, 0)
          const allowed = new Set([...game.hands[viewer], ...game.playedPile, ...(bidding ? [] : game.kitty)].map(({ id }) => id))
          const real = cardsIn(view).filter(({ id }) => id >= 0)
          expect(real.every(({ id }) => allowed.has(id))).toBe(true)
          expect(view.game!.dealSeed).toBe(0)
          expect(view.game!.hands.map((hand) => hand.length)).toEqual(SEATS.map((seat) => game.hands[(seat + viewer) % 3].length))
          expect(JSON.stringify(view)).not.toMatch(/key/)
        }
      })
    }
  })

  it('puts each player in seat 0 of their own view', () => {
    const room = startedRoom()
    const { turn } = room.game!
    for (const viewer of SEATS) {
      const { game } = roomSeenFrom(room, viewer, 0)
      expect(game!.hands[0]).toEqual(room.game!.hands[viewer])
      expect((game!.turn + viewer) % 3).toBe(turn)
    }
  })

  it('deals different cards every time', () => {
    const hands = [1, 2, 3].map((seed) => JSON.stringify(startedRoom(seed).game!.hands[0]))
    expect(new Set(hands).size).toBe(3)
    const all = startedRoom().game!
    expect(new Set([...all.hands.flat(), ...all.kitty].map(({ id }) => id)).size).toBe(54)
  })
})

describe('moves', () => {
  const calledRoom = () => {
    const room = startedRoom()
    const caller = room.game!.turn
    const called = send(room, caller, { type: 'act', turnId: room.turnId, move: { type: 'call' } })
    return [0, 1].reduce(
      (current) => send(current, current.game!.turn, { type: 'act', turnId: current.turnId, move: { type: 'pass_grab' } }),
      called,
    )
  }

  it('ignores a player whose turn it isn’t, and a move meant for an earlier turn', () => {
    const room = startedRoom()
    const { turn } = room.game!
    const other = ((turn + 1) % 3) as Seat
    expect(send(room, other, { type: 'act', turnId: room.turnId, move: { type: 'call' } })).toBe(room)
    expect(send(room, turn, { type: 'act', turnId: room.turnId - 1, move: { type: 'call' } })).toBe(room)
  })

  it('refuses cards from someone else’s hand, shapes that aren’t legal and passing on the lead', () => {
    const room = calledRoom()
    const { turn, hands } = room.game!
    const act = (move: Extract<Command, { type: 'act' }>['move']) => send(room, turn, { type: 'act', turnId: room.turnId, move })
    const theirs = hands[(turn + 1) % 3][0].id
    const mine = hands[turn]
    expect(room.game!.phase).toBe('play')
    expect(act({ type: 'play', cardIds: [theirs] })).toBe(room)
    expect(act({ type: 'play', cardIds: [mine[0].id, mine[19].id] })).toBe(room)
    expect(act({ type: 'pass' })).toBe(room)
    expect(act({ type: 'call' })).toBe(room)
    expect(act({ type: 'play', cardIds: [mine[0].id] }).game!.hands[turn]).toHaveLength(19)
  })

  it('deals again when nobody calls', () => {
    const room = startedRoom()
    const redealt = [0, 1, 2].reduce(
      (current, step) =>
        send(current, current.game!.turn, { type: 'act', turnId: current.turnId, move: { type: 'pass_call' } }, 200 + step, 50),
      room,
    )
    expect(redealt.handId).toBe(room.handId + 1)
    expect(redealt.game!.hands).not.toEqual(room.game!.hands)
    expect(redealt.game!.turn).not.toBe(room.game!.turn)
    expect(redealt.event).toMatchObject({ action: { type: 'pass_call' }, redealt: true })
    expect(send(redealt, redealt.game!.turn, { type: 'act', turnId: redealt.turnId, move: { type: 'call' } }).event!.redealt).toBeUndefined()
  })
})

describe('the clock', () => {
  it('moves for someone who runs out of time, and not a moment before', () => {
    const room = startedRoom()
    const due = 100 + 60_000
    expect(nextWake(room)).toBe(due)
    expect(wake(room, tableAt(due - 1))).toBe(room)
    expect(wake(room, tableAt(due)).turnId).toBeGreaterThan(room.turnId)
  })

  it('covers for someone who lost their connection, until they return', () => {
    const room = startedRoom()
    const { turn } = room.game!
    const dropped = markAway(room, turn, tableAt(200))
    expect(nextWake(dropped)).toBe(200 + AWAY_GRACE)
    const name = ['Ann', 'Bo', 'Cy'][turn]
    expect(nextWake(sit(dropped, name, 300))).toBe(100 + 60_000)
  })

  it('gives computers a moment, and plays out the cards of someone who left', () => {
    const room = startedRoom()
    const left = send(room, room.game!.turn, { type: 'leave' }, 200)
    expect(nextWake(left)).toBe(100 + COMPUTER_PACE)
    expect(playOut(left).game!.winner).not.toBeNull()
  })

  it('stops when everyone is gone, then carries on or closes the room', () => {
    const empty = markAway(oneOnlineHand(), 0, tableAt(500))
    expect(nextWake(empty)).toBe(500 + EMPTY_ROOM_LIFE)
    expect(wake(empty, tableAt(99_999))).toBe(empty)
    expect(isExpired(empty, 500 + EMPTY_ROOM_LIFE)).toBe(true)
    const back = sit(empty, 'Ann', 600_000)
    expect(nextWake(back)).toBeGreaterThan(600_000)
    expect(isExpired(back, 999_999_999)).toBe(false)
  })
})

describe('after a hand', () => {
  const finished = () => playOut(startedRoom())

  it('keeps score, and points always add up to zero', () => {
    const { scores, game } = finished()
    expect(scores).toEqual(game!.scores)
    expect(scores.reduce((sum, score) => sum + score)).toBe(0)
  })

  it('keeps the totals level when a friend takes over from a computer', () => {
    const played = playOut(oneOnlineHand())
    const joined = sit(played, 'Bo', 5000)
    expect(joined.occupants[1]).toMatchObject({ kind: 'person', name: 'Bo' })
    expect(joined.scores).toEqual(played.scores)
  })

  it('deals the next hand once everyone here is ready', () => {
    const room = finished()
    const two = send(send(room, 0, { type: 'next_hand' }, 1000), 1, { type: 'next_hand' }, 1001)
    expect(two.handId).toBe(room.handId)
    expect(send(two, 2, { type: 'next_hand' }, 1002).handId).toBe(room.handId + 1)
    expect(markAway(two, 2, tableAt(1002)).handId).toBe(room.handId + 1)
  })

  it('doesn’t wait forever for the last player', () => {
    const room = send(finished(), 0, { type: 'next_hand' }, 1000)
    expect(nextWake(room)).toBe(1000 + READY_WAIT)
    expect(wake(room, tableAt(1000 + READY_WAIT)).handId).toBe(room.handId + 1)
  })
})
