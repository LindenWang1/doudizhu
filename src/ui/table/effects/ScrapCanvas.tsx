import { useEffect, useRef } from 'react'
import { advance, scrapsFor, type Scrap, type Show } from './scraps'

const FADE = 0.45

function draw(brush: CanvasRenderingContext2D, piece: Scrap) {
  if (piece.wait > 0) return
  brush.globalAlpha = Math.min(1, Math.max(0, (piece.life - piece.age) / (piece.life * FADE)))
  if (piece.spark) {
    brush.strokeStyle = piece.color
    brush.lineWidth = piece.size
    brush.beginPath()
    brush.moveTo(piece.x, piece.y)
    brush.lineTo(piece.x - piece.speedX * 0.045, piece.y - piece.speedY * 0.045)
    brush.stroke()
    return
  }
  brush.save()
  brush.translate(piece.x, piece.y)
  brush.rotate(piece.angle)
  brush.scale(1, Math.cos(piece.age * piece.spin))
  brush.fillStyle = piece.color
  brush.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size / 1.5)
  brush.restore()
}

/** Paper scraps and sparks over the table. It draws only while something is still in the air. */
export function ScrapCanvas({ show, className = '' }: { show: Show; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current!
    const brush = element.getContext('2d')
    if (!brush) return
    const { width, height } = element.getBoundingClientRect()
    const sharpness = Math.min(devicePixelRatio, 2)
    element.width = width * sharpness
    element.height = height * sharpness
    brush.scale(sharpness, sharpness)
    brush.lineCap = 'round'
    let pieces = scrapsFor(show, { width, height })
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const seconds = Math.min((now - last) / 1000, 0.05)
      last = now
      pieces = pieces.filter((piece) => advance(piece, seconds))
      brush.clearRect(0, 0, width, height)
      for (const piece of pieces) draw(brush, piece)
      if (pieces.length > 0) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [show])

  return <canvas ref={canvas} aria-hidden="true" className={`pointer-events-none absolute inset-0 size-full ${className}`} />
}
