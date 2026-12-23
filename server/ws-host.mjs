/**
 * Local multiplayer WebSocket host for Dou Di Zhu lobby.
 * Light auth: clientId string + room code (no accounts).
 * Run: node server/ws-host.mjs  (default :4174)
 */
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'

// Authoritative lobby + wire broadcast + intent relay.
// Game AI stepping stays on the host client for Iter12.

const PORT = Number(process.env.DDZ_WS_PORT || 4174)

/** @typedef {{ kind: string, name: string, ready: boolean, clientId: string|null }} Seat */
/** @typedef {{ code: string, hostClientId: string, difficulty: string, started: boolean, wire: object|null, seats: Seat[], tokens: Map<string,string> }} Room */

const rooms = new Map()

function code6() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += alphabet[(Math.random() * alphabet.length) | 0]
  return s
}

function snapshot(room) {
  return {
    code: room.code,
    hostClientId: room.hostClientId,
    difficulty: room.difficulty,
    started: room.started,
    wire: room.wire,
    seats: room.seats.map((s) => ({ ...s })),
  }
}

function broadcast(room, msg, except = null) {
  const raw = JSON.stringify(msg)
  for (const [cid, ws] of room.sockets) {
    if (cid === except) continue
    if (ws.readyState === 1) ws.send(raw)
  }
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg))
}

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ ok: true, service: 'ddz-ws-host', port: PORT }))
})

const wss = new WebSocketServer({ server: httpServer })

wss.on('connection', (ws) => {
  /** @type {{ clientId: string|null, roomCode: string|null, token: string|null }} */
  const session = { clientId: null, roomCode: null, token: null }

  ws.on('message', (buf) => {
    let msg
    try {
      msg = JSON.parse(String(buf))
    } catch {
      return send(ws, { type: 'error', error: 'bad_json' })
    }

    if (msg.type === 'hello') {
      session.clientId = String(msg.clientId || '').slice(0, 40) || `c-${Math.random().toString(36).slice(2, 10)}`
      session.token = `t-${Math.random().toString(36).slice(2, 12)}`
      return send(ws, { type: 'welcome', clientId: session.clientId, token: session.token })
    }

    if (!session.clientId) {
      return send(ws, { type: 'error', error: 'say_hello_first' })
    }

    if (msg.type === 'create') {
      let code = code6()
      while (rooms.has(code)) code = code6()
      const room = {
        code,
        hostClientId: session.clientId,
        difficulty: msg.difficulty || 'normal',
        started: false,
        wire: null,
        seats: [
          { kind: 'human', name: String(msg.name || 'Host').slice(0, 12), ready: true, clientId: session.clientId },
          { kind: 'open', name: '', ready: false, clientId: null },
          { kind: 'open', name: '', ready: false, clientId: null },
        ],
        sockets: new Map([[session.clientId, ws]]),
        tokens: new Map([[session.clientId, session.token]]),
      }
      rooms.set(code, room)
      session.roomCode = code
      return send(ws, { type: 'lobby', room: snapshot(room) })
    }

    if (msg.type === 'join') {
      const code = String(msg.code || '').toUpperCase()
      const room = rooms.get(code)
      if (!room) return send(ws, { type: 'error', error: 'Room not found' })
      if (room.started) return send(ws, { type: 'error', error: 'Deal already started' })
      const open = room.seats.findIndex((s) => s.kind === 'open')
      if (open < 0) return send(ws, { type: 'error', error: 'Room full' })
      room.seats[open] = {
        kind: 'remote',
        name: String(msg.name || 'Player').slice(0, 12),
        ready: false,
        clientId: session.clientId,
      }
      room.sockets.set(session.clientId, ws)
      room.tokens.set(session.clientId, session.token)
      session.roomCode = code
      broadcast(room, { type: 'lobby', room: snapshot(room) })
      return
    }

    if (msg.type === 'reconnect') {
      const code = String(msg.code || '').toUpperCase()
      const room = rooms.get(code)
      if (!room) return send(ws, { type: 'error', error: 'Room not found' })
      const seat = room.seats.findIndex((s) => s.clientId === session.clientId)
      if (seat < 0) return send(ws, { type: 'error', error: 'Not seated' })
      // Light auth: optional token match if previously issued
      const expected = room.tokens.get(session.clientId)
      if (msg.token && expected && msg.token !== expected) {
        return send(ws, { type: 'error', error: 'auth_failed' })
      }
      room.sockets.set(session.clientId, ws)
      session.roomCode = code
      return send(ws, {
        type: 'resync',
        room: snapshot(room),
        seat,
        wire: room.wire,
      })
    }

    const room = session.roomCode ? rooms.get(session.roomCode) : null
    if (!room) return send(ws, { type: 'error', error: 'not_in_room' })

    if (msg.type === 'ready') {
      room.seats = room.seats.map((s) =>
        s.clientId === session.clientId ? { ...s, ready: !!msg.ready } : s,
      )
      broadcast(room, { type: 'lobby', room: snapshot(room) })
      return
    }

    if (msg.type === 'fill_ai') {
      if (session.clientId !== room.hostClientId) {
        return send(ws, { type: 'error', error: 'host_only' })
      }
      room.seats = room.seats.map((s, i) =>
        s.kind === 'open'
          ? { kind: 'ai', name: `AI-${i}`, ready: true, clientId: null }
          : s,
      )
      broadcast(room, { type: 'lobby', room: snapshot(room) })
      return
    }

    if (msg.type === 'start') {
      if (session.clientId !== room.hostClientId) {
        return send(ws, { type: 'error', error: 'host_only' })
      }
      room.seats = room.seats.map((s, i) =>
        s.kind === 'open'
          ? { kind: 'ai', name: `AI-${i}`, ready: true, clientId: null }
          : s,
      )
      if (!room.seats.every((s) => s.kind !== 'open' && s.ready)) {
        return send(ws, { type: 'error', error: 'Not all seats ready' })
      }
      room.started = true
      // Host client supplies initial wire via state publish
      broadcast(room, { type: 'start', room: snapshot(room), seed: msg.seed ?? null })
      return
    }

    if (msg.type === 'state' || msg.type === 'resync_state') {
      if (session.clientId !== room.hostClientId) {
        return send(ws, { type: 'error', error: 'host_only' })
      }
      room.wire = msg.wire
      broadcast(room, { type: msg.type === 'resync_state' ? 'resync' : 'state', wire: msg.wire }, null)
      return
    }

    if (msg.type === 'intent') {
      // Relay to host for application
      const hostWs = room.sockets.get(room.hostClientId)
      if (hostWs && hostWs.readyState === 1) {
        hostWs.send(
          JSON.stringify({
            type: 'intent',
            seat: msg.seat,
            intent: msg.intent,
            from: session.clientId,
          }),
        )
      }
      return
    }

    if (msg.type === 'ping') {
      return send(ws, { type: 'pong' })
    }
  })

  ws.on('close', () => {
    if (!session.roomCode || !session.clientId) return
    const room = rooms.get(session.roomCode)
    if (!room) return
    room.sockets.delete(session.clientId)
  })
})

httpServer.listen(PORT, '127.0.0.1', () => {
  console.log(`[ddz-ws] listening ws://127.0.0.1:${PORT}`)
})
