import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../furniture/presets'
import { FURNITURE_MODELS, type FurnitureItem, type FurnitureModel } from '../../model/types'
import { RUG_LIFT_CM, RUG_MAX_HEIGHT_CM } from './buildScene'
import { MIRROR_COLOR, deriveShades, furnitureArchetype, furnitureParts, partFootprint } from './furnitureSolids'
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
  wardrobe: 'tallStorage', bookshelf: 'bookshelf', 'wall-shelf': 'wallShelf', 'wall-shelves': 'wallShelf', 'chest-of-drawers': 'lowStorage', sideboard: 'lowStorage', 'tv-unit': 'tvUnit', 'shoe-cabinet': 'tallStorage', 'storage-seat': 'storageSeat', 'toy-chest': 'toyChest',
  'kitchen-counter': 'counter', 'base-cabinet-60': 'counter', 'sink-unit': 'sink', cooker: 'cooker', dishwasher: 'appliance', 'kitchen-washing-machine': 'drumAppliance', fridge: 'appliance',
  'american-fridge': 'americanFridge', 'kitchen-island': 'counter', bathtub: 'bathtub', 'shower-tray': 'shower', toilet: 'toilet',
  washbasin: 'basin', 'double-washbasin': 'basin', 'washing-machine': 'drumAppliance', dryer: 'drumAppliance',
  rug: 'rug', 'rug-160': 'rug', 'round-rug': 'rug',
  'man-idle': 'personStand', 'man-walk': 'personWalk', 'man-sit': 'personSit',
  'woman-idle': 'personStand', 'woman-walk': 'personWalk', 'woman-sit': 'personSit',
  'child-idle': 'personStand', 'child-walk': 'personWalk', 'child-sit': 'personSitFloor',
  'bunk-bed': 'bunkBed', 'changing-table': 'changingTable', 'dressing-table': 'dressingTable', 'mirror-wardrobe': 'mirrorWardrobe',
  'wall-mirror': 'wallMirror', 'round-mirror': 'roundMirror', 'floor-mirror': 'floorMirror',
  recliner: 'recliner', 'chaise-longue': 'chaiseLongue', ottoman: 'ottoman', bench: 'bench', 'bar-stool': 'barStool',
  'extending-table': 'table', 'console-table': 'table',
  'wall-pegboard': 'pegboard', 'wall-cabinet': 'wallCabinet', 'tall-unit': 'tallUnit', 'tall-cabinet': 'tallCabinet', 'range-hood': 'rangeHood', 'corner-cabinet': 'counter',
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
/** Timeout of the exhaustive loop over every preset: it is well over the 5 s default of vitest. */
const HEAVY_TEST_MS = 20_000

