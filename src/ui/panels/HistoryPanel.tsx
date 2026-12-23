import { useState } from 'react'
import { summarizeHistory, type HistoryEntry } from '../../game/history'
import { useCopy } from '../../i18n'
import { Button } from '../kit/Button'
import { Sheet } from '../kit/Sheet'

function EntryRow({ entry }: { entry: HistoryEntry }) {
  const { table, levels, signed, htmlLang, history } = useCopy()
  const when = new Intl.DateTimeFormat(htmlLang, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const details = [
    entry.humanWasLandlord ? table.landlord : table.farmer,
    levels[entry.difficulty],
    table.stakeTimes(entry.multiplier),
    entry.dailyKey && history.daily,
  ].filter(Boolean)
  return (
    <li className="flex items-center justify-between gap-4 py-2.5">
      <span>
        <span className="block text-body">{details.join(', ')}</span>
        <time className="block text-caption text-text-muted">{when.format(entry.at)}</time>
      </span>
      <span className={`numeric text-lead font-semibold ${entry.humanScore > 0 ? 'text-win' : 'text-text-muted'}`}>
        {signed(entry.humanScore)}
      </span>
    </li>
  )
}

function ClearRecord({ onClear }: { onClear: () => void }) {
  const { history } = useCopy()
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button variant="ghost" className="mt-6" onClick={() => setAsking(true)}>
        {history.clear}
      </Button>
    )
  }
  return (
    <div role="group" aria-label={history.clearSure} className="mt-6">
      <p className="text-body">{history.clearSure}</p>
      <div className="mt-3 flex gap-3">
        <Button autoFocus onClick={() => setAsking(false)}>
          {history.clearNo}
        </Button>
        <Button className="text-danger" onClick={onClear}>
          {history.clearYes}
        </Button>
      </div>
    </div>
  )
}

interface HistoryPanelProps {
  entries: HistoryEntry[]
  onClear: () => void
  onClose: () => void
}

export function HistoryPanel({ entries, onClear, onClose }: HistoryPanelProps) {
  const { history } = useCopy()
  const stats = summarizeHistory(entries)
  return (
    <Sheet title={history.title} onClose={onClose}>
      {entries.length === 0 ? (
        <p className="mt-4 text-body text-text-muted">{history.empty}</p>
      ) : (
        <>
          <p className="mt-2 font-display text-title font-bold">{history.won(stats.wins, stats.games)}</p>
          <p className="mt-2 text-body text-text-muted">{history.asLandlord(stats.landlordWins, stats.landlordGames)}</p>
          <p className="text-body text-text-muted">{history.streak(stats.currentStreak, stats.bestStreak)}</p>
          <ul className="mt-6">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
          <ClearRecord onClear={onClear} />
        </>
      )}
    </Sheet>
  )
}
