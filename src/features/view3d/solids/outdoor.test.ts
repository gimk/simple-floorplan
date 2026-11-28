import { describe, expect, it } from 'vitest'
import { deriveShades, type Ctx, type Shades } from '../furnitureSolids'
import { OUTDOOR_BUILDERS } from './outdoor'

/** Typical W x D x H cm of each model. */
const SIZES: Record<keyof typeof OUTDOOR_BUILDERS, [number, number, number]> = {
  coatRack: [50, 50, 180],
  boiler: [45, 35, 75],
  ironingBoard: [40, 130, 90],
  laundryBasket: [45, 45, 55],
  sunLounger: [65, 190, 35],
  parasol: [250, 250, 240],
  barbecue: [60, 50, 100],
  bicycle: [175, 60, 100],
  treadmill: [80, 180, 140],
  exerciseBike: [55, 110, 130],
}

const SHADES: Shades = deriveShades('#4b5563')
const EPS = 1e-6

function build(id: keyof typeof OUTDOOR_BUILDERS, W: number, D: number, H: number): Ctx {
  const c: Ctx = { W, D, H, lift: 0, flipX: false, flipY: false, parts: [], radii: [0, 0, 0, 0] }
  OUTDOOR_BUILDERS[id](c, SHADES)
  return c
}

/** Vertical extent of a part: a part turned about x mixes sy and sz. */
function extentY(sy: number, sz: number, rotationX?: number) {
  const rx = rotationX ?? 0
  return rx ? Math.abs(Math.cos(rx)) * sy + Math.abs(Math.sin(rx)) * sz : sy
}
function extentZ(sy: number, sz: number, rotationX?: number) {
  const rx = rotationX ?? 0
  return rx ? Math.abs(Math.sin(rx)) * sy + Math.abs(Math.cos(rx)) * sz : sz
}

describe('OUTDOOR_BUILDERS', () => {
  it('has exactly the expected model ids', () => {
    expect(Object.keys(OUTDOOR_BUILDERS).sort()).toEqual(Object.keys(SIZES).sort())
  })

  for (const id of Object.keys(SIZES) as (keyof typeof OUTDOOR_BUILDERS)[]) {
    const [W, D, H] = SIZES[id]

    it(`${id}: 3 to 60 valid parts inside ${W}x${D}x${H}`, () => {
      const c = build(id, W, D, H)
      expect(c.parts.length).toBeGreaterThanOrEqual(3)
      expect(c.parts.length).toBeLessThanOrEqual(60)
      for (const p of c.parts) {
        for (const v of [p.cx, p.cy, p.cz, p.sx, p.sy, p.sz]) expect(Number.isFinite(v)).toBe(true)
        expect(p.color).toMatch(/^#[0-9a-f]{6}$/)
        expect(p.sx).toBeGreaterThan(0)
        expect(p.sy).toBeGreaterThan(0)
        expect(p.sz).toBeGreaterThan(0)
        // Centre inside the item box.
        expect(Math.abs(p.cx)).toBeLessThanOrEqual(W / 2 + EPS)
        expect(p.cy).toBeGreaterThanOrEqual(-EPS)
        expect(p.cy).toBeLessThanOrEqual(H + EPS)
        expect(Math.abs(p.cz)).toBeLessThanOrEqual(D / 2 + EPS)
        // The whole part, not only its centre, stays inside the box.
        expect(Math.abs(p.cx) + p.sx / 2).toBeLessThanOrEqual(W / 2 + 1e-6)
        const ey = extentY(p.sy, p.sz, p.rotationX)
        expect(p.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
        expect(p.cy + ey / 2).toBeLessThanOrEqual(H + EPS)
        if (!p.rotationY) {
          const ez = extentZ(p.sy, p.sz, p.rotationX)
          expect(Math.abs(p.cz) + ez / 2).toBeLessThanOrEqual(D / 2 + 1e-6)
        }
      }
    })

    it(`${id}: stays valid at half and at double size`, () => {
      for (const k of [0.5, 2]) {
        const c = build(id, W * k, D * k, H * k)
        expect(c.parts.length).toBe(c.parts.length)
        expect(c.parts.length).toBeGreaterThanOrEqual(3)
        for (const p of c.parts) {
          expect(Number.isFinite(p.cy)).toBe(true)
          expect(p.cy).toBeGreaterThanOrEqual(-EPS)
          expect(p.cy).toBeLessThanOrEqual(H * k + EPS)
          expect(Math.abs(p.cx)).toBeLessThanOrEqual((W * k) / 2 + EPS)
          expect(Math.abs(p.cz)).toBeLessThanOrEqual((D * k) / 2 + EPS)
        }
      }
    })
  }

  it('bicycle wheels stand vertical and touch the floor', () => {
    const c = build('bicycle', 175, 60, 100)
    const wheels = c.parts.filter((p) => p.rotationX !== undefined && p.sx > 40)
    expect(wheels).toHaveLength(2)
    for (const w of wheels) {
      expect(w.rotationX).toBeCloseTo(Math.PI / 2)
      expect(w.cy - w.sz / 2).toBeCloseTo(0, 5)
      expect(w.sx).toBeCloseTo(w.sz, 5) // round wheel seen in the x-y plane
      expect(w.sy).toBeLessThan(5) // thin
    }
  })
})
