import { beforeEach, describe, expect, it } from 'vitest'
import {
  _resetLobbyForTests,
  createLobbyRoom,
  createMockWebSocketPair,
  createWebSocketTurnChannel,
  fillOpenWithAi,
  joinLobbyRoom,
  reconnectLobby,
  setSeatReady,
  spectateLobby,
  spectatorView,
  startLobbyDeal,
  toWire,
} from './index'
import { createGame } from '../engine'
import { aiDelayMs } from './aiPace'

beforeEach(() => {
  _resetLobbyForTests()
})

describe('lobby', () => {
  it('create → fill AI → start → reconnect + spectate', () => {
    const room = createLobbyRoom('host-1', 'Host', 'normal')
    expect(room.code).toHaveLength(6)
    fillOpenWithAi(room.code)
    setSeatReady(room.code, 'host-1', true)
    const started = startLobbyDeal(room.code, 12345)
    expect('error' in started).toBe(false)
    if ('error' in started) return
    expect(started.state.dealSeed).toBe(12345)

    const recon = reconnectLobby(room.code, 'host-1')
    expect('error' in recon).toBe(false)
    if ('error' in recon) return
    expect(recon.seat).toBe(0)
    expect(recon.public.hand.length).toBeGreaterThan(0)

    const spec = spectateLobby(room.code)
    expect('error' in spec).toBe(false)
    if ('error' in spec) return
    expect(spec.mode).toBe('spectator')
    expect(spec.seats).toHaveLength(3)
  })

  it('join second client into open seat', () => {
    const room = createLobbyRoom('host-1', 'Host')
    const joined = joinLobbyRoom(room.code, 'guest-2', 'Guest')
    expect('error' in joined).toBe(false)
    if ('error' in joined) return
    expect(joined.seat).toBe(1)
  })
})

describe('mock websocket channel', () => {
  it('publishes wire state across pair', async () => {
    const { host, client } = createMockWebSocketPair()
    host.latencyMs = 0
    const hostCh = createWebSocketTurnChannel(host, 'host')
    const clientCh = createWebSocketTurnChannel(client, 'client')
    const seen: number[] = []
    clientCh.onState((w) => seen.push(w.dealSeed))
    const state = createGame(77)
    hostCh.publish(state)
    await new Promise((r) => setTimeout(r, 5))
    expect(seen).toContain(77)
    expect(toWire(state).dealSeed).toBe(77)
  })
})

describe('latency-aware AI pace', () => {
  it('pads delay for mixed tables', () => {
    expect(aiDelayMs('fast', 'play', 200)).toBe(aiDelayMs('fast', 'play') + 200)
    expect(aiDelayMs('normal', 'bid', 900)).toBe(aiDelayMs('normal', 'bid') + 800)
  })
})

describe('spectatorView', () => {
  it('omits private hand', () => {
    const view = spectatorView(createGame(3))
    expect(view.mode).toBe('spectator')
    expect('hand' in view).toBe(false)
  })
})
