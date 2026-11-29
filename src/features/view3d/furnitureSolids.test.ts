import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../furniture/presets'
import { FURNITURE_MODELS, type FurnitureItem, type FurnitureModel } from '../../model/types'
import { RUG_LIFT_CM, RUG_MAX_HEIGHT_CM } from './buildScene'
import { deriveShades, furnitureArchetype, furnitureParts, partFootprint } from './furnitureSolids'
import type { FurnitureArchetype, FurniturePartData } from './furnitureSolids'

/**
 * How far the parts of a model may rise above the item height (the sink tap, the cooker burners).
 * The item height stays the worktop height for every kitchen base unit.
 */
const OVER_TOP_CM: Partial<Record<FurnitureArchetype, number>> = { sink: 30, cooker: 2 }

const EXPECTED: Record<string, FurnitureArchetype> = {
  bed: 'bed', 'single-bed': 'bed', 'bed-140': 'bed', 'bed-180': 'bed', 'baby-cot': 'cot', 'bedside-table': 'pedestal',
  sofa: 'sofa', armchair: 'sofa', 'sofa-2': 'sofa', 'corner-sofa': 'cornerSofa', 'dining-chair': 'chair', 'office-chair': 'officeChair',
  'dining-table': 'table', 'round-table': 'roundTable', 'coffee-table': 'table', desk: 'desk', 'dining-table-4': 'table', 'side-table': 'roundTable',
  wardrobe: 'tallStorage', bookshelf: 'bookshelf', 'chest-of-drawers': 'lowStorage', sideboard: 'lowStorage', 'tv-unit': 'tvUnit', 'shoe-cabinet': 'tallStorage', 'toy-chest': 'toyChest',
  'kitchen-counter': 'counter', 'base-cabinet-60': 'counter', 'sink-unit': 'sink', cooker: 'cooker', dishwasher: 'appliance', 'kitchen-washing-machine': 'drumAppliance', fridge: 'appliance',
  'american-fridge': 'americanFridge', 'kitchen-island': 'counter', bathtub: 'bathtub', 'shower-tray': 'shower', toilet: 'toilet',
  washbasin: 'basin', 'double-washbasin': 'basin', 'washing-machine': 'drumAppliance', dryer: 'drumAppliance',
  rug: 'rug', 'rug-160': 'rug', 'round-rug': 'rug',
  'man-idle': 'personStand', 'man-walk': 'personWalk', 'man-sit': 'personSit',
  'woman-idle': 'personStand', 'woman-walk': 'personWalk', 'woman-sit': 'personSit',
  'child-idle': 'personStand', 'child-walk': 'personWalk', 'child-sit': 'personSitFloor',
  'bunk-bed': 'bunkBed', 'changing-table': 'changingTable', 'dressing-table': 'dressingTable', 'mirror-wardrobe': 'mirrorWardrobe',
  recliner: 'recliner', 'chaise-longue': 'chaiseLongue', ottoman: 'ottoman', bench: 'bench', 'bar-stool': 'barStool',
  'extending-table': 'table', 'console-table': 'table',
  'wall-pegboard': 'pegboard', 'wall-cabinet': 'wallCabinet', 'tall-unit': 'tallUnit', 'range-hood': 'rangeHood', 'corner-cabinet': 'counter',
  'kitchen-trolley': 'kitchenTrolley', freezer: 'appliance',
  bidet: 'bidet', 'towel-rail': 'towelRail', 'vanity-unit': 'vanityUnit', 'corner-bath': 'cornerBath', 'shower-screen': 'showerScreen',
  tv: 'tv', radiator: 'radiator', fireplace: 'fireplace', piano: 'piano', 'grand-piano': 'grandPiano',
  'l-desk': 'lDesk', monitor: 'monitor', 'filing-cabinet': 'filingCabinet', 'printer-stand': 'pedestal',
  'coat-rack': 'coatRack', boiler: 'boiler', 'ironing-board': 'ironingBoard', 'laundry-basket': 'laundryBasket',
  'floor-lamp': 'floorLamp', 'table-lamp': 'tableLamp', 'pendant-light': 'pendantLight', 'ceiling-light': 'ceilingLight',
  'wall-light': 'wallLight', chandelier: 'chandelier', 'track-light': 'trackLight',
  'garden-table': 'table', 'garden-chair': 'chair', 'outdoor-sofa': 'sofa', 'sun-lounger': 'sunLounger',
  parasol: 'parasol', barbecue: 'barbecue', bicycle: 'bicycle', treadmill: 'treadmill', 'exercise-bike': 'exerciseBike',
  plant: 'plant',
}

