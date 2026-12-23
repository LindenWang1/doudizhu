import { useEffect, useState } from 'react'
import type { Settings } from '../../game/settings'
import { useCopy } from '../../i18n'
import { cleanName, type FinalRefusal } from '../../online/protocol'
import type { Link } from '../../online/roomConnection'
import { clearAddress, codeInAddress, forgetRoom, rememberRoom, wasInRoom } from '../../online/roomLink'
import { useRoom } from '../../online/useRoom'
import { Door } from './Door'
import { Lobby } from './Lobby'
import { OnlineTable } from './OnlineTable'
import { EveningPage } from '../EveningPage'

interface OnlineScreenProps {
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onHome: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

/** What to do with the remembered room once it turns you away. Without a note here, it's forgotten. */
const AFTER_REFUSAL: Partial<Record<FinalRefusal, () => void>> = {
  // The other tab is still in the room, and needs it remembered to survive a reload.
  opened_elsewhere: clearAddress,
  // Your seat is still yours, one reload or one tap away.
  update_needed: () => {},
  too_fast: () => {},
}

function LostLine({ link }: { link: Link }) {
  const { online } = useCopy()
  return (
    <p
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-control bg-card-face text-center text-small font-medium text-card-ink shadow-panel not-empty:px-4 not-empty:py-2"
    >
      {link === 'lost' && online.reconnecting}
      {link === 'stuck' && online.stuck}
    </p>
  )
}

interface InRoomProps extends Omit<OnlineScreenProps, 'onHome'> {
  code: string
  name: string
  onLeave: () => void
  onRefused: (reason: FinalRefusal) => void
}

function InRoom({ code, name, settings, onSettings, onOpen, onLeave, onRefused }: InRoomProps) {
  const { online } = useCopy()
  const { room, link, refusal, emote, send } = useRoom(code, name)

  useEffect(() => {
    if (refusal) onRefused(refusal)
  }, [refusal, onRefused])

  function leave() {
    send({ type: 'leave' })
    onLeave()
  }

  return (
    <>
      {(room || link !== 'stuck') && <LostLine link={link} />}
      {!room && (
        <EveningPage onBack={leave}>
          <p role="status" className="text-lead text-text-muted">
            {link === 'stuck' ? online.stuck : online.connecting}
          </p>
        </EveningPage>
      )}
      {room && !room.view.game && <Lobby view={room.view} send={send} onLeave={leave} />}
      {room?.view.game && (
        <OnlineTable
          key={room.view.handId}
          room={room}
          send={send}
          emote={emote}
          settings={settings}
          onSettings={onSettings}
          onLeave={leave}
          onOpen={onOpen}
        />
      )}
    </>
  )
}

/** Straight back to your seat after a reload. An invite to a new room stops at the door first. */
function roomToResume(name: string): string | null {
  const code = codeInAddress()
  return code && wasInRoom(code) && cleanName(name) ? code : null
}

export function OnlineScreen({ settings, onSettings, onHome, onOpen }: OnlineScreenProps) {
  const savedName = settings.names[0]
  const [inside, setInside] = useState(() => roomToResume(savedName))
  const [refusal, setRefusal] = useState<FinalRefusal | null>(null)

  if (inside) {
    return (
      <InRoom
        code={inside}
        name={savedName}
        settings={settings}
        onSettings={onSettings}
        onOpen={onOpen}
        onLeave={() => {
          forgetRoom()
          onHome()
        }}
        onRefused={(reason) => {
          const tidy = AFTER_REFUSAL[reason] ?? forgetRoom
          tidy()
          setRefusal(reason)
          setInside(null)
        }}
      />
    )
  }
  return (
    <Door
      invitedTo={codeInAddress()}
      name={savedName}
      onName={(name) => onSettings({ names: [name, settings.names[1], settings.names[2]] })}
      refusal={refusal}
      onEnter={(code) => {
        rememberRoom(code)
        setInside(code)
      }}
      onBack={() => {
        forgetRoom()
        onHome()
      }}
    />
  )
}
