import { useId } from "react"

type StampMarkProps = {
  characters?: string
  size?: number
  className?: string
}

/**
 * The landlord's deed stamp: brushed characters inside a wheat-gold square with a worn, pressed edge.
 * Decorative; it carries no information by itself.
 */
export function StampMark({ characters = "地主", size = 96, className = "text-accent" }: StampMarkProps) {
  const filterId = useId().replace(/:/g, "")
  const glyphs = [...characters]
  const vertical = glyphs.length === 2
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <filter id={`press-${filterId}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="11" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="3" result="warped" />
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="5" result="speckle" />
          <feColorMatrix in="speckle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -5 0 0 0 3.9" result="holes" />
          <feComposite in="warped" in2="holes" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#press-${filterId})`}>
        <rect x="4" y="4" width="92" height="92" rx="5" fill="currentColor" />
        <rect x="10" y="10" width="80" height="80" rx="2" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" />
        {glyphs.map((glyph, index) => (
          <text
            key={`${glyph}-${index}`}
            x="50"
            y={vertical ? 46 + index * 35 : 70}
            textAnchor="middle"
            fontSize={vertical ? 38 : 60}
            fill="var(--color-on-accent)"
            style={{ fontFamily: "var(--font-brush)" }}
          >
            {glyph}
          </text>
        ))}
      </g>
    </svg>
  )
}
