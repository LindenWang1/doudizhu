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

export function Tip({ text, onDismiss }: { text: string; onDismiss?: () => void }) {
  const { tips } = useCopy()
  return (
    <motion.aside
      data-tip
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={MOVE}
      className="mx-auto mb-2 flex w-[calc(100%-1.5rem)] max-w-lg items-center gap-3 rounded-control bg-card-face px-4 py-1.5 text-small text-card-ink shadow-panel short:mb-1 short:max-w-2xl short:py-1"
    >
      <LightbulbIcon weight="duotone" className="shrink-0 text-heading max-[23rem]:hidden" aria-hidden="true" />
      <p role="status" className="min-w-0 flex-1 py-1.5 short:py-0">
        {text}
      </p>
      {onDismiss && (
        <Button variant="paper" className="-mr-2.5" onClick={onDismiss}>
          {tips.dismiss}
        </Button>
      )}
    </motion.aside>
  )
}
