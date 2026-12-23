import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { localDateKey } from './game/daily'
import { dailyResult } from './game/history'
import { loadSettings, saveSettings, type Settings } from './game/settings'
import { playCue } from './game/sound'
import { hasDailyUnderway, hasHandToResume, type TableAction } from './game/table'
import { useCues } from './hooks/useCues'
import { useTable } from './hooks/useTable'
import { COPY, CopyContext } from './i18n'
import { HAS_ROOMS } from './online/roomConnection'
import { codeInAddress } from './online/roomLink'
import { HomeScreen } from './ui/HomeScreen'
import type { Panel } from './ui/panels/OpenPanel'
import { PracticeTable } from './ui/table/PracticeTable'
import { forgetSeenTips } from './ui/table/Tip'

const OnlineScreen = lazy(async () => ({ default: (await import('./ui/online/OnlineScreen')).OnlineScreen }))
const EndgameScreen = lazy(async () => ({ default: (await import('./ui/endgames/EndgameScreen')).EndgameScreen }))
const OpenPanel = lazy(async () => ({ default: (await import('./ui/panels/OpenPanel')).OpenPanel }))

type Screen = 'home' | 'practice' | 'online' | 'endgames'

const invited = () => HAS_ROOMS && codeInAddress() !== null

/** An invite opened while the game is already on screen only changes the address, so listen for that. */
function useScreen() {
  const [screen, setScreen] = useState<Screen>(() => (invited() ? 'online' : 'home'))
  const [invites, setInvites] = useState(0)
  useEffect(() => {
    function followInvite() {
      if (!invited()) return
      setInvites((count) => count + 1)
      setScreen('online')
    }
    window.addEventListener('hashchange', followInvite)
    return () => window.removeEventListener('hashchange', followInvite)
  }, [])
  return { screen, setScreen, invites }
}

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

interface AwayScreenProps {
  screen: Screen
  invites: number
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onHome: () => void
  onOpen: (panel: Panel) => void
}

/** Rooms and puzzles, which bring their own table and load when someone first goes there. */
function AwayScreen({ screen, invites, ...rest }: AwayScreenProps) {
  if (screen !== 'online' && screen !== 'endgames') return null
  return (
    <Suspense fallback={<div className="night-sky min-h-dvh" />}>
      {screen === 'online' ? <OnlineScreen key={invites} {...rest} /> : <EndgameScreen {...rest} />}
    </Suspense>
  )
}

export function App() {
  const [settings, patch] = useSettings()
  const { screen, setScreen, invites } = useScreen()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [table, dispatch] = useTable(settings, screen === 'practice')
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
      if (settings.sound && deal.type !== 'resume') playCue('deal')
    }
    setPanel(null)
    setScreen('practice')
  }
  const deal = (seed?: number) =>
    sitDown({
      type: 'deal',
      seed,
      difficulty: settings.difficulty,
      rules: { allowDouble: settings.allowDouble, mingPai: settings.openHand },
    })
  const playGuided = () => sitDown({ type: 'deal_guided' })

  return (
    <CopyContext value={copy}>
      <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
        <div className={rootClass(settings)}>
          {screen === 'practice' && (
            <PracticeTable
              key={`${table.dealId}-${table.game.dealSeed}`}
              table={table}
              dispatch={dispatch}
              settings={settings}
              onSettings={patch}
              onNextHand={() => deal()}
              onLeave={() => setScreen('home')}
              onOpen={setPanel}
            />
          )}
          <AwayScreen screen={screen} invites={invites} settings={settings} onSettings={patch} onHome={() => setScreen('home')} onOpen={setPanel} />
          {screen === 'home' && (
            <HomeScreen
              lang={settings.lang}
              difficulty={settings.difficulty}
              canResume={hasHandToResume(table)}
              daily={dailyResult(table.history, today)}
              dailyUnderway={hasDailyUnderway(table, today)}
              isNew={table.history.length === 0}
              onLang={(lang) => patch({ lang })}
              onDifficulty={(difficulty) => patch({ difficulty })}
              onDeal={() => deal()}
              onResume={() => sitDown({ type: 'resume' })}
              onGuided={playGuided}
              onFriends={HAS_ROOMS ? () => setScreen('online') : undefined}
              onEndgames={() => setScreen('endgames')}
              onDaily={() => sitDown({ type: 'deal_daily', dateKey: today })}
              onOpen={setPanel}
            />
          )}
          {/* Panels and rooms load when they're first opened, so the game itself starts sooner. */}
          {panel && (
            <Suspense>
              <OpenPanel
                panel={panel}
                settings={settings}
                patch={patch}
                table={table}
                dispatch={dispatch}
                online={screen === 'online'}
                onSeed={deal}
                onGuided={playGuided}
                onClose={() => setPanel(null)}
              />
            </Suspense>
          )}
        </div>
      </MotionConfig>
    </CopyContext>
  )
}
