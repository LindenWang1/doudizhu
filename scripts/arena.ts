/**
 * Measure one computer level against another: node scripts/arena.ts hard normal 300 [firstSeed] [least]
 * Every deal is played three times so the first level sits in each seat once against two of the second,
 * and the average points per deal are free of card luck. Zero means they are equally strong.
 * With `least`, it fails when the first level scores below that many points a deal.
 */
import { createGame } from '../src/engine/game.ts'
import type { Difficulty, GameState, Seat } from '../src/engine/types.ts'
import { playComputerTurn } from '../src/ai/players.ts'

const [hero = 'hard', field = 'normal', dealsText = '200', firstSeedText = '1', least = '-Infinity'] = process.argv.slice(2)
const deals = Number(dealsText)
const firstSeed = Number(firstSeedText)

const tally = { games: 0, wins: 0, landlordGames: 0, landlordWins: 0, farmerWins: 0, slowest: 0, heroMs: 0, heroTurns: 0 }

function playHand(seed: number, heroSeat: Seat): GameState {
  let state = createGame(seed)
  while (state.phase !== 'over') {
    const heroTurn = state.turn === heroSeat
    const started = performance.now()
    state = playComputerTurn(state, (heroTurn ? hero : field) as Difficulty)
    if (heroTurn) recordTime(performance.now() - started)
  }
  return state
}

function recordTime(ms: number) {
  tally.slowest = Math.max(tally.slowest, ms)
  tally.heroMs += ms
  tally.heroTurns++
}

function record(state: GameState, seat: Seat) {
  const won = state.scores[seat] > 0 ? 1 : 0
  tally.games++
  tally.wins += won
  if (state.bid.landlord === seat) {
    tally.landlordGames++
    tally.landlordWins += won
  } else tally.farmerWins += won
}

const perDeal: number[] = []
for (let deal = 0; deal < deals; deal++) {
  let points = 0
  for (const seat of [0, 1, 2] as Seat[]) {
    const state = playHand(firstSeed + deal * 1000, seat)
    record(state, seat)
    points += Math.sign(state.scores[seat]) * (state.bid.landlord === seat ? 2 : 1)
  }
  perDeal.push(points / 3)
}

const mean = perDeal.reduce((sum, points) => sum + points, 0) / deals
const variance = perDeal.reduce((sum, points) => sum + (points - mean) ** 2, 0) / (deals - 1)
const margin = 1.96 * Math.sqrt(variance / deals)
const percent = (part: number, whole: number) => `${((100 * part) / Math.max(1, whole)).toFixed(1)}%`
console.log(
  `${hero} vs two ${field}: ${mean.toFixed(3)} ± ${margin.toFixed(3)} points a deal (undoubled), wins ${percent(tally.wins, tally.games)}, ` +
    `landlord ${percent(tally.landlordGames, tally.games)} of hands winning ${percent(tally.landlordWins, tally.landlordGames)}, ` +
    `farmer winning ${percent(tally.farmerWins, tally.games - tally.landlordGames)}, ` +
    `${(tally.heroMs / tally.heroTurns).toFixed(1)} ms a turn, slowest ${tally.slowest.toFixed(0)} ms`,
)
if (mean < Number(least)) {
  console.error(`Expected at least ${least} points a deal.`)
  process.exitCode = 1
}
