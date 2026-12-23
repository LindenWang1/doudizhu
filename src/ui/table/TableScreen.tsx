import { LayoutGroup } from 'motion/react'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { hintsFor, type Hints } from '../../ai/hints'
import { comboThatBeats, viewFrom, type GameState, type Seat, type SeatIntent } from '../../engine'
import { adviceFor, type Advice } from '../../game/coach'
import { problemWith, promptFor, tipFor } from '../../game/prompts'
import type { Settings } from '../../game/settings'
import { EMOTE_IDS, type EmoteId } from '../../game/emotes'
import { HUMAN, type Table } from '../../game/table'
import { useHand } from '../../hooks/useHand'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useCopy, type Copy } from '../../i18n'
import { CardRow } from '../cards/PlayingCard'
import { answersFor, Controls, HandTools } from './Controls'
import { Hand } from './Hand'
import { EmoteBubble, Moment, Opponent, Points, RoleTag, Trick, type Emote } from './Seats'
import { LEFT, RIGHT } from './seatNames'
import { Tip, useTips } from './Tip'
import { TopBar } from './TopBar'

interface TableScreenProps {
  table: Table
  settings: Settings
  nameOf: (seat: Seat) => string
  /** Seats whose player has lost their connection. */
  isAway?: (seat: Seat) => boolean
  emote: Emote | null
  /** The time left for this turn, in an online room. */
  clock?: ReactNode
  /** The settling-up, once the hand is over. */
  children: ReactNode
  onSettings: (patch: Partial<Settings>) => void
  onAct: (intent: SeatIntent) => void
  /** Null when there is no turn to take back. */
  onTakeBack: (() => void) | null
  onEmote: (id: EmoteId) => void
  onLeave: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

const NO_HINTS: Hints = { plays: [], passLooksBetter: false }

const isYourPlay = (game: GameState) => game.phase === 'play' && game.turn === HUMAN

/** Your turn: what you can do with it, and the hint you are up to. */
function useYourTurn({ table, onAct, settings }: Pick<TableScreenProps, 'table' | 'onAct' | 'settings'>) {
  const { game } = table
  const hand = useHand(game.hands[HUMAN], settings.sortMode)
  const [hintIndex, setHintIndex] = useState(0)
  const hints = useMemo(() => (isYourPlay(game) ? hintsFor(viewFrom(game, HUMAN)) : NO_HINTS), [game])
  const combo = isYourPlay(game) && hand.pickedCards.length > 0 ? comboThatBeats(hand.pickedCards, game.trick.lastCombo) : null
  const canPass = isYourPlay(game) && game.trick.lastCombo !== null

  function send(intent: SeatIntent) {
    setHintIndex(0)
    onAct(intent)
  }

  return {
    hand,
    hints,
    canPass,
    canPlay: combo !== null,
    send,
    play: () => combo && send({ kind: 'play', action: { type: 'play', combo } }),
    pass() {
      if (!canPass) return
      hand.clear()
      send({ kind: 'play', action: { type: 'pass' } })
    },
    hint() {
      if (hints.plays.length === 0) return
      hand.pick(hints.plays[hintIndex % hints.plays.length].cards.map((card) => card.id))
      setHintIndex(hintIndex + 1)
    },
  }
}

type YourTurn = ReturnType<typeof useYourTurn>

/** Works out the next step of a guided hand and lifts the cards it suggests. */
function useCoach({ guided, game }: Table, pick: (ids: number[]) => void): Advice | null {
  const advice = useMemo(() => (guided ? adviceFor(game) : null), [guided, game])
  const lift = useEffectEvent(pick)
  useEffect(() => {
    if (advice) lift(advice.cardIds)
  }, [advice])
  return advice
}

const AUTO_PASS_DELAY = 900

function useAutoPass(ready: boolean, pass: () => void) {
  const passNow = useEffectEvent(pass)
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(passNow, AUTO_PASS_DELAY)
    return () => clearTimeout(timer)
  }, [ready])
}