function item(p: (typeof FURNITURE_PRESETS)[number], extra: Partial<FurnitureItem> = {}): FurnitureItem {
  return {
    id: p.id, name: p.name, shape: p.shape, xCm: 0, yCm: 0, widthCm: p.widthCm, depthCm: p.depthCm,
    rotationDeg: 0, color: '#6b8fb5', heightCm: p.heightCm, ...(p.model ? { model: p.model } : {}), ...extra,
  }
}
const radii = [0, 0, 0, 0] as [number, number, number, number]
const EPS = 1e-6

describe('furnitureSolids', () => {
  it('covers all 106 presets in the expected map', () => {
    expect(FURNITURE_PRESETS).toHaveLength(106)
    expect(Object.keys(EXPECTED).sort()).toEqual(FURNITURE_PRESETS.map((p) => p.id).sort())
  })

  for (const p of FURNITURE_PRESETS) {
    it(`${p.id}: archetype, valid parts, strictly inside the bounds`, () => {
      const f = item(p)
      const h = p.heightCm ?? 0
      const kind = furnitureArchetype(f, h)
      expect(kind).toBe(EXPECTED[p.id])
      expect(kind).not.toBe('box')
      const parts = furnitureParts(f, h, radii)
      expect(parts.length).toBeGreaterThanOrEqual(1)
      const lift = h <= RUG_MAX_HEIGHT_CM ? RUG_LIFT_CM : 0
      // A tap or a burner may rise above the item height; no other part may.
      const over = OVER_TOP_CM[kind] ?? 0
      for (const part of parts) {
        expect(part.color).toMatch(/^#[0-9a-f]{6}$/)
        // A rotated part on X mixes y and z sizes for its vertical extent.
        const rx = part.rotationX ?? 0
        const ey = rx ? Math.abs(Math.cos(rx)) * part.sy + Math.abs(Math.sin(rx)) * part.sz : part.sy
        const { x: fx, z: ez } = partFootprint(part)
        expect(part.cx - fx / 2).toBeGreaterThanOrEqual(-p.widthCm / 2 - EPS)
        expect(part.cx + fx / 2).toBeLessThanOrEqual(p.widthCm / 2 + EPS)
        expect(part.cy - ey / 2).toBeGreaterThanOrEqual(lift - EPS)
        expect(part.cy + ey / 2).toBeLessThanOrEqual(lift + h + over + EPS)
        expect(part.cz - ez / 2).toBeGreaterThanOrEqual(-p.depthCm / 2 - EPS)
        expect(part.cz + ez / 2).toBeLessThanOrEqual(p.depthCm / 2 + EPS)
        expect(part.sx).toBeGreaterThan(0)
      }
    })
  }

  it('gives at least one part for every model of FURNITURE_MODELS except box', () => {
    for (const model of FURNITURE_MODELS) {
      if (model === 'box') continue
      const f: FurnitureItem = {
        id: model, name: 'Thing', shape: 'rect', xCm: 0, yCm: 0, widthCm: 90, depthCm: 70,
        rotationDeg: 0, color: '#6b8fb5', heightCm: 80, model,
      }
      expect(furnitureArchetype(f, 80)).toBe(model)
      expect(furnitureParts(f, 80, radii).length).toBeGreaterThanOrEqual(1)
    }
  })

  it('reads the new names, with the specific rule before the general one', () => {
    const n = (name: string) => furnitureArchetype({ name }, 80)
    expect(n('Bunk Bed')).toBe('bunkBed')
    expect(n('Bed')).toBe('bed')
    expect(n('Table Lamp')).toBe('tableLamp')
    expect(n('Corner Bath')).toBe('cornerBath')
    expect(n('Exercise Bike')).toBe('exerciseBike')
    expect(n('Bicycle')).toBe('bicycle')
    expect(n('TV Unit')).toBe('tvUnit')
    expect(n('TV')).toBe('tv')
    expect(n('Towel Rail')).toBe('towelRail')
    expect(n('Shower Screen')).toBe('showerScreen')
  })

  it('uses 1 pillow under 110 cm and 2 pillows from 110 cm', () => {
    const pillows = (id: string) => {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const frameTop = (p.heightCm ?? 0) * 0.72
      return furnitureParts(item(p), p.heightCm ?? 0, radii).filter((x) => Math.abs(x.cy - x.sy / 2 - frameTop) < 1e-6).length
    }
    expect(pillows('single-bed')).toBe(1)
    expect(pillows('bed-140')).toBe(2)
  })

  it('tv unit stands a flat-screen TV on a low cabinet', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'tv-unit')!
    const f = item(p, { presetId: 'tv-unit', widthCm: 180, depthCm: 40, heightCm: 120 })
    const parts = furnitureParts(f, 120, radii)
    // The TV panel reaches above the cabinet, and nothing leaves the item box.
    expect(parts.some((x) => x.cy + x.sy / 2 > 100)).toBe(true)
    for (const part of parts) {
      expect(part.cy - part.sy / 2).toBeGreaterThanOrEqual(-EPS)
      expect(part.cy + part.sy / 2).toBeLessThanOrEqual(120 + EPS)
    }
  })

  it('corner sofa reads as an L: the front corner opposite the chaise is empty', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'corner-sofa')!
    const parts = furnitureParts(item(p), 80, radii)
    const inFrontLeft = parts.some((x) => x.cx - x.sx / 2 < -p.widthCm / 4 && x.cz - x.sz / 2 < -p.depthCm / 4 && x.cy - x.sy / 2 < 80)
    expect(inFrontLeft).toBe(false)
    expect(parts.some((x) => x.cx + x.sx / 2 > p.widthCm / 2 - 1 && x.cz - x.sz / 2 < -p.depthCm / 4)).toBe(true)
  })

  it('mirrors cx on flipX and cz on flipY', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'corner-sofa')!
    const a = furnitureParts(item(p), 80, radii)
    const x = furnitureParts(item(p, { flipX: true }), 80, radii)
    const y = furnitureParts(item(p, { flipY: true }), 80, radii)
    expect(x).toHaveLength(a.length)
    a.forEach((part, i) => {
      expect(x[i].cx).toBeCloseTo(-part.cx)
      expect(x[i].cz).toBeCloseTo(part.cz)
      expect(y[i].cz).toBeCloseTo(-part.cz)
      expect(y[i].cx).toBeCloseTo(part.cx)
    })
  })

  it('falls back to one box for custom or renamed items', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'sofa')!
    const f = item(p, { name: 'My thing' })
    expect(furnitureArchetype(f, 80)).toBe('box')
    const parts = furnitureParts(f, 80, radii)
    expect(parts).toHaveLength(1)
    expect(parts[0]).toMatchObject({ kind: 'box', sx: 220, sy: 80, sz: 95, cy: 40 })
    const round = furnitureParts(f, 80, [5, 5, 5, 5])
    expect(round[0].kind).toBe('roundedBox')
    expect(round[0].cornerRadiiCm).toEqual([5, 5, 5, 5])
    const circle = furnitureParts(item(p, { name: 'My round thing', shape: 'circle' }), 40, radii)
    expect(circle[0].kind).toBe('cylinder')
  })

  it('lifts a rug by RUG_LIFT_CM', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'rug')!
    const parts = furnitureParts(item(p), 1, radii)
    expect(parts).toHaveLength(1)
    expect(parts[0].cy).toBeCloseTo(RUG_LIFT_CM + 0.5)
    const unnamed = furnitureParts(item(p, { name: 'Mat' }), 1, radii)
    expect(unnamed[0].cy).toBeCloseTo(RUG_LIFT_CM + 0.5)
  })

  it('simplified mode returns one solid per item', () => {
    for (const id of ['bed', 'corner-sofa', 'bathtub', 'office-chair']) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p), p.heightCm ?? 0, radii, { simplified: true })
      expect(parts).toHaveLength(1)
      expect(parts[0].color).toBe(deriveShades('#6b8fb5').base)
    }
  })

  it('derives ordered shades and survives a bad colour', () => {
    const s = deriveShades('#6b8fb5')
    const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16)
    expect(lum(s.light)).toBeGreaterThan(lum(s.base))
    expect(lum(s.dark)).toBeLessThan(lum(s.base))
    expect(lum(s.deep)).toBeLessThan(lum(s.dark))
    expect(deriveShades('nope').base).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('tells similar names apart', () => {
    const n = (name: string) => furnitureArchetype({ name }, 80)
    expect(n('Bedside Table')).toBe('pedestal')
    expect(n('Baby Cot')).toBe('cot')
    expect(n('Corner Sofa')).toBe('cornerSofa')
    expect(n('Office Chair')).toBe('officeChair')
    expect(n('Double Washbasin')).toBe('basin')
    expect(n('American Fridge')).toBe('americanFridge')
    expect(n('Sink Unit')).toBe('sink')
  })

  it('keeps every part finite and inside the box for tiny or zero sizes, odd colours and flips', () => {
    for (const p of FURNITURE_PRESETS) {
      for (const [w, d, h] of [[15, 15, 15], [15, 15, 1], [40, 30, 0], [200, 90, 5]]) {
        for (const flip of [false, true]) {
          const f = item(p, { widthCm: w, depthCm: d, color: 'not-a-colour', flipX: flip, flipY: flip })
          const parts = furnitureParts(f, h, radii)
          expect(parts.length).toBeGreaterThanOrEqual(1)
          const lift = h <= RUG_MAX_HEIGHT_CM ? RUG_LIFT_CM : 0
          const over = OVER_TOP_CM[EXPECTED[p.id]] ?? 0
          for (const q of parts) {
            for (const v of [q.cx, q.cy, q.cz, q.sx, q.sy, q.sz]) expect(Number.isFinite(v)).toBe(true)
            const rx = q.rotationX ?? 0
            const ey = rx ? Math.abs(Math.cos(rx)) * q.sy + Math.abs(Math.sin(rx)) * q.sz : q.sy
            const { x: fx, z: ez } = partFootprint(q)
            expect(q.cx - fx / 2).toBeGreaterThanOrEqual(-w / 2 - EPS)
            expect(q.cx + fx / 2).toBeLessThanOrEqual(w / 2 + EPS)
            expect(q.cy - ey / 2).toBeGreaterThanOrEqual(lift - EPS)
            expect(q.cy + ey / 2).toBeLessThanOrEqual(lift + h + over + EPS)
            expect(q.cz - ez / 2).toBeGreaterThanOrEqual(-d / 2 - EPS)
            expect(q.cz + ez / 2).toBeLessThanOrEqual(d / 2 + EPS)
          }
        }
      }
    }
  })

  describe('tables', () => {
    const table = (extra: Partial<FurnitureItem>): FurnitureItem => ({
      id: 't', name: 'Dining Table', shape: 'rect', xCm: 0, yCm: 0, widthCm: 180, depthCm: 90,
      rotationDeg: 0, color: '#6b8fb5', heightCm: 75, ...extra,
    })
    const inside = (parts: ReturnType<typeof furnitureParts>, w: number, d: number, h: number) => {
      for (const q of parts) {
        expect(q.cx - q.sx / 2).toBeGreaterThanOrEqual(-w / 2 - EPS)
        expect(q.cx + q.sx / 2).toBeLessThanOrEqual(w / 2 + EPS)
        expect(q.cy - q.sy / 2).toBeGreaterThanOrEqual(-EPS)
        expect(q.cy + q.sy / 2).toBeLessThanOrEqual(h + EPS)
        expect(q.cz - q.sz / 2).toBeGreaterThanOrEqual(-d / 2 - EPS)
        expect(q.cz + q.sz / 2).toBeLessThanOrEqual(d / 2 + EPS)
      }
    }

    it('oval dining table: cylinder top and two balanced pedestals with feet', () => {
      const f = table({ shape: 'circle' })
      expect(furnitureArchetype(f, 75)).toBe('roundTable')
      const parts = furnitureParts(f, 75, radii)
      expect(parts.every((q) => q.kind === 'cylinder')).toBe(true)
      const top = parts.reduce((a, b) => (b.cy > a.cy ? b : a))
      expect(top).toMatchObject({ sx: 180, sz: 90 })
      const base = parts.filter((q) => q !== top)
      expect(base).toHaveLength(4)
      const xs = base.map((q) => q.cx)
      expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs))
      expect(Math.max(...xs)).toBeGreaterThan(20)
      inside(parts, 180, 90, 75)
    })

    it('round dining table: cylinder top and one centre pedestal', () => {
      const f = table({ shape: 'circle', widthCm: 120, depthCm: 120 })
      const parts = furnitureParts(f, 75, radii)
      expect(parts).toHaveLength(3)
      expect(parts.every((q) => q.kind === 'cylinder')).toBe(true)
      expect(parts.some((q) => q.sx === 120 && q.sz === 120)).toBe(true)
      expect(parts.filter((q) => q.sx < 120).every((q) => q.cx === 0 && q.cz === 0)).toBe(true)
      inside(parts, 120, 120, 75)
    })

    it('rounded rect dining table: roundedBox top, legs inset inside the curve', () => {
      const r = 40
      const f = table({})
      const parts = furnitureParts(f, 75, [r, r, r, r])
      const top = parts.find((q) => q.kind === 'roundedBox')!
      expect(top.cornerRadiiCm).toEqual([r, r, r, r])
      const legs = parts.filter((q) => q.kind === 'box')
      expect(legs).toHaveLength(4)
      const plain = furnitureParts(f, 75, radii).filter((q) => q.kind === 'box' && q.sy > 50)
      expect(Math.abs(legs[0].cx)).toBeLessThan(Math.abs(plain[0].cx))
      // Leg outer corner must be inside the arc of the rounded corner.
      for (const q of legs) {
        const ox = Math.abs(q.cx) + q.sx / 2 - (90 - r), oz = Math.abs(q.cz) + q.sz / 2 - (45 - r)
        if (ox > 0 && oz > 0) expect(Math.hypot(ox, oz)).toBeLessThanOrEqual(r)
      }
      inside(parts, 180, 90, 75)
    })
  })

  it('bed, sofa and corner sofa solids do not overlap (no coplanar faces)', () => {
    for (const id of ['bed-140', 'sofa', 'corner-sofa']) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p), p.heightCm ?? 0, radii)
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i], b = parts[j]
        const ov = (c1: number, s1: number, c2: number, s2: number) => Math.min(c1 + s1 / 2, c2 + s2 / 2) - Math.max(c1 - s1 / 2, c2 - s2 / 2)
        const inside = ov(a.cx, a.sx, b.cx, b.sx) > 1e-6 && ov(a.cy, a.sy, b.cy, b.sy) > 1e-6 && ov(a.cz, a.sz, b.cz, b.sz) > 1e-6
        // Cushions and pillows sit on the body; only same-level big solids must not intersect.
        if (a.color === b.color) continue
        if (inside) expect(`${id}: part ${i} and ${j} intersect`).toBe('')
      }
    }
  })
  describe('kitchen base units: the worktop is at the item height', () => {
    const W = 60, D = 60, H = 90
    const unit = (model: FurnitureModel): FurnitureItem => ({
      id: model, name: model, shape: 'rect', xCm: 0, yCm: 0, widthCm: W, depthCm: D,
      rotationDeg: 0, color: '#6b8fb5', heightCm: H, model,
    })
    const partsOf = (model: FurnitureModel) => furnitureParts(unit(model), H, radii)
    const top = (q: FurniturePartData) => q.cy + q.sy / 2
    /** The highest part that covers at least 80% of the width by depth (or the 4 worktop slabs of a recessed sink). */
    const worktop = (parts: FurniturePartData[]) => {
      const wide = parts.filter((q) => q.sx * q.sz >= 0.8 * W * D)
      const slabs = parts.filter((q) => q.kind === 'box' && q.sx >= 5 && q.sz >= 5 && q.sy <= 4 + EPS && q.sy >= 1)
      const candidates = wide.length > 0 && slabs.length === 0 ? wide : slabs.length > 0 ? slabs : wide
      expect(candidates.length).toBeGreaterThanOrEqual(1)
      return candidates.reduce((a, b) => (top(b) > top(a) ? b : a))
    }

    it('counter, sink and cooker have their worktop surface at H', () => {
      for (const model of ['counter', 'sink', 'cooker'] as const) {
        expect(top(worktop(partsOf(model)))).toBeCloseTo(H, 2)
        expect(Math.abs(top(worktop(partsOf(model))) - H)).toBeLessThanOrEqual(0.01)
      }
    })

    it('sink: the basin is sunk in the worktop and the tap rises above it, near the back', () => {
      const parts = partsOf('sink')
      const sh = deriveShades('#6b8fb5')
      // Recessed bowl: 4 inner walls + bottom plate + drain below H.
      const metalWalls = parts.filter((q) => q.kind === 'box' && q.color === sh.metal && top(q) <= H + EPS)
      expect(metalWalls.length).toBeGreaterThanOrEqual(4)
      const drain = parts.filter((q) => q.kind === 'cylinder' && q.color === sh.deep && top(q) < H)
      expect(drain).toHaveLength(1)
      // The tap is above the worktop, at most 30 cm above it, and at the back (+z).
      const tap = parts.filter((q) => top(q) > H + 0.5)
      expect(tap.length).toBeGreaterThanOrEqual(3)
      for (const q of tap) expect(top(q)).toBeLessThanOrEqual(H + 30 + EPS)
      expect(Math.max(...tap.map(top))).toBeGreaterThan(H)
      expect(Math.max(...tap.map(top))).toBeLessThanOrEqual(120)
      const risers = tap.filter((q) => q.kind === 'cylinder')
      expect(risers.length).toBeGreaterThanOrEqual(1)
      expect(risers.every((q) => q.cz > 0)).toBe(true)
      expect(Math.max(...tap.map((q) => q.cz))).toBeGreaterThan(0)
    })

    it('drumAppliance: H = 90 has a full W x D worktop at 90; H = 85 has no full-size top slab', () => {
      const kitchen = furnitureParts({ ...unit('drumAppliance'), heightCm: 90 }, 90, radii)
      const fullTop90 = kitchen.filter((q) => q.kind === 'box' && Math.abs(q.sx - W) < EPS && Math.abs(q.sz - D) < EPS && Math.abs(top(q) - 90) < EPS)
      expect(fullTop90).toHaveLength(1)

      const bath = furnitureParts({ ...unit('drumAppliance'), heightCm: 85 }, 85, radii)
      const fullTop85 = bath.filter((q) => q.kind === 'box' && Math.abs(q.sx - W) < EPS && Math.abs(q.sz - D) < EPS && Math.abs(top(q) - 85) < EPS)
      expect(fullTop85).toHaveLength(0)

      expect(furnitureArchetype({ name: 'Kitchen Washing Machine', shape: 'rect' }, 90)).toBe('drumAppliance')
    })

    it('dishwasher: a 4 cm worktop puts the appliance top at 90; H = 85 has no full-size top slab', () => {
      // The Dishwasher preset is 60 x 60 x 90 and uses the appliance model.
      const dishwasher: FurnitureItem = { ...unit('appliance'), id: 'dishwasher', name: 'Dishwasher', heightCm: 90 }
      const top90 = furnitureParts(dishwasher, 90, radii).filter(
        (q) => Math.abs(top(q) - 90) < 0.01 && Math.abs(q.sx - W) < 0.01 && Math.abs(q.sz - D) < 0.01,
      )
      expect(top90).toHaveLength(1)

      const low = furnitureParts({ ...dishwasher, heightCm: 85 }, 85, radii)
      const fullTop85 = low.filter((q) => q.kind === 'box' && Math.abs(q.sx - W) < EPS && Math.abs(q.sz - D) < EPS && Math.abs(top(q) - 85) < EPS)
      expect(fullTop85).toHaveLength(0)
    })

    it('cooker: the hob top is at H and the burners rise at most 2 cm above it', () => {
      const parts = partsOf('cooker')
      const burners = parts.filter((q) => q.kind === 'cylinder')
      expect(burners).toHaveLength(4)
      for (const q of burners) {
        expect(top(q)).toBeGreaterThanOrEqual(H - EPS)
        expect(top(q)).toBeLessThanOrEqual(H + 2 + EPS)
      }
      // Every part of the cooker is at or below the burners.
      for (const q of parts) expect(top(q)).toBeLessThanOrEqual(H + 2 + EPS)
    })

    it('a part without overTop stays clamped inside the height', () => {
      // At H = 3 the 4 cm sink worktop is clamped inside the item; only the tap uses its overTop.
      const low = furnitureParts(unit('sink'), 3, radii)
      expect(top(worktop(low))).toBeCloseTo(3)
      for (const q of low) expect(top(q)).toBeLessThanOrEqual(3 + 30 + EPS)
      // The dishwasher and the freezer are base units with no overTop part.
      for (const q of partsOf('appliance')) expect(top(q)).toBeLessThanOrEqual(H + EPS)
    })
  })
})

