import { CheckIcon, CopyIcon, ShareNetworkIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { SEATS, type Seat } from '../../engine'
import { useCopy } from '../../i18n'
import { ONLINE_LEVELS, TURN_SECONDS, type Command, type RoomView } from '../../online/protocol'
import { inviteLink } from '../../online/roomLink'
import { Papercut } from '../art/Papercut'
import { StampMark } from '../art/StampMark'
import { Button, IconButton } from '../kit/Button'
import { Choice, Switch } from '../kit/Choice'
import { FIGURES } from '../table/Seats'
import { hostSeat, nameInRoom } from './onlineNames'
import { RoomShell } from './RoomShell'

interface LobbyProps {
  view: RoomView
  send: (command: Command) => void
  onLeave: () => void
}

const isFull = ({ seats }: RoomView) => seats.every(({ kind }) => kind !== 'empty')

const canShare = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches

/** The main thing to do until every seat is taken. */
function InviteButton({ code, urgent }: { code: string; urgent: boolean }) {
  const { online } = useCopy()
  const [copied, setCopied] = useState(false)
  const url = inviteLink(code)
  const variant = urgent ? 'primary' : 'secondary'

  if (canShare()) {
    const share = () => navigator.share({ text: online.inviteText, url }).catch(() => undefined)
    return (
      <Button size="lg" variant={variant} onClick={share}>
        <ShareNetworkIcon aria-hidden="true" />
        {online.share}
      </Button>
    )
  }
  return (
    <Button
      size="lg"
      variant={variant}
      onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setCopied(false))}
    >
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      <span role="status">{copied ? online.copied : online.invite}</span>
    </Button>
  )
}

/** The invitation, on the same deed paper the table settles up on. */
function Invitation({ view }: { view: RoomView }) {
  const { online } = useCopy()
  return (
    <section className="theme-deed relative flex flex-col items-start gap-5 overflow-hidden rounded-card p-6 shadow-panel sm:p-8 short:gap-3 short:p-4">
      <span className="absolute -top-2 right-3 rotate-7 [--color-on-accent:var(--deed-100)]">
        <StampMark characters="斗" size={84} className="text-stamp" />
      </span>
      <div>
        <h1 className="text-lead font-bold">{online.code}</h1>
        <p className="numeric mt-2 text-title leading-none font-semibold select-all">{view.code}</p>
      </div>
      <InviteButton code={view.code} urgent={!isFull(view)} />
    </section>
  )
}

const Portrait = ({ seat }: { seat: Seat }) =>
  seat === 0 ? (
    <StampMark characters="我" size={56} />
  ) : (
    <Papercut figure={FIGURES[seat]} className="size-14 shadow-card" />
  )

function SeatNotes({ view, seat }: { view: RoomView; seat: Seat }) {
  const { online, table, levels } = useCopy()
  const occupant = view.seats[seat]
  const notes =
    occupant.kind === 'person'
      ? [seat === 0 && online.you, occupant.host && online.host, occupant.away && table.away]
      : [occupant.kind === 'computer' && levels[occupant.level]]
  return <p className="text-small text-text-muted">{notes.filter(Boolean).join(' · ')}</p>
}

/** What the host can do with one of the other two seats. */
function HostTools({ view, seat, name, send }: { view: RoomView; seat: Seat; name: string; send: LobbyProps['send'] }) {
  const { online } = useCopy()
  if (view.seats[seat].kind === 'empty') {
    return (
      <Button
        className="max-[23rem]:col-start-2 max-[23rem]:justify-self-start"
        onClick={() => send({ type: 'seat_computer', seat, level: 'normal' })}
      >
        {online.addComputer}
      </Button>
    )
  }
  return (
    <IconButton label={online.freeSeat(name)} onClick={() => send({ type: 'clear_seat', seat })}>
      <XIcon />
    </IconButton>
  )
}

