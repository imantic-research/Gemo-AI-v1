"use client"

import { Loader } from './loader.js'

export type LivePhase = 'thinking' | 'responding'

/**
 * One loader shared by the chat live row and the activity-timeline header.
 * Thinking is red + swirl; responding is orange + sphere. Both use the crisp
 * dither shader, sized and scaled so the shape never clips on small screens.
 */
export const LIVE_LOADER_CONFIG = {
  thinking: { color: '#e11d48', shape: 'swirl', speed: 1.18 },
  responding: { color: '#ea580c', shape: 'sphere', speed: 1.04 },
} as const

export function LivePhaseLoader({
  phase,
  size = 22,
  className,
}: {
  phase: LivePhase
  /** Rendered width and height in CSS pixels. */
  size?: number
  className?: string
}) {
  const config = LIVE_LOADER_CONFIG[phase]
  return (
    <Loader
      shape={config.shape}
      variant="dither"
      width={size}
      height={size}
      speed={config.speed}
      color={config.color}
      scale={0.82}
      pxSize={1}
      className={className}
      aria-hidden
    />
  )
}

export default LivePhaseLoader
