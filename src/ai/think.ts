import type { Difficulty, SeatIntent, SeatView } from '../engine'
import { chooseIntent } from './players'
import type { ThinkReply, ThinkRequest } from './worker'

let worker: Worker | null = null
let workerBroken = false
let nextId = 0

function openWorker(): Worker {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  return worker
}

/** Think off the main thread so the table never stutters. Falls back to thinking here if workers are blocked. */
export function think(view: SeatView, difficulty: Difficulty): Promise<SeatIntent> {
  if (workerBroken) return Promise.resolve(chooseIntent(view, difficulty))
  return new Promise((resolve) => {
    const request: ThinkRequest = { id: nextId++, view, difficulty }
    const thinking = openWorker()
    const thinkHere = () => {
      workerBroken = true
      resolve(chooseIntent(view, difficulty))
    }
    thinking.addEventListener('error', thinkHere, { once: true })
    thinking.addEventListener('message', function onReply({ data }: MessageEvent<ThinkReply>) {
      if (data.id !== request.id) return
      thinking.removeEventListener('message', onReply)
      thinking.removeEventListener('error', thinkHere)
      resolve(data.intent)
    })
    thinking.postMessage(request)
  })
}
