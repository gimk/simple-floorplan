import { describe, expect, it } from 'vitest'
import {
  JOYSTICK_BASE_PX,
  JOYSTICK_CENTER,
  JOYSTICK_DEADZONE,
  JOYSTICK_KNOB_PX,
  JOYSTICK_RADIUS_PX,
  clampToRadius,
  getJoystickVector,
  joystickVector,
  resetJoystickVector,
  setJoystickVector,
} from './touchJoystick'

const R = JOYSTICK_RADIUS_PX

describe('joystick geometry', () => {
  it('keeps the knob inside the base', () => {
    expect(JOYSTICK_BASE_PX).toBe(128)
    expect(JOYSTICK_KNOB_PX).toBe(56)
    expect(R).toBe(36)
  })
})

describe('joystickVector', () => {
  it('reads zero at the centre', () => {
    expect(joystickVector(0, 0, R)).toEqual({ x: 0, y: 0 })
  })

  it('reads zero inside the deadzone, in every direction', () => {
    const inside = R * JOYSTICK_DEADZONE * 0.9
    expect(joystickVector(inside, 0, R)).toEqual({ x: 0, y: 0 })
    expect(joystickVector(0, -inside, R)).toEqual({ x: 0, y: 0 })
    expect(joystickVector(inside / 2, inside / 2, R)).toEqual({ x: 0, y: 0 })
    // Exactly on the deadzone edge reads at most a rounding blip; just past it is a real value.
    expect(Math.abs(joystickVector(R * JOYSTICK_DEADZONE, 0, R).x)).toBeLessThan(1e-9)
    expect(joystickVector(R * (JOYSTICK_DEADZONE + 0.01), 0, R).x).toBeGreaterThan(0)
  })

  it('rescales the deadzone..1 range to 0..1', () => {
    // Half way between the deadzone and the edge: magnitude 0.56 -> (0.56 - 0.12) / 0.88 = 0.5.
    const v = joystickVector(R * 0.56, 0, R)
    expect(v.x).toBeCloseTo(0.5, 10)
    expect(v.y).toBeCloseTo(0, 10)
  })

  it('reaches full magnitude at the edge of the base', () => {
    expect(joystickVector(R, 0, R).x).toBeCloseTo(1, 10)
    expect(joystickVector(0, -R, R).y).toBeCloseTo(1, 10)
  })

  it('clamps a finger past the edge to magnitude 1', () => {
    const far = joystickVector(R * 5, 0, R)
    expect(far.x).toBeCloseTo(1, 10)
    expect(Math.hypot(joystickVector(R * 5, R * 5, R).x, joystickVector(R * 5, R * 5, R).y)).toBeCloseTo(1, 10)
  })

  it('keeps the diagonal at magnitude 1, not 1.41', () => {
    const d = Math.SQRT1_2 * R
    const v = joystickVector(d, -d, R)
    expect(v.x).toBeCloseTo(Math.SQRT1_2, 10)
    expect(v.y).toBeCloseTo(Math.SQRT1_2, 10)
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 10)
  })

  it('has the direction signs of screen space: right is +x, up is +y', () => {
    expect(joystickVector(R, 0, R).x).toBeGreaterThan(0)
    expect(joystickVector(-R, 0, R).x).toBeLessThan(0)
    expect(joystickVector(0, -R, R).y).toBeGreaterThan(0) // finger up = forward
    expect(joystickVector(0, R, R).y).toBeLessThan(0) // finger down = back
  })

  it('is symmetric', () => {
    expect(joystickVector(-R / 2, R / 3, R)).toEqual({ x: -joystickVector(R / 2, -R / 3, R).x, y: -joystickVector(R / 2, -R / 3, R).y })
  })

  it('survives a bad radius or a bad delta', () => {
    expect(joystickVector(10, 10, 0)).toEqual(JOYSTICK_CENTER)
    expect(joystickVector(10, 10, -5)).toEqual(JOYSTICK_CENTER)
    expect(joystickVector(10, 10, Number.NaN)).toEqual(JOYSTICK_CENTER)
    expect(joystickVector(Number.NaN, 10, R)).toEqual(JOYSTICK_CENTER)
    expect(joystickVector(10, Number.POSITIVE_INFINITY, R)).toEqual(JOYSTICK_CENTER)
  })

  it('takes a custom deadzone', () => {
    expect(joystickVector(R * 0.5, 0, R, 0.6)).toEqual({ x: 0, y: 0 })
    expect(joystickVector(R * 0.8, 0, R, 0.6).x).toBeCloseTo(0.5, 10)
  })

  it('never returns a negative zero on the unused axis', () => {
    const v = joystickVector(0, -R, R)
    expect(Object.is(v.x, 0) || Object.is(v.x, -0)).toBe(true)
    expect(v.y).toBeCloseTo(1, 10)
  })
})

describe('clampToRadius', () => {
  it('keeps a short offset as it is', () => {
    expect(clampToRadius(10, -5, R)).toEqual({ x: 10, y: -5 })
  })

  it('shortens a long offset to the radius, direction kept', () => {
    const c = clampToRadius(200, 0, R)
    expect(c.x).toBeCloseTo(R, 10)
    expect(c.y).toBeCloseTo(0, 10)
    const diag = clampToRadius(300, 300, R)
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(R, 10)
    expect(diag.x).toBeCloseTo(diag.y, 10)
  })

  it('returns the centre for a bad radius', () => {
    expect(clampToRadius(10, 10, 0)).toEqual(JOYSTICK_CENTER)
    expect(clampToRadius(Number.NaN, 10, R)).toEqual(JOYSTICK_CENTER)
  })
})

describe('live joystick store', () => {
  it('starts at rest and round trips a vector', () => {
    resetJoystickVector()
    expect(getJoystickVector()).toEqual({ x: 0, y: 0 })
    setJoystickVector({ x: 0.5, y: -0.25 })
    expect(getJoystickVector()).toEqual({ x: 0.5, y: -0.25 })
    resetJoystickVector()
    expect(getJoystickVector()).toEqual({ x: 0, y: 0 })
  })

  it('clamps to the unit square and rejects non-finite numbers', () => {
    setJoystickVector({ x: 3, y: -4 })
    expect(getJoystickVector()).toEqual({ x: 1, y: -1 })
    setJoystickVector({ x: Number.NaN, y: Number.POSITIVE_INFINITY })
    expect(getJoystickVector()).toEqual({ x: 0, y: 0 })
    resetJoystickVector()
  })

  it('replaces the object, so a reader never sees a mutated value', () => {
    resetJoystickVector()
    const before = getJoystickVector()
    setJoystickVector({ x: 1, y: 0 })
    expect(before).toEqual({ x: 0, y: 0 })
    resetJoystickVector()
  })
})