describe('furnitureArchetype with presetId', () => {
  for (const p of FURNITURE_PRESETS) {
    it(`${p.id}: keeps its archetype after a rename`, () => {
      const f = item(p, { name: 'Renamed Item', presetId: p.id })
      expect(furnitureArchetype(f, p.heightCm ?? 0)).toBe(EXPECTED[p.id])
    })
  }

  it('a circle dining-table still gives roundTable', () => {
    const f: FurnitureItem = { ...item(FURNITURE_PRESETS.find((p) => p.id === 'dining-table')!, { name: 'Renamed Item', presetId: 'dining-table' }), shape: 'circle' }
    expect(furnitureArchetype(f, 75)).toBe('roundTable')
  })

  it('legacy items without presetId still match by name', () => {
    expect(furnitureArchetype({ name: 'Sofa', shape: 'rect' }, 80)).toBe('sofa')
    expect(furnitureArchetype({ name: 'Renamed Item', shape: 'rect' }, 80)).toBe('box')
  })

  it('an unknown presetId falls back to the name', () => {
    expect(furnitureArchetype({ name: 'Bed', shape: 'rect', presetId: 'custom-123' }, 50)).toBe('bed')
    expect(furnitureArchetype({ name: 'Bed', shape: 'rect', presetId: 'toString' }, 50)).toBe('bed')
  })
})

