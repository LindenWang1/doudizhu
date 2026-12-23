/** Plays a hand on a running room server through real connections, and tries what a cheat would try. */
import assert from 'node:assert/strict'
import { chooseIntent } from '../src/ai/players.ts'
import { viewFrom, type SeatIntent } from '../src/engine/index.ts'
import { PROTOCOL, type ClientMessage, type OnlineMove, type RoomView, type ServerMessage } from '../src/online/protocol.ts'

const server = process.argv[2] ?? 'http://localhost:8787'
const origin = process.argv[3] ?? 'http://localhost:3219'
const PATIENCE = 15_000

type NodeWebSocket = new (url: string, options: { headers: Record<string, string> }) => WebSocket

const newKey = () => crypto.randomUUID().replaceAll('-', '')

/** A bare connection that says only what it's told to. */
function knock(code: string) {
  const url = `${server.replace(/^http/, 'ws')}/rooms/${code}`
  const socket = new (WebSocket as unknown as NodeWebSocket)(url, { headers: { Origin: origin } })
  const heard = { refusal: null as string | null }
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data as string) as ServerMessage
    if (message.type === 'refused') heard.refusal = message.reason
  })
  return { socket, heard }
}

class Player {
  view: RoomView | null = null
  refusal: string | null = null
  emotes = 0
  readonly socket: WebSocket
  readonly key: string
  readonly name: string

  constructor(code: string, name: string, key = newKey()) {
    this.name = name
    this.key = key
    this.socket = knock(code).socket
    this.socket.onopen = () => this.send({ type: 'join', version: PROTOCOL, name, key })
    this.socket.onmessage = ({ data }) => this.receive(JSON.parse(data as string) as ServerMessage)
  }

  private receive(message: ServerMessage) {
    if (message.type === 'room') this.view = message.view
    if (message.type === 'refused') this.refusal = message.reason
    if (message.type === 'emote') this.emotes += 1
  }

  send(message: ClientMessage) {
    this.socket.send(JSON.stringify(message))
  }
}

