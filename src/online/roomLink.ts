import { readSaved, save } from '../game/storage.ts'
import { isRoomCode } from './protocol.ts'

const KEY = 'ddz-player-key'
const LAST_ROOM = 'ddz-room'
const IN_LINK = /^#room=([a-z0-9]+)$/i

/** A private random key that proves to the server that this browser owns its seat. */
export function playerKey(): string {
  const saved = readSaved<string>(KEY)
  if (saved) return saved
  const key = crypto.randomUUID().replaceAll('-', '')
  save(KEY, key)
  return key
}

/** The code in what someone typed or pasted: the code itself or a whole invite link. */
export function codeFrom(text: string): string | null {
  const code = (/#room=([a-z0-9]+)/i.exec(text)?.[1] ?? text).replace(/[\s-]/g, '').toUpperCase()
  return isRoomCode(code) ? code : null
}

export const codeInAddress = () => codeFrom(IN_LINK.exec(location.hash)?.[1] ?? '')

export const inviteLink = (code: string) => `${location.origin}${location.pathname}#room=${code}`

export function rememberRoom(code: string) {
  save(LAST_ROOM, code)
  history.replaceState(null, '', `#room=${code}`)
}

export const clearAddress = () => history.replaceState(null, '', location.pathname + location.search)

export function forgetRoom() {
  save(LAST_ROOM, null)
  clearAddress()
}

export const wasInRoom = (code: string) => readSaved<string>(LAST_ROOM) === code
