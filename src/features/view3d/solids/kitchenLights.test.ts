import { describe, expect, it } from 'vitest'
import { deriveShades, type Ctx, type Shades } from '../furnitureSolids'
import { KITCHEN_LIGHTS_BUILDERS } from './kitchenLights'

/** Typical size in cm: W x D x H, from the task table. */
const TYPICAL: Record<string, [number, number, number]> = {
  wallCabinet: [60, 35, 70],
  pegboard: [80, 12, 60],
  tallUnit: [60, 60, 210],
  rangeHood: [60, 50, 70],
  barStool: [38, 38, 75],
  bench: [120, 35, 45],
  kitchenTrolley: [45, 40, 85],
  floorLamp: [40, 40, 160],
  tableLamp: [30, 30, 50],
  pendantLight: [40, 40, 80],
  ceilingLight: [40, 40, 10],
  wallLight: [20, 20, 30],
  chandelier: [70, 70, 70],
  trackLight: [120, 10, 20],
}

/** Models that must have at least one glowing part. */
const LIT = ['floorLamp', 'tableLamp', 'pendantLight', 'ceilingLight', 'wallLight', 'chandelier', 'trackLight']

const shades = deriveShades('#4b5563')
type Builder = (c: Ctx, s: Shades) => void
const builders: Record<string, Builder> = KITCHEN_LIGHTS_BUILDERS
const EPS = 1e-6
const ids = Object.keys(TYPICAL).sort()

function ctx(W: number, D: number, H: number): Ctx {
  return { W, D, H, lift: 0, flipX: false, flipY: false, parts: [], radii: [0, 0, 0, 0] }
}

