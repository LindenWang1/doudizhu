import { answerRequest, type ThinkReply, type ThinkRequest } from './answers'

self.onmessage = ({ data }: MessageEvent<ThinkRequest>) => {
  const reply: ThinkReply = { id: data.id, answer: answerRequest(data) }
  self.postMessage(reply)
}
