import { LayoutGroup } from 'motion/react'
import { useMemo, useState } from 'react'
import { hintsFor, type Hints } from '../../ai/hints'
import { comboThatBeats, viewFrom, type GameState, type Seat, type SeatIntent } from '../../engine'
import { problemWith, promptFor, tipFor } from '../../game/prompts'
import type { Settings } from '../../game/settings'
import { canTakeBack, HUMAN, type Table, type TableAction } from '../../game/table'
import { useHand } from '../../hooks/useHand'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useCopy, type Copy } from '../../i18n'
import { CardRow } from '../cards/PlayingCard'
import { answersFor, Controls, HandTools } from './Controls'
import { Hand } from './Hand'
import { ResultPanel } from './ResultPanel'
import { EMOTE_ICONS, EmoteBubble, Moment, Opponent, Points, RoleTag, SeatPlay, type Emote, type EmoteId } from './Seats'
import { LEFT, nameOf, RIGHT } from './seatNames'
import { Tip, useTips } from './Tip'
import { TopBar } from './TopBar'
import { useEmotes } from './useEmotes'

interface TableScreenProps {
  table: Table
  dispatch: (action: TableAction) => void
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onNextHand: () => void
  onLeave: () => void
  onOpen: (panel: 'rules' | 'settings') => void
}

const NO_HINTS: Hints = { plays: [], passLooksBetter: false }

const isYourPlay = (game: GameState) => game.phase === 'play' && game.turn === HUMAN

/** Your turn: what you can do with it, and the hint you are up to. */
function useYourTurn({ table, dispatch, settings }: Pick<TableScreenProps, 'table' | 'dispatch' | 'settings'>) {
  const { game } = table
  const hand = useHand(game.hands[HUMAN], settings.sortMode)
  const [hintIndex, setHintIndex] = useState(0)
  const hints = useMemo(() => (isYourPlay(game) ? hintsFor(viewFrom(game, HUMAN)) : NO_HINTS), [game])
  const combo = isYourPlay(game) && hand.pickedCards.length > 0 ? comboThatBeats(hand.pickedCards, game.trick.lastCombo) : null
  const canPass = isYourPlay(game) && game.trick.lastCombo !== null

  function send(intent: SeatIntent) {
    hand.clear()
    setHintIndex(0)
    dispatch({ type: 'act', seat: HUMAN, intent, at: Date.now() })
  }

  return {
    hand,
    hints,
    canPass,
    canPlay: combo !== null,
    send,
    play: () => combo && send({ kind: 'play', action: { type: 'play', combo } }),
    pass: () => canPass && send({ kind: 'play', action: { type: 'pass' } }),
    hint() {
      if (hints.plays.length === 0) return
      hand.pick(hints.plays[hintIndex % hints.plays.length].cards.map((card) => card.id))
      setHintIndex(hintIndex + 1)
    },
  }
}

type YourTurn = ReturnType<typeof useYourTurn>

const emoteShortcuts = (react: (id: EmoteId) => void) =>
  Object.fromEntries((Object.keys(EMOTE_ICONS) as EmoteId[]).map((id, index) => [String(index + 1), () => react(id)]))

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

/** The two others at the table, with everyone's last play laid out between you. */
function Stage({ game, emote, name, score }: SeatText & { game: GameState; emote: Emote | null }) {
  const seat = (id: typeof LEFT | typeof RIGHT) => (
    <>
      <Opponent game={game} seat={id} name={name(id)} score={score(id)} emote={emote} />
      <SeatPlay game={game} seat={id} />
    </>
  )
  return (
    <div className="relative grid min-h-0 grid-cols-[repeat(2,minmax(0,1fr))] grid-rows-[1fr_auto] gap-x-4 px-3 pt-3 sm:px-6 lg:px-10 short:pt-1">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6 short:flex-row short:items-start">
        {seat(LEFT)}
      </div>
      <div className="flex min-w-0 flex-col items-end gap-3 sm:flex-row-reverse sm:items-center sm:gap-6 short:flex-row-reverse short:items-start">
        {seat(RIGHT)}
      </div>
      <SeatPlay game={game} seat={HUMAN} className="col-span-2 justify-center" />
    </div>
  )
}

