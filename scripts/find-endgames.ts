/**
 * Looks for endgame puzzles: npm run endgames -- <landlord cards> <farmer cards> <right answers in a row> <seconds>
 * A deal is kept when the landlord can always win, only one opening play does it, and it isn't the obvious one.
 */
import { afterMove, createSolver, openMoves, type OpenMove, type OpenPosition } from '../src/ai/endgame.ts'
import { countsOf } from '../src/ai/handValue.ts'
import { createDeck, mulberry32, shuffle } from '../src/engine/deck.ts'

const [mine = 7, theirs = 6, deep = 3, seconds = 50, seed = 1] = process.argv.slice(2).map(Number)
const LETTERS: Record<number, string> = { 10: 'T', 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: 'x', 17: 'X' }
const written = (ranks: number[]) => ranks.sort((a, b) => a - b).map((rank) => LETTERS[rank] ?? rank).join('')

/** Few enough different ranks that hands hold pairs, threes and bombs instead of loose cards. */
function ranksInPlay(random: () => number): Set<number> {
  const ranks = shuffle(Array.from({ length: 13 }, (_, index) => index + 3), random).slice(0, 7)
  return new Set([...ranks, ...(random() < 0.5 ? [16, 17] : [])])
}

/** How many turns the landlord has exactly one right answer while the farmers defend their best. */
function singleAnswers(start: OpenPosition, solver: ReturnType<typeof createSolver>): number {
  let position = start
  let count = 0
  for (let turn = 0; turn < 40; turn++) {
    const move: OpenMove | null = position.turn === 0 ? solver.winningMoves(position)[0] : solver.bestDefence(position)
    if (position.turn === 0 && openMoves(position).length > 1 && solver.winningMoves(position).length === 1) count++
    if (move && move.ranks.length === position.hands[position.turn].reduce((sum, held) => sum + held, 0)) return count
    position = afterMove(position, move)
  }
  return count
}

function judge(position: OpenPosition): number {
  const solver = createSolver(60000)
  if (!solver.landlordWins(position)) return 0
  const answers = solver.winningMoves(position)
  const longest = openMoves(position)[0]!
  if (answers.length !== 1 || answers[0]!.ranks.length === longest.ranks.length) return 0
  return singleAnswers(position, solver)
}

const random = mulberry32(seed)
const end = Date.now() + seconds * 1000
while (Date.now() < end) {
  const ranks = ranksInPlay(random)
  const deck = shuffle(createDeck().filter((card) => ranks.has(card.rank)), random)
  const hands = [deck.slice(0, mine), deck.slice(mine, mine + theirs), deck.slice(mine + theirs, mine + 2 * theirs)]
  const position: OpenPosition = { hands: hands.map(countsOf) as OpenPosition['hands'], turn: 0, toBeat: null, leader: 0 }
  try {
    const count = judge(position)
    if (count >= deep) console.log(count, hands.map((hand) => written(hand.map((card) => card.rank))).join(' '))
  } catch {
    // Too tangled to settle quickly, so it would be slow in the browser too.
  }
}
