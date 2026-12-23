import { useEffect, useRef, useState } from 'react'
import type { Seat } from '../engine'
import type { EmoteId } from '../game/emotes'
import type { ClientMessage, FinalRefusal, RoomView } from './protocol'
import { connectToRoom, type Link } from './roomConnection'
import { playerKey } from './roomLink'

export interface LiveRoom {
  view: RoomView
  /** When the player to move runs out of time, on this device's own clock. */
  turnEndsAt: number | null
}

/** Every update repeats the latest event. Keeping the same object stops its sound from playing twice. */
function withSameEvent(previous: RoomView | undefined, next: RoomView): RoomView {
  const repeated = previous?.handId === next.handId && previous.event?.id === next.event?.id
  return repeated ? { ...next, event: previous.event } : next
}

/** Sits you in a room and keeps up with it. */
export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<LiveRoom | null>(null)
  const [link, setLink] = useState<Link>('connecting')
  const [refusal, setRefusal] = useState<FinalRefusal | null>(null)
  const [emote, setEmote] = useState<{ key: number; seat: Seat; id: EmoteId } | null>(null)
  const line = useRef<ReturnType<typeof connectToRoom> | null>(null)

  useEffect(() => {
    let emotes = 0
    const connection = connectToRoom(code, { name, key: playerKey() }, {
      onLink: setLink,
      onRefused: setRefusal,
      onMessage(message) {
        if (message.type === 'emote') {
          setEmote({ key: emotes++, seat: message.seat, id: message.id })
          return
        }
        const { view } = message
        const turnEndsAt = view.clockMs === null ? null : Date.now() + view.clockMs
        setRoom((previous) => ({ view: withSameEvent(previous?.view, view), turnEndsAt }))
      },
    })
    line.current = connection
    return connection.hangUp
  }, [code, name])

  const send = (message: ClientMessage) => line.current?.send(message)
  return { room, link, refusal, emote, send }
}

export type RoomLine = ReturnType<typeof useRoom>