const emoteShortcuts = (react: (id: EmoteId) => void) =>
  Object.fromEntries(EMOTE_IDS.map((id, index) => [String(index + 1), () => react(id)]))

/** Enter accepts and N declines, whether that means a bid or a play. */
function answer(turn: YourTurn, game: GameState, accept: boolean) {
  if (game.turn !== HUMAN) return
  const answers = answersFor(game.phase)
  if (answers) turn.send(answers[accept ? 1 : 0])
  else if (accept) turn.play()
  else turn.pass()
}

function OpenHand({ game, name }: { game: GameState; name: (seat: Seat) => string }) {
  const { table, card } = useCopy()
  const landlord = game.bid.landlord
  const open = game.rules.mingPai && landlord !== null && landlord !== HUMAN && game.phase === 'play'
  if (!open) return null
  const cards = game.hands[landlord]
  return (
    <div
      role="img"
      aria-label={`${table.openHand(name(landlord))}: ${cards.map(card).join(', ')}`}
      className={`flex px-4 pt-2 ${landlord === RIGHT ? 'justify-end' : ''}`}
    >
      <CardRow cards={cards} size="xs" />
    </div>
  )
}

interface SeatText {
  name: (seat: Seat) => string
  score: (seat: Seat) => string
}

/** The two others at the table, with everyone's last play in the middle. */
function Stage({ game, emote, isAway, name, score, notice }: SeatText & Pick<TableScreenProps, 'emote' | 'isAway'> & { game: GameState; notice: string | null }) {
  const opponent = (seat: typeof LEFT | typeof RIGHT, className?: string) => (
    <Opponent game={game} seat={seat} name={name(seat)} score={score(seat)} emote={emote} away={isAway?.(seat) ?? false} className={className} />
  )
  return (
    <div className="relative grid min-h-0 grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)] gap-x-6 px-6 pt-3 pb-2 lg:px-10 portrait-phone:grid-cols-[auto_auto] portrait-phone:grid-rows-[auto_minmax(0,1fr)] portrait-phone:justify-between portrait-phone:gap-y-2 portrait-phone:px-3 short:gap-x-4 short:px-3 short:pt-1">
      {opponent(LEFT)}
      <Trick
        game={game}
        notice={notice}
        className="portrait-phone:col-span-2 portrait-phone:row-start-2"
      />
      {opponent(RIGHT, 'portrait-phone:col-start-2 portrait-phone:row-start-1')}
    </div>
  )
}

function Prompt({ game, turn, name, clock }: { game: GameState; turn: YourTurn; name: SeatText['name']; clock: ReactNode }) {
  const copy = useCopy()
  const problem = problemWith(game, turn.hand.pickedCards, copy)
  return (
    <p className={`min-h-6 px-4 ${problem ? '' : 'max-sm:cramped:group-has-data-tip/table:sr-only'} text-center text-small ${problem ? 'font-medium text-accent-text' : 'text-text-muted'}`}>
      {problem ?? promptFor(game, turn.hints, name, copy)}
      {clock}
    </p>
  )
}

/** Teaches one thing at a time: the whole of a first hand, or a tip the first time it matters. */
function Lesson({ advice, game, tipsOn }: { advice: Advice | null; game: GameState; tipsOn: boolean }) {
  const { coach, tips } = useCopy()
  const { tip, dismiss } = useTips(tipFor(game), tipsOn)
  if (advice) return <Tip key={`${advice.line}-${game.playedPile.length}`} text={coach[advice.line]} />
  return tip && <Tip key={tip} text={tips[tip]} onDismiss={dismiss} />
}

/** Set after it appears, because screen readers only announce a change to something already on the page. */
function Announcer({ text }: { text: string }) {
  const region = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    region.current!.textContent = text
  }, [text])
  return <p ref={region} role="status" className="sr-only" />
}

