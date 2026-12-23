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
  type ServerMessage,
} from '../src/online/protocol.ts'
import {
  applyCommand,
  createRoom,
  isExpired,
  markAway,
  nextWake,
  roomSeenFrom,
  takeSeat,
  wake,
  type Room,
  type Table,
} from '../src/online/room.ts'
import { seatFrom } from '../src/online/seatedGame.ts'

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>
  CREATE_LIMIT: RateLimit
  ENTER_LIMIT: RateLimit
  GAME_ORIGINS: string
}

/** Kept with each connection, so it survives the room going to sleep between moves. */
interface Connection {
  seat: Seat
  emoteAt: number
}

const ROOM = 'room'
const EMOTE_GAP = 1200
/** Three players, with some slack for reconnecting. */
const MOST_CONNECTIONS = 12
const REFUSED = 4000

const unpredictable = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

const table = (): Table => ({ now: Date.now(), random: unpredictable })

async function hashOf(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const connectionOf = (socket: WebSocket) => socket.deserializeAttachment() as Connection | null

const send = (socket: WebSocket, message: ServerMessage) => socket.send(JSON.stringify(message))

function refuse(socket: WebSocket, reason: FinalRefusal) {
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
    if (this.ctx.getWebSockets().length >= MOST_CONNECTIONS) return new Response('Too many connections', { status: 429 })
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(null)
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    const message = readClientMessage(data)
    if (!message) return
    if (message.type === 'join') return this.join(socket, message)
    const connection = connectionOf(socket)
    if (!connection) return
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
    if (!room) return
    if (isExpired(room, Date.now())) await this.ctx.storage.deleteAll()
    else await this.keep(wake(room, table()))
  }

  private load() {
    return this.ctx.storage.kv.get<Room>(ROOM)
  }

  /** Saves the room, shows it to everyone and sets the alarm for whatever happens next. */
  private async keep(room: Room) {
    this.ctx.storage.kv.put(ROOM, room)
    this.show(room)
    const due = nextWake(room)
    if (due === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(due)
  }

  private show(room: Room) {
    for (const { socket, seat } of this.seated()) {
      send(socket, { type: 'room', view: roomSeenFrom(room, seat, Date.now()) })
    }
  }

  private seated() {
    return this.ctx.getWebSockets().flatMap((socket) => {
      const connection = socket.readyState === WebSocket.OPEN ? connectionOf(socket) : null
      return connection ? [{ socket, seat: connection.seat }] : []
    })
  }

  private async join(socket: WebSocket, { name, key }: Extract<ClientMessage, { type: 'join' }>) {
    const keyHash = await hashOf(key)
    const cleaned = cleanName(name)
    if (connectionOf(socket)) return
    if (!cleaned) return refuse(socket, 'bad_name')
    const room = this.load()
    if (!room) return refuse(socket, 'no_room')
    const seated = takeSeat(room, { name: cleaned, keyHash }, table())
    if (!seated) return refuse(socket, 'room_full')
    this.refuseSeat(seated.seat, 'opened_elsewhere')
    socket.serializeAttachment({ seat: seated.seat, emoteAt: 0 } satisfies Connection)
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
    if (now - connection.emoteAt < EMOTE_GAP) return
    socket.serializeAttachment({ ...connection, emoteAt: now } satisfies Connection)
    for (const { socket: other, seat } of this.seated()) {
      send(other, { type: 'emote', seat: seatFrom(seat, connection.seat), id })
    }
  }

  private async disconnected(socket: WebSocket) {
    const connection = connectionOf(socket)
    socket.serializeAttachment(null)
    const room = this.load()
    if (connection && room) await this.keep(markAway(room, connection.seat, table()))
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

const isWithin = async (limit: RateLimit, request: Request) => (await limit.limit({ key: visitor(request) })).success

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
