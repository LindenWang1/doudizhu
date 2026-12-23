import type { Seat } from '../../engine'
import type { Settings } from '../../game/settings'
import type { Copy } from '../../i18n'

/** Turns go to your right. */
export const RIGHT: Seat = 1
export const LEFT: Seat = 2

export const nameOf = (seat: Seat, settings: Settings, copy: Copy) => settings.names[seat].trim() || copy.names[seat]
