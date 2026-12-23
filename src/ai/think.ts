import type { Difficulty, GameState, SeatIntent, SeatView } from '../engine'
import { answerRequest, type EndgameAnswer, type ThinkReply, type ThinkRequest } from './answers'

let worker: Worker | null = null
let workerBroken = false
let nextId = 0

function openWorker(): Worker {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  return worker
}

/** Think off the main thread so the table never stutters. Falls back to thinking here if workers are blocked. */
function ask(request: ThinkRequest): Promise<ThinkReply['answer']> {
  if (workerBroken) return Promise.resolve(answerRequest(request))
  return new Promise((resolve) => {
    const thinking = openWorker()
    const thinkHere = () => {
      workerBroken = true
      resolve(answerRequest(request))
    }
    thinking.addEventListener('error', thinkHere, { once: true })
    thinking.addEventListener('message', function onReply({ data }: MessageEvent<ThinkReply>) {
      if (data.id !== request.id) return
      thinking.removeEventListener('message', onReply)
      thinking.removeEventListener('error', thinkHere)
      resolve(data.answer)
    })
    thinking.postMessage(request)
  })
}

export const think = (view: SeatView, difficulty: Difficulty) =>
  ask({ id: nextId++, kind: 'turn', view, difficulty }) as Promise<SeatIntent>

export const solveEndgame = (puzzle: string, game: GameState) =>
  ask({ id: nextId++, kind: 'endgame', puzzle, game }) as Promise<EndgameAnswer>
