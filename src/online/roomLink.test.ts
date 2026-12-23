import { describe, expect, it } from 'vitest'
import { codeFrom } from './roomLink'

describe('finding a room code', () => {
  it('reads a typed code or a pasted invite', () => {
    expect(codeFrom(' abc 234 ')).toBe('ABC234')
    expect(codeFrom('ABC-234')).toBe('ABC234')
    expect(codeFrom('https://example.com/doudizhu/#room=abc234')).toBe('ABC234')
  })

  it('returns nothing when there is no code', () => {
    expect(codeFrom('')).toBeNull()
    expect(codeFrom('hello there')).toBeNull()
    expect(codeFrom('ABC10O')).toBeNull()
  })
})
