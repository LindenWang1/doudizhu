/** User-facing AI think/play pacing for local seats. */
export type AiPace = 'slow' | 'normal' | 'fast'

export function aiDelayMs(
  pace: AiPace,
  phase: 'bid' | 'play',
  /** Extra RTT padding for mixed human/AI/remote tables. */
  networkLatencyMs = 0,
): number {
  const table: Record<AiPace, { bid: number; play: number }> = {
    slow: { bid: 900, play: 1200 },
    normal: { bid: 380, play: 520 },
    fast: { bid: 140, play: 200 },
  }
  // Keep AI from feeling instant vs remote humans; clamp padding
  const pad = Math.min(800, Math.max(0, networkLatencyMs))
  return table[pace][phase] + pad
}
