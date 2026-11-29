import { describe, expect, it } from 'vitest'
import { angleToPoint, compassGeometry, floorLabel, normalizeDeg, northDegOf, snapDeg } from './compass'

describe('compass maths', () => {
  it('normalizes angles into [0, 360)', () => {
    expect(normalizeDeg(0)).toBe(0)
    expect(normalizeDeg(360)).toBe(0)
    expect(normalizeDeg(-90)).toBe(270)
    expect(normalizeDeg(725.04)).toBe(5)
    expect(normalizeDeg(359.99)).toBe(0)
  })

  it('defaults north to up', () => {
    expect(northDegOf({})).toBe(0)
    expect(northDegOf({ northDeg: 450 })).toBe(90)
  })

  it('measures the angle clockwise from up, with y pointing down', () => {
    expect(angleToPoint(0, 0, 0, -10)).toBe(0) // up
    expect(angleToPoint(0, 0, 10, 0)).toBe(90) // right = east of up
    expect(angleToPoint(0, 0, 0, 10)).toBe(180)
    expect(angleToPoint(0, 0, -10, 0)).toBe(270)
  })

  it('snaps to the step', () => {
    expect(snapDeg(42, 5)).toBe(40)
    expect(snapDeg(358, 5)).toBe(0)
  })

  it('points the north tip and the N label at northDeg', () => {
    const up = compassGeometry(0, 0, 10, 0)
    expect(up.north.split(' ')[0]).toBe('0,-7.8')
    expect(up.label.y).toBeLessThan(-10)
    const right = compassGeometry(0, 0, 10, 90)
    expect(right.north.split(' ')[0]).toBe('7.8,0')
    expect(right.label.x).toBeGreaterThan(10)
  })

  it('labels the floor levels', () => {
    expect(floorLabel(0)).toBe('Ground floor')
    expect(floorLabel(3)).toBe('Floor 3')
    expect(floorLabel(-1)).toBe('Basement 1')
  })
})