function Prompt({ game, turn, name }: { game: GameState; turn: YourTurn; name: SeatText['name'] }) {
  const copy = useCopy()
  const problem = problemWith(game, turn.hand.pickedCards, copy)
  return (
    <p className={`min-h-6 px-4 text-center text-small ${problem ? 'font-medium text-accent-text' : 'text-text-muted'}`}>
      {problem ?? promptFor(game, turn.hints, name, copy)}
    </p>
  )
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

export function TableScreen({ table, dispatch, settings, onSettings, onNextHand, onLeave, onOpen }: TableScreenProps) {
  const copy = useCopy()
  const { game, event } = table
  const turn = useYourTurn({ table, dispatch, settings })
  const { hand } = turn
  const { emote, react } = useEmotes(table)
  const { tip, dismiss } = useTips(tipFor(game), settings.tips)

  const seatText: SeatText = {
    name: (seat) => nameOf(seat, settings, copy),
    score: (seat) => copy.signed(table.scores[seat]),
  }
  const takeBackAllowed = settings.takeBacks && canTakeBack(table)

  const toggleSort = () => {
    hand.resort()
    onSettings({ sortMode: settings.sortMode === 'rank' ? 'suit' : 'rank' })
  }
  const takeBack = () => {
    if (!takeBackAllowed) return
    hand.clear()
    dispatch({ type: 'take_back' })
  }

  useShortcuts(settings.shortcuts, {
    h: turn.hint,
    enter: () => answer(turn, game, true),
    n: () => answer(turn, game, false),
    escape: hand.clear,
    s: toggleSort,
    g: () => hand.canGroup && hand.group(),
    u: takeBack,
    ...emoteShortcuts(react),
  })

  return (
    <main
      data-cloth={settings.cloth}
      className="cloth relative grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <h1 className="sr-only">{copy.title}</h1>
      <p role="status" className="sr-only">
        {event && copy.said(seatText.name(event.seat), event.action)}
      </p>
      <div className="cloth-print pointer-events-none absolute inset-0" aria-hidden="true" />

      <div>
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
        <Stage game={game} emote={emote} {...seatText} />
        <div inert={game.phase === 'over'} className="relative z-10 pb-2 sm:pb-4 short:pb-1">
          {tip && (
            <div className="px-3 pb-2 short:pb-1">
              <Tip key={tip} id={tip} onDismiss={dismiss} />
            </div>
          )}
          <Prompt game={game} turn={turn} name={seatText.name} />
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
              canTakeBack={takeBackAllowed}
              onSort={toggleSort}
              onTakeBack={takeBack}
              onEmote={react}
            />
          </div>
          <div className="relative">
            <EmoteBubble emote={emote} seat={HUMAN} />
            <Hand hand={hand} yourTurn={game.turn === HUMAN} dragSelect={settings.dragSelect} />
          </div>
        </div>
      </LayoutGroup>

      <Moment event={event} />
      {game.phase === 'over' && (
        <ResultPanel
          game={game}
          nameOf={seatText.name}
          shareText={table.dailyKey && shareLine(table, copy)}
          onNext={onNextHand}
          onSame={() => dispatch(sameCards(table))}
        />
      )}
    </main>
  )
}

function sameCards({ game, dailyKey, difficulty }: Table): TableAction {
  if (dailyKey) return { type: 'deal_daily', dateKey: dailyKey }
  return { type: 'deal', seed: game.dealSeed, difficulty, rules: game.rules }
}

function shareLine({ game, dailyKey }: Table, copy: Copy): string {
  const role = game.bid.landlord === HUMAN ? copy.table.landlord : copy.table.farmer
  return copy.share(dailyKey!, role, copy.signed(game.scores[HUMAN]))
}
