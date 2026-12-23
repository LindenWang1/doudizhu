import { applyBid, applyDouble, applyPlay, createGame, isFarmer } from './game'
import { legalMoves } from './moves'
import type {
  BidAction,
  Combo,
  Difficulty,
  DoubleAction,
  GameState,
  PlayAction,
  Seat,
} from './types'

function handStrength(hand: { rank: number }[]): number {
  let score = 0
  const counts = new Map<number, number>()
  for (const c of hand) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1)
  for (const [r, n] of counts) {
    if (n === 4) score += 8
    else if (n === 3) score += 3 + r / 20
    else if (n === 2) score += 1 + r / 30
    else score += r / 40
  }
  if (counts.has(16) && counts.has(17)) score += 12
  else {
    if (counts.has(16)) score += 4
    if (counts.has(17)) score += 5
  }
  if (counts.get(15)) score += (counts.get(15) ?? 0) * 2
  return score
}

export function chooseBid(state: GameState, seat: Seat, difficulty: Difficulty): BidAction {
  const strength = handStrength(state.hands[seat])
  const thresholds =
    difficulty === 'easy'
      ? { call: 18, grab: 24 }
      : difficulty === 'hard'
        ? { call: 12, grab: 16 }
        : { call: 14, grab: 19 }

  if (state.phase === 'call') {
    return strength >= thresholds.call ? { type: 'call' } : { type: 'pass_call' }
  }
  if (state.phase === 'grab') {
    if (state.bid.passedCall.includes(seat)) return { type: 'pass_grab' }
    // Less eager to grab when multiplier already high
    const need = thresholds.grab + Math.log2(state.multiplier) * 2
    return strength >= need ? { type: 'grab' } : { type: 'pass_grab' }
  }
  return { type: 'pass_call' }
}

function comboWaste(combo: Combo): number {
  // Prefer dumping more cards; penalize breaking high cards as kickers
  let score = combo.cards.length * 2
  if (combo.kind === 'bomb' || combo.kind === 'rocket') score -= 20
  const avg = combo.cards.reduce((s, c) => s + c.rank, 0) / combo.cards.length
  score -= avg * 0.15
  return score
}

function partnerSeat(state: GameState, seat: Seat): Seat | null {
  if (!isFarmer(state, seat)) return null
  const landlord = state.bid.landlord!
  return ([0, 1, 2] as Seat[]).find((s) => s !== seat && s !== landlord) ?? null
}

export function chooseDouble(
  state: GameState,
  seat: Seat,
  difficulty: Difficulty,
): DoubleAction {
  const strength = handStrength(state.hands[seat])
  const landlord = state.bid.landlord!
  const isLd = seat === landlord
  const need =
    difficulty === 'easy' ? 22 : difficulty === 'hard' ? (isLd ? 14 : 16) : isLd ? 16 : 18
  return strength >= need ? { type: 'double' } : { type: 'pass_double' }
}

