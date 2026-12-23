import { DurableObject } from 'cloudflare:workers'
import type { Seat } from '../src/engine/types.ts'
import {
  cleanName,
  CODE_LENGTH,
  CODE_LETTERS,
  isRoomCode,
  PING,
  PONG,
  readClientMessage,
  type ClientMessage,
  type FinalRefusal,
  type OutdatedJoin,
  type ServerMessage,
} from '../src/online/protocol.ts'
import {
  applyCommand,
  createRoom,
  isExpired,
  isReadable,
  markAway,
  nextWake,
  roomSeenFrom,
  takeSeat,
  wake,
  type Room,
  type Table,
} from '../src/online/room.ts'
import { seatFrom } from '../src/online/seatedGame.ts'
import { fullAllowance, networkOf, spend, type Allowance } from './limits.ts'

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>
  CREATE_LIMIT: RateLimit
  ENTER_LIMIT: RateLimit
  GAME_ORIGINS: string
}

/** Kept with each connection, so it survives the room going to sleep between moves. */
interface Connection {
  /** Null until they have said who they are and been given a seat. */
  seat: Seat | null
  openedAt: number
  emoteAt: number
  allowance: Allowance
}

const ROOM = 'room'
const EMOTE_GAP = 1200
/** Three players, with some slack for reconnecting. */
const MOST_CONNECTIONS = 12
/** A connection that never says who it is only takes up room. */
const TIME_TO_JOIN = 10_000
const REFUSED = 4000
const GAVE_UP = 4001

const unpredictable = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

const table = (): Table => ({ now: Date.now(), random: unpredictable })

async function hashOf(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Not closing or closed. A connection counts from the moment it's let in, just before it reports itself open. */
const isOpen = (socket: WebSocket) => socket.readyState < WebSocket.CLOSING

const connectionOf = (socket: WebSocket) => socket.deserializeAttachment() as Connection | null

const remember = (socket: WebSocket, connection: Connection) => socket.serializeAttachment(connection)

const send = (socket: WebSocket, message: ServerMessage) => socket.send(JSON.stringify(message))

function refuse(socket: WebSocket, reason: FinalRefusal) {
  if (!isOpen(socket)) return
  socket.serializeAttachment(null)
  send(socket, { type: 'refused', reason })
  socket.close(REFUSED, reason)
}

/** One room: it holds the real hands, checks every move and tells each player only what they may know. */
export class GameRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  async open(code: string): Promise<boolean> {
    if (this.load()) return false
    await this.keep(createRoom(code, Date.now()))
    return true
  }

  override async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    if (!this.load()) refuse(server, 'no_room')
    else await this.welcome(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    const connection = connectionOf(socket)
    if (!connection) return
    const allowance = spend(connection.allowance, Date.now())
    if (!allowance) return this.cutOff(socket, connection)
    const current = { ...connection, allowance }
    remember(socket, current)
    const message = readClientMessage(data)
    if (message) await this.handle(socket, current, message)
  }

  private async handle(socket: WebSocket, connection: Connection, message: ClientMessage | OutdatedJoin) {
    if (message.type === 'outdated') return refuse(socket, 'update_needed')
    if (message.type === 'join') return this.join(socket, message)
    if (connection.seat === null) return
    if (message.type === 'emote') return this.emote(socket, connection, message.id)
    await this.command(socket, connection.seat, message)
  }

  override async webSocketClose(socket: WebSocket) {
    await this.disconnected(socket)
  }

  override async webSocketError(socket: WebSocket) {
    await this.disconnected(socket)
  }

  override async alarm() {
    const room = this.load()
    if (!room || isExpired(room, Date.now())) {
      this.ctx.getWebSockets().forEach((socket) => refuse(socket, 'no_room'))
      return this.ctx.storage.deleteAll()
    }
    this.dropStrangers()
    const next = wake(room, table())
    if (next === room) await this.setAlarm(room)
    else await this.keep(next)
  }

  private load(): Room | undefined {
    const room = this.ctx.storage.kv.get<Room>(ROOM)
    return room && isReadable(room) ? room : undefined
  }

  /** Saves the room, shows it to everyone and sets the alarm for whatever happens next. */
  private async keep(room: Room) {
    this.ctx.storage.kv.put(ROOM, room)
    this.show(room)
    await this.setAlarm(room)
  }

  private async setAlarm(room: Room) {
    const roomDue = nextWake(room)
    const due = [...(roomDue === null ? [] : [roomDue]), ...this.strangers().map(({ openedAt }) => openedAt + TIME_TO_JOIN)]
    if (due.length === 0) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(Math.min(...due))
  }

  /** Lets a connection in to say who it is, making space if too many are standing around. */
  private async welcome(socket: WebSocket) {
    const now = Date.now()
    const crowd = this.ctx.getWebSockets().filter(isOpen).length
    if (crowd > MOST_CONNECTIONS) this.strangers()[0]?.socket.close(GAVE_UP, 'crowded')
    remember(socket, { seat: null, openedAt: now, emoteAt: 0, allowance: fullAllowance(now) })
    await this.setAlarm(this.load()!)
  }

  /** Open connections that haven't been given a seat, longest waiting first. */
  private strangers() {
    return this.ctx
      .getWebSockets()
      .filter(isOpen)
      .flatMap((socket) => {
        const connection = connectionOf(socket)
        return connection?.seat === null ? [{ socket, openedAt: connection.openedAt }] : []
      })
      .sort((one, other) => one.openedAt - other.openedAt)
  }

  private dropStrangers() {
    const now = Date.now()
    for (const { socket, openedAt } of this.strangers()) {
      if (now >= openedAt + TIME_TO_JOIN) socket.close(GAVE_UP, 'never joined')
    }
  }

  /** Hangs up on a connection that floods the room. Its seat is kept, as if the line had dropped. */
  private async cutOff(socket: WebSocket, { seat }: Connection) {
    refuse(socket, 'too_fast')
    await this.markGone(seat)
  }

  private async markGone(seat: Seat | null) {
    const room = this.load()
    if (seat !== null && room) await this.keep(markAway(room, seat, table()))
  }

  private show(room: Room) {
    for (const { socket, seat } of this.seated()) {
      send(socket, { type: 'room', view: roomSeenFrom(room, seat, Date.now()) })
    }
  }

  private seated() {
    return this.ctx.getWebSockets().flatMap((socket) => {
      const seat = isOpen(socket) ? connectionOf(socket)?.seat : null
      return seat === null || seat === undefined ? [] : [{ socket, seat }]
    })
  }

  private async join(socket: WebSocket, { name, key }: Extract<ClientMessage, { type: 'join' }>) {
    const keyHash = await hashOf(key)
    const cleaned = cleanName(name)
    const connection = connectionOf(socket)
    if (connection?.seat !== null) return
    if (!cleaned) return refuse(socket, 'bad_name')
    const room = this.load()
    if (!room) return refuse(socket, 'no_room')
    const seated = takeSeat(room, { name: cleaned, keyHash }, table())
    if (!seated) return refuse(socket, 'room_full')
    this.refuseSeat(seated.seat, 'opened_elsewhere')
    remember(socket, { ...connection, seat: seated.seat })
    await this.keep(seated.room)
  }

  private refuseSeat(seat: Seat, reason: FinalRefusal) {
    for (const other of this.seated()) if (other.seat === seat) refuse(other.socket, reason)
  }

  private async command(socket: WebSocket, seat: Seat, command: Exclude<ClientMessage, { type: 'join' | 'emote' }>) {
    const room = this.load()
    if (!room) return
    const next = applyCommand(room, seat, command, table())
    if (next === room) return send(socket, { type: 'room', view: roomSeenFrom(room, seat, Date.now()) })
    this.refuseUnseated(next)
    await this.keep(next)
  }

  /** Whoever left, or was asked to, no longer has a seat to watch from. */
  private refuseUnseated(room: Room) {
    for (const { socket, seat } of this.seated()) {
      if (room.occupants[seat]?.kind !== 'person') refuse(socket, 'removed')
    }
  }

  private emote(socket: WebSocket, connection: Connection, id: Extract<ClientMessage, { type: 'emote' }>['id']) {
    const now = Date.now()
    const from = connection.seat
    if (from === null || now - connection.emoteAt < EMOTE_GAP) return
    remember(socket, { ...connection, emoteAt: now })
    for (const { socket: other, seat } of this.seated()) {
      send(other, { type: 'emote', seat: seatFrom(seat, from), id })
    }
  }

  private async disconnected(socket: WebSocket) {
    const connection = connectionOf(socket)
    socket.serializeAttachment(null)
    if (connection) await this.markGone(connection.seat)
  }
}

