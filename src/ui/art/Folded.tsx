import type { ReactNode } from 'react'

/** Repeats half a drawing across its middle, the way a real papercut is folded before it's snipped. */
export function Folded({ width = 100, children }: { width?: number; children: ReactNode }) {
  return (
    <>
      {children}
      <g transform={`matrix(-1 0 0 1 ${width} 0)`}>{children}</g>
    </>
  )
}
