import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { StampMark } from '../art/StampMark'
import { MOVE } from './motion'

interface DeedPaperProps {
  title: string
  summary: string
  /** Two brushed characters for the stamp. */
  stamp: string
  children: ReactNode
}

/** A sheet of deed paper laid over the finished hand and stamped. */
export function DeedPaper({ title, summary, stamp, children }: DeedPaperProps) {
  const titleId = useId()
  return (
    <div className="absolute inset-0 z-40 grid place-items-center overflow-y-auto bg-page/45 p-4 short:p-2">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ ...MOVE, delay: 0.9 }}
        className="theme-deed relative w-full max-w-md rounded-card p-6 shadow-panel sm:p-8 short:max-w-2xl short:p-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-title font-extrabold">
              {title}
            </h2>
            <p className="mt-1 text-body text-text-muted">{summary}</p>
          </div>
          <motion.span
            initial={{ opacity: 0, scale: 1.8, rotate: 14 }}
            animate={{ opacity: 1, scale: 1, rotate: 7 }}
            transition={{ ...MOVE, duration: 0.3, delay: 1.45 }}
            className="block [--color-on-accent:var(--deed-100)]"
          >
            <StampMark characters={stamp} size={84} className="text-stamp" />
          </motion.span>
        </div>
        {children}
      </motion.section>
    </div>
  )
}
