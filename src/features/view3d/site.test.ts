import { describe, expect, it } from 'vitest'
import { eyeLiftM, horizonDropPx, sunDirection } from './site'

describe('3D site: sun and horizon', () => {
  it('keeps the old sun when the project has no north', () => {
    const d = sunDirection(undefined)
    expect(d.x).toBeGreaterThan(0)
    expect(d.z).toBeGreaterThan(0)
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 6)
  })

  it('puts the sun south-south-west of the project north', () => {
    // North up: south is +Z (plan down), west is -X.
    const up = sunDirection(0)
    expect(up.z).toBeGreaterThan(0.5)
    expect(up.x).toBeLessThan(0)
    expect(Math.hypot(up.x, up.y, up.z)).toBeCloseTo(1, 6)
    // North pointing right (+X): south is -X, west is -Z... the sun turns with the plan.
    const right = sunDirection(90)
    expect(right.x).toBeLessThan(-0.5)
    expect(right.y).toBeCloseTo(up.y, 6)
  })

  it('lifts the eye 3 m per floor, never below the ground floor', () => {
    expect(eyeLiftM(undefined)).toBe(0)
    expect(eyeLiftM(-2)).toBe(0)
    expect(eyeLiftM(10)).toBe(30)
  })

  it('drops near layers more than far layers, and nothing on the ground floor', () => {
    expect(horizonDropPx(0, 150, 1024)).toBe(0)
    const near = horizonDropPx(30, 150, 1024)
    const far = horizonDropPx(30, 1500, 1024)
    expect(near).toBeGreaterThan(far)
    expect(near).toBeCloseTo((Math.atan(0.2) * 1024) / Math.PI, 6)
  })
})
