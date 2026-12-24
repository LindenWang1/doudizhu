import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const HAN = /\p{Script=Han}/gu
const NOT_NEEDED_OFFLINE = /\.woff$|share\.jpg$|index\.html$/
/** The interface is in English and Chinese, so other alphabets can wait for a connection. */
const LATIN_FONT = /-latin-(wdth|wght|400)-normal/

/** The Chinese characters drawn with the brush are the only ones written directly in the interface files. */
export function brushCharacters(folder: string): number[] {
  const text = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(join(folder, file), 'utf8'))
    .join('')
  return [...new Set(text.match(HAN))].map((character) => character.codePointAt(0)!)
}

/** Whether a stylesheet range such as `U+4e00-4e1f,U+9f99` includes a character. */
export function covers(unicodeRange: string, character: number): boolean {
  return unicodeRange.split(',').some((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-')
    return character >= parseInt(from.replaceAll('?', '0'), 16) && character <= parseInt(to.replaceAll('?', 'F'), 16)
  })
}

/** The pieces of the fonts that hold at least one of these characters. */
function fontsHolding(characters: number[], styles: string): Set<string> {
  const faces = styles.match(/@font-face\s*\{[^}]*\}/g) ?? []
  const needed = faces.filter((face) => {
    const range = /unicode-range:([^;}]+)/.exec(face)?.[1]
    return range && characters.some((character) => covers(range, character))
  })
  return new Set(needed.flatMap((face) => /[\w-]+\.woff2/.exec(face)?.[0] ?? []))
}

/** Everything the game needs to run without a connection, out of all the files in the build. */
export function filesToSave(files: string[], styles: string, characters: number[]): string[] {
  const brushFonts = fontsHolding(characters, styles)
  const isNeeded = (file: string) => {
    if (NOT_NEEDED_OFFLINE.test(file)) return false
    return !file.endsWith('.woff2') || LATIN_FONT.test(file) || brushFonts.has(file.split('/').at(-1)!)
  }
  return files.filter(isNeeded).sort()
}
