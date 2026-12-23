import { createContext, use } from 'react'
import { en, type Copy } from './en'
import { zh } from './zh'

export type Lang = 'en' | 'zh'
export type { Copy }

export const COPY: Record<Lang, Copy> = { en, zh }

export const CopyContext = createContext<Copy>(en)

export const useCopy = () => use(CopyContext)
