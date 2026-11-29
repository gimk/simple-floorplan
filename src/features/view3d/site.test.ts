import { describe, expect, it } from 'vitest'
import { eyeLiftM, formatHour, horizonDropPx, sunDirection, sunLight, sunPosition } from './site'

describe('3D site: sun and horizon', () => {
  it('treats a project with no north as north up', () => {
    expect(sunDirection(undefined, 9)).toEqual(sunDirection(0, 9))
  })

  it('moves the sun from east in the morning to south at noon and west in the evening', () => {
    expect(sunPosition(13)).toEqual({ azimuthDeg: 180, elevationDeg: 55 })
    expect(sunPosition(6).azimuthDeg).toBe(70)
    expect(sunPosition(20).azimuthDeg).toBe(290)
    expect(sunPosition(6).elevationDeg).toBe(3)
    expect(sunPosition(9).elevationDeg).toBeLessThan(sunPosition(12).elevationDeg)
    // North up: a morning sun is east (+X), an evening sun is west (-X).
    expect(sunDirection(0, 8).x).toBeGreaterThan(0.3)
    expect(sunDirection(0, 19).x).toBeLessThan(-0.3)
    // Out of range hours are clamped.
    expect(sunPosition(30)).toEqual(sunPosition(20))
  })

  it('makes a low sun weaker and warmer', () => {
    expect(sunLight(55)).toEqual({ scale: 1, warmth: 0 })
    const low = sunLight(3)
    expect(low.scale).toBe(0.35)
    expect(low.warmth).toBeGreaterThan(0.5)
  })

  it('formats the hour of the slider', () => {
    expect(formatHour(14.25)).toBe('14:15')
    expect(formatHour(6)).toBe('6:00')
  })

  it('puts the sun south-south-west of the project north', () => {
    // North up: south is +Z (plan down), west is -X.
    const up = sunDirection(0, 14)
    expect(up.z).toBeGreaterThan(0.5)
    expect(up.x).toBeLessThan(0)
    expect(Math.hypot(up.x, up.y, up.z)).toBeCloseTo(1, 6)
    // North pointing right (+X): south is -X. The sun turns with the plan.
    const right = sunDirection(90, 14)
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
