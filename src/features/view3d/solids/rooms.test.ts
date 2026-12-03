import { describe, expect, it } from 'vitest'
import { MIRROR_COLOR, deriveShades, partFootprint, shade, type Ctx } from '../furnitureSolids'
import { ROOMS_BUILDERS } from './rooms'

/** Typical size W x D x H in cm for each model (from the task table). */
const SIZES: Record<keyof typeof ROOMS_BUILDERS, [number, number, number]> = {
  bunkBed: [100, 205, 160],
  dressingTable: [100, 45, 140],
  changingTable: [80, 50, 95],
  mirrorWardrobe: [100, 60, 210],
  wallMirror: [60, 3, 90],
  roundMirror: [60, 3, 60],
  floorMirror: [60, 40, 170],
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

  // ---- key details of the improved models ----

  it('cornerBath: the rim ring is open over the basin, and 3 chords follow the curve', () => {
    const c = build('cornerBath', SIZES.cornerBath)
    const H = SIZES.cornerBath[2]
    const rim = c.parts.filter((p) => Math.abs(p.cy + p.sy / 2 - H) < 0.01)
    // 4 straight bands (back, left, front, right) and 3 chords round the front-right curve.
    expect(rim).toHaveLength(7)
    expect(rim.filter((p) => p.rotationY !== undefined)).toHaveLength(3)
    // No rim part covers the middle of the tub: the basin floor is visible from above.
    for (const p of rim) expect(Math.min(p.sx, p.sz)).toBeLessThan(SIZES.cornerBath[0] * 0.2)
    // The interior floor (a light rounded plate) is well below the rim.
    const floor = c.parts.find((p) => p.kind === 'roundedBox' && p.sy <= 1.5)
    expect(floor).toBeDefined()
    expect(floor!.cy + floor!.sy / 2).toBeLessThan(H - 20)
  })

  it('bidet: a recessed basin, a wide back deck and a mixer tap under the item height', () => {
    const c = build('bidet', SIZES.bidet) // 38 x 55 x 40
    const H = SIZES.bidet[2]
    const shades = deriveShades('#4b5563')
    const rimTop = Math.max(...c.parts.filter((p) => p.color === shades.light).map((p) => p.cy + p.sy / 2))
    // The basin floor plate sits 5 cm or more below the rim: the bowl is open from above.
    const plate = c.parts.find((p) => p.kind === 'roundedBox' && p.sy <= 2 && p.sx > SIZES.bidet[0] * 0.7)
    expect(plate).toBeDefined()
    expect(rimTop - (plate!.cy + plate!.sy / 2)).toBeGreaterThanOrEqual(5)
    // 4 metal tap parts stand on the back deck (+z) and none of them passes H.
    const tap = c.parts.filter((p) => p.color === shades.metal && p.cy - p.sy / 2 >= rimTop - 0.01)
    expect(tap.length).toBeGreaterThanOrEqual(3)
    for (const p of tap) {
      expect(p.cz).toBeGreaterThan(0)
      expect(p.cy + p.sy / 2).toBeLessThanOrEqual(H + 1e-6)
    }
    expect(rimTop).toBeLessThan(H) // the tap has room above the rim
  })

  it('bunkBed: 1 pillow per bunk at the head end (+z) and a 2-stile ladder at the foot (-z)', () => {
    const c = build('bunkBed', SIZES.bunkBed)
    const D = SIZES.bunkBed[1]
    const pillow = shade(deriveShades('#4b5563').base, 1.45)
    const pillows = c.parts.filter((p) => p.color === pillow)
    expect(pillows).toHaveLength(2)
    for (const p of pillows) expect(p.cz).toBeGreaterThan(D * 0.25)
    // The ladder stands at the foot end and reaches the upper bunk.
    const stiles = c.parts.filter((p) => p.kind === 'cylinder' && p.cz < -D * 0.4 && p.sy > SIZES.bunkBed[2] * 0.5)
    expect(stiles).toHaveLength(2)
    // 3 guard-rail spindles on each long side of the upper bunk.
    const spindles = c.parts.filter((p) => p.kind === 'box' && p.sx < 3 && p.sy > 5 && p.sy < 25 && Math.abs(p.cx) > SIZES.bunkBed[0] * 0.4)
    expect(spindles).toHaveLength(6)
  })

  it('lDesk: two tops in an L, 4 leg posts and a 3-front drawer pedestal', () => {
    const c = build('lDesk', SIZES.lDesk)
    const H = SIZES.lDesk[2]
    const tops = c.parts.filter((p) => p.kind === 'box' && Math.abs(p.cy + p.sy / 2 - H) < 0.01)
    expect(tops).toHaveLength(2) // the cable grommet also reaches H, but it is a cylinder
    const back = tops.find((p) => p.sz < SIZES.lDesk[1] / 2)!
    const ret = tops.find((p) => p !== back)!
    // The return runs the full depth at -x, the back run is full width along +z.
    expect(ret.cx).toBeLessThan(0)
    expect(ret.sz).toBeGreaterThan(SIZES.lDesk[1] * 0.5)
    expect(back.sx).toBeCloseTo(SIZES.lDesk[0], 5)
    const legs = c.parts.filter((p) => p.cy - p.sy / 2 < 0.01 && p.sy > H * 0.8 && p.sx < SIZES.lDesk[0] * 0.1)
    expect(legs).toHaveLength(4)
    const fronts = c.parts.filter((p) => p.sz <= 1.3 && p.cz > 0 && p.cz < SIZES.lDesk[1] / 4 && p.sx > 20 && p.sy > 5)
    expect(fronts).toHaveLength(3)
  })

  it('monitor: one rounded foot plate on the floor and a thin panel at the top', () => {
    const c = build('monitor', SIZES.monitor)
    const floor = c.parts.filter((p) => p.cy - p.sy / 2 < 1)
    expect(floor).toHaveLength(1)
    expect(floor[0].kind).toBe('roundedBox')
    const top = c.parts.filter((p) => Math.abs(p.cy + p.sy / 2 - SIZES.monitor[2]) < 0.01)
    expect(top).toHaveLength(1)
    expect(top[0].sz).toBeLessThan(4) // a thin flat panel
    expect(top[0].sx).toBeGreaterThan(SIZES.monitor[0] * 0.8)
  })

  it('towelRail: 2 collectors, a ladder of bars and brackets that reach the wall at +z', () => {
    const c = build('towelRail', SIZES.towelRail)
    const D = SIZES.towelRail[1]
    const collectors = c.parts.filter((p) => p.kind === 'cylinder' && p.sy > SIZES.towelRail[2] * 0.8)
    expect(collectors).toHaveLength(2)
    for (const p of collectors) expect(Math.abs(p.cx)).toBeGreaterThan(SIZES.towelRail[0] * 0.35)
    const bars = c.parts.filter((p) => p.kind === 'box' && p.sx > SIZES.towelRail[0] * 0.8)
    expect(bars.length).toBeGreaterThanOrEqual(6)
    const brackets = c.parts.filter((p) => p.cz + p.sz / 2 > D / 2 - 0.51)
    expect(brackets.length).toBeGreaterThanOrEqual(2)
  })

  it('showerScreen: a floor channel and a wall profile at -x, and a handle bar on the free side', () => {
    const c = build('showerScreen', SIZES.showerScreen)
    const channel = c.parts.filter((p) => p.color === deriveShades('#4b5563').metal && p.cy - p.sy / 2 < 0.5 && p.cy + p.sy / 2 < 5)
    expect(channel.length).toBeGreaterThanOrEqual(1) // the floor channel starts on the floor
    const profile = c.parts.find((p) => p.cx < -SIZES.showerScreen[0] * 0.4 && p.sy > SIZES.showerScreen[2] * 0.9)
    expect(profile).toBeDefined()
    // The handle bar hangs in the middle height range, near the free (+x) edge.
    const handle = c.parts.filter((p) => p.kind === 'box' && p.cx > SIZES.showerScreen[0] * 0.25 && p.cz < 0 && p.sy > 20 && p.sy < 60)
    expect(handle.length).toBeGreaterThanOrEqual(1)
  })

  it('filingCabinet: 3 fronts with pulls that stand proud, under a top slab', () => {
    const c = build('filingCabinet', SIZES.filingCabinet)
    const D = SIZES.filingCabinet[1], H = SIZES.filingCabinet[2]
    const top = c.parts.filter((p) => Math.abs(p.cy + p.sy / 2 - H) < 0.01 && p.sz > D * 0.9)
    expect(top.length).toBe(1)
    const metal = deriveShades('#4b5563').metal
    const bars = c.parts.filter((p) => p.color === metal && p.sy < 2 && p.sx > SIZES.filingCabinet[0] * 0.3)
    expect(bars.length).toBeGreaterThanOrEqual(3)
    for (const p of bars) expect(p.cz - p.sz / 2).toBeLessThanOrEqual(-D / 2 + 0.01)
  })

  it('changingTable: 4 castors, 3 drawers and a mat that sits below the rim', () => {
    const c = build('changingTable', SIZES.changingTable)
    const H = SIZES.changingTable[2]
    const castors = c.parts.filter((p) => p.kind === 'cylinder' && p.cy - p.sy / 2 < 0.01)
    expect(castors).toHaveLength(4)
    const mat = c.parts.find((p) => p.kind === 'roundedBox')!
    expect(mat).toBeDefined()
    expect(H - (mat.cy + mat.sy / 2)).toBeGreaterThan(2) // a recessed pad inside the rim
    const metal = deriveShades('#4b5563').metal
    expect(c.parts.filter((p) => p.color === metal && p.cz < 0)).toHaveLength(3)
  })

  it('dressingTable: 2 drawers with knobs and a framed mirror above the top', () => {
    const c = build('dressingTable', SIZES.dressingTable)
    const H = SIZES.dressingTable[2]
    const panel = c.parts.find((p) => p.mirror === true)!
    expect(panel).toBeDefined()
    expect(panel.color).toBe(MIRROR_COLOR)
    expect(panel.cz).toBeGreaterThan(0) // the mirror stands at the back (+z)
    expect(panel.cy + panel.sy / 2).toBeLessThanOrEqual(H)
    // 4 frame bars round the panel, all above the table top.
    const frame = c.parts.filter((p) => p.color === deriveShades('#4b5563').dark && p.cy > SIZES.dressingTable[2] * 0.4)
    expect(frame.length).toBeGreaterThanOrEqual(4)
  })

  it('mirrorWardrobe: 2 doors, 2 mirror faces and 2 pulls near the middle', () => {
    const c = build('mirrorWardrobe', SIZES.mirrorWardrobe)
    const faces = c.parts.filter((p) => p.mirror === true)
    for (const p of faces) expect(p.color).toBe(MIRROR_COLOR)
    expect(faces).toHaveLength(2)
    for (const p of faces) expect(Math.abs(p.cx)).toBeGreaterThan(SIZES.mirrorWardrobe[0] * 0.2)
    const metal = deriveShades('#4b5563').metal
    const pulls = c.parts.filter((p) => p.color === metal && p.sy > SIZES.mirrorWardrobe[2] * 0.1)
    expect(pulls).toHaveLength(2)
    for (const p of pulls) expect(Math.abs(p.cx)).toBeLessThan(SIZES.mirrorWardrobe[0] * 0.2)
  })

  it('wallMirror: a back board on the wall, 4 frame bars and a mirror panel behind the bar faces', () => {
    const c = build('wallMirror', SIZES.wallMirror) // 60 x 3 x 90
    const [W, D, H] = SIZES.wallMirror
    const glass = c.parts.filter((p) => p.mirror === true)
    expect(glass).toHaveLength(1)
    expect(glass[0].color).toBe(MIRROR_COLOR)
    // The back board covers the full width and height, at the back (+z).
    const board = c.parts.find((p) => p.cz > 0 && Math.abs(p.cy - H / 2) < 0.01)!
    expect(board.sx).toBeCloseTo(W, 5)
    expect(board.sy).toBeCloseTo(H, 5)
    expect(board.mirror).toBeUndefined()
    expect(board.cz + board.sz / 2).toBeCloseTo(D / 2, 5) // flush with the back edge (the wall)
    // The 4 frame bars stand in front of the back board (-z) and the glass is behind their front face.
    const bars = c.parts.filter((p) => p.color === deriveShades('#4b5563').base)
    expect(bars).toHaveLength(4)
    for (const b of bars) expect(b.cz).toBeLessThan(board.cz)
    expect(glass[0].cz - glass[0].sz / 2).toBeGreaterThan(Math.min(...bars.map((b) => b.cz - b.sz / 2)))
    expect(c.parts).toHaveLength(6)
  })

  it('roundMirror: 3 discs lying on z, the glass in front of the frame and the same centre height', () => {
    const c = build('roundMirror', SIZES.roundMirror) // 60 x 3 x 60
    const [W, , H] = SIZES.roundMirror
    const discs = c.parts.filter((p) => Math.abs((p.rotationX ?? 0) - Math.PI / 2) < 1e-9)
    expect(discs).toHaveLength(3)
    const glass = discs.find((p) => p.mirror === true)!
    expect(glass.color).toBe(MIRROR_COLOR)
    // The frame disc is the full diameter of the short side; the glass is smaller and in front (-z).
    const frame = discs.filter((p) => p !== glass && p.color !== deriveShades('#4b5563').dark)[0]
    expect(frame.sx).toBeCloseTo(Math.min(W, H), 5)
    expect(glass.sx).toBeLessThan(frame.sx)
    expect(glass.cz).toBeLessThan(frame.cz)
    // All 3 are centred at half the item height (the disc faces -z and +z).
    for (const d of discs) expect(d.cy).toBeCloseTo(H / 2, 5)
  })

  it('floorMirror: 2 feet on the floor, 2 posts to H and a framed mirror face at the front', () => {
    const c = build('floorMirror', SIZES.floorMirror) // 60 x 40 x 170
    const [, D, H] = SIZES.floorMirror
    const glass = c.parts.filter((p) => p.mirror === true)
    expect(glass).toHaveLength(1)
    expect(glass[0].color).toBe(MIRROR_COLOR)
    // The glass face looks at the front (-z), centred on z = 0.
    expect(glass[0].cz).toBeLessThan(0)
    // 2 feet along z on the floor, and 2 posts that reach the item height.
    const dark = deriveShades('#4b5563').dark
    const feet = c.parts.filter((p) => p.color === dark && p.cz - p.sy / 2 < 0.01 && p.sz > p.sx)
    expect(feet).toHaveLength(2)
    for (const f of feet) expect(f.sz).toBeLessThanOrEqual(D + 1e-6)
    const posts = c.parts.filter((p) => p.color === deriveShades('#4b5563').base && p.cy + p.sy / 2 > H - 1)
    expect(posts.length).toBeGreaterThanOrEqual(2)
    // The glass starts well above the floor, like a framed cheval mirror.
    expect(glass[0].cy - glass[0].sy / 2).toBeGreaterThan(4)
  })

  it('vanityUnit: a worktop round a hole, an inset bowl and a tap below the item height', () => {
    const c = build('vanityUnit', SIZES.vanityUnit) // 80 x 46 x 85
    const H = SIZES.vanityUnit[2]
    const shades = deriveShades('#4b5563')
    const topY = Math.max(...c.parts.filter((p) => p.color === shades.light).map((p) => p.cy + p.sy / 2))
    expect(topY).toBeLessThanOrEqual(H)
    // 4 worktop slabs round the bowl hole.
    const slabs = c.parts.filter((p) => p.color === shades.light && Math.abs(p.cy + p.sy / 2 - topY) < 0.01)
    expect(slabs).toHaveLength(4)
    // An inset metal bowl with a floor well below the worktop.
    const floor = c.parts.find((p) => p.kind === 'box' && p.sy <= 1.5 && p.sz > 10 && p.cy + p.sy / 2 < topY - 5)
    expect(floor).toBeDefined()
    // The tap stands on the back deck and none of its parts passes H.
    const tap = c.parts.filter((p) => p.color === shades.metal && p.cy - p.sy / 2 >= topY - 0.01)
    expect(tap.length).toBeGreaterThanOrEqual(3)
    for (const p of tap) expect(p.cy + p.sy / 2).toBeLessThanOrEqual(H + 1e-6)
  })
})

