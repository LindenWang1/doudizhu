import { ArrowLeftIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useCopy } from '../../i18n'
import { WheatField } from '../art/WheatField'
import { Button } from '../kit/Button'

/** The evening field from the home screen, with a way back. */
export function RoomShell({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const { online } = useCopy()
  return (
    <main className="night relative flex min-h-dvh flex-col overflow-hidden">
      <WheatField className="absolute inset-x-0 bottom-0 h-32 w-full opacity-60 sm:h-52 short:h-20" />
      <nav className="relative z-10 p-3 sm:p-5 short:p-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeftIcon className="text-lead" aria-hidden="true" />
          {online.back}
        </Button>
      </nav>
      <div className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-5 pb-36 sm:px-8 sm:pb-56 short:pb-24">{children}</div>
    </main>
  )
}
