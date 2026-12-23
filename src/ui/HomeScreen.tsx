import { BookOpenIcon, CalendarBlankIcon, ChartBarIcon, GearSixIcon, GraduationCapIcon, PuzzlePieceIcon, TranslateIcon, UsersThreeIcon, type Icon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { Card, Difficulty } from '../engine'
import type { HistoryEntry } from '../game/history'
import { COPY, useCopy, type Copy, type Lang } from '../i18n'
import { StampMark } from './art/StampMark'
import { PlayingCard } from './cards/PlayingCard'
import { EveningScene } from './EveningPage'
import { Button } from './kit/Button'
import { Choice } from './kit/Choice'
import { MOVE } from './table/motion'

const BRUSH_NAME = '斗地主'

const FAN: Card[] = [
  { id: 17, rank: 17, suit: 'J' },
  { id: 16, rank: 16, suit: 'J' },
  { id: 15, rank: 15, suit: 'S' },
  { id: 14, rank: 14, suit: 'H' },
  { id: 13, rank: 13, suit: 'C' },
]

/** The best five cards in the deck, opening like a hand being picked up. */
function CardFan() {
  return (
    <div aria-hidden="true" className="relative h-40 w-64 max-sm:cramped:h-30 sm:h-56 sm:w-96 lg:-ml-6 short:hidden">
      {FAN.map((card, index) => {
        const offset = index - (FAN.length - 1) / 2
        return (
          <motion.span
            key={card.id}
            initial={{ opacity: 0, rotate: 0, x: '-50%' }}
            animate={{ opacity: 1, rotate: offset * 15, x: '-50%' }}
            transition={{ ...MOVE, duration: 0.8, delay: 0.15 }}
            className="absolute bottom-0 left-1/2 block origin-[50%_170%]"
          >
            <PlayingCard card={card} size="hand" covered={index < FAN.length - 1} />
          </motion.span>
        )
      })}
    </div>
  )
}

interface HomeScreenProps {
  lang: Lang
  difficulty: Difficulty
  canResume: boolean
  daily: HistoryEntry | null
  dailyUnderway: boolean
  /** Someone with no finished hands, who might like showing around. */
  isNew: boolean
  onLang: (lang: Lang) => void
  onDifficulty: (difficulty: Difficulty) => void
  onDeal: () => void
  onResume: () => void
  /** Missing when this copy of the game has no room server. */
  onFriends?: () => void
  onDaily: () => void
  onEndgames: () => void
  onGuided: () => void
  onOpen: (panel: 'history' | 'settings' | 'rules') => void
}

interface ActivityCardProps {
  icon: Icon
  title: string
  note: string
  onOpen: () => void
}

/** Something else to play, with a line on what it is. */
function ActivityCard({ icon: Glyph, title, note, onOpen }: ActivityCardProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-4 rounded-control bg-surface-raised px-4 py-3 text-left shadow-ring transition-[background-color,scale] duration-150 hover:bg-surface-hover active:scale-[0.98] short:py-1.5"
    >
      <Glyph weight="duotone" className="shrink-0 text-heading text-accent-text" aria-hidden="true" />
      <span>
        <span className="block text-body font-semibold">{title}</span>
        <span className="block text-small text-text-muted">{note}</span>
      </span>
    </button>
  )
}

function dailyNote({ daily, dailyUnderway }: Pick<HomeScreenProps, 'daily' | 'dailyUnderway'>, { home, signed }: Copy): string {
  if (daily) return home.dailyDone(signed(daily.humanScore))
  return dailyUnderway ? home.dailyUnderway : home.dailyWaiting
}

export function HomeScreen(props: HomeScreenProps) {
  const { lang, difficulty, canResume, daily, onLang, onDifficulty, onDeal, onResume, onFriends, onDaily, onOpen } = props
  const { dailyUnderway, isNew, onGuided, onEndgames } = props
  const copy = useCopy()
  const { home, levels, levelNotes, actions, otherLanguage } = copy
  const otherLang: Lang = lang === 'en' ? 'zh' : 'en'
  return (
    <main className="night-sky relative flex min-h-dvh flex-col overflow-x-clip">
      <EveningScene />
      <nav className="relative z-10 flex flex-wrap items-center justify-end gap-1 p-3 sm:p-5 short:p-2">
        <Button variant="ghost" onClick={() => onOpen('rules')}>
          <BookOpenIcon className="text-lead max-sm:hidden" aria-hidden="true" />
          {actions.rules}
        </Button>
        <Button variant="ghost" onClick={() => onOpen('history')}>
          <ChartBarIcon className="text-lead max-sm:hidden" aria-hidden="true" />
          {actions.history}
        </Button>
        <Button variant="ghost" aria-label={actions.settings} title={actions.settings} size="icon" onClick={() => onOpen('settings')}>
          <GearSixIcon />
        </Button>
        <Button variant="ghost" lang={COPY[otherLang].htmlLang} onClick={() => onLang(otherLang)}>
          <TranslateIcon className="text-lead max-sm:hidden" aria-hidden="true" />
          {otherLanguage}
        </Button>
      </nav>

      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 max-sm:cramped:gap-5 px-5 pb-28 sm:px-8 lg:pb-24 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,24rem)] lg:gap-16 short:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] short:gap-6 short:pb-4">
        <div className="flex flex-col items-center gap-6 lg:items-start short:items-start short:gap-3 short:self-start">
          <CardFan />
          <div>
            <h1 className="flex flex-wrap items-center justify-center gap-x-5 lg:justify-start">
              <span lang="zh-Hans" className="font-brush text-display leading-none font-normal text-text">
                {BRUSH_NAME}
              </span>
              <span className="rotate-6 max-sm:cramped:hidden short:hidden">
                <StampMark size={72} />
              </span>
            </h1>
            {home.name !== BRUSH_NAME && <p className="mt-4 text-center font-display text-heading font-bold text-balance lg:text-left short:text-left short:text-lead">{home.name}</p>}
            <p className="mt-2 max-w-md text-center text-lead text-text-muted lg:text-left short:text-left short:text-body">{home.pitch}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-panel bg-surface/85 p-5 shadow-panel sm:p-6 short:p-3">
          {canResume && (
            <Button size="lg" variant="primary" onClick={onResume}>
              {home.resume}
            </Button>
          )}
          <Button size="lg" variant={canResume ? 'secondary' : 'primary'} onClick={onDeal}>
            {canResume ? home.newHand : home.deal}
          </Button>
          {isNew && (
            <Button size="lg" onClick={onGuided}>
              <GraduationCapIcon className="text-lead" aria-hidden="true" />
              {home.guided}
            </Button>
          )}
          {onFriends && (
            <Button size="lg" onClick={onFriends}>
              <UsersThreeIcon className="text-lead" aria-hidden="true" />
              {home.friends}
            </Button>
          )}
          <ActivityCard icon={CalendarBlankIcon} title={home.daily} note={dailyNote({ daily, dailyUnderway }, copy)} onOpen={onDaily} />
          <ActivityCard icon={PuzzlePieceIcon} title={home.endgames} note={home.endgamesNote} onOpen={onEndgames} />
          <div className="mt-3 short:mt-0">
            <Choice
              label={home.level}
              value={difficulty}
              options={(['easy', 'normal', 'hard'] as const).map((value) => ({ value, label: levels[value] }))}
              onChange={onDifficulty}
            />
            <p className="mt-2 text-small text-text-muted short:hidden">{levelNotes[difficulty]}</p>
          </div>
        </div>
      </div>
    </main>
  )
}
