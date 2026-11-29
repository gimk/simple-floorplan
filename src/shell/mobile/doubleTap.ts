// Pure double-tap detection for the phone viewer canvas. No React, no DOM: easy to test.

export type Tap = { t: number; x: number; y: number }

/** Two taps count as a double tap when they are this close in time (ms). */
export const DOUBLE_TAP_MS = 320
/** ... and this close in space (screen px). */
export const DOUBLE_TAP_DIST_PX = 32
/** A touch that moves more than this (screen px) is a drag, not a tap. */
export const TAP_MOVE_PX = 8
/** A touch that lasts longer than this (ms) is a press, not a tap. */
export const TAP_MAX_MS = 400

/** True when a touch from `down` to `up` is a tap (short, almost still). */
export function isTap(down: Tap, up: Tap): boolean {
  return up.t - down.t <= TAP_MAX_MS && Math.hypot(up.x - down.x, up.y - down.y) <= TAP_MOVE_PX
}

/** True when `next` follows `prev` fast enough and close enough to be a double tap. */
export function isDoubleTap(prev: Tap | null, next: Tap): boolean {
  if (!prev) return false
  return next.t - prev.t <= DOUBLE_TAP_MS && Math.hypot(next.x - prev.x, next.y - prev.y) <= DOUBLE_TAP_DIST_PX
}
