import { LightbulbIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import type { TipId } from '../../game/prompts'
import { readSaved, save } from '../../game/storage'
import { useCopy } from '../../i18n'
import { Button } from '../kit/Button'
import { MOVE } from './motion'

const TIPS_KEY = 'ddz-tips-seen-v1'

export const forgetSeenTips = () => save(TIPS_KEY, [])

/** Remembers which tips have been read, so each one shows up only once. */
export function useTips(current: TipId | null, enabled: boolean) {
  const [seen, setSeen] = useState<TipId[]>(() => readSaved<TipId[]>(TIPS_KEY) ?? [])
  const tip = enabled && current && !seen.includes(current) ? current : null
  function dismiss() {
    if (!tip) return
    const next = [...seen, tip]
    save(TIPS_KEY, next)
    setSeen(next)
  }
  return { tip, dismiss }
}

/** Teaches one thing at the moment it matters, instead of a tour up front. */
export function Tip({ id, onDismiss }: { id: TipId; onDismiss: () => void }) {
  const { tips } = useCopy()
  return (
    <motion.aside
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={MOVE}
      className="mx-auto flex w-full max-w-lg items-center gap-3 rounded-control bg-card-face py-1.5 pr-1.5 pl-4 text-small text-card-ink shadow-panel"
    >
      <LightbulbIcon weight="duotone" className="shrink-0 text-heading" aria-hidden="true" />
      <p className="min-w-0 flex-1">{tips[id]}</p>
      <Button variant="paper" onClick={onDismiss}>
        {tips.dismiss}
      </Button>
    </motion.aside>
  )
}