// ---------- the front door ----------

const LOCALHOST = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

const isWelcome = (origin: string | null, env: Env): origin is string =>
  origin !== null && (LOCALHOST.test(origin) || env.GAME_ORIGINS.split(/\s+/).includes(origin))

const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[Math.floor(unpredictable() * CODE_LETTERS.length)]).join('')

const roomNamed = (env: Env, code: string) => env.ROOMS.get(env.ROOMS.idFromName(code))

const visitor = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown'

const isWithin = async (limit: RateLimit, request: Request) => (await limit.limit({ key: networkOf(visitor(request)) })).success

async function openRoom(request: Request, env: Env): Promise<Response> {
  if (!(await isWithin(env.CREATE_LIMIT, request))) return new Response('Too many new rooms', { status: 429 })
  const code = newCode()
  const opened = await roomNamed(env, code).open(code)
  return opened ? Response.json({ code }, { status: 201 }) : openRoom(request, env)
}

async function enterRoom(request: Request, env: Env, code: string): Promise<Response> {
  if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
  if (!isRoomCode(code)) return new Response('Not a room code', { status: 404 })
  if (!(await isWithin(env.ENTER_LIMIT, request))) return new Response('Too many tries', { status: 429 })
  return roomNamed(env, code).fetch(request)
}

function readableBy(origin: string, response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Vary', 'Origin')
  headers.set('Cache-Control', 'no-store')
  return new Response(response.body, { status: response.status, headers })
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    const origin = request.headers.get('Origin')
    if (!isWelcome(origin, env)) return new Response('Dou Di Zhu rooms', { status: pathname === '/' ? 200 : 403 })
    if (pathname === '/rooms' && request.method === 'POST') return readableBy(origin, await openRoom(request, env))
    const [, code] = /^\/rooms\/([^/]+)$/.exec(pathname) ?? []
    return code ? enterRoom(request, env, code) : readableBy(origin, new Response('Not found', { status: 404 }))
  },
} satisfies ExportedHandler<Env>