function SeatRow({ view, seat, hosting, send }: { view: RoomView; seat: Seat; hosting: boolean; send: LobbyProps['send'] }) {
  const copy = useCopy()
  const occupant = view.seats[seat]
  const name = nameInRoom(view, seat, copy)
  const empty = occupant.kind === 'empty'
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3">
      <span className={empty ? 'opacity-35' : ''}>
        <Portrait seat={seat} />
      </span>
      <div>
        <p className={`font-display font-bold ${empty ? 'text-body text-text-muted' : 'text-lead wrap-anywhere max-[23rem]:text-body'}`}>
          {name}
        </p>
        <SeatNotes view={view} seat={seat} />
      </div>
      {hosting && seat !== 0 && <HostTools view={view} seat={seat} name={name} send={send} />}
      {hosting && occupant.kind === 'computer' && (
        <div className="col-span-2 col-start-2">
          <Choice
            label={copy.online.levelFor(name)}
            labelHidden
            value={occupant.level}
            options={ONLINE_LEVELS.map((value) => ({ value, label: copy.levels[value] }))}
            onChange={(level) => send({ type: 'seat_computer', seat, level })}
          />
        </div>
      )}
    </li>
  )
}

function HostRules({ view, send }: Pick<LobbyProps, 'view' | 'send'>) {
  const { online } = useCopy()
  const { options } = view
  return (
    <div className="flex flex-col gap-3">
      <Choice
        label={online.turnTime}
        value={String(options.turnSeconds)}
        options={TURN_SECONDS.map((seconds) => ({ value: String(seconds), label: online.turnTimes[seconds] }))}
        onChange={(value) =>
          send({ type: 'options', options: { ...options, turnSeconds: TURN_SECONDS.find((seconds) => String(seconds) === value)! } })
        }
      />
      <Switch
        label={online.allowDouble}
        checked={options.allowDouble}
        onChange={(allowDouble) => send({ type: 'options', options: { ...options, allowDouble } })}
      />
    </div>
  )
}

function StartButton({ view, send }: Pick<LobbyProps, 'view' | 'send'>) {
  const { online } = useCopy()
  const full = isFull(view)
  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" variant={full ? 'primary' : 'secondary'} disabled={!full} onClick={() => send({ type: 'start' })}>
        {online.start}
      </Button>
      <p role="status" className="min-h-5 text-center text-small text-text-muted">
        {!full && online.fillSeats}
      </p>
    </div>
  )
}

function GuestRules({ view }: { view: RoomView }) {
  const copy = useCopy()
  const { online } = copy
  const host = hostSeat(view)
  return (
    <div className="flex flex-col gap-1 text-body text-text-muted">
      <p>{online.houseRules(online.turnTimes[view.options.turnSeconds], view.options.allowDouble)}</p>
      <p role="status">{host !== null && online.waitingForHost(nameInRoom(view, host, copy))}</p>
    </div>
  )
}

/** The room before the first hand: who's here, who's still to come and how you'll play. */
export function Lobby({ view, send, onLeave }: LobbyProps) {
  const { online } = useCopy()
  const hosting = hostSeat(view) === 0
  return (
    <RoomShell onBack={onLeave}>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-10 lg:pt-6 short:grid-cols-2 short:items-start short:gap-4">
        <Invitation view={view} />
        <section aria-labelledby="seats-heading" className="flex flex-col gap-6 rounded-panel bg-surface/90 p-5 shadow-panel sm:p-6 short:gap-4 short:p-4">
          <h2 id="seats-heading" className="text-heading font-bold">
            {online.seats}
          </h2>
          <ul className="flex flex-col gap-4">
            {SEATS.map((seat) => (
              <SeatRow key={seat} view={view} seat={seat} hosting={hosting} send={send} />
            ))}
          </ul>
          {hosting ? (
            <>
              <HostRules view={view} send={send} />
              <StartButton view={view} send={send} />
            </>
          ) : (
            <GuestRules view={view} />
          )}
        </section>
      </div>
    </RoomShell>
  )
}