describe('furnitureSolids', () => {
  it('covers all 113 presets in the expected map', () => {
    expect(FURNITURE_PRESETS).toHaveLength(113)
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

  it('reads the mirror names, with "Mirror Wardrobe" still a wardrobe', () => {
    const n = (name: string) => furnitureArchetype({ name }, 80)
    expect(n('Wall mirror')).toBe('wallMirror')
    expect(n('Mirror')).toBe('wallMirror')
    expect(n('Round mirror')).toBe('roundMirror')
    expect(n('Floor mirror')).toBe('floorMirror')
    expect(n('Standing mirror')).toBe('floorMirror')
    expect(n('Cheval mirror')).toBe('floorMirror')
    // "Mirror Wardrobe" is read before the general mirror rule.
    expect(n('Mirror Wardrobe')).toBe('mirrorWardrobe')
  })

  it('gives every mirror preset at least one mirror part, in the mirror colour', () => {
    for (const id of ['wall-mirror', 'round-mirror', 'floor-mirror', 'dressing-table', 'mirror-wardrobe']) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p), p.heightCm ?? 0, radii)
      const mirrors = parts.filter((q) => q.mirror === true)
      expect(mirrors.length).toBeGreaterThanOrEqual(1)
      for (const q of mirrors) expect(q.color).toBe(MIRROR_COLOR)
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
    // Pillows are the light parts that sit above the mattress at the head end (+z).
    const light = deriveShades('#6b8fb5').light
    const pillows = (id: string) => {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      return furnitureParts(item(p), p.heightCm ?? 0, radii)
        .filter((x) => x.color === light && x.cz > p.depthCm / 4 && x.cy - x.sy / 2 > p.heightCm * 0.5).length
    }
    expect(pillows('single-bed')).toBe(1)
    expect(pillows('bed-140')).toBe(2)
  })

  it('bed: a headboard at the head end (+z), foot legs, a duvet with a fold, side drapes', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'bed-180')!
    const H = p.heightCm ?? 0
    const sh = deriveShades('#6b8fb5')
    const parts = furnitureParts(item(p), H, radii)
    // The headboard stands on the floor at the head end and reaches the item height.
    const headboard = parts.filter((q) => q.color === sh.deep && q.cz + q.sz / 2 > p.depthCm / 2 - EPS)
    expect(headboard).toHaveLength(1)
    expect(headboard[0].cy - headboard[0].sy / 2).toBeCloseTo(0)
    expect(headboard[0].cy + headboard[0].sy / 2).toBeCloseTo(H)
    // Two foot legs on the floor, at the -z end.
    const legs = parts.filter((q) => q.color === sh.dark && q.cy - q.sy / 2 < EPS)
    expect(legs.length).toBeGreaterThanOrEqual(2)
    for (const q of legs) expect(q.cz).toBeLessThan(0)
    // The fold is the only dark part above the mattress, at the head end of the duvet.
    const fold = parts.filter((q) => q.color === sh.dark && q.cy > H * 0.5)
    expect(fold).toHaveLength(1)
    // Two drapes over the sides, wider than the mattress and below its top.
    const drapes = parts.filter((q) => q.color === sh.base && q.cy - q.sy / 2 > 10 && Math.abs(q.cx) > p.widthCm / 4)
    expect(drapes.length).toBeGreaterThanOrEqual(2)
    expect(parts.length).toBeGreaterThanOrEqual(8)
  })

  it('cot: 4 corner posts, a top and a lower rail, and vertical slats between them', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'baby-cot')!
    const H = p.heightCm ?? 0
    const sh = deriveShades('#6b8fb5')
    const parts = furnitureParts(item(p), H, radii)
    // 4 posts stand on the floor at the corners and reach the top of the cot.
    const posts = parts.filter((q) => q.color === sh.dark && q.cy - q.sy / 2 < EPS && q.cy + q.sy / 2 > H - EPS)
    expect(posts).toHaveLength(4)
    // A top rail and a lower rail on each of the four sides, neither on the floor.
    const rails = parts.filter((q) => q.color === sh.dark && q.cy - q.sy / 2 > EPS)
    expect(rails).toHaveLength(8)
    expect(rails.filter((q) => q.cy + q.sy / 2 > H - EPS)).toHaveLength(4)
    // Thin upright slats between the rails, in the item colour.
    const slats = parts.filter((q) => q.color === sh.base && q.sy > H * 0.3)
    expect(slats.length).toBeGreaterThanOrEqual(12)
    for (const q of slats) expect(Math.max(q.sx, q.sz)).toBeLessThanOrEqual(3)
    // The mattress sits inside the rails, above the lower rail.
    expect(parts.some((q) => q.color === sh.light && q.cy + q.sy / 2 > H * 0.4)).toBe(true)
    expect(parts.length).toBeLessThanOrEqual(40)
  })

  it('sofa: 4 feet, 2 arms with rounded tops, and seat cushions split by width', () => {
    const parts = (id: string) => {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      return furnitureParts(item(p), p.heightCm ?? 0, radii)
    }
    const sh = deriveShades('#6b8fb5')
    const p = FURNITURE_PRESETS.find((x) => x.id === 'sofa')!
    const ps = parts('sofa')
    // Feet on the floor, under the seating body.
    expect(ps.filter((q) => q.color === sh.deep && q.cy - q.sy / 2 < EPS)).toHaveLength(4)
    // Seat cushions in front of the middle, back cushions behind it: 3 and 3 on a 220 cm sofa.
    const light = (id: string) => parts(id).filter((q) => q.color === sh.light)
    expect(light('sofa').filter((q) => q.cz < 0)).toHaveLength(3)
    expect(light('sofa').filter((q) => q.cz > 0)).toHaveLength(3)
    expect(light('sofa-2').filter((q) => q.cz < 0)).toHaveLength(2)
    expect(light('armchair').filter((q) => q.cz < 0)).toHaveLength(1)
    // Two arms, one on each side, with a rounded top.
    const arms = ps.filter((q) => q.kind === 'roundedBox' && q.color === sh.base && Math.abs(q.cx) > p.widthCm / 2 - 20)
    expect(arms).toHaveLength(2)
    expect(arms.some((q) => q.cx < 0)).toBe(true)
    expect(arms.some((q) => q.cx > 0)).toBe(true)
    // A dark top rail on the backrest, near the item height.
    expect(ps.filter((q) => q.color === sh.dark && q.cy + q.sy / 2 > (p.heightCm ?? 0) - 4).length).toBeGreaterThanOrEqual(1)
    // The seat cushions stay clear of the arms.
    for (const q of light('sofa').filter((x) => x.cz < 0)) expect(q.cx + q.sx / 2).toBeLessThanOrEqual(p.widthCm / 2 - 10 + EPS)
  })

  it('corner sofa: feet, one long chaise cushion, and back cushions on the back run', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'corner-sofa')!
    const H = p.heightCm ?? 0
    const sh = deriveShades('#6b8fb5')
    const parts = furnitureParts(item(p), H, radii)
    expect(parts.filter((q) => q.color === sh.deep && q.cy - q.sy / 2 < EPS)).toHaveLength(4)
    // The chaise cushion is the only light part that reaches the front half.
    const chaise = parts.filter((q) => q.color === sh.light && q.cz - q.sz / 2 < -p.depthCm / 4)
    expect(chaise).toHaveLength(1)
    expect(chaise[0].cz - chaise[0].sz / 2).toBeGreaterThan(-p.depthCm / 2 - EPS)
    expect(chaise[0].cz + chaise[0].sz / 2).toBeLessThanOrEqual(p.depthCm / 2 - 10)
    // An arm at the free end of the back run and a long arm along the outer side of the chaise.
    const arms = parts.filter((q) => q.kind === 'roundedBox' && q.color === sh.base)
    expect(arms).toHaveLength(2)
    expect(Math.max(...arms.map((q) => q.sz))).toBeGreaterThan(p.depthCm / 2)
    // Back cushions rest on the seat cushions, against the backrest.
    const back = parts.filter((q) => q.color === sh.light && q.cz - q.sz / 2 > 0)
    expect(back.length).toBeGreaterThanOrEqual(2)
    expect(parts.length).toBeLessThanOrEqual(40)
  })

  it('dining chair: 4 legs on the floor, a backrest with a top rail and slats, 3 stretchers', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'dining-chair')!
    const H = p.heightCm ?? 0
    const sh = deriveShades('#6b8fb5')
    const parts = furnitureParts(item(p), H, radii)
    // Two front legs and two back stiles stand on the floor; only the stiles reach the top.
    const onFloor = parts.filter((q) => q.color === sh.dark && q.cy - q.sy / 2 < EPS)
    expect(onFloor).toHaveLength(4)
    expect(onFloor.filter((q) => q.cy + q.sy / 2 > H - EPS)).toHaveLength(2)
    // The top rail and the slats sit at the back (+z), above the seat.
    const seatY = H * 0.45
    const back = parts.filter((q) => q.cz > p.depthCm / 4 && q.cy > seatY)
    expect(back.length).toBeGreaterThanOrEqual(4)
    expect(back.filter((q) => q.cy + q.sy / 2 > H - EPS).length).toBeGreaterThanOrEqual(2)
    // The slats are the dark parts of the backrest above the seat.
    expect(back.filter((q) => q.color === sh.dark).length).toBeGreaterThanOrEqual(2)
    // Stretchers near the floor: two side rails and one front rail.
    const stretchers = parts.filter((q) => q.cy - q.sy / 2 > 5 && q.cy + q.sy / 2 < 20)
    expect(stretchers).toHaveLength(3)
    // The seat is one solid panel between the front edge and the stiles.
    const seat = parts.filter((q) => q.color === sh.base && q.cz < p.depthCm / 4)
    expect(seat).toHaveLength(1)
  })

  it('desk: a drawer pedestal with 3 fronts and metal handles, a modesty panel at the back', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'desk')!
    const H = p.heightCm ?? 0
    const sh = deriveShades('#6b8fb5')
    const parts = furnitureParts(item(p), H, radii)
    const fronts = parts.filter((q) => q.color === sh.light && q.cz < 0)
    expect(fronts).toHaveLength(3)
    const handles = parts.filter((q) => q.color === sh.metal)
    expect(handles).toHaveLength(3)
    // Every handle sits in front of its own drawer front, near its top.
    for (const h of handles) {
      const front = fronts.find((f) => Math.abs(f.cx - h.cx) < 0.01 && Math.abs(f.cz - f.sz / 2 - (h.cz + h.sz / 2)) < 0.01)
      expect(front).toBeDefined()
      expect(h.cy - h.sy / 2).toBeGreaterThan(front!.cy)
    }
    // The modesty panel spans the back (+z) below the top.
    expect(parts.some((q) => q.cz > p.depthCm / 4 && q.sy > 10 && q.cy + q.sy / 2 <= H - 1)).toBe(true)
    // A full top, and a side panel on one end that stands on the floor.
    expect(parts.some((q) => q.sx === p.widthCm && q.sz === p.depthCm && Math.abs(q.cy + q.sy / 2 - H) < EPS)).toBe(true)
    expect(parts.some((q) => q.cy - q.sy / 2 < EPS && q.sx < 5)).toBe(true)
  })

  it('keeps every refitted model between 6 and 40 parts at its preset size', () => {
    for (const id of ['bed', 'single-bed', 'bed-180', 'baby-cot', 'sofa', 'armchair', 'corner-sofa', 'dining-chair', 'dining-table', 'coffee-table', 'desk', 'round-table', 'side-table']) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p), p.heightCm ?? 0, radii)
      expect(parts.length).toBeGreaterThanOrEqual(6)
      expect(parts.length).toBeLessThanOrEqual(40)
    }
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

  // 113 presets x 4 sizes x 2 flips with ~10 assertions per part: over the 5 s default on a busy machine.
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
  }, HEAVY_TEST_MS)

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
      // Under the top: the rim disc, and 2 pedestals (foot disc, shoulder ring, column).
      const base = parts.filter((q) => q !== top)
      expect(base).toHaveLength(7)
      const feet = base.filter((q) => q.cy - q.sy / 2 < EPS)
      expect(feet).toHaveLength(2)
      const columns = base.filter((q) => q !== feet[0] && q !== feet[1] && q.sy > 40)
      expect(columns).toHaveLength(2)
      const xs = columns.map((q) => q.cx)
      expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs))
      expect(Math.max(...xs)).toBeGreaterThan(20)
      inside(parts, 180, 90, 75)
    })

    it('round dining table: cylinder top, an edge rim and one centre pedestal on a foot', () => {
      const f = table({ shape: 'circle', widthCm: 120, depthCm: 120 })
      const parts = furnitureParts(f, 75, radii)
      // Top, edge rim, metal collar, and one pedestal (foot disc, shoulder ring, column).
      expect(parts).toHaveLength(6)
      expect(parts.every((q) => q.kind === 'cylinder')).toBe(true)
      expect(parts.some((q) => q.sx === 120 && q.sz === 120)).toBe(true)
      expect(parts.filter((q) => q.sx < 120).every((q) => q.cx === 0 && q.cz === 0)).toBe(true)
      // A foot disc on the floor, a column, a metal collar and the rim right under the top.
      const foot = parts.find((q) => q.cy - q.sy / 2 < EPS)!
      expect(foot.sx).toBeGreaterThan(20)
      const rim = parts.filter((q) => q.sx < 120 && q.sy <= 3.1 && q.cy + q.sy / 2 > 70)
      expect(rim.length).toBeGreaterThanOrEqual(1)
      inside(parts, 120, 120, 75)
    })

    it('rounded rect dining table: roundedBox top, legs inset inside the curve', () => {
      const r = 40
      const f = table({})
      const parts = furnitureParts(f, 75, [r, r, r, r])
      const top = parts.find((q) => q.kind === 'roundedBox')!
      expect(top.cornerRadiiCm).toEqual([r, r, r, r])
      // The tall boxes are the 4 legs; the shorter boxes are the apron rails under the top.
      const legs = parts.filter((q) => q.kind === 'box' && q.sy > 50)
      expect(legs).toHaveLength(4)
      expect(parts.filter((q) => q.kind === 'box' && q.sy <= 50).length).toBeGreaterThanOrEqual(4)
      const plain = furnitureParts(f, 75, radii).filter((q) => q.kind === 'box' && q.sy > 50)
      expect(Math.abs(legs[0].cx)).toBeLessThan(Math.abs(plain[0].cx))
      // Leg outer corner must be inside the arc of the rounded corner.
      for (const q of legs) {
        const ox = Math.abs(q.cx) + q.sx / 2 - (90 - r), oz = Math.abs(q.cz) + q.sz / 2 - (45 - r)
        if (ox > 0 && oz > 0) expect(Math.hypot(ox, oz)).toBeLessThanOrEqual(r)
      }
      inside(parts, 180, 90, 75)
    })

    it('dining table: a top, 4 legs inset from the edges, and an apron just under the top', () => {
      const f = table({})
      const parts = furnitureParts(f, 75, radii)
      const top = parts.reduce((a, b) => (b.cy + b.sy / 2 > a.cy + a.sy / 2 ? b : a))
      expect(top.cy + top.sy / 2).toBeCloseTo(75)
      const legs = parts.filter((q) => q.sy > 50 && q.cy - q.sy / 2 < EPS)
      expect(legs).toHaveLength(4)
      // Legs stand on the floor and stay clear of the table edge.
      for (const q of legs) expect(Math.abs(q.cx) + q.sx / 2).toBeLessThanOrEqual(90 - 1)
      // Apron rails hang under the top, inside the leg line, in four directions.
      const apron = parts.filter((q) => q !== top && q.cy + q.sy / 2 <= top.cy - top.sy / 2 + EPS && q.cy + q.sy / 2 > 60 && !legs.includes(q))
      expect(apron.length).toBeGreaterThanOrEqual(4)
      expect(apron.some((q) => q.sz < q.sx)).toBe(true)
      expect(apron.some((q) => q.sx < q.sz)).toBe(true)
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
      // The burner rings are the cylinders that reach above the hob; the 4 control knobs stay below it.
      const burners = parts.filter((q) => q.kind === 'cylinder' && top(q) >= H - EPS)
      expect(burners).toHaveLength(4)
      expect(parts.filter((q) => q.kind === 'cylinder' && top(q) < H - EPS)).toHaveLength(4)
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

  it('personSit rests its thighs and pelvis on a 46 cm seat, so they do not sink into a sofa or a chair', () => {
    for (const id of ['man-sit', 'woman-sit'] as const) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const parts = furnitureParts(item(p, { presetId: p.id }), p.heightCm, radii)
      // Thighs (2) and pelvis start on the seat.
      expect(parts.filter((q) => Math.abs(q.cy - q.sy / 2 - 46) <= 0.5).length).toBeGreaterThanOrEqual(3)
    }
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


describe('cabinets, kitchen units and bathroom models', () => {
  const partsOf = (id: string, extra: Partial<FurnitureItem> = {}) => {
    const p = FURNITURE_PRESETS.find((x) => x.id === id)!
    return furnitureParts(item(p, extra), p.heightCm ?? 0, radii)
  }
  const shades = deriveShades('#6b8fb5')
  const top = (q: FurniturePartData) => q.cy + q.sy / 2
  const bottom = (q: FurniturePartData) => q.cy - q.sy / 2

  it('keeps every refitted cabinet, kitchen unit and bathroom model between 6 and 40 parts', () => {
    for (const id of [
      'bedside-table', 'printer-stand', 'wardrobe', 'shoe-cabinet', 'bookshelf', 'chest-of-drawers', 'sideboard',
      'tv-unit', 'kitchen-counter', 'base-cabinet-60', 'corner-cabinet', 'kitchen-island',
      'cooker', 'american-fridge', 'bathtub', 'shower-tray', 'toilet',
    ]) {
      const parts = partsOf(id)
      expect(parts.length).toBeGreaterThanOrEqual(6)
      expect(parts.length).toBeLessThanOrEqual(40)
    }
  })

  it('stays inside the box when resized to 1.6 x W, 0.7 x D and 1.2 x H', () => {
    for (const id of [
      'bedside-table', 'wardrobe', 'shoe-cabinet', 'bookshelf', 'chest-of-drawers', 'sideboard',
      'tv-unit', 'kitchen-counter', 'base-cabinet-60', 'cooker', 'american-fridge', 'bathtub', 'shower-tray', 'toilet',
    ]) {
      const p = FURNITURE_PRESETS.find((x) => x.id === id)!
      const W = p.widthCm * 1.6, D = p.depthCm * 0.7, H = (p.heightCm ?? 0) * 1.2
      const over = id === 'cooker' ? 2 : 0
      for (const q of furnitureParts(item(p, { widthCm: W, depthCm: D }), H, radii)) {
        const rx = q.rotationX ?? 0
        const ey = rx ? Math.abs(Math.cos(rx)) * q.sy + Math.abs(Math.sin(rx)) * q.sz : q.sy
        const { x: fx, z: ez } = partFootprint(q)
        expect(q.cx - fx / 2).toBeGreaterThanOrEqual(-W / 2 - EPS)
        expect(q.cx + fx / 2).toBeLessThanOrEqual(W / 2 + EPS)
        expect(q.cy - ey / 2).toBeGreaterThanOrEqual(-EPS)
        expect(q.cy + ey / 2).toBeLessThanOrEqual(H + over + EPS)
        expect(q.cz - ez / 2).toBeGreaterThanOrEqual(-D / 2 - EPS)
        expect(q.cz + ez / 2).toBeLessThanOrEqual(D / 2 + EPS)
      }
    }
  })

  it('bedside cabinet: a plinth, a top slab at H, 3 drawer fronts and 3 handles in front of them', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'bedside-table')!
    const parts = partsOf('bedside-table')
    // The drawer fronts stand in front of the carcass, on the -z face.
    const fronts = parts.filter((q) => q.color === shades.light && q.cz < 0 && Math.abs(q.sz - 1.2) < 0.01)
    expect(fronts).toHaveLength(3)
    const handles = parts.filter((q) => q.color === shades.metal)
    expect(handles).toHaveLength(3)
    // Each handle sits in the free gap in front of the fronts, near the front edge of the item.
    for (const h of handles) {
      expect(h.cz).toBeLessThan(-p.depthCm / 2 + 2)
      expect(h.cz).toBeGreaterThan(-p.depthCm / 2 - EPS)
    }
    // A recessed plinth on the floor, and a full-size top slab whose top is at H.
    const plinth = parts.filter((q) => q.color === shades.dark && Math.abs(bottom(q)) < EPS)
    expect(plinth).toHaveLength(1)
    expect(plinth[0].sx).toBeLessThan(p.widthCm)
    expect(parts.some((q) => Math.abs(top(q) - (p.heightCm ?? 0)) < EPS && q.sx === p.widthCm && q.sz === p.depthCm)).toBe(true)
  })

  it('wardrobe: 2 doors with a reveal line and 2 long vertical bar handles beside it', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'wardrobe')!
    const H = p.heightCm ?? 0
    const parts = partsOf('wardrobe')
    const doors = parts.filter((q) => q.color === shades.light && Math.abs(q.sz - 1.2) < 0.01 && q.cz < 0)
    expect(doors).toHaveLength(2)
    expect(doors.some((q) => q.cx < 0)).toBe(true)
    expect(doors.some((q) => q.cx > 0)).toBe(true)
    const handles = parts.filter((q) => q.color === shades.metal)
    expect(handles).toHaveLength(2)
    for (const h of handles) {
      expect(h.sy).toBeGreaterThan(h.sx) // vertical bar
      expect(h.sy).toBeGreaterThan(20)
      expect(Math.abs(h.cx)).toBeLessThan(p.widthCm / 4) // next to the centre gap
    }
    expect(parts.some((q) => Math.abs(top(q) - H) < EPS && q.sx === p.widthCm && q.sz === p.depthCm)).toBe(true)
  })

  it('storage seat cube: a cushion top at H, a drawer front and a handle in front of it', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'storage-seat')!
    const H = p.heightCm ?? 0
    const parts = partsOf('storage-seat')
    // The highest part is the seat cushion, and its top is the item height.
    const highest = parts.reduce((a, b) => (top(b) > top(a) ? b : a))
    expect(top(highest)).toBeCloseTo(H, 2)
    expect(Math.abs(top(highest) - H)).toBeLessThanOrEqual(0.01)
    // One drawer front on the -z face, and a metal bar handle standing in front of it.
    const front = parts.find((q) => q.color === shades.light && q.cz < 0 && Math.abs(q.sz - 1.2) < 0.01)!
    expect(front).toBeDefined()
    const handles = parts.filter((q) => q.color === shades.metal)
    expect(handles).toHaveLength(1)
    expect(handles[0].cz).toBeLessThan(front.cz) // more negative than the front face of the carcass
    expect(handles[0].sx).toBeGreaterThan(handles[0].sy) // horizontal bar
    expect(parts.length).toBeGreaterThanOrEqual(6)
    expect(parts.length).toBeLessThanOrEqual(40)
  })

  it('bookshelf: side panels to the top, shelves between them, and books in varied shades', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'bookshelf')!
    const H = p.heightCm ?? 0
    const parts = partsOf('bookshelf')
    const sides = parts.filter((q) => q.color === shades.base && Math.abs(bottom(q)) < EPS && Math.abs(top(q) - H) < EPS)
    expect(sides).toHaveLength(2)
    // Horizontal boards between the side panels: the bottom board, the shelves and the top panel.
    const boards = parts.filter((q) => q.color === shades.light && q.sx > p.widthCm * 0.8 && q.sy < 4)
    expect(boards.length).toBeGreaterThanOrEqual(5)
    const shelves = boards.filter((q) => bottom(q) > EPS && top(q) < H - EPS)
    expect(shelves.length).toBeGreaterThanOrEqual(3)
    // Book blocks standing on the boards, in at least 3 shades.
    const books = parts.filter((q) => q.sy > 10 && top(q) < H - 2)
    expect(books.length).toBeGreaterThanOrEqual(6)
    expect(new Set(books.map((q) => q.color)).size).toBeGreaterThanOrEqual(3)
  })

  it('wall shelf: 1 floating board at the height; wall shelves: 4 boards on 2 wall rails', () => {
    // A board is as wide as the item and thin (a few cm).
    const boards = (id: string, W: number) => partsOf(id).filter((q) => q.sx > W - 0.5 && q.sy <= 3)
    const shelf = FURNITURE_PRESETS.find((x) => x.id === 'wall-shelf')!
    const one = boards('wall-shelf', shelf.widthCm)
    expect(one).toHaveLength(1)
    expect(top(one[0])).toBeCloseTo(shelf.heightCm ?? 0, 2)
    // Two L brackets under the board: a wall plate and an arm each, in metal.
    expect(partsOf('wall-shelf').filter((q) => q.color === shades.metal)).toHaveLength(4)
    const rack = FURNITURE_PRESETS.find((x) => x.id === 'wall-shelves')!
    const many = boards('wall-shelves', rack.widthCm)
    expect(many).toHaveLength(4)
    // The bottom board sits on the item floor and the top board ends at the item height.
    expect(Math.min(...many.map(bottom))).toBeCloseTo(0, 2)
    expect(Math.max(...many.map(top))).toBeCloseTo(rack.heightCm ?? 0, 2)
  })

  it('sideboard: 4 short legs, a top slab, door fronts and bar handles', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'sideboard')!
    const parts = partsOf('sideboard')
    const legs = parts.filter((q) => q.color === shades.dark && Math.abs(bottom(q)) < EPS)
    expect(legs).toHaveLength(4)
    for (const l of legs) expect(top(l)).toBeLessThan(12)
    expect(parts.filter((q) => q.color === shades.light && Math.abs(q.sz - 1.2) < 0.01 && q.cz < 0)).toHaveLength(3)
    expect(parts.filter((q) => q.color === shades.metal)).toHaveLength(3)
    expect(parts.some((q) => Math.abs(top(q) - (p.heightCm ?? 0)) < EPS && q.sx === p.widthCm)).toBe(true)
  })

  it('chest of drawers: stacked drawer fronts, one bar handle each', () => {
    const parts = partsOf('chest-of-drawers')
    const fronts = parts.filter((q) => q.color === shades.light && Math.abs(q.sz - 1.2) < 0.01 && q.cz < 0)
    expect(fronts.length).toBeGreaterThanOrEqual(3)
    expect(parts.filter((q) => q.color === shades.metal)).toHaveLength(fronts.length)
    // The fronts stack with a reveal line: no two share a plane on y.
    const tops = fronts.map(top).sort((a, b) => a - b)
    for (let i = 1; i < tops.length; i++) expect(tops[i] - tops[i - 1]).toBeGreaterThan(1)
  })

  it('tv unit: short legs, an open shelf compartment, 2 drawer fronts and a TV on top', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'tv-unit')!
    const parts = partsOf('tv-unit')
    const legs = parts.filter((q) => q.color === shades.dark && Math.abs(bottom(q)) < EPS)
    expect(legs).toHaveLength(4)
    // The open compartment is a dark cavity in the middle with a light shelf board inside it.
    const cavity = parts.filter((q) => q.color === shades.deep)
    expect(cavity).toHaveLength(1)
    expect(cavity[0].cz).toBeLessThan(0)
    expect(parts.some((q) => q.color === shades.light && q.cz < 0 && q.sz > p.depthCm / 2)).toBe(true)
    // 2 drawer fronts with a handle each, and the TV above the cabinet.
    expect(parts.filter((q) => q.color === shades.light && Math.abs(q.sz - 1.2) < 0.01 && q.cz < 0)).toHaveLength(2)
    expect(parts.filter((q) => q.color === shades.metal)).toHaveLength(2)
    expect(parts.some((q) => top(q) > (p.heightCm ?? 0) * 0.85)).toBe(true)
  })

  it('kitchen counter: door fronts and bar handles on the -z face, worktop still at H', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'kitchen-counter')!
    const parts = partsOf('kitchen-counter')
    const fronts = parts.filter((q) => q.color === shades.light && q.sz < 1 && q.cz < 0 && q.sy > 40)
    expect(fronts).toHaveLength(4)
    for (const f of fronts) expect(f.cx - f.sx / 2).toBeGreaterThanOrEqual(-p.widthCm / 2 - EPS)
    const handles = parts.filter((q) => q.color === shades.metal)
    expect(handles).toHaveLength(4)
    for (const h of handles) expect(h.cz).toBeLessThan(-p.depthCm / 2 + 1)
    // The counterBody worktop is untouched: one full slab whose top is at H.
    expect(parts.some((q) => Math.abs(top(q) - (p.heightCm ?? 0)) < EPS && q.sx === p.widthCm && q.sz === p.depthCm)).toBe(true)
  })

  it('cooker: 4 burner rings with pan supports, 4 knobs and a translucent oven window', () => {
    const H = 90
    const parts = partsOf('cooker')
    const rings = parts.filter((q) => q.kind === 'cylinder' && top(q) > H)
    expect(rings).toHaveLength(4)
    // 2 crossed metal bars form the pan support of each ring.
    expect(parts.filter((q) => q.kind === 'box' && top(q) > H)).toHaveLength(8)
    // 4 control knobs on the strip, below the hob.
    expect(parts.filter((q) => q.kind === 'cylinder' && top(q) < H)).toHaveLength(4)
    // The oven door has a translucent glass window and a bar handle above it.
    const glass = parts.filter((q) => q.translucent)
    expect(glass).toHaveLength(1)
    expect(glass[0].color).toBe('#9fd3ff')
    expect(glass[0].cz).toBeLessThan(-30 + 2)
    expect(parts.some((q) => q.color === shades.metal && q.sx > 30 && q.sy < 2 && q.cz < -25)).toBe(true)
  })

  it('american fridge: 2 tall doors, 2 long vertical handles, a dispenser and a plinth grille', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'american-fridge')!
    const parts = partsOf('american-fridge')
    const doors = parts.filter((q) => q.color === shades.light && Math.abs(q.sz - 1.2) < 0.01 && q.sy > 100)
    expect(doors).toHaveLength(2)
    expect(doors[0].cx * doors[1].cx).toBeLessThan(0)
    const handles = parts.filter((q) => q.color === shades.metal && q.sy > q.sx * 5)
    expect(handles).toHaveLength(2)
    for (const h of handles) expect(Math.abs(h.cx)).toBeLessThan(p.widthCm / 4)
    // The ice and water dispenser is recessed in one door only, the -x one.
    const dispenser = parts.filter((q) => q.color === shades.deep && q.sy > 10)
    expect(dispenser).toHaveLength(1)
    expect(dispenser[0].cx).toBeLessThan(0)
    // A dark plinth grille band at the bottom of the front.
    expect(parts.some((q) => Math.abs(bottom(q)) < EPS && q.cz < -p.depthCm / 2 + 4)).toBe(true)
  })

  it('bathtub: a rim frame at H, a deep inner basin, and the tap and drain at the -x end', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'bathtub')!
    const H = p.heightCm ?? 0
    const parts = partsOf('bathtub')
    const rim = parts.filter((q) => q.color === shades.light && Math.abs(top(q) - H) < EPS)
    expect(rim).toHaveLength(4)
    // The basin is a rounded plate with a deep shade, well below the rim, so the inner recess reads.
    const basin = parts.filter((q) => q.kind === 'roundedBox' && q.color === shades.deep)
    expect(basin).toHaveLength(1)
    expect(top(basin[0])).toBeLessThan(H * 0.4)
    expect(basin[0].sy).toBeLessThan(1)
    expect(basin[0].sx).toBeLessThan(p.widthCm)
    // Tap and drain at the -x end, all at or below H.
    const metal = parts.filter((q) => q.color === shades.metal)
    expect(metal.filter((q) => q.cx < -p.widthCm / 4).length).toBeGreaterThanOrEqual(2)
    expect(metal.some((q) => q.kind === 'cylinder' && q.sy < 1)).toBe(true)
    for (const q of parts) expect(top(q)).toBeLessThanOrEqual(H + EPS)
  })

  it('shower: a tray with a drain, 2 translucent glass panels and a metal column to the top', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'shower-tray')!
    const H = p.heightCm ?? 0
    const parts = partsOf('shower-tray')
    const glass = parts.filter((q) => q.translucent)
    expect(glass).toHaveLength(2)
    for (const g of glass) expect(g.color).toBe('#9fd3ff')
    // A tray drain in the middle of the tray.
    expect(parts.some((q) => q.color === shades.metal && q.kind === 'cylinder' && q.sy < 1 && Math.abs(q.cx) < 1)).toBe(true)
    const metal = parts.filter((q) => q.color === shades.metal)
    // A tall column in the +x +z corner, and a head close to the item height.
    expect(metal.some((q) => q.kind === 'cylinder' && q.sy > H * 0.5)).toBe(true)
    expect(metal.some((q) => q.kind === 'cylinder' && top(q) > H - 3 && q.cz > p.depthCm / 4)).toBe(true)
    for (const q of parts) expect(top(q)).toBeLessThanOrEqual(H + EPS)
  })

  it('toilet: a seat at about 41 cm, an oval bowl and a cistern at the back with a flush button', () => {
    const p = FURNITURE_PRESETS.find((x) => x.id === 'toilet')!
    const H = p.heightCm ?? 0
    const parts = partsOf('toilet')
    // The seat ring is the only part in the item colour, and its top is at a real seat height.
    const seat = parts.filter((q) => q.color === shades.base && q.kind === 'cylinder')
    expect(seat).toHaveLength(1)
    expect(top(seat[0])).toBeGreaterThanOrEqual(40)
    expect(top(seat[0])).toBeLessThanOrEqual(43)
    // The bowl under the seat is an oval, longer on z than on x.
    const bowl = parts.filter((q) => q.color === shades.light && q.kind === 'cylinder' && top(q) < H - 10)
    expect(bowl.length).toBeGreaterThanOrEqual(1)
    for (const b of bowl) expect(b.sz).toBeGreaterThan(b.sx)
    // The cistern stands at the back (+z) and reaches the item height, with a metal button on its lid.
    expect(parts.some((q) => q.cz > p.depthCm / 4 && Math.abs(top(q) - H) < EPS)).toBe(true)
    expect(parts.some((q) => q.color === shades.metal && q.cz > p.depthCm / 4 && top(q) > H - 1.5)).toBe(true)
    // Nothing stands in front of the bowl at the front edge.
    expect(parts.some((q) => q.cy + q.sy / 2 > 50 && q.cz < 0)).toBe(false)
  })
})

