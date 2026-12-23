import { useEffect, useMemo } from 'react'
import { SEATS, type Seat, type SeatIntent } from '../../engine'
import type { Settings } from '../../game/settings'
import { playCue } from '../../game/sound'
import type { Table } from '../../game/table'
import { useCues } from '../../hooks/useCues'
import { useCopy } from '../../i18n'
import type { OnlineMove, RoomView } from '../../online/protocol'
import type { LiveRoom, RoomLine } from '../../online/useRoom'
import { ResultPanel } from '../table/ResultPanel'
import type { Emote } from '../table/Seats'
import { TableScreen } from '../table/TableScreen'
import { nameInRoom } from './onlineNames'
import { TurnClock } from './TurnClock'

interface OnlineTableProps {
  room: LiveRoom
  send: RoomLine['send']
  emote: Emote | null
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onLeave: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

/** The room's hand in the shape the table draws. */
const asTable = ({ handId, game, scores, event }: RoomView): Table => ({
  dealId: handId,
  game: game!,
  difficulty: 'normal',
  dailyKey: null,
  guided: false,
  parked: null,
  undo: [],
  scores,
  history: [],
  event,
})

const toMove = ({ action }: SeatIntent): OnlineMove =>
  action.type === 'play' ? { type: 'play', cardIds: action.combo.cards.map(({ id }) => id) } : action

const isStillLooking = ({ seats }: RoomView, seat: Seat) => {
  const occupant = seats[seat]
  return occupant.kind === 'person' && !occupant.away && !occupant.ready
}

/** Once you're ready for the next hand, who everyone is waiting for. */
function useWaiting(view: RoomView): string | null {
  const copy = useCopy()
  if (isStillLooking(view, 0)) return null
  const names = SEATS.filter((seat) => isStillLooking(view, seat)).map((seat) => nameInRoom(view, seat, copy))
  return copy.online.waitingForPlayers(new Intl.ListFormat(copy.htmlLang).format(names))
}

/** The same table as practice, with friends in the other seats and the server holding the cards. */
export function OnlineTable({ room, send, emote, settings, ...rest }: OnlineTableProps) {
  const copy = useCopy()
  const { view, turnEndsAt } = room
  const table = useMemo(() => asTable(view), [view])
  const waiting = useWaiting(view)
  const nameOf = (seat: Seat) => (seat === 0 ? copy.names[0] : nameInRoom(view, seat, copy))
  const isAway = (seat: Seat) => {
    const occupant = view.seats[seat]
    return occupant.kind === 'person' && occupant.away
  }

  useCues(table, settings, copy)
  const { sound } = settings
  useEffect(() => {
    if (sound) playCue('deal')
    // Only the deal itself makes this sound, not switching sounds on.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  return (
    <TableScreen
      table={table}
      settings={settings}
      nameOf={nameOf}
      isAway={isAway}
      emote={emote}
      clock={turnEndsAt !== null && <TurnClock key={view.turnId} endsAt={turnEndsAt} yours={table.game.turn === 0} />}
      onAct={(intent) => send({ type: 'act', turnId: view.turnId, move: toMove(intent) })}
      onTakeBack={null}
      onEmote={(id) => send({ type: 'emote', id })}
      {...rest}
    >
      <ResultPanel
        game={table.game}
        nameOf={nameOf}
        shareText={null}
        waiting={waiting}
        onLeave={rest.onLeave}
        onNext={() => send({ type: 'next_hand' })}
      />
    </TableScreen>
  )
}
