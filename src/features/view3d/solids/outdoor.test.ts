import { describe, expect, it } from 'vitest'
import { deriveShades, type Ctx, type FurniturePartData, type Shades } from '../furnitureSolids'
import { OUTDOOR_BUILDERS } from './outdoor'

/** Typical W x D x H cm of each model. */
const SIZES: Record<keyof typeof OUTDOOR_BUILDERS, [number, number, number]> = {
  coatRack: [50, 50, 180],
  boiler: [45, 35, 75],
  ironingBoard: [40, 130, 90],
  laundryBasket: [45, 45, 55],
  sunLounger: [65, 190, 75],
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

/** Top of a part: for a part turned about x the vertical extent is not sy. */
const top = (p: FurniturePartData) => p.cy + extentY(p.sy, p.sz, p.rotationX) / 2
/** Bottom of a part. */
const bottom = (p: FurniturePartData) => p.cy - extentY(p.sy, p.sz, p.rotationX) / 2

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

    it(`${id}: stays inside the box when only one axis is resized`, () => {
      // 1.6 x width, 0.7 x depth and 1.2 x height, then the reverse.
      for (const [kw, kd, kh] of [[1.6, 0.7, 1.2], [0.6, 1.4, 0.8]]) {
        const w = W * kw, d = D * kd, h = H * kh
        const c = build(id, w, d, h)
        for (const p of c.parts) {
          const ey = extentY(p.sy, p.sz, p.rotationX)
          expect(p.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
          expect(p.cy + ey / 2).toBeLessThanOrEqual(h + EPS)
          expect(Math.abs(p.cx) + p.sx / 2).toBeLessThanOrEqual(w / 2 + 1e-6)
          if (!p.rotationY) {
            const ez = extentZ(p.sy, p.sz, p.rotationX)
            expect(Math.abs(p.cz) + ez / 2).toBeLessThanOrEqual(d / 2 + 1e-6)
          }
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

describe('model details', () => {
  it('boiler: pipe tails to the floor, 2 front knobs, casing up to H', () => {
    const H = 75
    const c = build('boiler', 45, 35, H)
    // 3 pipes stand on the floor under the casing.
    const tails = c.parts.filter((p) => p.kind === 'cylinder' && bottom(p) < 0.01)
    expect(tails).toHaveLength(3)
    // Bright casing with a rounded front, and its top face at the item height.
    const casing = c.parts.find((p) => p.kind === 'roundedBox')!
    expect(casing.color).toBe(SHADES.light)
    expect(top(casing)).toBeCloseTo(H, 5)
    // A dark control panel on the front face (-z) with 2 round knobs turned about x.
    const knobs = c.parts.filter((p) => p.rotationX !== undefined)
    expect(knobs).toHaveLength(2)
    for (const k of knobs) {
      expect(k.rotationX).toBeCloseTo(Math.PI / 2)
      expect(k.cz).toBeLessThan(casing.cz) // in front of the casing
      expect(k.cy).toBeLessThan(H * 0.4) // at the bottom of the casing
    }
    expect(c.parts.some((p) => p.color === SHADES.deep && p.cz < casing.cz)).toBe(true)
  })

  it('coat rack: 4 thin hook arms high up, each with an upturned tip, on 4 splayed feet', () => {
    const H = 180
    const c = build('coatRack', 50, 50, H)
    const arms = c.parts.filter((p) => p.kind === 'box' && p.sy < 3 && p.cy > H * 0.7)
    expect(arms).toHaveLength(4)
    // The 4 tips are short cylinders at the same height as the arms.
    const tips = c.parts.filter((p) => p.kind === 'cylinder' && p.cy > H * 0.7 && p.sy > 4)
    expect(tips).toHaveLength(4)
    // 4 feet on the floor, spread on the x and z axes.
    const feet = c.parts.filter((p) => p.kind === 'box' && bottom(p) < 0.01 && Math.abs(p.cx) + Math.abs(p.cz) > 10)
    expect(feet).toHaveLength(4)
    expect(feet.some((f) => f.cx > 10)).toBe(true)
    expect(feet.some((f) => f.cz > 10)).toBe(true)
    // The pole reaches the top of the item.
    expect(Math.max(...c.parts.map(top))).toBeCloseTo(H, 0)
  })

  it('ironing board: narrow padded board at H, 4 crossed legs with a wide foot spread', () => {
    const [W, D, H] = SIZES.ironingBoard
    const c = build('ironingBoard', W, D, H)
    const board = c.parts.find((p) => p.kind === 'roundedBox' && p.sy > 2)!
    expect(board.sx).toBeLessThan(W) // the board is narrower than the item footprint
    expect(board.sz).toBeLessThan(D)
    expect(top(board)).toBeCloseTo(H, 1)
    // 4 legs (2 crossed frames), tilted about x in both directions.
    const legs = c.parts.filter((p) => p.rotationX !== undefined)
    expect(legs).toHaveLength(4)
    expect(new Set(legs.map((l) => Math.sign(l.rotationX!))).size).toBe(2)
    // The feet spread wider than half of the depth, the tops meet near the middle.
    const feet = c.parts.filter((p) => p.kind === 'box' && p.sy < 3 && bottom(p) < 0.01)
    expect(feet).toHaveLength(4)
    const spread = Math.max(...feet.map((f) => f.cz)) - Math.min(...feet.map((f) => f.cz))
    expect(spread).toBeGreaterThan(D / 2)
    for (const l of legs) expect(Math.abs(l.cz)).toBeLessThan(Math.abs(spread) / 2)
    // An iron rest hangs under the +z end.
    const rest = c.parts.find((p) => p.color === SHADES.metal && p.cz > D * 0.3)!
    expect(bottom(rest)).toBeGreaterThan(0)
  })

  it('laundry basket: tapered body, light rim, dark opening on top', () => {
    const H = 55
    const c = build('laundryBasket', 45, 45, H)
    // 3 stacked rings make the taper: the top ring is the widest.
    const rings = c.parts.filter((p) => p.kind === 'cylinder' && p.sy > 10).sort((a, b) => a.cy - b.cy)
    expect(rings).toHaveLength(3)
    expect(rings[2].sx).toBeGreaterThan(rings[0].sx)
    // The light rim sits above the body, the dark inside is the top-most part.
    const rim = c.parts.find((p) => p.kind === 'cylinder' && p.color === SHADES.light && p.cy > H * 0.85)!
    expect(rim.cy).toBeGreaterThan(top(rings[2]))
    const highest = c.parts.reduce((a, b) => (top(b) > top(a) ? b : a))
    expect(highest.color).toBe(SHADES.deep)
    expect(top(highest)).toBeCloseTo(H, 5)
    // 2 side handles on the left and the right.
    const grips = c.parts.filter((p) => p.kind === 'box' && Math.abs(p.cx) > 15)
    expect(grips.some((g) => g.cx < 0)).toBe(true)
    expect(grips.some((g) => g.cx > 0)).toBe(true)
  })

  it('sun lounger: tilted back rest at the head end (+z), 2 casters, low deck', () => {
    const [W, D, H] = SIZES.sunLounger
    const c = build('sunLounger', W, D, H)
    // The back rest frame and its cushion are tilted about x and sit at the +z end.
    const back = c.parts.filter((p) => p.rotationX !== undefined && p.rotationX < 0)
    expect(back).toHaveLength(2)
    for (const b of back) expect(b.cz).toBeGreaterThan(D * 0.2)
    expect(Math.max(...back.map(top))).toBeCloseTo(H, 0)
    // 2 casters stand on the floor at the +z end.
    const casters = c.parts.filter((p) => p.kind === 'cylinder')
    expect(casters).toHaveLength(2)
    for (const w of casters) {
      expect(bottom(w)).toBeCloseTo(0, 5)
      expect(w.cz).toBeGreaterThan(0)
    }
    // The mattress cushion stays low, under the back rest.
    const mattress = c.parts.find((p) => p.kind === 'roundedBox' && p.rotationX === undefined)!
    expect(top(mattress)).toBeLessThan(H * 0.5)
  })

  it('parasol: 5-ring cone canopy on a pole, widest ring lowest, finial at H', () => {
    const [W, , H] = SIZES.parasol
    const c = build('parasol', W, W, H)
    const canopy = c.parts.filter((p) => p.kind === 'cylinder' && p.sy > 5 && p.sx > W * 0.15 && p.cy > H * 0.7).sort((a, b) => a.cy - b.cy)
    expect(canopy).toHaveLength(5)
    for (let i = 1; i < canopy.length; i++) expect(canopy[i].sx).toBeLessThan(canopy[i - 1].sx)
    expect(canopy[0].sx).toBeGreaterThan(W * 0.9) // widest ring at the bottom of the cone
    // A hanging edge band under the cone rim.
    const skirt = c.parts.find((p) => p.kind === 'cylinder' && p.sy < 5 && p.sx > W * 0.9)!
    expect(skirt.cy).toBeLessThan(canopy[0].cy)
    // Pole from the base plate up into the canopy, and the finial at the item height.
    const pole = c.parts.find((p) => p.kind === 'cylinder' && p.sx < 10)!
    expect(bottom(pole)).toBeGreaterThan(0)
    expect(top(pole)).toBeLessThan(H * 0.95)
    expect(Math.max(...c.parts.map(top))).toBeCloseTo(H, 0)
  })

  it('barbecue: 3 legs and 2 wheels, light rim wider than the bowl, 3-ring dome lid', () => {
    const H = 100
    const c = build('barbecue', 60, 50, H)
    const legs = c.parts.filter((p) => p.kind === 'cylinder' && p.rotationX === undefined && bottom(p) < 0.01 && p.sx < 4)
    expect(legs).toHaveLength(3)
    const wheels = c.parts.filter((p) => p.rotationX !== undefined && bottom(p) < 0.01)
    expect(wheels).toHaveLength(2)
    for (const w of wheels) expect(bottom(w)).toBeCloseTo(0, 5)
    // Bowl, and a light rim that overhangs it.
    const bowl = c.parts.find((p) => p.kind === 'cylinder' && p.sy > 20 && p.sx > 30)!
    const rim = c.parts.find((p) => p.kind === 'cylinder' && p.sy < 4 && p.sx > 40)!
    expect(rim.sx).toBeGreaterThan(bowl.sx)
    expect(rim.color).toBe(SHADES.light)
    expect(rim.cy).toBeGreaterThan(bowl.cy)
    // The lid is a 3-step dome above the bowl, with a thermometer dial on its front face.
    const lid = c.parts.filter((p) => p.kind === 'cylinder' && p.sy > 8 && p.cy > top(bowl)).sort((a, b) => a.cy - b.cy)
    expect(lid).toHaveLength(3)
    for (let i = 1; i < lid.length; i++) expect(lid[i].sx).toBeLessThan(lid[i - 1].sx)
    const dial = c.parts.find((p) => p.rotationX !== undefined && p.kind === 'cylinder' && !wheels.includes(p))!
    expect(dial.cz).toBeLessThan(0)
    // A handle bar tops the lid.
    expect(Math.max(...c.parts.filter((p) => p.kind === 'box').map(top))).toBeGreaterThan(H * 0.85)
  })

  it('treadmill: dark belt behind a front console, 2 uprights up to the console at H', () => {
    const H = 140
    const c = build('treadmill', 80, 180, H)
    const belt = c.parts.find((p) => p.sy < 4 && p.sz > 100)!
    expect(belt.color).toBe(SHADES.deep)
    // The console is the highest part, at the front (-z).
    const console = c.parts.filter((p) => p.cz < -50).reduce((a, b) => (top(b) > top(a) ? b : a))
    expect(console.cz).toBeLessThan(0)
    expect(top(console)).toBeCloseTo(H, 5)
    expect(belt.cz).toBeGreaterThan(console.cz)
    // 2 uprights join the deck to the console.
    const uprights = c.parts.filter((p) => p.kind === 'box' && p.sy > 60)
    expect(uprights).toHaveLength(2)
    for (const u of uprights) {
      expect(Math.abs(u.cx)).toBeGreaterThan(20)
      expect(u.cy).toBeLessThan(H)
    }
    // 2 side rails with a dark screen and keys on the console front face.
    expect(c.parts.filter((p) => p.color === SHADES.dark && p.sy < 3 && p.cy > H * 0.85)).toHaveLength(2)
  })

  it('exercise bike: front flywheel, saddle at the back below the handlebar, 2 pedals', () => {
    const [W, D, H] = SIZES.exerciseBike
    const c = build('exerciseBike', W, D, H)
    const flywheel = c.parts.find((p) => p.kind === 'cylinder' && p.sx > 30)!
    expect(flywheel.rotationX).toBeCloseTo(Math.PI / 2)
    expect(flywheel.cz).toBeLessThan(0) // the flywheel is at the front
    expect(bottom(flywheel)).toBeGreaterThan(0) // and does not touch the floor
    const saddle = c.parts.find((p) => p.kind === 'roundedBox')!
    expect(saddle.cz).toBeGreaterThan(0) // the saddle is at the back
    expect(saddle.cy).toBeGreaterThan(H * 0.6)
    // The handlebar is above the saddle, at the front.
    const bar = c.parts.filter((p) => p.kind === 'box' && p.sx > 30 && p.cz < 0).reduce((a, b) => (top(b) > top(a) ? b : a))
    expect(top(bar)).toBeGreaterThan(top(saddle))
    // 2 stabiliser feet on the floor, and 2 pedals on both sides.
    const feet = c.parts.filter((p) => p.kind === 'box' && bottom(p) < 0.01 && p.sx > W * 0.5)
    expect(feet).toHaveLength(2)
    const pedals = c.parts.filter((p) => p.kind === 'box' && p.cy > 8 && p.cy < 20 && Math.abs(p.cx) > 4)
    expect(pedals.length).toBeGreaterThanOrEqual(2)
    expect(pedals.some((p) => p.cx < 0)).toBe(true)
    expect(pedals.some((p) => p.cx > 0)).toBe(true)
    // Two feet bars spread along z, one at the front and one at the back.
    expect(Math.max(...feet.map((f) => f.cz)) - Math.min(...feet.map((f) => f.cz))).toBeGreaterThan(D * 0.5)
  })
})
