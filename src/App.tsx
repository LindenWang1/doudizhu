import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { localDateKey } from './game/daily'
import { dailyResult } from './game/history'
import { loadSettings, saveSettings, type Settings } from './game/settings'
import { playCue } from './game/sound'
import { hasHandToResume, type TableAction } from './game/table'
import { useCues } from './hooks/useCues'
import { useTable } from './hooks/useTable'
import { COPY, CopyContext } from './i18n'
import { HomeScreen } from './ui/HomeScreen'
import { HistoryPanel } from './ui/panels/HistoryPanel'
import { RulesPanel } from './ui/panels/RulesPanel'
import { SettingsPanel } from './ui/panels/SettingsPanel'
import { TableScreen } from './ui/table/TableScreen'
import { forgetSeenTips } from './ui/table/Tip'

type Panel = 'rules' | 'settings' | 'history'

function useSettings() {
  const [settings, setSettings] = useState(loadSettings)
  useEffect(() => saveSettings(settings), [settings])
  const patch = (changes: Partial<Settings>) => {
    if (changes.tips) forgetSeenTips()
    setSettings((current) => ({ ...current, ...changes }))
  }
  return [settings, patch] as const
}

const rootClass = ({ highContrast, reducedMotion }: Settings) =>
  `grain ${highContrast ? 'high-contrast' : ''} ${reducedMotion ? 'still' : ''}`

export function App() {
  const [settings, patch] = useSettings()
  const [seated, setSeated] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [table, dispatch] = useTable(settings, seated)
  const copy = COPY[settings.lang]
  const today = localDateKey()

  useCues(table, settings, copy)
  useEffect(() => {
    document.documentElement.lang = copy.htmlLang
    document.title = settings.lang === 'zh' ? copy.title : `${copy.title} 斗地主`
  }, [copy, settings.lang])

  const sitDown = (deal?: TableAction) => {
    if (deal) {
      dispatch(deal)
      if (settings.sound) playCue('deal')
    }
    setPanel(null)
    setSeated(true)
  }
  const deal = (seed?: number) =>
    sitDown({
      type: 'deal',
      seed,
      difficulty: settings.difficulty,
      rules: { allowDouble: settings.allowDouble, mingPai: settings.openHand },
    })
  const close = () => setPanel(null)

  return (
    <CopyContext value={copy}>
      <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
        <div className={rootClass(settings)}>
          {seated ? (
            <TableScreen
              key={`${table.dealId}-${table.game.dealSeed}`}
              table={table}
              dispatch={dispatch}
              settings={settings}
              onSettings={patch}
              onNextHand={() => deal()}
              onLeave={() => setSeated(false)}
              onOpen={setPanel}
            />
          ) : (
            <HomeScreen
              lang={settings.lang}
              difficulty={settings.difficulty}
              canResume={hasHandToResume(table)}
              daily={dailyResult(table.history, today)}
              onLang={(lang) => patch({ lang })}
              onDifficulty={(difficulty) => patch({ difficulty })}
              onDeal={() => deal()}
              onResume={() => sitDown()}
              onDaily={() => sitDown({ type: 'deal_daily', dateKey: today })}
              onOpen={setPanel}
            />
          )}
          {panel === 'rules' && <RulesPanel lang={settings.lang} onClose={close} />}
          {panel === 'history' && (
            <HistoryPanel entries={table.history} onClear={() => dispatch({ type: 'clear_history' })} onClose={close} />
          )}
          {panel === 'settings' && (
            <SettingsPanel
              settings={settings}
              patch={patch}
              seed={table.game.dealSeed}
              onSeed={deal}
              onResetScores={() => dispatch({ type: 'reset_scores' })}
              onClose={close}
            />
          )}
        </div>
      </MotionConfig>
    </CopyContext>
  )
}