export function choosePlay(
  state: GameState,
  seat: Seat,
  difficulty: Difficulty,
): PlayAction {
  const hand = state.hands[seat]
  const prev = state.trick.lastCombo
  const moves = legalMoves(hand, prev)

  if (!prev) {
    // Lead: prefer largest combinations that aren't bombs
    const leads = [...moves].sort((a, b) => comboWaste(b) - comboWaste(a))
    if (difficulty === 'easy') {
      const soft = leads.filter((m) => m.kind !== 'bomb' && m.kind !== 'rocket')
      return { type: 'play', combo: soft[0] ?? leads[0] }
    }
    // Hard: if a lead empties the hand, take it; else prefer dumps that leave ≤2
    if (difficulty === 'hard') {
      const finisher = leads.find((m) => m.cards.length === hand.length)
      if (finisher) return { type: 'play', combo: finisher }
      const near = leads.find(
        (m) =>
          hand.length - m.cards.length <= 2 &&
          m.kind !== 'bomb' &&
          m.kind !== 'rocket',
      )
      if (near) return { type: 'play', combo: near }
    }
    return { type: 'play', combo: leads[0] }
  }

  if (moves.length === 0) return { type: 'pass' }

  // Farmer coop: if partner played last, almost always pass (reviews: “队友硬顶/乱炸”)
  const partner = partnerSeat(state, seat)
  if (partner !== null && state.trick.lastPlayer === partner && difficulty !== 'easy') {
    const landlord = state.bid.landlord!
    const landlordLeft = state.hands[landlord].length
    const partnerLeft = state.hands[partner].length
    // Only overtake partner if landlord is near out or partner still has many cards and we can finish
    if (landlordLeft > 2 && partnerLeft <= 2) return { type: 'pass' }
    if (landlordLeft > 2 && Math.random() < (difficulty === 'hard' ? 0.92 : 0.75)) {
      return { type: 'pass' }
    }
  }

  // Prefer smallest beat; keep bombs unless opponent nearly out
  const landlord = state.bid.landlord!
  const threat = Math.min(
    ...([0, 1, 2] as Seat[])
      .filter((s) => s !== seat)
      .filter((s) => {
        if (isFarmer(state, seat)) return s === landlord
        return true
      })
      .map((s) => state.hands[s].length),
  )
  const farmerTeammate =
    partner !== null && difficulty === 'hard' && state.trick.lastPlayer === landlord

  const sorted = [...moves].sort((a, b) => {
    const bombA = a.kind === 'bomb' || a.kind === 'rocket' ? 1 : 0
    const bombB = b.kind === 'bomb' || b.kind === 'rocket' ? 1 : 0
    // Keep bombs unless opponent (or landlord threat) is nearly out
    if (threat > 2 && bombA !== bombB) return bombA - bombB
    if (threat <= 2 && bombA !== bombB) return bombB - bombA
    if (a.weight !== b.weight) return a.weight - b.weight
    return a.cards.length - b.cards.length
  })

  // Prefer winning now if a move empties the hand
  const winning = sorted.find((m) => m.cards.length === hand.length)
  if (winning) return { type: 'play', combo: winning }

  // Hard: bomb timing — if landlord ≤2 and we have bomb/rocket, fire now
  if (difficulty === 'hard' && threat <= 2) {
    const nuke = sorted.find((m) => m.kind === 'bomb' || m.kind === 'rocket')
    if (nuke) return { type: 'play', combo: nuke }
  }

  // Hard farmer: when covering landlord's lead, prefer cheapest non-bomb beat
  if (farmerTeammate) {
    const soft = sorted.find((m) => m.kind !== 'bomb' && m.kind !== 'rocket')
    if (soft) return { type: 'play', combo: soft }
  }

  // Hard endgame: with ≤6 cards, greedily dump most cards / chase empty
  if (difficulty === 'hard' && hand.length <= 6) {
    const byDump = [...sorted].sort(
      (a, b) =>
        b.cards.length - a.cards.length ||
        a.weight - b.weight ||
        (a.kind === 'bomb' || a.kind === 'rocket' ? 1 : 0) -
          (b.kind === 'bomb' || b.kind === 'rocket' ? 1 : 0),
    )
    const nonBomb = byDump.find((m) => m.kind !== 'bomb' && m.kind !== 'rocket')
    if (nonBomb && nonBomb.cards.length >= Math.min(2, hand.length - 1)) {
      return { type: 'play', combo: nonBomb }
    }
    if (threat <= 2) return { type: 'play', combo: byDump[0] }
  }

  // Hard lead-follow: if we can leave ≤2 after a beat, take it
  if (difficulty === 'hard') {
    const nearEmpty = sorted.find(
      (m) =>
        hand.length - m.cards.length <= 2 &&
        m.kind !== 'bomb' &&
        m.kind !== 'rocket',
    )
    if (nearEmpty && threat > 2) return { type: 'play', combo: nearEmpty }
  }

  // Hard: never bomb when partner just played and landlord still has >3
  if (
    difficulty === 'hard' &&
    partner !== null &&
    state.trick.lastPlayer === partner &&
    state.hands[landlord].length > 3
  ) {
    const soft = sorted.find((m) => m.kind !== 'bomb' && m.kind !== 'rocket')
    if (!soft) return { type: 'pass' }
  }

  if (difficulty === 'easy' && Math.random() < 0.25) {
    return Math.random() < 0.5 ? { type: 'pass' } : { type: 'play', combo: sorted[sorted.length - 1] }
  }

  // Hard: sometimes pass rather than waste a high single when many options
  if (
    difficulty === 'hard' &&
    sorted[0].kind === 'single' &&
    sorted[0].weight >= 15 &&
    threat > 5 &&
    Math.random() < 0.35
  ) {
    return { type: 'pass' }
  }

  return { type: 'play', combo: sorted[0] }
}

/** Advance AI seats until human turn or game over. Human is seat 0. */
export function runAiUntilHuman(
  state: GameState,
  difficulty: Difficulty,
  human: Seat = 0,
): GameState {
  let s = state
  let guard = 0
  while (s.phase !== 'over' && s.turn !== human && guard++ < 200) {
    if (s.phase === 'call' || s.phase === 'grab') {
      const action = chooseBid(s, s.turn, difficulty)
      s = applyBid(s, s.turn, action)
    } else if (s.phase === 'double') {
      const action = chooseDouble(s, s.turn, difficulty)
      s = applyDouble(s, s.turn, action)
    } else if (s.phase === 'play') {
      const action = choosePlay(s, s.turn, difficulty)
      s = applyPlay(s, s.turn, action)
    } else break
  }
  return s
}

export function hint(state: GameState, seat: Seat, index = 0): Combo | null {
  const moves = legalMoves(state.hands[seat], state.trick.lastCombo)
  if (moves.length === 0) return null
  const sorted = [...moves].sort((a, b) => a.weight - b.weight || a.cards.length - b.cards.length)
  return sorted[index % sorted.length]
}

/** Self-play sanity: three AIs finish a deal without illegal throws. */
export function selfPlayDeal(seed: number, difficulty: Difficulty = 'normal'): GameState {
  let state = createGame(seed)
  let tries = 0
  while (state.phase !== 'over' && tries++ < 5000) {
    if (state.phase === 'call' || state.phase === 'grab') {
      let action = chooseBid(state, state.turn, difficulty)
      if (state.phase === 'call' && action.type === 'pass_call') {
        const strength = handStrength(state.hands[state.turn])
        if (strength >= 10 || state.bid.passedCall.length >= 2) action = { type: 'call' }
      }
      state = applyBid(state, state.turn, action)
      continue
    }
    if (state.phase === 'double') {
      state = applyDouble(state, state.turn, chooseDouble(state, state.turn, difficulty))
      continue
    }
    if (state.phase === 'play') {
      const action = choosePlay(state, state.turn, difficulty)
      state = applyPlay(state, state.turn, action)
    }
  }
  return state
}
