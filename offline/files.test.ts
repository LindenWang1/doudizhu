import { expect, test } from 'vitest'
import { brushCharacters, covers, filesToSave } from './files'

const code = (character: string) => character.codePointAt(0)!
const styles = `
  @font-face{font-family:Brush;src:url(/a/brush-1.woff2);unicode-range:U+5730,U+738b-738c}
  @font-face{font-family:Brush;src:url(/a/brush-2.woff2);unicode-range:U+9f??}
  @font-face{font-family:Sans;src:url(/a/sans-latin-wght-normal-x.woff2);unicode-range:U+??}`

test('reads single characters, spans and wildcards in a font range', () => {
  expect(covers('U+5730,U+738b-738c', code('王'))).toBe(true)
  expect(covers('U+5730', code('王'))).toBe(false)
  expect(covers('U+73??', code('王'))).toBe(true)
})

test('finds the brushed characters, from the jokers to the names of big plays', () => {
  const found = brushCharacters('src/ui')
  for (const character of '大小王斗地主农民火箭炸弹飞机春天') expect(found, character).toContain(code(character))
})

test('saves the game and only the fonts it draws with', () => {
  const files = ['index.html', 'share.jpg', 'a/index.js', 'a/brush-1.woff', 'a/brush-1.woff2', 'a/brush-2.woff2', 'a/sans-latin-wght-normal-x.woff2', 'a/sans-cyrillic-wght-normal-x.woff2']
  expect(filesToSave(files, styles, [code('王')])).toEqual(['a/brush-1.woff2', 'a/index.js', 'a/sans-latin-wght-normal-x.woff2'])
})