describe('rounded kitchen counter', () => {
  const shades = deriveShades('#6b8fb5')
  const top = (q: FurniturePartData) => q.cy + q.sy / 2
  const H = 90
  /** A hand-made counter item: the preset width and depth, at counter height. */
  const counterItem = (extra: Partial<FurnitureItem> = {}): FurnitureItem => ({
    id: 'c', name: 'Kitchen counter', shape: 'rect', xCm: 0, yCm: 0, widthCm: 240, depthCm: 60,
    rotationDeg: 0, color: '#6b8fb5', heightCm: H, model: 'counter', ...extra,
  })
  /** The door or drawer fronts: light panels, thin in z, on the front face, below the worktop. */
  const fronts = (parts: FurniturePartData[]) =>
    parts.filter((q) => q.color === shades.light && q.sz < 1 && q.cz < 0 && top(q) < H - 4)

  it('keeps the plain boxes when every radius is 0', () => {
    const parts = furnitureParts(counterItem(), H, [0, 0, 0, 0])
    expect(parts.some((q) => q.kind === 'roundedBox')).toBe(false)
    expect(parts.every((q) => q.kind === 'box')).toBe(true)
    // The counterBody parts are unchanged: a full worktop slab, one carcass, one plinth.
    expect(parts.some((q) => Math.abs(top(q) - H) < EPS && q.sx === 240 && q.sz === 60 && q.cx === 0)).toBe(true)
    expect(fronts(parts)).toHaveLength(4)
    expect(parts.filter((q) => q.color === shades.metal)).toHaveLength(4)
  })

  it('rounds the worktop, the carcass and the plinth', () => {
    const parts = furnitureParts(counterItem(), H, [20, 20, 0, 0])
    const worktop = parts.find((q) => Math.abs(top(q) - H) < EPS && q.sx === 240)
    expect(worktop).toBeDefined()
    expect(worktop!.kind).toBe('roundedBox')
    expect(worktop!.cornerRadiiCm).toEqual([20, 20, 0, 0])
    // The carcass and the plinth are rounded too, the plinth with a 2 cm smaller radius.
    const carcass = parts.filter((q) => q.color === shades.base && q.kind === 'roundedBox')
    expect(carcass).toHaveLength(1)
    const plinth = parts.filter((q) => q.color === shades.dark && q.kind === 'roundedBox')
    expect(plinth).toHaveLength(1)
    expect(plinth[0].cornerRadiiCm).toEqual([18, 18, 0, 0])
  })

  it('keeps the fronts on the straight part of the front', () => {
    const parts = furnitureParts(counterItem(), H, [20, 20, 0, 0])
    const f = fronts(parts)
    expect(f.length).toBeGreaterThanOrEqual(1)
    for (const q of f) {
      expect(q.cx - q.sx / 2).toBeGreaterThanOrEqual(-120 + 20 - 0.01)
      expect(q.cx + q.sx / 2).toBeLessThanOrEqual(120 - 20 + 0.01)
    }
  })

  it('reads the radii in the frame of the item when x is flipped', () => {
    // Radii arrive in the part frame: [0, 30, 0, 0] with flipX is the front-left corner of the item.
    const parts = furnitureParts(counterItem({ flipX: true }), H, [0, 30, 0, 0])
    const f = fronts(parts)
    expect(f.length).toBeGreaterThanOrEqual(1)
    // After the mirror, the straight span leaves the corner at the +x end free.
    for (const q of f) {
      expect(q.cx - q.sx / 2).toBeGreaterThanOrEqual(-120 - 0.01)
      expect(q.cx + q.sx / 2).toBeLessThanOrEqual(120 - 30 + 0.01)
    }
  })

  it('gives the narrow unit fronts only where the front is straight', () => {
    // 80 cm wide, 30 cm radii: a 20 cm straight front left, so 3 drawers still fit.
    const parts = furnitureParts(counterItem({ widthCm: 80 }), H, [30, 30, 0, 0])
    const f = fronts(parts)
    expect(f).toHaveLength(3)
    for (const q of f) {
      expect(q.cx - q.sx / 2).toBeGreaterThanOrEqual(-10 - 0.01)
      expect(q.cx + q.sx / 2).toBeLessThanOrEqual(10 + 0.01)
    }
    expect(parts.filter((q) => q.color === shades.metal)).toHaveLength(3)
    // 70 cm wide: a 10 cm straight front only, so no front and no handle at all.
    const none = furnitureParts(counterItem({ widthCm: 70 }), H, [30, 30, 0, 0])
    expect(fronts(none)).toHaveLength(0)
    expect(none.filter((q) => q.color === shades.metal)).toHaveLength(0)
    // The carcass is still built: plinth, carcass and worktop, all rounded.
    expect(none.filter((q) => q.kind === 'roundedBox')).toHaveLength(3)
  })
})