async function until(what: string, check: () => unknown) {
  const deadline = Date.now() + PATIENCE
  while (!check()) {
    assert(Date.now() < deadline, `Gave up waiting for: ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

const moveFrom = ({ action }: SeatIntent): OnlineMove =>
  action.type === 'play' ? { type: 'play', cardIds: action.combo.cards.map(({ id }) => id) } : action

const openRoom = async () => {
  const response = await fetch(`${server}/rooms`, { method: 'POST', headers: { Origin: origin } })
  assert.equal(response.status, 201)
  return ((await response.json()) as { code: string }).code
}

async function checkFrontDoor() {
  const stranger = await fetch(`${server}/rooms`, { method: 'POST', headers: { Origin: 'https://example.com' } })
  assert.equal(stranger.status, 403)
  const lost = new Player('ZZZZZ9', 'Lost')
  await until('a room that doesn’t exist to be refused', () => lost.refusal === 'no_room')
}

async function seatThree(code: string) {
  const players = ['Ann', 'Bo', 'Cy'].map((name) => new Player(code, name))
  await until('three people to sit down', () => players.every(({ view }) => view?.seats.every(({ kind }) => kind === 'person')))
  const fourth = new Player(code, 'Di')
  await until('a fourth to be turned away', () => fourth.refusal === 'room_full')
  return players
}

const isRealCard = (id: number) => id >= 0

function checkSecrets(players: Player[]) {
  for (const { view } of players) {
    const { game } = view!
    if (game!.phase === 'over') continue
    assert.equal(game!.dealSeed, 0)
    assert(!game!.hands.slice(1).flat().some(({ id }) => isRealCard(id)), 'Another player’s cards were sent out')
    assert(!['call', 'grab'].includes(game!.phase) || !game!.kitty.some(({ id }) => isRealCard(id)), 'The kitty was sent out early')
  }
}

const inStep = (players: Player[]) => new Set(players.map(({ view }) => view!.turnId)).size === 1

/** Moves that must change nothing: out of turn, with someone else's card, and plain nonsense. */
function cheat(players: Player[], mover: Player) {
  const { turnId } = mover.view!
  const bystander = players.find((player) => player !== mover)!
  bystander.send({ type: 'act', turnId, move: { type: 'pass' } })
  const theirs = bystander.view!.game!.hands[0][0]
  if (theirs) mover.send({ type: 'act', turnId, move: { type: 'play', cardIds: [theirs.id] } })
  mover.socket.send('{"type":"act","turnId":-5}')
  mover.socket.send('not even json')
}

async function playHand(players: Player[]) {
  let turns = 0
  while (players[0].view!.game!.phase !== 'over') {
    checkSecrets(players)
    const mover = players.find(({ view }) => view!.game!.turn === 0)!
    const { game, turnId } = mover.view!
    if (turns % 7 === 0) cheat(players, mover)
    mover.send({ type: 'act', turnId, move: moveFrom(chooseIntent(viewFrom(game!, 0), 'normal')) })
    await until('the move to reach everyone', () => mover.view!.turnId === turnId + 1 && inStep(players))
    turns += 1
  }
  return turns
}

async function checkReconnecting(code: string, players: Player[]) {
  const [ann, bo] = players
  const handBefore = JSON.stringify(ann.view!.game!.hands[0])
  ann.socket.close()
  await until('Bo to see that Ann is away', () => bo.view!.seats.some((seat) => seat.kind === 'person' && seat.away))
  const back = new Player(code, 'Ann', ann.key)
  await until('Ann to get the same cards back', () => back.view && JSON.stringify(back.view.game!.hands[0]) === handBefore)
  const secondTab = new Player(code, 'Ann', ann.key)
  await until('the older tab to be told', () => back.refusal === 'opened_elsewhere' && secondTab.view)
  return [secondTab, bo, players[2]]
}

async function checkUnwelcome() {
  const code = await openRoom()
  const silent = knock(code)
  const older = knock(code)
  older.socket.onopen = () => older.socket.send(JSON.stringify({ type: 'join', name: 'Old', key: newKey() }))
  await until('a page from an older version to be told to reload', () => older.heard.refusal === 'update_needed')
  const flooder = new Player(code, 'Flo')
  await until('Flo to sit down', () => flooder.view)
  for (let sent = 0; sent < 100; sent++) flooder.send({ type: 'start' })
  await until('a flood to be cut off', () => flooder.refusal === 'too_fast')
  const back = new Player(code, 'Flo', flooder.key)
  await until('Flo to get the seat back', () => back.view)
  await until('a connection that never says who it is to be dropped', () => silent.socket.readyState >= WebSocket.CLOSING)
  assert(back.view!.seats[0].kind === 'person' && back.refusal === null)
  back.socket.close()
}

async function checkComputers() {
  const host = new Player(await openRoom(), 'Solo')
  await until('the host to sit down', () => host.view)
  host.send({ type: 'seat_computer', seat: 1, level: 'easy' })
  host.send({ type: 'seat_computer', seat: 2, level: 'normal' })
  host.send({ type: 'start' })
  await until('the hand to begin', () => host.view!.game)
  const answer = () => {
    const { game, turnId } = host.view!
    if (game!.turn === 0) host.send({ type: 'act', turnId, move: { type: 'pass_call' } })
    return host.view!.event && host.view!.event.seat !== 0
  }
  await until('a computer to move by itself', answer)
  host.socket.close()
}

const started = performance.now()
await checkFrontDoor()
const unwelcome = checkUnwelcome()
const code = await openRoom()
let players = await seatThree(code)
players[1].send({ type: 'start' })
players[0].send({ type: 'start' })
await until('the cards to be dealt', () => players.every(({ view }) => view!.game))
players = await checkReconnecting(code, players)
players[1].send({ type: 'emote', id: 'nice' })
await until('everyone to see the reaction', () => players.every(({ emotes }) => emotes === 1))
const turns = await playHand(players)
const totals = players.map(({ view }) => view!.scores[0])
assert.equal(totals.reduce((sum, points) => sum + points), 0)
players.forEach((player) => player.send({ type: 'next_hand' }))
await until('the next hand', () => players.every(({ view }) => view!.game!.phase !== 'over'))
players[2].send({ type: 'leave' })
await until('a computer to take the empty seat', () => players[0].view!.seats.some(({ kind }) => kind === 'computer'))
await checkComputers()
await unwelcome
players.forEach(({ socket }) => socket.close())
console.log(`Rooms work: ${turns} turns, points ${totals.join(', ')}, ${((performance.now() - started) / 1000).toFixed(1)} s`)
process.exit(0)
