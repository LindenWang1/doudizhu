import { SEATS, type Seat } from '../../engine'
import type { Copy } from '../../i18n'
import type { RoomView } from '../../online/protocol'

/** Computers only need numbers when there are two of them. */
function computerName({ seats }: RoomView, seat: Seat, { online }: Copy): string {
  const computers = SEATS.filter((other) => seats[other].kind === 'computer')
  return computers.length > 1 ? online.numberedComputer(computers.indexOf(seat) + 1) : online.computer
}

export function nameInRoom(view: RoomView, seat: Seat, copy: Copy): string {
  const occupant = view.seats[seat]
  if (occupant.kind === 'person') return occupant.name
  return occupant.kind === 'computer' ? computerName(view, seat, copy) : copy.online.emptySeat
}

const isHost = ({ seats }: RoomView, seat: Seat) => {
  const occupant = seats[seat]
  return occupant.kind === 'person' && occupant.host
}

export const hostSeat = (view: RoomView) => SEATS.find((seat) => isHost(view, seat)) ?? null