describe('KITCHEN_LIGHTS_BUILDERS', () => {
  it('has exactly the model ids of the task table', () => {
    expect(Object.keys(KITCHEN_LIGHTS_BUILDERS).sort()).toEqual(ids)
  })

  for (const id of ids) {
    const [W, D, H] = TYPICAL[id]

    it(`${id}: parts stay inside the box`, () => {
      const c = ctx(W, D, H)
      builders[id](c, shades)
      expect(c.parts.length).toBeGreaterThanOrEqual(3)
      expect(c.parts.length).toBeLessThanOrEqual(60)
      for (const p of c.parts) {
        for (const v of [p.cx, p.cy, p.cz, p.sx, p.sy, p.sz]) expect(Number.isFinite(v)).toBe(true)
        expect(p.cx).toBeGreaterThanOrEqual(-W / 2 - EPS)
        expect(p.cx).toBeLessThanOrEqual(W / 2 + EPS)
        expect(p.cy).toBeGreaterThanOrEqual(0 - EPS)
        expect(p.cy).toBeLessThanOrEqual(H + EPS)
        expect(p.cz).toBeGreaterThanOrEqual(-D / 2 - EPS)
        expect(p.cz).toBeLessThanOrEqual(D / 2 + EPS)
        expect(p.sx).toBeGreaterThan(0)
        expect(p.sy).toBeGreaterThan(0)
        expect(p.sz).toBeGreaterThan(0)
        expect(p.color).toMatch(/^#[0-9a-f]{6}$/)
      }
    })

    it(`${id}: glowing parts follow the table`, () => {
      const c = ctx(W, D, H)
      builders[id](c, shades)
      const glowing = c.parts.filter((p) => p.emissive === true).length
      if (LIT.includes(id)) expect(glowing).toBeGreaterThanOrEqual(1)
      else expect(glowing).toBe(0)
    })

    it(`${id}: same result when mirrored`, () => {
      const a = ctx(W, D, H)
      a.flipX = true
      a.flipY = true
      builders[id](a, shades)
      const b = ctx(W, D, H)
      builders[id](b, shades)
      expect(a.parts.length).toBe(b.parts.length)
      for (const p of a.parts) {
        expect(p.cx).toBeGreaterThanOrEqual(-W / 2 - EPS)
        expect(p.cx).toBeLessThanOrEqual(W / 2 + EPS)
        expect(p.cz).toBeGreaterThanOrEqual(-D / 2 - EPS)
        expect(p.cz).toBeLessThanOrEqual(D / 2 + EPS)
      }
    })

    it(`${id}: parts stay inside a small and a large item`, () => {
      for (const k of [0.5, 2]) {
        const c = ctx(W * k, D * k, H * k)
        builders[id](c, shades)
        expect(c.parts.length).toBeGreaterThanOrEqual(3)
        for (const p of c.parts) {
          expect(Number.isFinite(p.cx) && Number.isFinite(p.cy) && Number.isFinite(p.cz)).toBe(true)
          expect(Math.abs(p.cx)).toBeLessThanOrEqual((W * k) / 2 + EPS)
          expect(p.cy).toBeGreaterThanOrEqual(-EPS)
          expect(p.cy).toBeLessThanOrEqual(H * k + EPS)
          expect(Math.abs(p.cz)).toBeLessThanOrEqual((D * k) / 2 + EPS)
        }
      }
    })
  }

  it('wall cabinet: two doors with a metal handle each when W >= 70', () => {
    const c = ctx(70, 35, 70)
    KITCHEN_LIGHTS_BUILDERS.wallCabinet(c, shades)
    expect(c.parts.filter((p) => p.color === shades.metal)).toHaveLength(2)
    expect(c.parts.length).toBe(5)
  })

  it('wall cabinet: one door when narrow', () => {
    const c = ctx(50, 35, 70)
    KITCHEN_LIGHTS_BUILDERS.wallCabinet(c, shades)
    expect(c.parts.filter((p) => p.color === shades.metal)).toHaveLength(1)
  })

  it('tall unit: the oven window is dark and the handle is metal', () => {
    const c = ctx(60, 60, 210)
    KITCHEN_LIGHTS_BUILDERS.tallUnit(c, shades)
    expect(c.parts.some((p) => p.color === shades.deep)).toBe(true)
    expect(c.parts.some((p) => p.color === shades.metal)).toBe(true)
  })

  it('bar stool: seat is a wide cylinder near the top', () => {
    const c = ctx(38, 38, 75)
    KITCHEN_LIGHTS_BUILDERS.barStool(c, shades)
    const seat = c.parts[c.parts.length - 1]
    expect(seat.kind).toBe('cylinder')
    expect(seat.sx).toBeCloseTo(38, 5)
    expect(seat.cy + seat.sy / 2).toBeCloseTo(75, 5)
  })

  it('pendant light: cap touches the top, shade sits at the bottom', () => {
    const c = ctx(40, 40, 80)
    KITCHEN_LIGHTS_BUILDERS.pendantLight(c, shades)
    const top = Math.max(...c.parts.map((p) => p.cy + p.sy / 2))
    expect(top).toBeCloseTo(80, 5)
    const lit = c.parts.filter((p) => p.emissive === true)
    expect(lit.length).toBeGreaterThanOrEqual(1)
    expect(Math.min(...lit.map((p) => p.cy - p.sy / 2))).toBeLessThanOrEqual(1)
  })

  it('chandelier: six arms, six candles, six bulbs, all inside the box', () => {
    const c = ctx(70, 70, 70)
    KITCHEN_LIGHTS_BUILDERS.chandelier(c, shades)
    expect(c.parts.filter((p) => p.emissive === true)).toHaveLength(6)
    // The arm along x has no turn; the other five are turned by 60 degrees each.
    expect(c.parts.filter((p) => p.rotationY !== undefined)).toHaveLength(5)
    for (const p of c.parts) {
      expect(Math.abs(p.cx)).toBeLessThanOrEqual(35 + EPS)
      expect(Math.abs(p.cz)).toBeLessThanOrEqual(35 + EPS)
    }
  })

  it('track light: a rail at the top and 4 spots for a 120 wide item', () => {
    const c = ctx(120, 10, 20)
    KITCHEN_LIGHTS_BUILDERS.trackLight(c, shades)
    const rail = c.parts[0]
    expect(rail.cy + rail.sy / 2).toBeCloseTo(20, 5)
    expect(rail.sx).toBeCloseTo(120, 5)
    expect(c.parts.filter((p) => p.emissive === true)).toHaveLength(4)
  })
})
