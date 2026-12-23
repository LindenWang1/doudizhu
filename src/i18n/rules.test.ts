import { expect, it } from 'vitest'
import { primaryCombo } from '../engine'
import { cards } from '../engine/testCards'
import { RULES } from './rules'

it('shows only legal plays as examples, the same ones in both languages', () => {
  const ranks = (lang: 'en' | 'zh') => RULES[lang].flatMap((section) => section.examples ?? []).map((example) => example.ranks)
  expect(ranks('zh')).toEqual(ranks('en'))
  expect(ranks('en').filter((example) => !primaryCombo(cards(example)))).toEqual([])
})
