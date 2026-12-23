import { describe, expect, it } from 'vitest'
import { cleanName, isRoomCode, PROTOCOL, readClientMessage } from './protocol'

const read = (message: unknown) => readClientMessage(JSON.stringify(message))

describe('reading messages', () => {
  it('accepts what the game sends', () => {
    const messages = [
      { type: 'join', version: PROTOCOL, name: 'Mei', key: 'a'.repeat(32) },
      { type: 'seat_computer', seat: 1, level: 'easy' },
      { type: 'options', options: { turnSeconds: 30, allowDouble: true } },
      { type: 'act', turnId: 4, move: { type: 'pass' } },
      { type: 'act', turnId: 4, move: { type: 'play', cardIds: [0, 13] } },
      { type: 'emote', id: 'nice' },
      { type: 'leave' },
    ]
    for (const message of messages) expect(read(message)).toEqual(message)
  })

  it('spots a page from another version, whatever else it sends', () => {
    expect(read({ type: 'join', name: 'Mei', key: 'a'.repeat(32) })).toEqual({ type: 'outdated' })
    expect(read({ type: 'join', version: PROTOCOL + 1, player: 'Mei' })).toEqual({ type: 'outdated' })
  })

  it('turns away anything else', () => {
    const messages = [
      null,
      [],
      { type: 'constructor' },
      { type: 'join', version: PROTOCOL, name: 'Mei', key: 'short' },
      { type: 'seat_computer', seat: 0, level: 'easy' },
      { type: 'seat_computer', seat: 1, level: 'hard' },
      { type: 'options', options: { turnSeconds: 1, allowDouble: true } },
      { type: 'act', turnId: 1, move: { type: 'play', cardIds: [] } },
      { type: 'act', turnId: 1, move: { type: 'play', cardIds: [3, 3] } },
      { type: 'act', turnId: 1, move: { type: 'play', cardIds: ['3'] } },
      { type: 'act', turnId: -1, move: { type: 'pass' } },
      { type: 'emote', id: 'rude' },
    ]
    for (const message of messages) expect(read(message)).toBeNull()
    expect(readClientMessage('{')).toBeNull()
    expect(readClientMessage(new ArrayBuffer(4))).toBeNull()
    expect(readClientMessage(JSON.stringify({ type: 'leave', padding: 'x'.repeat(3000) }))).toBeNull()
  })
})

describe('names and codes', () => {
  it('strips invisible characters and refuses names that are empty or too long', () => {
    expect(cleanName('  Mei\u200b\n ')).toBe('Mei')
    expect(cleanName('\u200b ')).toBeNull()
    expect(cleanName('x'.repeat(15))).toBeNull()
    expect(cleanName('王小明')).toBe('王小明')
  })

  it('knows a room code', () => {
    expect(isRoomCode('ABC234')).toBe(true)
    expect(isRoomCode('ABC10O')).toBe(false)
    expect(isRoomCode('ABC23')).toBe(false)
  })
})
