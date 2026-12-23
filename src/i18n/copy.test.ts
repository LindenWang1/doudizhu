import { describe, expect, it } from 'vitest'
import { COPY } from './index'

const leaves = (value: unknown, path = ''): [string, unknown][] =>
  value !== null && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}.${key}`))
    : [[path, value]]

describe('translations', () => {
  it('have the same entries, none of them empty', () => {
    const [english, chinese] = [leaves(COPY.en), leaves(COPY.zh)]
    expect(chinese.map(([path]) => path).sort()).toEqual(english.map(([path]) => path).sort())
    expect([...english, ...chinese].filter(([, value]) => value === '')).toEqual([])
  })

  it('name cards and plays in both languages', () => {
    const card = { id: 1, rank: 12, suit: 'H' } as const
    expect(COPY.en.card(card)).toBe('Q of hearts')
    expect(COPY.zh.card(card)).toBe('红桃Q')
    expect(COPY.en.said('Ox', { type: 'pass' })).toBe('Ox: Pass')
  })
})
