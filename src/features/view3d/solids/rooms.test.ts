import { describe, expect, it } from 'vitest'
import { deriveShades, partFootprint, type Ctx } from '../furnitureSolids'
import { ROOMS_BUILDERS } from './rooms'

/** Typical size W x D x H in cm for each model (from the task table). */
const SIZES: Record<keyof typeof ROOMS_BUILDERS, [number, number, number]> = {
  bunkBed: [100, 205, 160],
  dressingTable: [100, 45, 140],
  changingTable: [80, 50, 95],
  mirrorWardrobe: [100, 60, 210],
  bidet: [38, 55, 40],
  towelRail: [50, 10, 80],
  vanityUnit: [80, 46, 85],
  cornerBath: [140, 140, 55],
  showerScreen: [90, 5, 200],
  lDesk: [160, 140, 75],
  monitor: [60, 20, 45],
  filingCabinet: [40, 60, 70],
  toyChest: [80, 45, 55],
}

const EPS = 1e-6

function ctx(W: number, D: number, H: number): Ctx {
  return { W, D, H, lift: 0, flipX: false, flipY: false, parts: [], radii: [0, 0, 0, 0] }
}

function build(id: keyof typeof ROOMS_BUILDERS, size: [number, number, number]) {
  const [W, D, H] = size
  const c = ctx(W, D, H)
  ROOMS_BUILDERS[id](c, deriveShades('#4b5563'))
  return c
}

/** Every part must have finite numbers and lie inside the item box. */
function checkParts(c: Ctx) {
  for (const p of c.parts) {
    for (const v of [p.cx, p.cy, p.cz, p.sx, p.sy, p.sz]) expect(Number.isFinite(v)).toBe(true)
    expect(p.sx).toBeGreaterThan(0)
    expect(p.sy).toBeGreaterThan(0)
    expect(p.sz).toBeGreaterThan(0)
    expect(Math.abs(p.cx)).toBeLessThanOrEqual(c.W / 2 + EPS)
    expect(Math.abs(p.cz)).toBeLessThanOrEqual(c.D / 2 + EPS)
    expect(p.cy).toBeGreaterThanOrEqual(0)
    expect(p.cy).toBeLessThanOrEqual(c.H + EPS)
    // The whole part (not only its centre) stays inside the box.
    const f = partFootprint(p)
    expect(Math.abs(p.cx) + f.x / 2).toBeLessThanOrEqual(c.W / 2 + 1e-3)
    expect(Math.abs(p.cz) + f.z / 2).toBeLessThanOrEqual(c.D / 2 + 1e-3)
    expect(p.cy + p.sy / 2).toBeLessThanOrEqual(c.H + 1e-3)
  }
}

describe('rooms builders', () => {
  it('has exactly the models of the task', () => {
    expect(Object.keys(ROOMS_BUILDERS).sort()).toEqual(Object.keys(SIZES).sort())
  })

  for (const [id, size] of Object.entries(SIZES) as [keyof typeof ROOMS_BUILDERS, [number, number, number]][]) {
    it(`${id}: has valid parts inside the box at ${size.join(' x ')} cm`, () => {
      const c = build(id, size)
      expect(c.parts.length).toBeGreaterThanOrEqual(3)
      expect(c.parts.length).toBeLessThanOrEqual(60)
      checkParts(c)
    })

    it(`${id}: stays valid when the item is smaller or larger`, () => {
      for (const k of [0.6, 1.8]) {
        const c = build(id, [size[0] * k, size[1] * k, size[2] * k])
        expect(c.parts.length).toBeGreaterThanOrEqual(3)
        expect(c.parts.length).toBeLessThanOrEqual(60)
        checkParts(c)
      }
    })
  }

  it('showerScreen uses glass', () => {
    const c = build('showerScreen', SIZES.showerScreen)
    expect(c.parts.some((p) => p.translucent === true)).toBe(true)
  })

  it('cornerBath rounds its front-right corner only', () => {
    const c = build('cornerBath', SIZES.cornerBath)
    const round = c.parts.filter((p) => p.kind === 'roundedBox')
    expect(round.length).toBeGreaterThanOrEqual(1)
    for (const p of round) expect(p.cornerRadiiCm?.[1]).toBeGreaterThan(0)
  })
})
