// Virtual joystick of the touch walk mode: pure maths plus one tiny module-level store.
// The joystick component writes the live vector, the 3D frame loop reads it, so a drag costs no
// React render per frame. Space: x is strafe (right positive), y is forward (screen up positive),
// both in -1..1 with magnitude clamped to 1.

/** Part of the stick travel that does nothing, so a resting thumb does not drift. */
export const JOYSTICK_DEADZONE = 0.12
/** Diameter of the joystick base, in px. */
export const JOYSTICK_BASE_PX = 128
/** Diameter of the knob, in px. */
export const JOYSTICK_KNOB_PX = 56
/** Travel of the knob from the centre, in px: the knob stays inside the base. */
export const JOYSTICK_RADIUS_PX = (JOYSTICK_BASE_PX - JOYSTICK_KNOB_PX) / 2

/** One joystick reading. x = strafe, y = forward, both -1..1. */
export interface JoystickVector {
  x: number
  y: number
}

/** The resting reading: no walk input. */
export const JOYSTICK_CENTER: JoystickVector = { x: 0, y: 0 }

/**
 * Vector of a knob at (dx, dy) px from the centre of a base of `radius` px.
 * dx is right positive, dy is down positive (screen space); y of the result is up positive.
 * The magnitude saturates at 1 (outside the base), reads 0 inside the deadzone, and is
 * rescaled from deadzone..1 to 0..1 in between.
 */
export function joystickVector(dx: number, dy: number, radius: number, deadzone = JOYSTICK_DEADZONE): JoystickVector {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { ...JOYSTICK_CENTER }
  if (!Number.isFinite(radius) || radius <= 0) return { ...JOYSTICK_CENTER }
  const dist = Math.hypot(dx, dy)
  if (dist < 1e-6) return { ...JOYSTICK_CENTER }
  const dead = Math.min(Math.max(Number.isFinite(deadzone) ? deadzone : 0, 0), 0.99)
  const magnitude = Math.min(1, dist / radius)
  if (magnitude <= dead) return { ...JOYSTICK_CENTER }
  const scaled = (magnitude - dead) / (1 - dead)
  return { x: (dx / dist) * scaled, y: (-dy / dist) * scaled }
}

/** Knob offset (dx, dy) px shortened to `radius` px, so the knob never leaves the base. */
export function clampToRadius(dx: number, dy: number, radius: number): JoystickVector {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { ...JOYSTICK_CENTER }
  if (!Number.isFinite(radius) || radius <= 0) return { ...JOYSTICK_CENTER }
  const dist = Math.hypot(dx, dy)
  if (dist <= radius) return { x: dx, y: dy }
  return { x: (dx / dist) * radius, y: (dy / dist) * radius }
}

/** The live vector, one object read by the walk frame loop. Never mutated, always replaced. */
let live: JoystickVector = { x: 0, y: 0 }

/** Current walk input of the joystick. Returns the shared object: read it, do not keep it. */
export function getJoystickVector(): JoystickVector {
  return live
}

/** Replace the live vector, clamped to the unit square. */
export function setJoystickVector(v: JoystickVector): void {
  const f = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(-1, n)) : 0)
  live = { x: f(v.x), y: f(v.y) }
}

/** Back to rest: called when the finger lifts, and when the walk mode stops. */
export function resetJoystickVector(): void {
  live = { x: 0, y: 0 }
}