function describeEvent({ event }: Table, name: SeatText['name'], copy: Copy): string {
  if (!event) return ''
  const said = copy.said(name(event.seat), event.action)
  return event.redealt ? `${said}. ${copy.redealt}` : said
}

function You({ game, name, score }: SeatText & { game: GameState }) {
  return (
    <div className="flex items-baseline gap-2 max-sm:row-start-2">
      <span className="font-display text-body font-bold">{name(HUMAN)}</span>
      <RoleTag game={game} seat={HUMAN} />
      <Points score={score(HUMAN)} />
    </div>
  )
}

export function TableScreen(props: TableScreenProps) {
  const { table, settings, nameOf, isAway, emote, clock, children, onSettings, onAct, onTakeBack, onEmote, onLeave, onOpen } = props
  const copy = useCopy()
  const { game, event } = table
  const turn = useYourTurn({ table, onAct, settings })
  const { hand } = turn
  const advice = useCoach(table, hand.pick)
  useAutoPass(settings.autoPass && !table.guided && turn.canPass && turn.hints.plays.length === 0, turn.pass)

  const seatText: SeatText = {
    name: nameOf,
    score: (seat) => copy.signed(table.scores[seat]),
  }

  const toggleSort = () => {
    hand.resort()
    onSettings({ sortMode: settings.sortMode === 'rank' ? 'suit' : 'rank' })
  }
  const takeBack = () => {
    if (!onTakeBack) return
    hand.clear()
    onTakeBack()
  }

  useShortcuts(settings.shortcuts, {
    h: turn.hint,
    enter: () => answer(turn, game, true),
    n: () => answer(turn, game, false),
    escape: hand.clear,
    s: toggleSort,
    g: () => hand.canGroup && hand.group(),
    u: takeBack,
    ...emoteShortcuts(onEmote),
  })

  return (
    <main
      data-cloth={settings.cloth}
      className="group/table cloth relative grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <h1 className="sr-only">{copy.title}</h1>
      <Announcer text={describeEvent(table, seatText.name, copy)} />
      <div className="cloth-print pointer-events-none absolute inset-0" aria-hidden="true" />

      <div inert={game.phase === 'over'}>
        <TopBar
          game={game}
          showCounter={settings.showCounter}
          onLeave={onLeave}
          onRules={() => onOpen('rules')}
          onSettings={() => onOpen('settings')}
        />
        <OpenHand game={game} name={seatText.name} />
      </div>

      <LayoutGroup>
        <Stage game={game} emote={emote} isAway={isAway} notice={event?.redealt ? copy.redealt : null} {...seatText} />
        <div inert={game.phase === 'over'} className="relative z-10 pb-2 sm:pb-4 short:pb-1">
          <Lesson advice={advice} game={game} tipsOn={settings.tips && !table.guided} />
          <Prompt game={game} turn={turn} name={seatText.name} clock={clock} />
          <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-3 pt-2 sm:grid-cols-[1fr_auto_1fr] sm:px-6 short:pt-1">
            <You game={game} {...seatText} />
            <Controls
              game={game}
              yourTurn={game.turn === HUMAN && game.phase !== 'over'}
              send={turn.send}
              canPass={turn.canPass}
              canPlay={turn.canPlay}
              hasPicked={hand.pickedCards.length > 0}
              onPass={turn.pass}
              onHint={turn.hint}
              onClear={hand.clear}
              onPlay={turn.play}
            />
            <HandTools
              hand={hand}
              sortMode={settings.sortMode}
              canTakeBack={onTakeBack !== null}
              onSort={toggleSort}
              onTakeBack={takeBack}
              onEmote={onEmote}
            />
          </div>
          <div className="relative">
            <EmoteBubble emote={emote} seat={HUMAN} />
            <Hand hand={hand} yourTurn={game.turn === HUMAN} dragSelect={settings.dragSelect} />
          </div>
        </div>
      </LayoutGroup>

      <Moment event={event} />
      {game.phase === 'over' && children}
    </main>
  )
}
