import { useEffect, useRef } from 'react'
import { isBomb, type Combo } from '../engine'
import type { Settings } from '../game/settings'
import { playCue, type Cue } from '../game/sound'
import { HUMAN, type Table, type TableEvent } from '../game/table'
import { speak } from '../game/voice'
import type { Copy } from '../i18n'

function cueFor({ game }: Table, { action }: TableEvent): Cue {
  if (game.phase === 'over') return game.scores[HUMAN] > 0 ? 'win' : 'lose'
  if (action.type === 'play') return cueForPlay(action.combo)
  return action.type.startsWith('pass') ? 'pass' : 'play'
}

function cueForPlay(combo: Combo): Cue {
  if (combo.kind === 'rocket') return 'rocket'
  return isBomb(combo) ? 'bomb' : 'play'
}

const spoken = (copy: Copy, { action }: TableEvent) =>
  action.type === 'play' ? copy.comboNoArticle(action.combo) : copy.acted[action.type]

/** Sounds and spoken plays, once per thing that happens. */
export function useCues(table: Table, settings: Settings, copy: Copy) {
  const heard = useRef<TableEvent | null>(null)
  useEffect(() => {
    const { event } = table
    if (!event || heard.current === event) return
    heard.current = event
    if (settings.sound) playCue(cueFor(table, event))
    if (settings.voice) speak(spoken(copy, event), settings.lang)
  }, [table, settings, copy])
}
