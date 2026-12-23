import { ArrowLeftIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useCopy } from '../i18n'
import { DriftingCloud, NightVillage } from './art/NightVillage'
import { WheatField } from './art/WheatField'
import { Button } from './kit/Button'

/** The village at night with wheat in front of it, behind every page that isn't the table. */
export function EveningScene() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <NightVillage className="absolute bottom-0 left-0 h-[72dvh] w-full max-sm:-left-[70vw] max-sm:h-[62dvh] max-sm:w-[170vw] short:h-full" />
      <DriftingCloud className="absolute top-[16dvh] left-[12%] w-40 opacity-70 short:w-24" />
      <WheatField className="absolute inset-x-0 -bottom-14 h-32 w-full sm:-bottom-24 sm:h-44 short:-bottom-16 short:h-24" />
    </div>
  )
}

/** A page away from the table, with a way back. */
export function EveningPage({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const { online } = useCopy()
  return (
    <main className="night-sky relative flex min-h-dvh flex-col">
      <EveningScene />
      <nav className="relative z-10 p-3 sm:p-5 short:p-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeftIcon className="text-lead" aria-hidden="true" />
          {online.back}
        </Button>
      </nav>
      <div className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-5 pb-36 sm:px-8 sm:pb-48 short:pb-24">{children}</div>
    </main>
  )
}