describe('furnitureArchetype with a chosen model', () => {
  it('a stored model wins over the preset id and the name', () => {
    expect(furnitureArchetype({ name: 'Sofa', shape: 'rect', presetId: 'bed', model: 'desk' }, 75)).toBe('desk')
    expect(furnitureArchetype({ name: 'Thing', shape: 'circle', model: 'table' }, 75)).toBe('table')
  })
  it('an unknown model value falls back to automatic', () => {
    expect(furnitureArchetype({ name: 'Bed', shape: 'rect', model: 'nope' as never }, 50)).toBe('bed')
  })
})

describe('office chair', () => {
  const chair = (p: Partial<FurnitureItem> = {}): FurnitureItem => ({
    id: 'c', name: 'Office Chair', shape: 'circle', xCm: 0, yCm: 0, widthCm: 65, depthCm: 65, rotationDeg: 0, color: '#4b5563', presetId: 'office-chair', ...p,
  })
  const parts = (p?: Partial<FurnitureItem>) => furnitureParts(chair(p), 110, [0, 0, 0, 0])

  it('has a 5-spoke star base on 5 casters, no round base disc', () => {
    const ps = parts()
    expect(ps.filter((q) => q.rotationY !== undefined)).toHaveLength(5)
    expect(ps.filter((q) => q.kind === 'cylinder' && q.sx >= 65 * 0.5)).toHaveLength(0)
  })

  it('has two armrest pads, one on each side, above the seat', () => {
    const pads = parts().filter((q) => q.kind === 'box' && q.rotationY === undefined && Math.abs(q.cx) > 20 && q.cy > 55)
    expect(pads.length).toBeGreaterThanOrEqual(2)
    expect(pads.some((q) => q.cx < 0)).toBe(true)
    expect(pads.some((q) => q.cx > 0)).toBe(true)
  })

  it('a single mirror reverses the spoke turns', () => {
    const a = parts().filter((q) => q.rotationY !== undefined).map((q) => q.rotationY!)
    const b = parts({ flipX: true }).filter((q) => q.rotationY !== undefined).map((q) => q.rotationY!)
    expect(b).toEqual(a.map((r) => -r))
  })
})

