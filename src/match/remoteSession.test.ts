import { describe, expect, it, vi } from 'vitest'
import { createGame } from '../engine'
import { createRemoteSession } from './remoteSession'
import { toWire } from './wire'
import type { DdzNetClient, NetMessage } from './netClient'

function mockClient() {
  const handlers = new Set<(msg: NetMessage) => void>()
  const sent: Record<string, unknown>[] = []
  const client = {
    ws: { readyState: 1 },
    clientId: 'c-host',
    token: 't',
    url: 'ws://test',
    onMessage(h: (msg: NetMessage) => void) {
      handlers.add(h)
      return () => handlers.delete(h)
    },
    send(msg: Record<string, unknown>) {
      sent.push(msg)
    },
    close() {},
    connect: vi.fn(),
  } as unknown as DdzNetClient
  return {
    client,
    sent,
    emit(msg: NetMessage) {
      for (const h of handlers) h(msg)
    },
  }
}

describe('remoteSession', () => {
  it('host publish sends wire state', () => {
    const { client, sent } = mockClient()
    const session = createRemoteSession({
      client,
      role: 'host',
      seat: 0,
      code: 'ABCDEF',
      onState: () => {},
    })
    const state = createGame(9, 0)
    session.publish(state)
    expect(sent[0]?.type).toBe('state')
    expect((sent[0]?.wire as { dealSeed: number }).dealSeed).toBe(state.dealSeed)
    session.close()
  })

  it('guest applies incoming state', () => {
    const { client, emit } = mockClient()
    let got = 0
    createRemoteSession({
      client,
      role: 'guest',
      seat: 1,
      code: 'ABCDEF',
      onState: (s) => {
        got = s.dealSeed
      },
    })
    const state = createGame(77, 0)
    emit({ type: 'state', wire: toWire(state) })
    expect(got).toBe(77)
  })
})
