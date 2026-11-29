import { describe, expect, it } from 'vitest'
import { deriveShades, partFootprint, shade, LIGHT_COLOR, type Ctx, type Radii } from '../furnitureSolids'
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

/** Top of a part above the item floor. A part turned on X (a leaf, a lying log) mixes sy and sz. */
function top(p: { cy: number; sy: number; sz: number; rotationX?: number }) {
  const ey = p.rotationX ? Math.abs(Math.cos(p.rotationX)) * p.sy + Math.abs(Math.sin(p.rotationX)) * p.sz : p.sy
  return p.cy + ey / 2
}

describe('LIVING_BUILDERS', () => {
  it('has exactly the 9 living-room and decor ids', () => {
    expect(Object.keys(LIVING_BUILDERS).sort()).toEqual(Object.keys(TYPICAL).sort())
  })


  it('keeps every part inside the item box at typical, tiny and odd sizes, and when flipped', () => {
    const EPS = 1e-6
    const sizes: [number, number, number][] = [[15, 15, 15], [15, 15, 1], [40, 30, 0], [200, 90, 5]]
    for (const id of Object.keys(TYPICAL) as Id[]) {
      for (const [W, D, H] of sizes) {
        for (const flip of [false, true]) {
          const c: Ctx = { W, D, H, lift: 0, flipX: flip, flipY: flip, parts: [], radii: [0, 0, 0, 0] }
          LIVING_BUILDERS[id](c, SHADES)
          expect(c.parts.length).toBeGreaterThanOrEqual(6)
          expect(c.parts.length).toBeLessThanOrEqual(40)
          for (const p of c.parts) {
            for (const v of [p.cx, p.cy, p.cz, p.sx, p.sy, p.sz]) expect(Number.isFinite(v)).toBe(true)
            const fx = partFootprint(p), ey = top(p) * 2 - p.cy * 2
            expect(p.cx - fx.x / 2).toBeGreaterThanOrEqual(-W / 2 - EPS)
            expect(p.cx + fx.x / 2).toBeLessThanOrEqual(W / 2 + EPS)
            expect(p.cz - fx.z / 2).toBeGreaterThanOrEqual(-D / 2 - EPS)
            expect(p.cz + fx.z / 2).toBeLessThanOrEqual(D / 2 + EPS)
            expect(p.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
            expect(p.cy + ey / 2).toBeLessThanOrEqual(H + EPS)
          }
        }
      }
    }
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

  it('ottoman: 4 feet, a rounded body, a welt seam and a button on the cushion top', () => {
    const parts = check('ottoman', 50, 50, 42)
    expect(parts.filter((p) => p.kind === 'roundedBox').length).toBeGreaterThanOrEqual(3)
    const feet = parts.filter((p) => top(p) < 4)
    expect(feet).toHaveLength(4)
    for (const f of feet) expect(Math.abs(f.cx)).toBeGreaterThan(15)
    // The last part is the button: on the axis, above the cushion, in a darker colour.
    const button = parts[parts.length - 1]
    expect(button.kind).toBe('cylinder')
    expect(button.cx).toBeCloseTo(0, 5)
    expect(button.cy).toBeGreaterThan(38)
    expect(button.color).not.toBe(parts[parts.length - 2].color)
    expect(top(button)).toBeGreaterThan(40)
    expect(top(button)).toBeLessThanOrEqual(42 + 1e-6)
  })

  it('recliner: the footrest pad is in front of the seat and lower than the seat cushion', () => {
    const parts = build('recliner', 90, 95, 100)
    const pads = parts.filter((p) => p.kind === 'roundedBox' && p.cz < -30 && p.sx > 40)
    expect(pads).toHaveLength(1)
    const pad = pads[0]
    const seat = parts.filter((p) => p.color === SHADES.light && p.cz > -20 && p.cz < 20 && p.sx > 40)[0]
    expect(top(pad)).toBeLessThan(seat.cy)
    // 2 metal links between the pad and the seat, both above the legs.
    const links = parts.filter((p) => p.color === SHADES.metal)
    expect(links).toHaveLength(2)
    for (const l of links) expect(l.cy).toBeGreaterThan(10)
  })

  it('chaiseLongue has one arm on the -x side, with a rounded roll, and a full-height back at +z', () => {
    const parts = build('chaiseLongue', 80, 170, 85)
    const arms = parts.filter((p) => p.kind === 'box' && p.cx < -20 && p.sy > 20)
    expect(arms).toHaveLength(1)
    // The roll on top of the arm is a cylinder lying along z (turned on X).
    const rolls = parts.filter((p) => p.kind === 'cylinder' && p.rotationX && p.cx < -20)
    expect(rolls).toHaveLength(1)
    expect(rolls[0].cy).toBeGreaterThan(arms[0].cy)
    const back = parts.filter((p) => top(p) > 84 && p.cz > 50)
    expect(back.length).toBeGreaterThanOrEqual(1)
  })

  it('pianos have one light key strip and black keys on it', () => {
    const keyStrip = shade(SHADES.base, 1.7)
    for (const id of ['piano', 'grandPiano'] as const) {
      const parts = check(id, ...TYPICAL[id])
      expect(parts.filter((p) => p.color === keyStrip).length).toBe(1)
      expect(parts.filter((p) => p.color === SHADES.deep && p.sy < 3).length).toBeGreaterThanOrEqual(10)
    }
  })

  it('grandPiano stands on 3 legs, each on a castor: 2 at the keyboard end, 1 under the tail', () => {
    const cylinders = build('grandPiano', 150, 180, 100).filter((p) => p.kind === 'cylinder')
    const legs = cylinders.filter((p) => p.cy > 20)
    expect(legs).toHaveLength(3)
    expect(legs.filter((p) => p.cz < 0)).toHaveLength(2)
    expect(legs.filter((p) => p.cz > 0)).toHaveLength(1)
    const castors = cylinders.filter((p) => p.cy < 10)
    expect(castors).toHaveLength(3)
    for (const c of castors) expect(c.cy + c.sy / 2).toBeLessThan(5)
  })

  it('fireplace: dark firebox set back from the front, a fire and logs inside, mantel at the top', () => {
    const parts = build('fireplace', 120, 40, 110)
    const deep = parts.filter((p) => p.color === SHADES.deep)
    expect(deep).toHaveLength(1)
    // The chamber starts behind the front face (-z) and stops before the back mass.
    const chamber = deep[0]
    expect(chamber.cz - chamber.sz / 2).toBeGreaterThan(-20)
    expect(chamber.cz + chamber.sz / 2).toBeLessThan(20)
    expect(chamber.cz).toBeGreaterThan(0)
    // A glowing fire and 2 logs lie inside the chamber, below its top.
    const fire = parts.filter((p) => p.emissive)
    expect(fire).toHaveLength(1)
    expect(fire[0].color).toBe(LIGHT_COLOR)
    expect(top(fire[0])).toBeLessThan(top(chamber))
    const logs = parts.filter((p) => p.kind === 'cylinder' && p.rotationX)
    expect(logs).toHaveLength(2)
    for (const l of logs) expect(Math.abs(l.cz - fire[0].cz)).toBeLessThan(2)
    // The hearth covers the whole footprint at the bottom, the mantel the whole footprint at the top.
    const hearth = parts.filter((p) => p.cy - p.sy / 2 < 1)
    expect(hearth).toHaveLength(1)
    expect(hearth[0].sx).toBeCloseTo(120, 5)
    expect(Math.max(...parts.map(top))).toBeCloseTo(110, 5)
  })

  it('tv: oval base, a neck behind the panel and a dark screen face in front of the panel', () => {
    const parts = build('tv', 120, 25, 75)
    const panel = parts.reduce((a, b) => (a.sx > b.sx ? a : b))
    const screen = parts.filter((p) => p.kind === 'box' && p.color === SHADES.deep)[0]
    expect(screen.sy).toBeGreaterThan(panel.sy * 0.9)
    expect(screen.cz).toBeLessThan(panel.cz)
    // 16:9 panel, its top just under the item height.
    expect(panel.sx / panel.sy).toBeCloseTo(16 / 9, 1)
    expect(top(panel)).toBeLessThanOrEqual(75)
    // The stand: an oval plate on the floor and a metal neck behind the panel (+z of it).
    const plate = parts.filter((p) => p.kind === 'cylinder' && p.cy - p.sy / 2 < 0.1)
    expect(plate).toHaveLength(1)
    const neck = parts.filter((p) => p.color === SHADES.metal && p.cz > panel.cz)[0]
    expect(neck).toBeDefined()
    expect(neck.cy + neck.sy / 2).toBeCloseTo(panel.cy - panel.sy / 2, 0)
    // A standby light on the front face.
    const led = parts.filter((p) => p.emissive)
    expect(led).toHaveLength(1)
    expect(led[0].cz).toBeLessThan(screen.cz)
  })

  it('radiator has many narrow columns between two full-width bars', () => {
    const parts = build('radiator', 80, 10, 60)
    const columns = parts.filter((p) => p.sx < 5 && p.sy > 20)
    expect(columns.length).toBeGreaterThanOrEqual(8)
    const bars = parts.filter((p) => p.sx > 79 && p.sy <= 6)
    expect(bars).toHaveLength(2)
    // The top bar closes the item at the height.
    expect(Math.max(...bars.map(top))).toBeCloseTo(60, 5)
  })

  it('radiator: 2 feet, a valve at one end and 2 wall brackets at the back (+z)', () => {
    const parts = check('radiator', 80, 10, 60)
    const feet = parts.filter((p) => p.cy - p.sy / 2 < 0.1)
    expect(feet).toHaveLength(2)
    for (const f of feet) expect(Math.abs(f.cx)).toBeGreaterThan(20)
    // Valve body and knob: on the axis, at the right end, at the bottom.
    const valve = parts.filter((p) => p.kind === 'cylinder')
    expect(valve).toHaveLength(2)
    for (const v of valve) expect(v.cx).toBeGreaterThan(30)
    for (const v of valve) expect(v.cy).toBeLessThan(20)
    // 2 brackets on the wall side, each narrower than a column pitch.
    const brackets = parts.filter((p) => p.color === SHADES.metal && p.cz > 2)
    expect(brackets).toHaveLength(2)
    for (const b of brackets) expect(b.sz).toBeLessThan(4)
  })

  it('plant: saucer, pot, dark soil and foliage that reaches the item height', () => {
    const parts = build('plant', 45, 45, 100)
    expect(parts.filter((p) => p.color === SHADES.deep).length).toBeGreaterThanOrEqual(1)
    expect(Math.max(...parts.map(top))).toBeCloseTo(100, 5)
    expect(parts.length).toBeGreaterThanOrEqual(20)
    // The pot stays in the lower quarter of the plant, the leaves are above it.
    const pot = parts.filter((p) => p.color === SHADES.deep)
    for (const p of pot) expect(top(p)).toBeLessThan(30)
    expect(parts.filter((p) => top(p) > 80).length).toBeGreaterThanOrEqual(2)
  })
})
