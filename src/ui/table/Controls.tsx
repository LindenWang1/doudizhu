import {
  ArrowCounterClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
  LinkBreakIcon,
  LinkIcon,
  SmileyIcon,
  SortAscendingIcon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import type { GameState, SeatIntent, SortMode } from '../../engine'
import { EMOTE_IDS, type EmoteId } from '../../game/emotes'
import type { HandState } from '../../hooks/useHand'
import { useCopy } from '../../i18n'
import { Button, IconButton } from '../kit/Button'
import { EMOTE_ICONS } from './Seats'

type Send = (intent: SeatIntent) => void

const CHOICES = {
  call: [
    { kind: 'bid', action: { type: 'pass_call' } },
    { kind: 'bid', action: { type: 'call' } },
  ],
  grab: [
    { kind: 'bid', action: { type: 'pass_grab' } },
    { kind: 'bid', action: { type: 'grab' } },
  ],
  double: [
    { kind: 'double', action: { type: 'pass_double' } },
    { kind: 'double', action: { type: 'double' } },
  ],
} as const satisfies Record<string, [SeatIntent, SeatIntent]>

/** The two answers to a bidding question: decline, then accept. */
export const answersFor = (phase: GameState['phase']) => (phase in CHOICES ? CHOICES[phase as keyof typeof CHOICES] : null)

function BidControls({ phase, send }: { phase: GameState['phase']; send: Send }) {
  const { actions } = useCopy()
  const [decline, accept] = answersFor(phase)!
  return (
    <>
      <Button size="lg" onClick={() => send(decline)}>
        {actions[decline.action.type]}
      </Button>
      <Button size="lg" variant="primary" onClick={() => send(accept)}>
        {actions[accept.action.type]}
      </Button>
    </>
  )
}

interface PlayControlsProps {
  canPass: boolean
  canPlay: boolean
  hasPicked: boolean
  onPass: () => void
  onHint: () => void
  onClear: () => void
  onPlay: () => void
}

function PlayControls({ canPass, canPlay, hasPicked, onPass, onHint, onClear, onPlay }: PlayControlsProps) {
  const { actions } = useCopy()
  return (
    <>
      <Button size="lg" disabled={!canPass} onClick={onPass}>
        {actions.pass}
      </Button>
      <Button size="lg" onClick={onHint}>
        {actions.hint}
      </Button>
      <Button size="lg" variant="primary" disabled={!canPlay} onClick={onPlay} className="min-w-24">
        {actions.play}
      </Button>
      <Button size="lg" variant="ghost" onClick={onClear} className={`max-sm:hidden ${hasPicked ? '' : 'invisible'}`}>
        {actions.clear}
      </Button>
    </>
  )
}

export function Controls({ game, yourTurn, send, ...play }: PlayControlsProps & { game: GameState; yourTurn: boolean; send: Send }) {
  return (
    <div className="flex min-h-12 items-center justify-center gap-2 max-sm:col-span-2 sm:gap-3 short:min-h-11">
      {yourTurn && (game.phase === 'play' ? <PlayControls {...play} /> : <BidControls phase={game.phase} send={send} />)}
    </div>
  )
}

function EmoteMenu({ onEmote }: { onEmote: (id: EmoteId) => void }) {
  const { actions, emotes } = useCopy()
  const [open, setOpen] = useState(false)
  return (
    <div
      className="relative"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <IconButton label={actions.react} aria-expanded={open} onClick={() => setOpen(!open)}>
        <SmileyIcon />
      </IconButton>
      {open && (
        <div className="absolute right-0 bottom-full z-40 mb-2 flex flex-col rounded-control bg-surface-raised p-1 shadow-panel">
          {EMOTE_IDS.map((id) => {
            const Glyph = EMOTE_ICONS[id]
            return (
              <Button
                key={id}
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  setOpen(false)
                  onEmote(id)
                }}
              >
                <Glyph weight="duotone" className="text-lead" aria-hidden="true" />
                {emotes[id]}
              </Button>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface HandToolsProps {
  hand: HandState
  sortMode: SortMode
  canTakeBack: boolean
  onSort: () => void
  onTakeBack: () => void
  onEmote: (id: EmoteId) => void
}

function GroupTools({ hand }: { hand: HandState }) {
  const { actions } = useCopy()
  return (
    <>
      {hand.canUngroup && (
        <>
          <IconButton label={actions.groupLeft} onClick={() => hand.moveGroup(-1)}>
            <CaretLeftIcon />
          </IconButton>
          <IconButton label={actions.groupRight} onClick={() => hand.moveGroup(1)}>
            <CaretRightIcon />
          </IconButton>
          <IconButton label={actions.ungroup} onClick={hand.ungroup}>
            <LinkBreakIcon />
          </IconButton>
        </>
      )}
      {hand.canGroup && (
        <IconButton label={actions.group} onClick={hand.group}>
          <LinkIcon />
        </IconButton>
      )}
    </>
  )
}

/** Quiet tools for arranging your hand. Grouping only shows up once cards are picked. */
export function HandTools({ hand, sortMode, canTakeBack, onSort, onTakeBack, onEmote }: HandToolsProps) {
  const { actions } = useCopy()
  return (
    <div className="flex items-center justify-end">
      <GroupTools hand={hand} />
      {canTakeBack && (
        <IconButton label={actions.takeBack} onClick={onTakeBack}>
          <ArrowCounterClockwiseIcon />
        </IconButton>
      )}
      <IconButton label={sortMode === 'rank' ? actions.sort : actions.sortRank} onClick={onSort}>
        <SortAscendingIcon />
      </IconButton>
      <EmoteMenu onEmote={onEmote} />
    </div>
  )
}
