export const EMOTE_IDS = ['nice', 'haha', 'oof', 'grr', 'bravo'] as const

export type EmoteId = (typeof EMOTE_IDS)[number]
