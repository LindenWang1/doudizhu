import type { Seat } from './engine'

export type EmoteId = 'thumbs' | 'laugh' | 'cry' | 'angry' | 'clap'

export interface EmoteDef {
  id: EmoteId
  zh: string
  en: string
  glyph: string
}

export const EMOTES: EmoteDef[] = [
  { id: 'thumbs', zh: '厉害', en: 'Nice', glyph: '👍' },
  { id: 'laugh', zh: '哈哈', en: 'Haha', glyph: '😄' },
  { id: 'cry', zh: '呜呜', en: 'Oof', glyph: '😢' },
  { id: 'angry', zh: '气死', en: 'Grr', glyph: '💢' },
  { id: 'clap', zh: '漂亮', en: 'Clap', glyph: '👏' },
]

export interface SeatEmote {
  seat: Seat
  emote: EmoteDef
  until: number
}

export function emoteById(id: EmoteId): EmoteDef {
  return EMOTES.find((e) => e.id === id) ?? EMOTES[0]
}

/** Occasional light AI reaction — rare, never stacks spam. */
export function maybeAiEmote(rng = Math.random): EmoteId | null {
  if (rng() > 0.18) return null
  const pool: EmoteId[] = ['thumbs', 'laugh', 'cry', 'clap']
  return pool[Math.floor(rng() * pool.length)]
}
