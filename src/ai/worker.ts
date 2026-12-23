import type { Difficulty, SeatIntent, SeatView } from '../engine'
import { chooseIntent } from './players'

export interface ThinkRequest {
  id: number
  view: SeatView
  difficulty: Difficulty
}

export interface ThinkReply {
  id: number
  intent: SeatIntent
}

self.onmessage = ({ data }: MessageEvent<ThinkRequest>) => {
  const reply: ThinkReply = { id: data.id, intent: chooseIntent(data.view, data.difficulty) }
  self.postMessage(reply)
}
