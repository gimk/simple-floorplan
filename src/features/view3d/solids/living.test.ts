import { describe, expect, it } from 'vitest'
import { deriveShades, shade, type Ctx, type Radii } from '../furnitureSolids'
import { LIVING_BUILDERS } from './living'

type Id = keyof typeof LIVING_BUILDERS

/** Typical W x D x H in cm, from the task table. */
const TYPICAL: Record<Id, [number, number, number]> = {
  ottoman: [50, 50, 42],
  recliner: [90, 95, 100],
  chaiseLongue: [80, 170, 85],
  piano: [150, 60, 125],
  grandPiano: [150, 180, 100],
  fireplace: [120, 40, 110],
  tv: [120, 25, 75],
  radiator: [80, 10, 60],
  plant: [45, 45, 100],
}

const SHADES = deriveShades('#4b5563')

function build(id: Id, W: number, D: number, H: number) {
  const c: Ctx = { W, D, H, lift: 0, flipX: false, flipY: false, parts: [], radii: [0, 0, 0, 0] as Radii }
  LIVING_BUILDERS[id](c, SHADES)
  return c.parts
}

function check(id: Id, W: number, D: number, H: number) {
  const parts = build(id, W, D, H)
  expect(parts.length).toBeGreaterThanOrEqual(3)
  expect(parts.length).toBeLessThanOrEqual(60)
  for (const p of parts) {
    for (const v of [p.cx, p.cy, p.cz, p.sx, p.sy, p.sz]) expect(Number.isFinite(v)).toBe(true)
    expect(p.sx).toBeGreaterThan(0)
    expect(p.sy).toBeGreaterThan(0)
    expect(p.sz).toBeGreaterThan(0)
    expect(p.color).toMatch(/^#[0-9a-f]{6}$/)
    expect(Math.abs(p.cx)).toBeLessThanOrEqual(W / 2 + 1e-6)
    expect(p.cy).toBeGreaterThanOrEqual(0)
    expect(p.cy).toBeLessThanOrEqual(H + 1e-6)
    expect(Math.abs(p.cz)).toBeLessThanOrEqual(D / 2 + 1e-6)
    if (p.cornerRadiiCm) for (const r of p.cornerRadiiCm) expect(r).toBeGreaterThanOrEqual(0)
  }
  return parts
}

describe('LIVING_BUILDERS', () => {
  it('has exactly the 9 living-room and decor ids', () => {
    expect(Object.keys(LIVING_BUILDERS).sort()).toEqual(Object.keys(TYPICAL).sort())
  })

  for (const id of Object.keys(TYPICAL) as Id[]) {
    it(`${id}: builds valid parts at its typical size`, () => {
      const [W, D, H] = TYPICAL[id]
      check(id, W, D, H)
    })

    it(`${id}: builds valid parts when resized`, () => {
      const [W, D, H] = TYPICAL[id]
      check(id, W * 1.6, D * 0.7, H * 1.2)
      check(id, Math.max(20, W * 0.6), Math.max(20, D * 0.6), Math.max(20, H * 0.6))
    })
  }

  it('ottoman is a rounded pouf on 4 feet with a lighter top', () => {
    const parts = check('ottoman', 50, 50, 42)
    expect(parts.filter((p) => p.kind === 'roundedBox').length).toBeGreaterThanOrEqual(2)
    const top = parts[parts.length - 1]
    expect(top.color).not.toBe(parts[parts.length - 2].color)
  })

  it('recliner has a footrest pad in front of the seat, lower than it', () => {
    const parts = build('recliner', 90, 95, 100)
    const front = parts.filter((p) => p.cz < 0)
    expect(front.length).toBeGreaterThan(0)
    const pad = front.reduce((a, b) => (a.cy < b.cy ? a : b))
    expect(pad.cz).toBeLessThan(0)
    expect(pad.cy).toBeLessThan(42)
  })

  it('chaiseLongue has one arm on the -x side and a full-height back at +z', () => {
    const parts = build('chaiseLongue', 80, 170, 85)
    const arms = parts.filter((p) => p.kind === 'box' && p.cx < -20 && p.sy > 20)
    expect(arms.length).toBe(1)
    const back = parts.filter((p) => p.cy + p.sy / 2 > 84 && p.cz > 50)
    expect(back.length).toBeGreaterThanOrEqual(1)
  })

  it('pianos have a light key strip and 3 grand-piano legs', () => {
    const keyStrip = shade(SHADES.base, 1.7)
    for (const id of ['piano', 'grandPiano'] as const) {
      const parts = check(id, ...TYPICAL[id])
      expect(parts.filter((p) => p.color === keyStrip).length).toBe(1)
    }
    const legs = build('grandPiano', 150, 180, 100).filter((p) => p.kind === 'cylinder')
    expect(legs).toHaveLength(3)
    for (const leg of legs) expect(leg.cy).toBeGreaterThan(20)
  })

  it('fireplace has a dark firebox set back from the front and a mantel at the top', () => {
    const parts = build('fireplace', 120, 40, 110)
    const deep = parts.filter((p) => p.color === SHADES.deep)
    expect(deep.length).toBeGreaterThanOrEqual(1)
    for (const p of deep) expect(p.cz).toBeGreaterThan(0)
    expect(Math.max(...parts.map((p) => p.cy + p.sy / 2))).toBeCloseTo(110, 5)
  })

  it('tv has a dark screen face in front of a frame panel', () => {
    const parts = build('tv', 120, 25, 75)
    const panel = parts.reduce((a, b) => (a.sx > b.sx ? a : b))
    const screen = parts.filter((p) => p.kind === 'box' && p.color === SHADES.deep)[0]
    expect(screen.sy).toBeGreaterThan(panel.sy * 0.9)
    expect(screen.cz).toBeLessThan(panel.cz)
  })

  it('radiator has many narrow columns between two full-width bars', () => {
    const parts = build('radiator', 80, 10, 60)
    const columns = parts.filter((p) => p.sx < 5 && p.sy > 20)
    expect(columns.length).toBeGreaterThanOrEqual(8)
    const bars = parts.filter((p) => p.sx > 79 && p.sy <= 6)
    expect(bars.length).toBe(2)
  })

  it('plant has a pot, a soil disk and foliage up to the top', () => {
    const parts = build('plant', 45, 45, 100)
    const pot = parts.filter((p) => p.color === SHADES.deep)
    expect(pot.length).toBeGreaterThanOrEqual(1)
    expect(Math.max(...parts.map((p) => p.cy + p.sy / 2))).toBeCloseTo(100, 5)
    expect(parts.length).toBeGreaterThanOrEqual(6)
  })
})
