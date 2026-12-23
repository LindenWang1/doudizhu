import { XIcon } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useCopy } from '../../i18n'
import { IconButton } from './Button'

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A side panel over the table. The browser's own dialog keeps focus inside and gives it back on close. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const { actions } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)

  // A layout effect closes the dialog while it is still on the page, which is what returns the focus.
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === dialog.current && onClose()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md overflow-hidden bg-surface text-text shadow-panel transition-[translate,opacity] duration-300 ease-out-soft backdrop:bg-page/70 motion-safe:starting:translate-x-16 starting:opacity-0"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 py-3 pr-3 pl-6">
          <h2 className="text-heading font-bold">{title}</h2>
          <IconButton label={actions.close} onClick={onClose}>
            <XIcon />
          </IconButton>
        </header>
        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-10">{children}</div>
      </div>
    </dialog>
  )
}
