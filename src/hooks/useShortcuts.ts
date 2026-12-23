import { useEffect, useEffectEvent } from 'react'

const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement

/** Enter already presses whatever button has focus. On a card it should play the picked cards instead. */
const buttonOwnsKey = (event: KeyboardEvent) =>
  event.key === 'Enter' && event.target instanceof HTMLElement && event.target.matches('button:not([data-card]), a')

function shouldIgnore(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return true
  return isTyping(event.target) || buttonOwnsKey(event) || document.querySelector('dialog[open]') !== null
}

/** Run a named action when its key is pressed. Keys are matched without regard to case. */
export function useShortcuts(enabled: boolean, shortcuts: Record<string, () => void>) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const run = shortcuts[event.key.toLowerCase()]
    if (!run || shouldIgnore(event)) return
    event.preventDefault()
    run()
  })
  useEffect(() => {
    if (!enabled) return
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
