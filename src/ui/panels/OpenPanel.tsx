import type { Settings } from '../../game/settings'
import type { Table, TableAction } from '../../game/table'
import { HistoryPanel } from './HistoryPanel'
import { RulesPanel } from './RulesPanel'
import { SettingsPanel } from './SettingsPanel'

export type Panel = 'rules' | 'settings' | 'history'

interface OpenPanelProps {
  panel: Panel
  settings: Settings
  patch: (patch: Partial<Settings>) => void
  table: Table
  dispatch: (action: TableAction) => void
  /** In a room, where the host sets the rules and the server deals. */
  online: boolean
  onSeed: (seed: number) => void
  onGuided: () => void
  onClose: () => void
}

/** Whichever side panel is open over the current screen. */
export function OpenPanel({ panel, settings, patch, table, dispatch, online, onSeed, onGuided, onClose }: OpenPanelProps) {
  if (panel === 'rules') return <RulesPanel lang={settings.lang} onGuided={online ? undefined : onGuided} onClose={onClose} />
  if (panel === 'history') {
    return <HistoryPanel entries={table.history} onClear={() => dispatch({ type: 'clear_history' })} onClose={onClose} />
  }
  const practice = { seed: table.game.dealSeed, onSeed, onResetScores: () => dispatch({ type: 'reset_scores' }) }
  return <SettingsPanel settings={settings} patch={patch} practice={online ? null : practice} onClose={onClose} />
}
