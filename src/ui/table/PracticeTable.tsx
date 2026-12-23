import type { Settings } from '../../game/settings'
import { canTakeBack, HUMAN, type Table, type TableAction } from '../../game/table'
import { useCopy, type Copy } from '../../i18n'
import { ResultPanel } from './ResultPanel'
import { nameOf } from './seatNames'
import { TableScreen } from './TableScreen'
import { useEmotes } from './useEmotes'

interface PracticeTableProps {
  table: Table
  dispatch: (action: TableAction) => void
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onNextHand: () => void
  onLeave: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

/** You against two computer players, all in this browser. */
export function PracticeTable({ table, dispatch, settings, onNextHand, ...rest }: PracticeTableProps) {
  const copy = useCopy()
  const { emote, react } = useEmotes(table)
  const name = (seat: 0 | 1 | 2) => nameOf(seat, settings, copy)
  return (
    <TableScreen
      table={table}
      settings={settings}
      nameOf={name}
      emote={emote}
      onEmote={react}
      onAct={(intent) => dispatch({ type: 'act', seat: HUMAN, intent, at: Date.now() })}
      onTakeBack={settings.takeBacks && canTakeBack(table) ? () => dispatch({ type: 'take_back' }) : null}
      {...rest}
    >
      <ResultPanel
        game={table.game}
        nameOf={name}
        shareText={table.dailyKey && shareLine(table, copy)}
        onNext={onNextHand}
        onLeave={rest.onLeave}
        level={{ value: settings.difficulty, onChange: (difficulty) => rest.onSettings({ difficulty }) }}
        onSame={() => dispatch(sameCards(table))}
      />
    </TableScreen>
  )
}

function sameCards({ game, dailyKey, difficulty, guided }: Table): TableAction {
  if (guided) return { type: 'deal_guided' }
  if (dailyKey) return { type: 'deal_daily', dateKey: dailyKey }
  return { type: 'deal', seed: game.dealSeed, difficulty, rules: game.rules }
}

function shareLine({ game, dailyKey }: Table, copy: Copy): string {
  const role = game.bid.landlord === HUMAN ? copy.table.landlord : copy.table.farmer
  return copy.share(dailyKey!, role, copy.signed(game.scores[HUMAN]))
}
