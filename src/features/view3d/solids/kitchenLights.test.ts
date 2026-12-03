import { describe, expect, it } from 'vitest'
import { deriveShades, type Ctx, type FurniturePartData, type Shades } from '../furnitureSolids'
import { KITCHEN_LIGHTS_BUILDERS } from './kitchenLights'

/** Typical size in cm: W x D x H, from the task table. */
const TYPICAL: Record<string, [number, number, number]> = {
  wallCabinet: [60, 35, 70],
  pegboard: [80, 12, 60],
  tallUnit: [60, 60, 210],
  tallCabinet: [60, 60, 210],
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

    it(`${id}: parts stay inside a wide, shallow and tall item`, () => {
      const w = W * 1.6, d = D * 0.7, h = H * 1.2
      const c = ctx(w, d, h)
      builders[id](c, shades)
      expect(c.parts.length).toBeGreaterThanOrEqual(3)
      for (const p of c.parts) {
        expect(Number.isFinite(p.cx) && Number.isFinite(p.cy) && Number.isFinite(p.cz)).toBe(true)
        expect(Math.abs(p.cx)).toBeLessThanOrEqual(w / 2 + EPS)
        expect(p.cy - p.sy / 2).toBeGreaterThanOrEqual(-EPS)
        expect(p.cy + p.sy / 2).toBeLessThanOrEqual(h + EPS)
        expect(Math.abs(p.cz)).toBeLessThanOrEqual(d / 2 + EPS)
        expect(p.sx).toBeGreaterThan(0)
        expect(p.sy).toBeGreaterThan(0)
        expect(p.sz).toBeGreaterThan(0)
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

  it('wall cabinet: two doors with a bar handle each when W >= 55', () => {
    const c = ctx(70, 35, 70)
    KITCHEN_LIGHTS_BUILDERS.wallCabinet(c, shades)
    // Two doors (rounded boxes) and two handles of three metal parts (bar and two posts).
    expect(c.parts.filter((p) => p.kind === 'roundedBox')).toHaveLength(2)
    expect(c.parts.filter((p) => p.color === shades.metal)).toHaveLength(6)
  })

  it('wall cabinet: one door and one bar handle when narrow', () => {
    const c = ctx(50, 35, 70)
    KITCHEN_LIGHTS_BUILDERS.wallCabinet(c, shades)
    expect(c.parts.filter((p) => p.kind === 'roundedBox')).toHaveLength(1)
    expect(c.parts.filter((p) => p.color === shades.metal)).toHaveLength(3)
  })

  it('wall cabinet: the handles sit near the bottom edge of the doors', () => {
    const c = ctx(70, 35, 70)
    KITCHEN_LIGHTS_BUILDERS.wallCabinet(c, shades)
    const handles = c.parts.filter((p) => p.color === shades.metal)
    for (const h of handles) expect(h.cy).toBeLessThan(70 * 0.2)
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
  it('bench: three seat boards at the top, and four legs down to the floor', () => {
    const c = ctx(120, 35, 45)
    KITCHEN_LIGHTS_BUILDERS.bench(c, shades)
    const boards = c.parts.filter((p) => p.color === shades.base)
    expect(boards).toHaveLength(3)
    for (const b of boards) {
      expect(b.cy + b.sy / 2).toBeCloseTo(45, 5)
      expect(b.sx).toBeCloseTo(120, 5)
    }
    // Only the legs reach the floor: four legs.
    expect(c.parts.filter((p) => Math.abs(p.cy - p.sy / 2) < EPS)).toHaveLength(4)
  })

  it('ceiling light: the ceiling plate touches the top, the lit diffuser is at the bottom', () => {
    const c = ctx(40, 40, 10)
    KITCHEN_LIGHTS_BUILDERS.ceilingLight(c, shades)
    expect(Math.max(...c.parts.map((p) => p.cy + p.sy / 2))).toBeCloseTo(10, 5)
    const lit = c.parts.filter((p) => p.emissive === true)
    expect(lit).toHaveLength(1)
    expect(lit[0].cy - lit[0].sy / 2).toBeCloseTo(0, 5)
  })

  // Two parts that share a plan area must not put their top faces (or their bottom faces) in the same
  // plane: the GPU would draw both and the faces would flicker (z-fighting).
  for (const id of ['rangeHood', 'ceilingLight']) {
    it(`${id}: overlapping parts do not share a top plane or a bottom plane`, () => {
      const [W, D, H] = TYPICAL[id]
      const c = ctx(W, D, H)
      builders[id](c, shades)
      // A turned part has a footprint that is not its sx by sz: leave those out.
      const parts = c.parts.filter((p) => p.rotationX === undefined && p.rotationY === undefined)
      const top = (p: FurniturePartData) => p.cy + p.sy / 2
      const bottom = (p: FurniturePartData) => p.cy - p.sy / 2
      const overlapArea = (a: FurniturePartData, b: FurniturePartData) => {
        const ox = Math.min(a.cx + a.sx / 2, b.cx + b.sx / 2) - Math.max(a.cx - a.sx / 2, b.cx - b.sx / 2)
        const oz = Math.min(a.cz + a.sz / 2, b.cz + b.sz / 2) - Math.max(a.cz - a.sz / 2, b.cz - b.sz / 2)
        return Math.min(ox, oz) > 0 ? ox * oz : 0
      }
      const bad: string[] = []
      for (let i = 0; i < parts.length; i++) {
        for (let j = i + 1; j < parts.length; j++) {
          const a = parts[i], b = parts[j]
          if (overlapArea(a, b) <= 0) continue
          if (Math.abs(top(a) - top(b)) < 0.1) bad.push(`top: parts ${i} and ${j} both at y ${top(a).toFixed(2)}`)
          if (Math.abs(bottom(a) - bottom(b)) < 0.1) bad.push(`bottom: parts ${i} and ${j} both at y ${bottom(a).toFixed(2)}`)
        }
      }
      expect(bad).toEqual([])
    })
  }

  it('kitchen trolley: four wheels on their side, three boards, a handle at the top back', () => {
    const c = ctx(45, 40, 85)
    KITCHEN_LIGHTS_BUILDERS.kitchenTrolley(c, shades)
    expect(c.parts.filter((p) => p.rotationX !== undefined)).toHaveLength(4)
    expect(c.parts.filter((p) => p.color === shades.light)).toHaveLength(3)
    const top = Math.max(...c.parts.map((p) => p.cy + p.sy / 2))
    expect(top).toBeCloseTo(85, 5)
    // The push handle bar is the only wide part at the top, and it is at the back (+z).
    const bar = c.parts.filter((p) => Math.abs(p.cy + p.sy / 2 - top) < EPS && p.sx > 25)
    expect(bar).toHaveLength(1)
    expect(bar[0].cz).toBeGreaterThan(0)
  })

  it('range hood: the grease filter is the lowest part, the duct reaches the top at the back', () => {
    const c = ctx(60, 50, 70)
    KITCHEN_LIGHTS_BUILDERS.rangeHood(c, shades)
    expect(c.parts.filter((p) => p.emissive === true)).toHaveLength(0)
    const lowest = c.parts.reduce((a, b) => (b.cy - b.sy / 2 < a.cy - a.sy / 2 ? b : a))
    expect(lowest.cy - lowest.sy / 2).toBeCloseTo(0, 5)
    const top = Math.max(...c.parts.map((p) => p.cy + p.sy / 2))
    expect(top).toBeCloseTo(70, 5)
    const atTop = c.parts.filter((p) => p.cy + p.sy / 2 > 69.9)
    expect(atTop.length).toBeGreaterThanOrEqual(1)
    for (const p of atTop) expect(p.cz).toBeGreaterThan(0) // the duct is at the back
  })

  it('table lamp: two lit shade drums above the body, a finial at the top', () => {
    const c = ctx(30, 30, 50)
    KITCHEN_LIGHTS_BUILDERS.tableLamp(c, shades)
    const lit = c.parts.filter((p) => p.emissive === true)
    expect(lit).toHaveLength(2)
    for (const d of lit) expect(d.cy).toBeGreaterThan(50 * 0.55)
    expect(Math.max(...lit.map((p) => p.sx))).toBeGreaterThan(30 * 0.7)
    const finial = c.parts.filter((p) => p.cy + p.sy / 2 > 49.9)
    expect(finial).toHaveLength(1)
    expect(finial[0].sx).toBeLessThan(30 * 0.3)
  })

  it('wall light: the plate is on the wall side (+z), the lit shade in front of it', () => {
    const c = ctx(20, 20, 30)
    KITCHEN_LIGHTS_BUILDERS.wallLight(c, shades)
    const plate = c.parts[0]
    expect(plate.cz).toBeGreaterThan(20 / 2 - 3)
    const lit = c.parts.filter((p) => p.emissive === true)
    expect(lit).toHaveLength(1)
    expect(lit[0].cz).toBeLessThan(plate.cz)
    // The shade stops short of the back plate.
    expect(lit[0].cz + lit[0].sx / 2).toBeLessThanOrEqual(plate.cz - plate.sz / 2 + EPS)
  })

  it('floor lamp: a base on the floor, a long pole, a shade that reaches the top', () => {
    const c = ctx(40, 40, 160)
    KITCHEN_LIGHTS_BUILDERS.floorLamp(c, shades)
    expect(c.parts[0].kind).toBe('cylinder') // the base disk
    expect(c.parts[0].cy - c.parts[0].sy / 2).toBeCloseTo(0, 5)
    expect(Math.max(...c.parts.map((p) => p.cy + p.sy / 2))).toBeCloseTo(160, 5)
    // The pole is the only metal part that is taller than half the lamp.
    expect(c.parts.filter((p) => p.color === shades.metal && p.sy > 80)).toHaveLength(1)
  })

  it('pendant light: the dome drums narrow towards the cord', () => {
    const c = ctx(40, 40, 80)
    KITCHEN_LIGHTS_BUILDERS.pendantLight(c, shades)
    const drums = c.parts.filter((p) => p.color === shades.base).sort((a, b) => a.cy - b.cy)
    expect(drums).toHaveLength(2)
    expect(drums[0].sx).toBeGreaterThan(drums[1].sx)
  })

  it('track light: each lit lens has a metal bezel directly above it', () => {
    const c = ctx(120, 10, 20)
    KITCHEN_LIGHTS_BUILDERS.trackLight(c, shades)
    const lenses = c.parts.filter((p) => p.emissive === true)
    expect(lenses).toHaveLength(4)
    for (const lens of lenses) {
      const lensTop = lens.cy + lens.sy / 2
      const bezel = c.parts.find(
        (p) => p.color === shades.metal && p.kind === 'cylinder' && Math.abs(p.cx - lens.cx) < EPS && Math.abs(p.cy - p.sy / 2 - lensTop) < 0.1,
      )
      expect(bezel).toBeDefined()
      expect(bezel!.sx).toBeGreaterThan(lens.sx)
    }
  })

  it('tall cabinet: has no dark oven parts, only doors and metal handles', () => {
    const c = ctx(60, 60, 210)
    KITCHEN_LIGHTS_BUILDERS.tallCabinet(c, shades)
    expect(c.parts.some((p) => p.color === shades.deep)).toBe(false) // no oven glass window, no control strip
    expect(c.parts.filter((p) => p.color === shades.light)).toHaveLength(2) // the two doors
  })

  it('tall unit: the oven window and strip stand behind the doors and in front of the oven plate', () => {
    const c = ctx(60, 60, 210)
    KITCHEN_LIGHTS_BUILDERS.tallUnit(c, shades)
    expect(c.parts.filter((p) => p.kind === 'roundedBox')).toHaveLength(2) // the two doors
    const doorFront = -30 + 0.7 // front plane of the doors
    const plateFront = doorFront + 0.9 // front plane of the oven plate
    const dark = c.parts.filter((p) => p.color === shades.deep)
    expect(dark.length).toBeGreaterThanOrEqual(2) // the glass window and the control strip
    for (const w of dark) {
      expect(w.cz - w.sz / 2).toBeGreaterThan(doorFront) // behind the door plane
      expect(w.cz - w.sz / 2).toBeLessThan(plateFront) // in front of the oven plate
    }
    // Three bar handles: bar plus two posts each.
    expect(c.parts.filter((p) => p.color === shades.metal)).toHaveLength(9)
  })
})