describe('people figures', () => {
  const personPresets = ['man-idle', 'man-walk', 'man-sit', 'child-sit'] as const

  it('every person model stays inside its bounding box', () => {
    for (const id of personPresets) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p, { presetId: p.id }), p.heightCm, radii)
      expect(parts.length).toBeGreaterThanOrEqual(10)
      for (const q of parts) {
        const rx = q.rotationX ?? 0
        const ey = rx ? Math.abs(Math.cos(rx)) * q.sy + Math.abs(Math.sin(rx)) * q.sz : q.sy
        const { x: fx, z: ez } = partFootprint(q)
        expect(q.cx - fx / 2).toBeGreaterThanOrEqual(-p.widthCm / 2 - EPS)
        expect(q.cx + fx / 2).toBeLessThanOrEqual(p.widthCm / 2 + EPS)
        expect(q.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
        expect(q.cy + ey / 2).toBeLessThanOrEqual(p.heightCm + EPS)
        expect(q.cz - ez / 2).toBeGreaterThanOrEqual(-p.depthCm / 2 - EPS)
        expect(q.cz + ez / 2).toBeLessThanOrEqual(p.depthCm / 2 + EPS)
      }
    }
  })

  it('personSit has thighs whose top is near y=45', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'man-sit')!
    const parts = furnitureParts(item(p, { presetId: p.id }), p.heightCm, radii)
    expect(parts.some((q) => Math.abs(q.cy + q.sy / 2 - 45) <= 2)).toBe(true)
  })

  it('a seated person at a dining chair keeps the body above the seat in front of the backrest', () => {
    // A 50 cm deep dining chair at the same centre and rotation has its backrest front face at z = +21.
    const backrestFrontZ = 21
    for (const id of ['man-sit', 'woman-sit'] as const) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p, { presetId: p.id }), p.heightCm, radii)
      const above = parts.filter((q) => {
        const rx = q.rotationX ?? 0
        const ey = rx ? Math.abs(Math.cos(rx)) * q.sy + Math.abs(Math.sin(rx)) * q.sz : q.sy
        return q.cy - ey / 2 >= 45 - EPS
      })
      expect(above.length).toBeGreaterThanOrEqual(4)
      for (const q of above) {
        const rx = q.rotationX ?? 0
        const ey = rx ? Math.abs(Math.cos(rx)) * q.sy + Math.abs(Math.sin(rx)) * q.sz : q.sy
        const { x: fx, z: ez } = partFootprint(q)
        expect(q.cz + ez / 2).toBeLessThanOrEqual(backrestFrontZ + EPS)
        expect(q.cx - fx / 2).toBeGreaterThanOrEqual(-p.widthCm / 2 - EPS)
        expect(q.cx + fx / 2).toBeLessThanOrEqual(p.widthCm / 2 + EPS)
        expect(q.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
        expect(q.cy + ey / 2).toBeLessThanOrEqual(p.heightCm + EPS)
        expect(q.cz - ez / 2).toBeGreaterThanOrEqual(-p.depthCm / 2 - EPS)
        expect(q.cz + ez / 2).toBeLessThanOrEqual(p.depthCm / 2 + EPS)
      }
    }
  })

  it('personSitFloor has no part higher than H', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'child-sit')!
    const parts = furnitureParts(item(p, { presetId: p.id }), p.heightCm, radii)
    for (const q of parts) {
      expect(q.cy + q.sy / 2).toBeLessThanOrEqual(p.heightCm + EPS)
    }
  })
})
