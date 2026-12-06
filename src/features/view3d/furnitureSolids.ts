// Simple "middle-ground" 3D furniture shapes (pure TS: no Three.js, no React, no DOM).
// An item becomes a few basic parts (box, rounded box, cylinder) in item-local cm:
//   x along widthCm, y up from the floor (rugs include the rug lift), z along depthCm (-z is the 2D front).
// Every part is clamped inside the item bounding box, so the bounds of the item never grow.
// Colours are derived only from item.color (plus a fixed pale blue for shower glass).

import { FURNITURE_MODELS, type FurnitureItem, type FurnitureModel } from '../../model/types'
import { KITCHEN_LIGHTS_BUILDERS } from './solids/kitchenLights'
import { LIVING_BUILDERS } from './solids/living'
import { OUTDOOR_BUILDERS } from './solids/outdoor'
import { ROOMS_BUILDERS } from './solids/rooms'

export type FurniturePartKind = 'box' | 'roundedBox' | 'cylinder'

export type FurniturePartData = {
  kind: FurniturePartKind
  /** Centre of the part, item-local cm. */
  cx: number
  cy: number
  cz: number
  /** Size along x, y, z. A cylinder has its axis along y; its footprint is sx by sz (an ellipse when they differ). */
  sx: number
  sy: number
  sz: number
  /** roundedBox only: [top-left, top-right, bottom-right, bottom-left] radii (same order as the item). */
  cornerRadiiCm?: [number, number, number, number]
  /** Turn about the x axis in radians (a cylinder lying down for a washing machine door). */
  rotationX?: number
  /**
   * Turn about the vertical axis in radians (three.js rotateY: +x turns towards -z), applied after
   * rotationX. Used by the spokes of a star base. Not used together with rotationX.
   */
  rotationY?: number
  color: string
  /** Glass: drawn see-through. */
  translucent?: boolean
  /** Mirror glass: drawn with a fixed silver gradient, no reflection. */
  mirror?: boolean
  /** Light source (bulb, shade, diffuser): drawn glowing in its colour. */
  emissive?: boolean
}

/** The 3D model kinds. Same list as FURNITURE_MODELS of the data model. */
export type FurnitureArchetype = FurnitureModel

/** Same values as RUG_MAX_HEIGHT_CM / RUG_LIFT_CM in buildScene.ts (not imported: buildScene imports this file). */
const RUG_MAX_HEIGHT = 2
const RUG_LIFT = 0.5
export const GLASS_COLOR = '#9fd3ff'
/** Colour of a mirror part: silver-blue, drawn with a fixed gradient (no real reflection). */
export const MIRROR_COLOR = '#c9d6de'
/** Colour of a glowing part (bulb, lamp shade, diffuser). */
export const LIGHT_COLOR = '#fff1cc'
/** Thickness of a front panel (door, drawer), cm. */
export const FR = 1.2

// ---------- colour shades ----------

const HEX = /^#[0-9a-fA-F]{6}$/
const FALLBACK_COLOR = '#8a8f96'

function parse(hex: string): [number, number, number] {
  const h = typeof hex === 'string' && HEX.test(hex) ? hex : FALLBACK_COLOR
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
}
function toHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Scale a colour: k < 1 darkens, k > 1 lightens towards white. */
export function shade(hex: string, k: number): string {
  const [r, g, b] = parse(hex)
  if (k <= 1) return toHex(r * k, g * k, b * k)
  const t = Math.min(1, k - 1)
  return toHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t)
}

export type Shades = { base: string; light: string; dark: string; deep: string; metal: string }

/** Five shades from one colour. `metal` is a light, mostly desaturated version. */
export function deriveShades(hex: string): Shades {
  const [r, g, b] = parse(hex)
  const base = toHex(r, g, b)
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  const m = (v: number) => (v * 0.35 + lum * 0.65) * 1.35
  return { base, light: shade(base, 1.22), dark: shade(base, 0.72), deep: shade(base, 0.55), metal: toHex(m(r), m(g), m(b)) }
}

// ---------- classification ----------

/** Archetype of each built-in preset id. An item with one of these ids keeps its 3D model after a rename. */
export const PRESET_ARCHETYPE: Readonly<Record<string, FurnitureArchetype>> = {
  bed: 'bed', 'single-bed': 'bed', 'bed-140': 'bed', 'bed-180': 'bed', 'baby-cot': 'cot', 'bedside-table': 'pedestal',
  sofa: 'sofa', armchair: 'sofa', 'sofa-2': 'sofa', 'corner-sofa': 'cornerSofa', 'dining-chair': 'chair', 'office-chair': 'officeChair',
  'dining-table': 'table', 'round-table': 'roundTable', 'coffee-table': 'table', desk: 'desk', 'dining-table-4': 'table', 'side-table': 'roundTable',
  wardrobe: 'tallStorage', bookshelf: 'bookshelf', 'chest-of-drawers': 'lowStorage', sideboard: 'lowStorage', 'tv-unit': 'tvUnit', 'shoe-cabinet': 'tallStorage', 'toy-chest': 'toyChest',
  'kitchen-counter': 'counter', 'base-cabinet-60': 'counter', 'sink-unit': 'sink', cooker: 'cooker', dishwasher: 'appliance', 'kitchen-washing-machine': 'drumAppliance', fridge: 'appliance',
  'american-fridge': 'americanFridge', 'kitchen-island': 'counter', bathtub: 'bathtub', 'shower-tray': 'shower', toilet: 'toilet',
  washbasin: 'basin', 'double-washbasin': 'basin', 'washing-machine': 'drumAppliance', dryer: 'drumAppliance',
  rug: 'rug', 'rug-160': 'rug', 'round-rug': 'rug',
  'bunk-bed': 'bunkBed', 'changing-table': 'changingTable', 'dressing-table': 'dressingTable', 'mirror-wardrobe': 'mirrorWardrobe',
  recliner: 'recliner', 'chaise-longue': 'chaiseLongue', ottoman: 'ottoman', 'storage-seat': 'storageSeat', bench: 'bench', 'bar-stool': 'barStool',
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
  'man-idle': 'personStand', 'man-walk': 'personWalk', 'man-sit': 'personSit',
  'woman-idle': 'personStand', 'woman-walk': 'personWalk', 'woman-sit': 'personSit',
  'child-idle': 'personStand', 'child-walk': 'personWalk', 'child-sit': 'personSitFloor',
}

/** True when v is one of the 3D model kinds. */
export function isFurnitureModel(v: unknown): v is FurnitureModel {
  return typeof v === 'string' && (FURNITURE_MODELS as readonly string[]).includes(v)
}

/**
 * Classify by the model the user chose first, then by preset id (a built-in preset keeps its model after a rename), then by name
 * (order matters), then by simple geometry. Unknown items give 'box'.
 */
export function furnitureArchetype(
  f: Pick<FurnitureItem, 'name'> & { shape?: FurnitureItem['shape']; presetId?: string; model?: FurnitureItem['model'] },
  heightCm: number,
): FurnitureArchetype {
  if (isFurnitureModel(f.model)) return f.model
  const fromPreset = f.presetId !== undefined && Object.prototype.hasOwnProperty.call(PRESET_ARCHETYPE, f.presetId) ? PRESET_ARCHETYPE[f.presetId] : undefined
  if (fromPreset) return fromPreset === 'table' && f.shape === 'circle' ? 'roundTable' : fromPreset
  const n = (f.name ?? '').toLowerCase()
  const has = (...words: string[]) => words.some((w) => new RegExp(`\\b${w}s?\\b`).test(n))
  if (has('rug')) return 'rug'
  if (has('bedside', 'nightstand')) return 'pedestal'
  if (has('baby cot', 'cot', 'crib')) return 'cot'
  if (has('bunk bed')) return 'bunkBed'
  if (has('bed')) return 'bed'
  if (has('changing table')) return 'changingTable'
  if (has('dressing table', 'vanity table')) return 'dressingTable'
  if (has('recliner')) return 'recliner'
  if (has('chaise longue', 'chaise')) return 'chaiseLongue'
  if (has('corner sofa')) return 'cornerSofa'
  if (has('storage seat', 'storage cube', 'shoe bench', 'entry bench', 'entryway bench')) return 'storageSeat'
  if (has('ottoman', 'pouf')) return 'ottoman'
  if (has('sofa', 'armchair', 'couch')) return 'sofa'
  if (has('office chair')) return 'officeChair'
  if (has('chair')) return 'chair'
  if (has('bar stool')) return 'barStool'
  if (has('bench')) return 'bench'
  if (has('round table', 'side table')) return 'roundTable'
  if (has('table lamp', 'desk lamp')) return 'tableLamp'
  if (has('l-shaped desk', 'corner desk')) return 'lDesk'
  if (has('desk')) return 'desk'
  if (has('table')) return f.shape === 'circle' ? 'roundTable' : 'table'
  if (has('mirror wardrobe')) return 'mirrorWardrobe'
  if (has('round mirror')) return 'roundMirror'
  if (has('floor mirror', 'standing mirror', 'cheval mirror')) return 'floorMirror'
  // After the mirror wardrobe rule, so "Mirror Wardrobe" never lands here.
  if (has('wall mirror', 'mirror')) return 'wallMirror'
  if (has('wardrobe', 'shoe cabinet')) return 'tallStorage'
  if (has('wall shelf', 'wall shelves', 'floating shelf')) return 'wallShelf'
  if (has('bookshelf', 'bookcase')) return 'bookshelf'
  if (has('tv unit', 'tv stand', 'tv cabinet')) return 'tvUnit'
  if (has('tv', 'television')) return 'tv'
  if (has('grand piano')) return 'grandPiano'
  if (has('piano')) return 'piano'
  if (has('fireplace')) return 'fireplace'
  if (has('wall cabinet', 'wall unit')) return 'wallCabinet'
  if (has('tall unit', 'oven column')) return 'tallUnit'
  if (has('filing cabinet')) return 'filingCabinet'
  if (has('toy chest', 'toy box')) return 'toyChest'
  if (has('chest of drawers', 'sideboard')) return 'lowStorage'
  if (has('towel rail', 'towel radiator')) return 'towelRail'
  if (has('radiator')) return 'radiator'
  if (has('vanity unit')) return 'vanityUnit'
  if (has('sink unit')) return 'sink'
  if (has('kitchen counter', 'base cabinet', 'kitchen island')) return 'counter'
  if (has('range hood', 'cooker hood', 'extractor hood')) return 'rangeHood'
  if (has('trolley')) return 'kitchenTrolley'
  if (has('cooker')) return 'cooker'
  if (has('american fridge')) return 'americanFridge'
  if (has('washing machine', 'dryer')) return 'drumAppliance'
  if (has('fridge', 'dishwasher')) return 'appliance'
  if (has('corner bath')) return 'cornerBath'
  if (has('bathtub')) return 'bathtub'
  if (has('shower screen')) return 'showerScreen'
  if (has('shower')) return 'shower'
  if (has('monitor', 'screen')) return 'monitor'
  if (has('toilet')) return 'toilet'
  if (has('double washbasin', 'washbasin')) return 'basin'
  if (has('bidet')) return 'bidet'
  if (has('coat rack', 'coat stand')) return 'coatRack'
  if (has('boiler', 'water heater')) return 'boiler'
  if (has('ironing board')) return 'ironingBoard'
  if (has('laundry basket')) return 'laundryBasket'
  if (has('floor lamp')) return 'floorLamp'
  if (has('pegboard')) return 'pegboard'
  if (has('pendant')) return 'pendantLight'
  if (has('ceiling light')) return 'ceilingLight'
  if (has('wall light', 'sconce')) return 'wallLight'
  if (has('chandelier')) return 'chandelier'
  if (has('track light', 'spotlight')) return 'trackLight'
  if (has('sun lounger', 'lounger')) return 'sunLounger'
  if (has('parasol', 'umbrella')) return 'parasol'
  if (has('barbecue', 'bbq', 'grill')) return 'barbecue'
  if (has('exercise bike')) return 'exerciseBike'
  if (has('bicycle', 'bike')) return 'bicycle'
  if (has('treadmill')) return 'treadmill'
  if (has('plant')) return 'plant'
  if (heightCm <= RUG_MAX_HEIGHT) return 'rug'
  return 'box'
}

// ---------- part building ----------

export type Radii = [number, number, number, number]
export type Ctx = {
  W: number; D: number; H: number; lift: number; flipX: boolean; flipY: boolean; parts: FurniturePartData[]
  /** The item's own corner radii (rect tables use them for a rounded top). */
  radii: Radii
}
export type Extra = {
  radii?: Radii; rotationX?: number; rotationY?: number; translucent?: boolean; emissive?: boolean
  /** Mirror glass: drawn with a fixed silver gradient in 2D and in 3D. */
  mirror?: boolean
  /** How far this part may rise above the item height (a tap above a worktop). The item height stays the worktop height. */
  overTop?: number
}

export const MIN_SIZE = 0.2
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

/** Add a part. cx/cz are in unflipped item-local cm, y0 is the bottom above the item floor. Mirrors, then clamps inside the box. */
function add(c: Ctx, kind: FurniturePartKind, cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, color: string, extra: Extra = {}) {
  const rx = extra.rotationX ?? 0
  // The top of the allowed zone for this part: the item height, plus its own overTop if it has one.
  const ceil = Math.max(0, c.H + (extra.overTop ?? 0))
  // Extents along the item axes (a rotated part on X mixes sy and sz).
  let ex = Math.min(c.W, Math.max(MIN_SIZE, sx))
  let sy0 = Math.max(MIN_SIZE, sy)
  let sz0 = Math.max(MIN_SIZE, sz)
  let ey: number
  let ez: number
  if (rx) {
    const csx = Math.abs(Math.cos(rx)), snx = Math.abs(Math.sin(rx))
    ey = csx * sy0 + snx * sz0
    ez = snx * sy0 + csx * sz0
    const k = Math.min(1, ey > 0 ? ceil / ey : 1, ez > 0 ? c.D / ez : 1)
    sy0 *= k; sz0 *= k; ey *= k; ez *= k
  } else {
    ey = Math.min(ceil, sy0)
    ez = Math.min(c.D, sz0)
    sy0 = ey; sz0 = ez
  }
  // A turn about y: one mirror reverses it, and the turned footprint must fit inside the box.
  const yaw = extra.rotationY ? (c.flipX !== c.flipY ? -extra.rotationY : extra.rotationY) : 0
  let fx = ex, fz = ez
  if (yaw) {
    const cs = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw))
    fx = cs * ex + sn * ez
    fz = sn * ex + cs * ez
    const k = Math.min(1, c.W / fx, c.D / fz)
    ex *= k; ez *= k; fx *= k; fz *= k
  }
  const hw = c.W / 2, hd = c.D / 2
  const px = clamp(c.flipX ? -cx : cx, -hw + fx / 2, hw - fx / 2)
  const pz = clamp(c.flipY ? -cz : cz, -hd + fz / 2, hd - fz / 2)
  const by = clamp(y0, 0, Math.max(0, ceil - ey))
  const part: FurniturePartData = {
    kind, cx: px, cy: c.lift + by + ey / 2, cz: pz,
    sx: ex, sy: sy0, sz: sz0, color,
  }
  if (extra.radii) {
    const max = Math.min(ex, ez) / 2
    part.cornerRadiiCm = extra.radii.map((r) => clamp(r, 0, max)) as Radii
  }
  if (extra.rotationX) part.rotationX = extra.rotationX
  if (yaw) part.rotationY = yaw
  if (extra.translucent) part.translucent = true
  if (extra.mirror) part.mirror = true
  if (extra.emissive) part.emissive = true
  c.parts.push(part)
}

export const box = (c: Ctx, cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, color: string, extra?: Extra) =>
  add(c, 'box', cx, y0, cz, sx, sy, sz, color, extra)
export const cyl = (c: Ctx, cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, color: string, extra?: Extra) =>
  add(c, 'cylinder', cx, y0, cz, sx, sy, sz, color, extra)
export const rbox = (c: Ctx, cx: number, y0: number, cz: number, sx: number, sy: number, sz: number, color: string, radii: Radii, extra?: Extra) =>
  add(c, 'roundedBox', cx, y0, cz, sx, sy, sz, color, { ...extra, radii })

/** Box between two x, y, z ranges (unflipped item-local). */
export const span = (c: Ctx, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, extra?: Extra) =>
  box(c, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color, extra)

/** A short block foot at each item-local (x, z) position, from the floor up to `h`. */
function feet(c: Ctx, s: Shades, spots: [number, number][], h: number, t: number) {
  for (const [x, z] of spots) box(c, x, 0, z, t, h, t, s.deep)
}

/** A run of `n` cushions along x, with a small gap between them and rounded edges. */
function cushionRow(c: Ctx, color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number) {
  const len = x1 - x0
  if (len <= 0 || y1 <= y0 || z1 <= z0) return
  const count = Math.max(1, Math.round(n))
  const gap = Math.min(1.2, len * 0.02)
  const w = len / count
  const r = Math.max(0, Math.min((y1 - y0) * 0.45, w * 0.22))
  for (let i = 0; i < count; i++) {
    const a = x0 + i * w + (i > 0 ? gap / 2 : 0)
    const b = x0 + (i + 1) * w - (i < count - 1 ? gap / 2 : 0)
    if (b - a <= MIN_SIZE) continue
    rbox(c, (a + b) / 2, y0, (z0 + z1) / 2, b - a, y1 - y0, z1 - z0, color, [r, r, r, r])
  }
}

/**
 * Bed: a headboard at the head end (+z), foot legs, a frame with side rails, a mattress, a duvet with a
 * turned-back fold, side drapes, and 1 or 2 pillows. The foot end is -z.
 */
function bed(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const legH = Math.min(H, clamp(H * 0.16, 2.5, 12))
  const frameT = Math.min(Math.max(0, H - legH) * 0.6, clamp(H * 0.24, 3, 16))
  const frameTop = legH + frameT
  const mh = Math.min(Math.max(0, H - frameTop) * 0.8, clamp(H * 0.32, 4, 20))
  const matTop = frameTop + mh
  const hb = Math.min(D * 0.2, clamp(D * 0.035, 3, 8))
  const legT = Math.min(W * 0.1, clamp(Math.min(W, D) * 0.04, 3, 6))
  const headZ = D / 2 - hb
  const mIn = Math.max(2, Math.min(4, W * 0.04))
  const mz0 = Math.min(headZ, -D / 2 + 3), mz1 = Math.max(mz0, headZ - 3)
  // Headboard: a flat panel at the head end, from the floor up to the item height.
  box(c, 0, 0, D / 2 - hb / 2, W, H, hb, s.deep)
  // Two foot legs and the frame (side rails, foot rail and head rail) they carry.
  for (const sx of [-1, 1]) box(c, sx * (W / 2 - legT / 2 - 1.5), 0, -D / 2 + legT / 2 + 1.5, legT, legH, legT, s.dark)
  span(c, -W / 2, W / 2, legH, frameTop, -D / 2, headZ, s.base)
  // Mattress, inset inside the frame.
  span(c, -W / 2 + mIn, W / 2 - mIn, frameTop, matTop, mz0, mz1, s.light)
  // Pillows: two on a bed 110 cm wide or more, one below that, a small gap in front of the headboard.
  const pd = Math.min(mz1 - mz0, clamp(D * 0.17, 18, 36))
  const pz1 = mz1 - Math.min(3, pd * 0.15), pz0 = pz1 - pd
  const ph = Math.min(clamp(H * 0.18, 4, 12), Math.max(0, H - matTop))
  const pr = Math.min(3, ph * 0.6)
  const two = W >= 110
  const pw = two ? Math.min(62, (W - 2 * mIn - 6) / 2) : Math.min(64, W - 2 * mIn - 4)
  if (ph > 0 && pw > MIN_SIZE) {
    for (const x of two ? [-(pw / 2 + 1), pw / 2 + 1] : [0]) {
      rbox(c, x, matTop, (pz0 + pz1) / 2, pw, ph, pd, s.light, [pr, pr, pr, pr])
    }
  }
  // Duvet over the foot part of the mattress, with a turned-back fold in front of the pillows.
  const duvetT = Math.min(clamp(H * 0.09, 2, 6), Math.max(0, (H - matTop) * 0.45))
  const foldD = Math.min(clamp(D * 0.05, 6, 12), Math.max(0, pz0 - mz0 - 12))
  const dz1 = pz0 - foldD
  const foldH = Math.min(duvetT * 1.4, Math.max(0, H - matTop))
  if (dz1 - mz0 > MIN_SIZE) box(c, 0, matTop, (mz0 + dz1) / 2, W - 1, duvetT, dz1 - mz0, s.base)
  if (foldD > MIN_SIZE) box(c, 0, matTop, (dz1 + pz0) / 2, W - 1, foldH, foldD, s.dark)
  // Drapes: the duvet hangs over the two sides of the mattress.
  const flapH = Math.min(duvetT + 8, Math.max(0, matTop - frameTop))
  if (flapH > MIN_SIZE && dz1 - mz0 > MIN_SIZE) {
    for (const sx of [-1, 1]) box(c, sx * (W / 2 - mIn / 2), matTop + duvetT - flapH, (mz0 + dz1) / 2, mIn, flapH, dz1 - mz0, s.base)
  }
}

/**
 * Cot: 4 corner posts, a top rail and a lower rail on the four sides, thin vertical slats between the
 * rails, and a mattress on a platform.
 */
function cot(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const post = Math.min(Math.min(W, D) * 0.3, clamp(Math.min(W, D) * 0.07, 3, 5))
  const railT = Math.max(MIN_SIZE, post * 0.9)
  const topRailH = Math.min(H * 0.4, clamp(H * 0.06, 3, 6))
  const sleepY = Math.min(H - topRailH, Math.max(MIN_SIZE, H * 0.5)) // top of the mattress
  const matT = Math.min(sleepY, clamp(H * 0.07, 2, 6))
  const lowRailH = Math.min(Math.max(0, sleepY - matT), clamp(H * 0.05, 2, 5))
  const lowRailY0 = sleepY - matT - lowRailH
  const px = W / 2 - post / 2, pz = D / 2 - post / 2
  const lx = Math.max(0, W - 2 * post), lz = Math.max(0, D - 2 * post)
  const bar = Math.min(railT, 2.2)
  // 4 corner posts.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(c, sx * px, 0, sz * pz, post, H, post, s.dark)
  // Top rail and lower rail on the two long sides (at x = +-) and the two short sides (at z = +-).
  for (const sx of [-1, 1]) {
    const x = sx * px
    box(c, x, Math.max(0, H - topRailH), 0, railT, topRailH, lz, s.dark)
    if (lowRailH > 0) box(c, x, lowRailY0, 0, railT, lowRailH, lz, s.dark)
  }
  for (const sz of [-1, 1]) {
    const z = sz * pz
    box(c, 0, Math.max(0, H - topRailH), z, lx, topRailH, railT, s.dark)
    if (lowRailH > 0) box(c, 0, lowRailY0, z, lx, lowRailH, railT, s.dark)
  }
  // Vertical slats between the lower rail and the top rail, spaced along each side.
  const barY0 = sleepY - matT
  const barH = Math.max(0, H - topRailH - barY0)
  const nLong = clamp(Math.round(lz / 12), 2, 8), nShort = clamp(Math.round(lx / 12), 1, 4)
  for (const sx of [-1, 1]) {
    for (let i = 1; i <= nLong; i++) box(c, sx * px, barY0, -lz / 2 + (lz * i) / (nLong + 1), bar, barH, bar, s.base)
  }
  for (const sz of [-1, 1]) {
    for (let i = 1; i <= nShort; i++) box(c, -lx / 2 + (lx * i) / (nShort + 1), barY0, sz * pz, bar, barH, bar, s.base)
  }
  // Mattress inside the rails.
  span(c, -W / 2 + post, W / 2 - post, sleepY - matT, sleepY, -D / 2 + post, D / 2 - post, s.light)
}

/** Seat height, seat cushion thickness, back depth, arm width and arm top of a sofa-like body. */
function sofaMetrics(c: Ctx) {
  const { W, D, H } = c
  const footH = Math.min(H * 0.5, clamp(H * 0.08, 2, 9))
  const bt = Math.min(D * 0.35, clamp(D * 0.24, 12, 32)) // back depth
  const aw = Math.min(W * 0.22, clamp(D * 0.16, 10, 22)) // arm width
  const seatY = Math.max(footH, Math.min(clamp(H * 0.42, 8, 46), H * 0.62)) // top of the seat base
  const seatT = Math.min(clamp(H * 0.16, 4, 18), Math.max(0, H - seatY)) // seat cushion thickness
  const armH = Math.max(seatY + seatT, Math.min(H, H * 0.8))
  const railH = Math.min(clamp(H * 0.05, 2, 4), Math.max(0, H - armH))
  const foot = Math.min(Math.min(W, D) * 0.12, clamp(Math.min(W, D) * 0.05, 2.5, 7))
  return { footH, bt, aw, seatY, seatT, armH, railH, foot }
}

/**
 * Sofa: 4 block feet, a base frame, a backrest with a dark top rail, two arms with rounded tops,
 * seat cushions split by width, and back cushions resting on the seat. The front is -z.
 */
function sofa(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const { footH, bt, aw, seatY, seatT, armH, railH, foot } = sofaMetrics(c)
  const baseZ1 = D / 2 - bt, zc = (-D / 2 + baseZ1) / 2, dz = baseZ1 + D / 2
  // Feet under the base, at the four corners of the seating body.
  const fx = W / 2 - Math.max(aw, foot) / 2 - 1
  feet(c, s, [[-fx, D / 2 - bt - foot], [fx, D / 2 - bt - foot], [-fx, -D / 2 + foot / 2 + 1], [fx, -D / 2 + foot / 2 + 1]], footH, foot)
  // Base frame, backrest and the two arms.
  if (seatY > footH) span(c, -W / 2, W / 2, footH, seatY, -D / 2, baseZ1, s.base)
  if (H > footH) span(c, -W / 2, W / 2, footH, H, baseZ1, D / 2, s.base)
  const armTopY = Math.max(footH, armH)
  if (armTopY > footH && dz > 0) {
    const ar = Math.min(aw * 0.45, (armTopY - footH) / 2)
    for (const sx of [-1, 1]) rbox(c, sx * (W / 2 - aw / 2), footH, zc, aw, armTopY - footH, dz, s.base, [ar, ar, 0, 0])
  }
  // Dark top rail on the front face of the backrest, between the arms.
  const railY0 = H - railH * 1.8
  if (railH > MIN_SIZE && railY0 > armTopY) {
    box(c, 0, railY0, baseZ1 - railH / 2, Math.max(MIN_SIZE, W - 2 * aw - 2 * MIN_SIZE), railH * 1.2, railH, s.dark)
  }
  // Seat cushions split by width, then back cushions on top of them against the backrest.
  const n = W >= 200 ? 3 : W >= 130 ? 2 : 1
  const cx0 = -W / 2 + aw + 0.6, cx1 = W / 2 - aw - 0.6
  if (seatT > 0) cushionRow(c, s.light, cx0, cx1, seatY, seatY + seatT, -D / 2 + 1, baseZ1, n)
  const bcD = Math.min(bt, Math.max(0, clamp(bt * 0.55, 8, 16)))
  const bcY1 = railH > MIN_SIZE && railY0 > seatY + seatT ? railY0 : H
  if (bcD > MIN_SIZE && bcY1 > seatY + seatT) {
    cushionRow(c, s.light, cx0, cx1, seatY + seatT, bcY1, baseZ1 - bcD, baseZ1, n)
  }
}

/**
 * Corner sofa, in the style of the sofa: feet, base, backrest with a dark top rail, an arm at the free
 * end and a long arm along the chaise, seat cushions and back cushions. The back run is along +z and the
 * chaise runs forward (-z) at the +x end, so the front corner opposite the chaise stays empty.
 */
function cornerSofa(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const { footH, bt, aw, seatY, seatT, armH, railH, foot } = sofaMetrics(c)
  const ds = Math.min(Math.max(bt, D - 2 * bt), Math.max(0, clamp(D * 0.56, 40, 110))) // depth of the back run
  const cw = Math.min(Math.max(aw * 2, W * 0.5), Math.max(0, clamp(W * 0.34, 45, 110))) // chaise width
  const backZ0 = D / 2 - bt, seatZ0 = D / 2 - ds // front face of the backrest, front edge of the back run
  const chaiseX0 = W / 2 - cw, armX1 = W / 2 - aw
  // Feet: two under the back run, two under the front of the chaise.
  const fz = backZ0 - foot
  feet(c, s, [[-W / 2 + foot, fz], [chaiseX0 + foot, fz], [W / 2 - foot, -D / 2 + foot], [chaiseX0 + foot, -D / 2 + foot]], footH, foot)
  // Base of the back run and of the chaise, the backrest, the free-end arm and the chaise arm.
  if (seatY > footH) {
    if (backZ0 > seatZ0) span(c, -W / 2, W / 2, footH, seatY, seatZ0, backZ0, s.base)
    span(c, chaiseX0, W / 2, footH, seatY, -D / 2, Math.max(-D / 2, seatZ0), s.base)
  }
  if (H > footH) span(c, -W / 2, W / 2, footH, H, backZ0, D / 2, s.base)
  const armTopY = Math.max(footH, armH)
  if (armTopY > footH) {
    const ar = Math.min(aw * 0.45, (armTopY - footH) / 2)
    if (backZ0 > seatZ0) rbox(c, -W / 2 + aw / 2, footH, (seatZ0 + backZ0) / 2, aw, armTopY - footH, backZ0 - seatZ0, s.base, [ar, ar, 0, 0])
    const armZ0 = -D / 2, armZ1 = Math.max(-D / 2, backZ0)
    if (armZ1 > armZ0) rbox(c, W / 2 - aw / 2, footH, (armZ0 + armZ1) / 2, aw, armTopY - footH, armZ1 - armZ0, s.base, [ar, ar, 0, 0])
  }
  // Dark top rail on the front face of the backrest.
  const railY0 = H - railH * 1.8
  if (railH > MIN_SIZE && railY0 > armTopY) {
    box(c, 0, railY0, backZ0 - railH / 2, Math.max(MIN_SIZE, W - 2 * aw - 2 * MIN_SIZE), railH * 1.2, railH, s.dark)
  }
  // Seat cushions: a split run along the back and one long cushion on the chaise, then back cushions.
  const cx0 = -W / 2 + aw + 0.6, cx1 = Math.max(cx0, chaiseX0)
  const n = cx1 - cx0 >= 130 ? 2 : 1
  if (seatT > 0) {
    if (cx1 > cx0 && backZ0 > seatZ0) cushionRow(c, s.light, cx0, cx1, seatY, seatY + seatT, seatZ0 + 1, backZ0, n)
    if (armX1 > chaiseX0) cushionRow(c, s.light, chaiseX0, armX1, seatY, seatY + seatT, -D / 2 + 1, backZ0, 1)
  }
  const bcD = Math.min(bt, Math.max(0, clamp(bt * 0.55, 8, 16)))
  const bcY1 = railH > MIN_SIZE && railY0 > seatY + seatT ? railY0 : H
  if (bcD > MIN_SIZE && bcY1 > seatY + seatT && cx1 > cx0) {
    cushionRow(c, s.light, cx0, cx1, seatY + seatT, bcY1, backZ0 - bcD, backZ0, n)
    // Corner back cushion, over the chaise cushion.
    if (armX1 > chaiseX0) cushionRow(c, s.light, chaiseX0, armX1, seatY + seatT, bcY1, backZ0 - bcD, backZ0, 1)
  }
}

/**
 * Dining chair: 2 front legs that stop under the seat, 2 back stiles that run up to the top rail, the
 * seat, a top rail and 2 slats between the stiles, and 3 stretchers between the legs. The front is -z.
 */
function chair(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const leg = Math.min(Math.min(W, D) * 0.2, clamp(Math.min(W, D) * 0.08, 2.2, 5))
  const seatT = Math.min(clamp(H * 0.05, 2.5, 6), H * 0.25)
  const seatY = Math.min(H - seatT, Math.max(leg * 2 + 2, clamp(H * 0.51, 18, 46))) // top of the seat, about 46 cm
  const lx = Math.max(0, W / 2 - leg / 2 - 1), lz = Math.max(0, D / 2 - leg / 2 - 1)
  const stile = Math.min(W * 0.25, leg * 1.1)
  const sxS = Math.max(0, W / 2 - stile / 2 - 0.8) // centre of a back stile
  const zBack = D / 2 - leg - 1 // front face of the back stiles
  const seatY0 = seatY - seatT
  // Front legs, from the floor to the seat frame.
  for (const sx of [-1, 1]) box(c, sx * lx, 0, -lz, leg, Math.max(0, seatY0), leg, s.dark)
  // Back stiles, from the floor to the top of the chair.
  for (const sx of [-1, 1]) box(c, sx * sxS, 0, D / 2 - leg / 2 - 1, stile, H, leg, s.dark)
  // Seat, between the front edge and the back stiles.
  if (seatT > 0) {
    const z0 = -D / 2 + 1, z1 = Math.max(z0 + MIN_SIZE, zBack)
    box(c, 0, seatY0, (z0 + z1) / 2, Math.max(MIN_SIZE, W - 1), seatT, z1 - z0, s.base)
  }
  // Backrest: a top rail and 2 slats between the stiles.
  const railH = Math.min(clamp(H * 0.07, 3, 7), Math.max(0, H - seatY))
  const innerW = Math.max(MIN_SIZE, 2 * sxS - stile)
  if (railH > MIN_SIZE) box(c, 0, H - railH, D / 2 - leg / 2 - 1, innerW, railH, leg, s.base)
  const slatH = Math.min(railH * 0.7, Math.max(0, H - seatY) * 0.16)
  const slatZ = D / 2 - leg / 2 - 1
  if (slatH > MIN_SIZE) {
    for (const k of [0.32, 0.62]) {
      const y = seatY + Math.max(0, H - seatY) * k
      if (y + slatH <= H - railH) box(c, 0, y, slatZ, innerW, slatH, leg * 0.8, s.dark)
    }
  }
  // Stretchers: two side rails near the floor and one front rail.
  const st = Math.min(leg, 2.4), stY = Math.min(seatY0 * 0.35, 18)
  if (stY > 0) {
    const zSpan = D - 2 * leg - 2, zMid = -0.5
    for (const sx of [-1, 1]) box(c, sx * lx, stY, zMid, st, st, Math.max(MIN_SIZE, zSpan), s.dark)
    box(c, 0, stY, -lz, Math.max(MIN_SIZE, 2 * lx), st, st, s.dark)
  }
}

/** Size along x and z of a part seen from above (a turned part covers more). */
export function partFootprint(p: Pick<FurniturePartData, 'sx' | 'sy' | 'sz' | 'rotationX' | 'rotationY'>): { x: number; z: number } {
  const rx = p.rotationX ?? 0
  const ez = rx ? Math.abs(Math.sin(rx)) * p.sy + Math.abs(Math.cos(rx)) * p.sz : p.sz
  if (!p.rotationY) return { x: p.sx, z: ez }
  const cs = Math.abs(Math.cos(p.rotationY)), sn = Math.abs(Math.sin(p.rotationY))
  return { x: cs * p.sx + sn * ez, z: sn * p.sx + cs * ez }
}

/**
 * Swivel desk chair: 5-spoke star base on casters, gas column, padded seat, curved-look backrest
 * on a spine, and two armrests (post + pad). The front is -z.
 */
function officeChair(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const m = Math.min(W, D)
  const caster = clamp(m * 0.08, 2, 6) // caster wheel diameter and height
  const R = m / 2 - caster / 2 - 0.5 // centre of a caster, from the chair axis
  const spokeW = clamp(m * 0.06, 1.5, 5), spokeH = clamp(H * 0.03, 1.5, 4)
  const baseY = caster * 0.8
  const hub = clamp(m * 0.12, 3, 9)
  // Star base: 5 spokes, one pointing to the back (+z), so no spoke sits under the feet.
  for (let k = 0; k < 5; k++) {
    const phi = Math.PI / 2 + (k * 2 * Math.PI) / 5 // angle in the x-z plane (0 = +x, PI/2 = +z)
    const len = R
    const dx = Math.cos(phi), dz = Math.sin(phi)
    box(c, dx * len / 2, baseY, dz * len / 2, len, spokeH, spokeW, s.deep, { rotationY: -phi })
    cyl(c, dx * R, 0, dz * R, caster, caster, caster, s.deep)
  }
  cyl(c, 0, baseY, 0, hub, spokeH + 1, hub, s.deep)

  const seatY = H * 0.42, seatT = clamp(H * 0.07, 3, 9)
  const seatW = W * 0.72, seatD = D * 0.68, seatZ = -D * 0.03
  cyl(c, 0, baseY, 0, clamp(m * 0.08, 2, 6), seatY - baseY, clamp(m * 0.08, 2, 6), s.metal)
  const sr = Math.min(seatW, seatD) * 0.18
  rbox(c, 0, seatY, seatZ, seatW, seatT, seatD, s.base, [sr, sr, sr, sr])

  // Backrest on a spine at the back of the seat.
  const backT = clamp(D * 0.08, 3, 7), backZ = seatZ + seatD / 2 + backT / 2 - 1
  const backY0 = seatY + seatT + clamp(H * 0.1, 4, 14)
  box(c, 0, seatY, backZ + backT / 2, clamp(W * 0.1, 3, 7), backY0 - seatY + 4, 3, s.metal)
  const br = W * 0.08
  rbox(c, 0, backY0, backZ, W * 0.66, H - backY0, backT, s.light, [br, br, br, br])

  // Armrests: a post on each side of the seat and a pad on top.
  const armY = seatY + seatT + clamp(H * 0.2, 8, 24)
  const padW = clamp(W * 0.08, 3, 7), padD = seatD * 0.6, padT = clamp(H * 0.025, 2, 4)
  const armX = Math.min(W / 2 - padW / 2, seatW / 2 + padW / 2)
  for (const sx of [-1, 1]) {
    box(c, sx * armX, seatY + seatT / 2, seatZ + seatD * 0.1, padW * 0.6, armY - seatY - seatT / 2, padW * 0.6, s.metal)
    box(c, sx * armX, armY, seatZ + seatD * 0.05, padW, padT, padD, s.dark)
  }
}

/** Table: a top (rounded when the item has corner radii), an apron on the four sides and 4 inset legs. */
function table(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(H * 0.4, clamp(H * 0.06, 2.5, 5)) // top thickness
  const topY = H - t
  const leg = Math.min(Math.min(W, D) * 0.2, clamp(Math.min(W, D) * 0.07, 3, 8))
  const r = clamp(Math.max(...c.radii.map(pos)), 0, Math.min(W, D) / 2)
  // The leg's outer corner must stay inside the curved corner: inset by about 0.3 * r more.
  const ix = leg / 2 + 2.5 + (r > 0 ? r * 0.3 : 0)
  const lx = Math.max(leg / 2, W / 2 - ix), lz = Math.max(leg / 2, D / 2 - ix)
  if (r > 0) rbox(c, 0, topY, 0, W, t, D, s.base, c.radii)
  else box(c, 0, topY, 0, W, t, D, s.base)
  // 4 legs, inset from the edges and running from the floor to the top.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * lx, 0, sz * lz, leg, Math.max(0, topY), leg, s.dark)
  }
  // Apron: 4 rails just under the top, between the legs.
  const ap = Math.min(topY, clamp(Math.min(W, D) * 0.12, 4, 11))
  const aY0 = topY - ap
  if (ap > MIN_SIZE && aY0 >= 0) {
    const ax = Math.max(0, lx - leg / 2), az = Math.max(0, lz - leg / 2)
    const at = Math.max(MIN_SIZE, leg * 0.7)
    if (ax > 0) for (const sz of [-1, 1]) box(c, 0, aY0, sz * lz, 2 * ax, ap, at, s.base)
    if (az > 0) for (const sx of [-1, 1]) box(c, sx * lx, aY0, 0, at, ap, 2 * az, s.base)
  }
}

/**
 * Desk: a top, a side panel at the -x end, a drawer pedestal at the +x end with 3 drawer fronts and
 * metal handles, and a modesty panel at the back (+z). The user sits at -z.
 */
function desk(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(H * 0.3, clamp(H * 0.05, 2.5, 4.5)) // top thickness
  const topY = H - t
  box(c, 0, topY, 0, W, t, D, s.base)
  const p = Math.min(W * 0.12, clamp(W * 0.025, 2, 4.5)) // side panel thickness
  const dz = Math.min(D * 0.3, 6) // panel inset from the front and the back edge
  const z0 = -D / 2 + dz, z1 = D / 2 - dz
  // -x end: a side panel leg.
  if (topY > 0) span(c, -W / 2, -W / 2 + p, 0, topY, z0, z1, s.dark)
  // +x end: a drawer pedestal, with its front face clear of the body.
  const dw = Math.min(W * 0.45, clamp(W * 0.3, 20, 46))
  const px1 = W / 2 - p, px0 = Math.max(-W / 2 + p, px1 - dw)
  const frontZ = z0
  const n = topY >= 55 ? 3 : 2
  if (topY > 0 && px1 - px0 > MIN_SIZE) {
    span(c, px0, px1, 0, topY, frontZ, z1, s.base)
    // Drawer fronts on the front face, with a handle at the top of each.
    const fw = Math.max(MIN_SIZE, px1 - px0 - 2)
    const fx = (px0 + px1) / 2
    const fh = (topY - 3) / n
    const frontT = Math.min(frontZ + D / 2 - 1, FR)
    for (let i = 0; i < n; i++) {
      const y0 = 1.5 + i * fh + 0.6, hh = Math.max(MIN_SIZE, fh - 1.2)
      if (hh <= MIN_SIZE) continue
      box(c, fx, y0, frontZ - frontT / 2, fw, hh, frontT, s.light)
      const hz = frontZ - frontT - 0.7
      const hy = y0 + hh - Math.min(4, hh * 0.35)
      box(c, fx, hy, hz, Math.max(3, fw * 0.5), 1.2, 1.4, s.metal)
    }
  }
  // Modesty panel at the back, between the side panel and the pedestal.
  const mpH = Math.min(topY, clamp(topY * 0.45, 6, 34))
  const mx0 = -W / 2 + p, mx1 = px0
  if (mpH > MIN_SIZE && mx1 - mx0 > MIN_SIZE) {
    box(c, (mx0 + mx1) / 2, Math.max(0, topY - mpH), z1 - 1, mx1 - mx0, mpH, 2, s.dark)
  }
}

/**
 * One table pedestal at item-local (x, z): a foot disc, a shoulder ring and the column up to `colTop`.
 */
function pedestalColumn(c: Ctx, s: Shades, x: number, z: number, footH: number, foot: number, col: number, colTop: number) {
  cyl(c, x, 0, z, foot, footH, foot, s.dark)
  const shH = Math.min(3, Math.max(0, colTop - footH))
  if (shH > MIN_SIZE) cyl(c, x, footH, z, Math.max(col * 1.7, foot * 0.55), shH, Math.max(col * 1.7, foot * 0.55), s.metal)
  const colBot = colTop - shH
  if (colBot - footH > MIN_SIZE) cyl(c, x, footH + shH, z, col, colBot - footH, col, s.dark)
}

/**
 * Round or oval table: a round top with a darker rim under it, and a central pedestal column on a foot
 * disc, or two pedestals on a long oval. All parts are cylinders.
 */
function roundTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const long = Math.max(W, D), short = Math.min(W, D)
  const t = Math.min(H * 0.3, clamp(H * 0.05, 2, 4.5)) // top thickness
  const topY = H - t
  cyl(c, 0, topY, 0, W, t, D, s.base)
  // A smaller disc just under the top reads as the edge of the top.
  const rimT = Math.min(topY, Math.max(0, clamp(t * 0.6, 1, 3)))
  if (rimT > 0) cyl(c, 0, topY - rimT, 0, W * 0.86, rimT, D * 0.86, s.dark)
  const footH = Math.min(topY, Math.max(0, clamp(H * 0.06, 1.5, 4)))
  const colTop = Math.max(footH, topY - rimT)
  const col = Math.min(short * 0.3, clamp(short * 0.12, 3.5, 11))
  if (long > 1.35 * short) {
    // Oval: two pedestals along the long axis.
    const alongX = W >= D
    const off = Math.max(0, (long - short) * 0.4)
    const foot = Math.max(col, Math.min(short * 0.5, long * 0.3))
    for (const k of [-1, 1]) {
      pedestalColumn(c, s, alongX ? k * off : 0, alongX ? 0 : k * off, footH, foot, col, colTop)
    }
    return
  }
  // A metal collar just under the top, then the column on its foot disc.
  const collarH = Math.min(2, Math.max(0, colTop - footH))
  if (collarH > 0) cyl(c, 0, colTop - collarH, 0, col * 1.35, collarH, col * 1.35, s.metal)
  pedestalColumn(c, s, 0, 0, footH, Math.max(col, short * 0.45), col, colTop - collarH)
}

/** Free gap in front of the front panels of a cabinet, where the handles stand, cm. */
function frontGap(c: Ctx) {
  return Math.min(1.6, Math.max(0.6, c.D * 0.04))
}

/**
 * A metal bar handle standing in the free gap `gap` in front of a panel face at `zFace`.
 * `x` and `y0` are the centre on x and the bottom, `len` the length of the bar, `vertical` its axis.
 */
function barHandle(c: Ctx, s: Shades, x: number, y0: number, zFace: number, gap: number, len: number, vertical = false) {
  const t = Math.max(MIN_SIZE, Math.min(gap, 1.3)) // bar section
  const d = Math.max(MIN_SIZE, gap * 0.9) // how far the bar stands off the faces
  const l = Math.max(MIN_SIZE, len)
  box(c, x, y0, zFace - gap / 2, vertical ? t : l, vertical ? l : t, d, s.metal)
}

/**
 * Bedside cabinet / printer stand: a recessed plinth, the carcass, a top slab, and 3 drawer fronts with
 * metal bar handles. The front is -z.
 */
function pedestal(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gap = frontGap(c)
  const t = Math.min(H * 0.25, clamp(H * 0.07, 1.5, 4)) // top slab
  const ph = Math.min(H * 0.3, clamp(H * 0.06, 1.5, 8)) // plinth
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  // Recessed plinth, carcass, top slab.
  box(c, 0, 0, (zFace + D / 2) / 2, Math.max(MIN_SIZE, W - 4), ph, Math.max(MIN_SIZE, D / 2 - zFace), s.dark)
  span(c, -W / 2, W / 2, ph, Math.max(ph, H - t), zFace, D / 2, s.base)
  box(c, 0, H - t, 0, W, t, D, s.light)
  // 3 drawer fronts with a reveal line between them, each with a bar handle near its top edge.
  const y0 = ph + 1, y1 = Math.max(y0, H - t - 1)
  const dh = (y1 - y0) / 3
  const fw = Math.max(MIN_SIZE, W - 4)
  for (let i = 0; i < 3; i++) {
    const a = y0 + i * dh + 0.4, b = y0 + (i + 1) * dh - 0.4
    if (b - a <= MIN_SIZE) continue
    box(c, 0, a, zFace - FR / 2, fw, b - a, FR, s.light)
    barHandle(c, s, 0, a + (b - a) * 0.62, zFace - FR, gap, Math.min(fw * 0.5, 18))
  }
}

/**
 * Wardrobe / shoe cabinet: a recessed plinth, the carcass, 2 doors with a reveal line between them and at
 * the sides, long vertical bar handles next to the centre gap, and a top slab. The front is -z.
 */
function tallStorage(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gap = frontGap(c)
  const ph = Math.min(H * 0.2, clamp(H * 0.04, 2, 8)) // plinth
  const cornice = Math.min(H * 0.15, clamp(H * 0.02, 1.5, 4)) // top slab
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  box(c, 0, 0, (zFace + D / 2) / 2, Math.max(MIN_SIZE, W - 6), ph, Math.max(MIN_SIZE, D / 2 - zFace), s.dark)
  span(c, -W / 2, W / 2, ph, Math.max(ph, H - cornice), zFace, D / 2, s.base)
  box(c, 0, H - cornice, 0, W, cornice, D, s.light)
  // Two doors, from the plinth up to the top slab, with a reveal line at each side and in the middle.
  const dGap = Math.min(1.2, W * 0.015)
  const dw = Math.max(MIN_SIZE, (W - 3 * dGap) / 2)
  const y0 = ph + 0.5, y1 = Math.max(y0, H - cornice - 0.5)
  const dh = Math.max(MIN_SIZE, y1 - y0)
  for (let i = 0; i < 2; i++) {
    box(c, -W / 2 + dGap + i * (dw + dGap) + dw / 2, y0, zFace - FR / 2, dw, dh, FR, s.light)
  }
  // Two long vertical bar handles, one each side of the centre reveal line.
  const hl = Math.min(dh * 0.4, 40)
  const hy = y0 + dh * 0.58
  for (const sx of [-1, 1]) barHandle(c, s, sx * (dGap + 2.2), Math.min(hy, y1 - hl), zFace - FR, gap, hl, true)
}

/**
 * Bookshelf: 2 side panels, a top panel, a back panel, a bottom board, shelves spaced by the height, and
 * blocks of books in varied shades standing on the boards. The front is -z.
 */
function bookshelf(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const side = Math.min(W * 0.15, clamp(W * 0.03, 1, 3)) // side panel thickness
  const board = Math.min(H * 0.05, clamp(H * 0.015, 1, 3)) // board thickness
  const back = Math.min(D * 0.2, clamp(D * 0.05, 0.6, 1.6)) // back panel thickness
  const x0 = -W / 2 + side, x1 = W / 2 - side
  const zf = -D / 2, zb = Math.max(zf + 1, D / 2 - back) // inner back plane
  // Side panels, top panel and back panel.
  span(c, -W / 2, -W / 2 + side, 0, H, zf, D / 2, s.base)
  span(c, W / 2 - side, W / 2, 0, H, zf, D / 2, s.base)
  span(c, -W / 2, W / 2, Math.max(0, H - board), H, zf, D / 2, s.light)
  span(c, x0, x1, 0, H, Math.max(zf, zb), D / 2, s.dark)
  // Bottom board, then the shelves evenly spaced between it and the top panel.
  span(c, x0, x1, 0, board, zf, zb, s.light)
  const levels = clamp(Math.round(H / 34), 2, 6) // open spaces between the boards
  const space = Math.max(MIN_SIZE, (Math.max(board, H - board) - board) / levels)
  for (let i = 1; i < levels; i++) span(c, x0, x1, board + i * space - board, board + i * space, zf, zb, s.light)
  // Book blocks on the boards: 2 per space, in varied shades, with a gap above each one.
  const shades = [s.dark, s.base, s.deep, s.metal]
  const bw = Math.max(MIN_SIZE, (x1 - x0) * 0.38)
  const bd = Math.max(MIN_SIZE, (zb - zf) * 0.7)
  const bz = Math.max(zf + bd / 2, zf + bd * 0.6)
  for (let i = 1; i <= levels; i++) {
    const y = board + (i - 1) * space
    const bh = Math.max(MIN_SIZE, Math.min(space * 0.82 - board, clamp(space * 0.7, 6, 26)))
    for (const k of [-1, 1]) {
      box(c, (x0 + x1) / 2 + k * bw * 0.56, y, bz, bw, bh, bd, shades[(i + (k > 0 ? 1 : 0)) % shades.length])
    }
  }
}

/**
 * Wall-mounted shelves. A low item (n = 1 board) is one floating shelf on two metal L brackets: a wall
 * plate and an arm under the board. A tall item is a rack: two vertical wall rails with the boards
 * spread evenly between the item floor and the item height, a bracket arm under every board above the
 * bottom one, and small blocks of books on the two lowest boards. The wall is at +z, the front is -z.
 */
function wallShelf(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Board thickness, and the board count from the item height: 18 cm gives 1, 75 cm gives 3, 110 cm gives 4.
  const t = Math.min(H / 2, clamp(H * 0.03, 1.8, 2.5))
  const n = clamp(Math.floor(H / 25), 1, 8)
  // The two fixings, inset from the ends, and the width of a fixing.
  const bx = W / 2 - Math.min(W * 0.2, 15)
  const bw = clamp(W * 0.025, 1.2, 2)
  const zF = -D / 2, zB = D / 2
  const railT = 1.5 // depth of a wall fixing
  const zRailFront = Math.max(zF + MIN_SIZE, zB - railT)
  const plateTop = Math.max(0, H - t)
  const x0 = (x: number) => Math.min(x - bw / 2, x + bw / 2)
  const x1 = (x: number) => Math.max(x - bw / 2, x + bw / 2)
  if (n === 1) {
    // One floating board at the item height, on two L brackets.
    span(c, -W / 2, W / 2, plateTop, H, zF, zB, s.light)
    for (const sx of [-1, 1]) {
      span(c, x0(sx * bx), x1(sx * bx), 0, plateTop, zRailFront, zB, s.metal) // wall plate
      span(c, x0(sx * bx), x1(sx * bx), Math.max(0, plateTop - 1.5), plateTop,
        Math.min(zF + D * 0.2, zB), zB, s.metal) // arm under the board
    }
    return
  }
  // Two vertical rails on the wall, in the item colour, full height.
  for (const sx of [-1, 1]) span(c, x0(sx * bx), x1(sx * bx), 0, H, zRailFront, zB, s.base)
  const step = (H - t) / (n - 1) // distance between the tops of two boards
  const space = Math.max(MIN_SIZE, step - t) // clear height above a board
  const bookShades = [s.dark, s.deep]
  for (let i = 0; i < n; i++) {
    const topY = t + i * step
    const bottomY = topY - t
    // The board stops at the front face of the rails.
    span(c, -W / 2, W / 2, bottomY, topY, zF, zRailFront, s.light)
    // A bracket arm under every board except the bottom one.
    if (i > 0) {
      for (const sx of [-1, 1]) {
        span(c, x0(sx * bx), x1(sx * bx), Math.max(0, bottomY - 1.5), bottomY,
          Math.min(zF + D * 0.25, zRailFront), zRailFront, s.metal)
      }
    }
    // A block of books on the 2 lowest boards, when the space above the board takes a book.
    if (i < 2 && space >= 15) {
      const bd = Math.max(MIN_SIZE, (D - railT) * 0.7)
      box(c, -W * 0.2, topY, Math.min(zF + bd / 2, zB - bd / 2), W * 0.25, Math.min(space * 0.7, 22), bd, bookShades[i % 2])
    }
  }
}

/**
 * Sideboard body of height `hs`: 4 short legs, the carcass, a top slab, and front panels (doors across a
 * wide unit, stacked drawers on a narrow one) with metal bar handles. The front is -z.
 */
function lowStorageBody(c: Ctx, s: Shades, hs: number) {
  const { W, D } = c
  const gap = frontGap(c)
  const legH = Math.min(hs * 0.35, clamp(hs * 0.1, 2, 10)) // short legs
  const legT = Math.min(W * 0.1, clamp(Math.min(W, D) * 0.06, 2, 5))
  const topT = Math.min(hs * 0.25, clamp(hs * 0.045, 1.5, 4)) // top slab
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  const bodyTop = Math.max(legH + MIN_SIZE, hs - topT)
  // 4 short legs, the carcass and the top slab.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - legT / 2 - 0.8), 0, sz * (D / 2 - legT / 2 - 0.8), legT, legH, legT, s.dark)
  }
  span(c, -W / 2, W / 2, legH, bodyTop, zFace, D / 2, s.base)
  box(c, 0, bodyTop, 0, W, topT, D, s.light)
  const y0 = legH + 1, y1 = Math.max(y0, bodyTop - 1)
  const fw = Math.max(MIN_SIZE, W - 4)
  if (W < 100) {
    // Narrow unit: 3 or 4 stacked drawer fronts, each with a bar handle near its top edge.
    const n = y1 - y0 >= 55 ? 4 : 3
    const dh = (y1 - y0) / n
    for (let i = 0; i < n; i++) {
      const a = y0 + i * dh + 0.4, b = y0 + (i + 1) * dh - 0.4
      if (b - a <= MIN_SIZE) continue
      box(c, 0, a, zFace - FR / 2, fw, b - a, FR, s.light)
      barHandle(c, s, 0, a + (b - a) * 0.62, zFace - FR, gap, Math.min(fw * 0.5, 18))
    }
  } else {
    // Wide unit: 3 to 5 door fronts with a reveal line, each with a bar handle at its top inner corner.
    const n = clamp(Math.round(W / 55), 2, 5)
    const dw = Math.max(MIN_SIZE, W / n)
    const dh = Math.max(MIN_SIZE, y1 - y0)
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + i * dw
      box(c, x0 + dw / 2, y0, zFace - FR / 2, Math.max(MIN_SIZE, dw - 1.2), dh, FR, s.light)
      const hl = Math.min(dw * 0.5, 20)
      barHandle(c, s, x0 + dw / 2 + (i % 2 === 0 ? dw * 0.22 : -dw * 0.22), y1 - 5, zFace - FR, gap, hl)
    }
  }
}

function lowStorage(c: Ctx, s: Shades) {
  lowStorageBody(c, s, c.H)
}

/**
 * Entrance storage seat cube: a recessed plinth, the carcass, one big drawer front with a bar handle near its
 * top edge, a frame board, and a padded seat cushion whose top is the item height.
 * The front is -z.
 */
function storageSeat(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gap = frontGap(c)
  const ph = Math.min(H * 0.1, clamp(H * 0.06, 1.5, 6)) // recessed plinth
  const ct = Math.min(H * 0.2, clamp(H * 0.12, 3, 8)) // seat cushion thickness
  const bt = Math.min(1, Math.max(MIN_SIZE, H * 0.02)) // frame board under the cushion
  const carcassTop = Math.max(ph + MIN_SIZE, H - ct - bt) // top of the carcass
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  // Recessed plinth (inset 2 cm each side) and the carcass from the plinth up to the frame board.
  box(c, 0, 0, (zFace + D / 2) / 2, Math.max(MIN_SIZE, W - 4), ph, Math.max(MIN_SIZE, D / 2 - zFace), s.dark)
  span(c, -W / 2, W / 2, ph, carcassTop, zFace, D / 2, s.base)
  // One large drawer front over the whole carcass front, with a small reveal all round.
  const rv = clamp(Math.min(W, carcassTop - ph) * 0.02, 0.4, 1) // reveal
  const fw = Math.max(MIN_SIZE, W - 2 * rv)
  const y0 = ph + rv, y1 = Math.max(y0 + MIN_SIZE, carcassTop - rv)
  box(c, 0, y0, zFace - FR / 2, fw, y1 - y0, FR, s.light)
  barHandle(c, s, 0, y0 + (y1 - y0) * 0.78, zFace - FR, gap, Math.min(fw * 0.5, 18))
  // Frame board at the top of the carcass, then the padded cushion: full width less 1 cm, its top exactly at H.
  box(c, 0, carcassTop, 0, W, bt, D, s.base)
  const cr = Math.min(3, Math.max(2, Math.min(W, D) * 0.06))
  rbox(c, 0, carcassTop + bt, 0, Math.max(MIN_SIZE, W - 2), Math.max(MIN_SIZE, H - carcassTop - bt), Math.max(MIN_SIZE, D - 2), s.light, [cr, cr, cr, cr])
}

/**
 * TV unit: 4 short legs, a carcass with an open shelf compartment in the middle (a dark cavity with a shelf
 * board) and a drawer front with a bar handle on each side, a top slab, and a flat-screen TV standing on top.
 * The front is -z.
 */
function tvUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Cabinet height: a real stand is about 50 cm; a short item gives the cabinet a bit less than half.
  const sh = H >= 80 ? Math.min(50, H * 0.42) : H * 0.45
  const gap = frontGap(c)
  const legH = Math.min(sh * 0.3, clamp(sh * 0.1, 2, 8)) // short legs
  const legT = Math.min(W * 0.06, clamp(Math.min(W, D) * 0.06, 2, 5))
  const topT = Math.min(sh * 0.25, clamp(sh * 0.05, 1.5, 4)) // top slab
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  const bodyTop = Math.max(legH + MIN_SIZE, sh - topT)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - legT / 2 - 0.8), 0, sz * (D / 2 - legT / 2 - 0.8), legT, legH, legT, s.dark)
  }
  span(c, -W / 2, W / 2, legH, bodyTop, zFace, D / 2, s.base)
  box(c, 0, bodyTop, 0, W, topT, D, s.light)
  // Open shelf compartment in the middle: a dark cavity, slightly behind the drawer fronts, with a shelf.
  const cw = Math.min(W * 0.55, Math.max(MIN_SIZE, clamp(W * 0.34, 20, 90)))
  const cavD = Math.max(MIN_SIZE, Math.min(D * 0.75, D - 2))
  const cavY0 = legH + 1, cavY1 = Math.max(cavY0, bodyTop - 1)
  if (cavY1 - cavY0 > MIN_SIZE) {
    span(c, -cw / 2, cw / 2, cavY0, cavY1, zFace - 0.4, zFace - 0.4 + cavD, s.deep)
    const midY = cavY0 + (cavY1 - cavY0) * 0.5
    box(c, 0, midY, zFace - 0.2 + cavD / 2, Math.max(MIN_SIZE, cw - 2), Math.min(2, (cavY1 - cavY0) * 0.2), cavD * 0.9, s.light)
  }
  // 2 drawer fronts, one on each side of the open shelf, each with a bar handle near its top edge.
  const fw = Math.max(MIN_SIZE, (W - cw) / 2 - 3)
  const fh = Math.max(MIN_SIZE, bodyTop - legH - 3)
  for (const sx of [-1, 1]) {
    const x = sx * (cw / 2 + 1.5 + fw / 2)
    box(c, x, legH + 1.5, zFace - FR / 2, fw, fh, FR, s.light)
    barHandle(c, s, x, legH + 1.5 + fh * 0.6, zFace - FR, gap, Math.min(fw * 0.6, 24))
  }
  // A flat-screen TV on the cabinet top: foot plate, neck, panel and the screen face.
  const tvGap = Math.min(8, H * 0.07) // foot + neck under the panel
  const ph = Math.min(H - sh - tvGap, ((W * 0.9) * 9) / 16)
  if (ph < 10) return
  const tw = ph * (16 / 9)
  const frame = shade(s.base, 0.18)
  const screen = shade(s.base, 0.08)
  const y0 = sh + tvGap
  box(c, 0, sh, 0, Math.min(tw * 0.35, 40), 1.5, Math.min(D * 0.5, 22), frame)
  box(c, 0, sh + 1.5, 0, 6, tvGap - 1.5 + 2, 3, frame)
  box(c, 0, y0, 0, tw, ph, 4, frame)
  box(c, 0, y0 + 1, -2.2, tw - 2, ph - 2, 0.4, screen)
}

/**
 * Corner radii of the item in the UNFLIPPED item-local frame. `c.radii` is in the final part frame
 * (buildScene swaps it for flipX and flipY), so undo both swaps: each swap is its own inverse.
 */
function localRadii(c: Ctx): Radii {
  let r = c.radii.map(pos) as Radii
  if (c.flipY) r = [r[3], r[2], r[1], r[0]]
  if (c.flipX) r = [r[1], r[0], r[3], r[2]]
  return r
}

/** Go from radii in the unflipped item-local frame to the radii of a part in the flipped frame. */
function partRadii(c: Ctx, r: Radii): Radii {
  let out = r
  if (c.flipX) out = [out[1], out[0], out[3], out[2]]
  if (c.flipY) out = [out[3], out[2], out[1], out[0]]
  return out
}

/**
 * Kitchen carcass: toe-kick plinth, cabinet, worktop. `hc` is the total height of the counter.
 * The item corner radii round the worktop, the carcass and the plinth; with no radii the three
 * plain boxes are unchanged.
 */
function counterBody(c: Ctx, s: Shades, hc: number) {
  const { W, D } = c
  const ph = Math.min(8, hc * 0.1), wt = 4
  const r = localRadii(c)
  if (r[0] === 0 && r[1] === 0 && r[2] === 0 && r[3] === 0) {
    box(c, 0, 0, (FR + 1) / 2, W - 4, ph, D - FR - 5, s.dark)
    span(c, -W / 2, W / 2, ph, hc - wt, -D / 2 + FR, D / 2, s.base)
    box(c, 0, hc - wt, 0, W, wt, D, s.light)
    return
  }
  // The part frame radii: same values, flipped like the part centres.
  const rp = partRadii(c, r)
  // Plinth: a 2 cm smaller radius keeps its curve inside the carcass curve.
  rbox(c, 0, 0, (FR + 1) / 2, W - 4, ph, D - FR - 5, s.dark, partRadii(c, r.map((v) => Math.max(0, v - 2)) as Radii))
  // Carcass: same radii as the worktop (its sides are flush, its front is set back, so its curve stays inside).
  rbox(c, 0, ph, FR / 2, W, hc - wt - ph, D - FR, s.base, rp)
  rbox(c, 0, hc - wt, 0, W, wt, D, s.light, rp)
}

/**
 * Kitchen base unit at the item height: the shared carcass with its 4 cm worktop, then door fronts with a
 * reveal line and metal bar handles (3 stacked drawers on a narrow unit). The front is -z.
 */
function counter(c: Ctx, s: Shades) {
  const { W, D, H } = c
  counterBody(c, s, H)
  // The front zone of the carcass is the free strip in front of it: 1.2 cm of panel and a handle gap.
  const gap = Math.min(FR * 0.5, Math.max(0.3, D * 0.01))
  const pT = Math.max(MIN_SIZE, FR - gap) // door or drawer panel thickness
  const zPanel = -D / 2 + gap // front face of a panel
  const wt = 4, ph = Math.min(8, H * 0.1)
  const y0 = ph + 0.5, y1 = Math.max(y0, H - wt - 0.5)
  if (y1 - y0 <= MIN_SIZE) return
  // Fronts sit only on the straight part of the front: the corner radii cut the two front corners away.
  // The radii are in the unflipped frame here (index 0 and 1 are the front-left and front-right corners).
  const r = localRadii(c)
  const anyFront = r[0] > 0 || r[1] > 0
  const xL = -W / 2 + r[0], xR = W / 2 - r[1]
  const spanW = xR - xL
  if (anyFront && spanW < 20) return
  const fw = Math.max(MIN_SIZE, spanW - 3)
  if (W < 100) {
    // Narrow unit: 3 stacked drawer fronts, each with a bar handle near its top edge.
    const dh = (y1 - y0) / 3
    const cx = (xL + xR) / 2
    for (let i = 0; i < 3; i++) {
      const a = y0 + i * dh + 0.3, b = y0 + (i + 1) * dh - 0.3
      if (b - a <= MIN_SIZE) continue
      box(c, cx, a, zPanel + pT / 2, fw, b - a, pT, s.light)
      barHandle(c, s, cx, a + (b - a) * 0.62, zPanel, gap, Math.min(fw * 0.5, 18))
    }
    return
  }
  // Wide unit: one door front per 60 cm module, each with a horizontal bar handle near its top edge.
  // A rounded front corner gives fewer modules (down to 1) so a door still fits the straight span.
  const n = anyFront ? clamp(Math.round(spanW / 60), 1, 5) : clamp(Math.round(spanW / 60), 2, 5)
  const dw = Math.max(MIN_SIZE, spanW / n)
  const dh = Math.max(MIN_SIZE, y1 - y0)
  for (let i = 0; i < n; i++) {
    const x0 = xL + i * dw
    box(c, x0 + dw / 2, y0, zPanel + pT / 2, Math.max(MIN_SIZE, dw - 1.2), dh, pT, s.light)
    barHandle(c, s, x0 + dw / 2, y1 - 5.5, zPanel, gap, Math.min(dw * 0.5, 20))
  }
}

function sink(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const wt = 4, ph = Math.min(8, H * 0.1)
  const hw = Math.min(W * 0.34, 28), hx0 = -hw, hx1 = hw
  const hz0 = -D * 0.32, hz1 = D * 0.22
  const bowlBot = Math.max(ph, H - Math.min(18, Math.max(4, H - ph - 2)))
  // Plinth and cabinet built around the recessed bowl so looking down into the hole is open.
  box(c, 0, 0, (FR + 1) / 2, W - 4, ph, D - FR - 5, s.dark)
  if (bowlBot > ph) span(c, -W / 2, W / 2, ph, bowlBot, -D / 2 + FR, D / 2, s.base)
  if (H - wt > bowlBot) {
    span(c, -W / 2, W / 2, bowlBot, H - wt, -D / 2 + FR, hz0, s.base)
    span(c, -W / 2, W / 2, bowlBot, H - wt, hz1, D / 2, s.base)
    span(c, -W / 2, hx0, bowlBot, H - wt, hz0, hz1, s.base)
    span(c, hx1, W / 2, bowlBot, H - wt, hz0, hz1, s.base)
  }
  // Worktop as 4 slabs around the bowl hole, top surface at H.
  span(c, -W / 2, W / 2, H - wt, H, -D / 2, hz0, s.light)
  span(c, -W / 2, W / 2, H - wt, H, hz1, D / 2, s.light)
  span(c, -W / 2, hx0, H - wt, H, hz0, hz1, s.light)
  span(c, hx1, W / 2, H - wt, H, hz0, hz1, s.light)
  // Storage under the bowl: cabinet doors in the front zone, as on the counter (2 doors from 60 cm wide),
  // each with a vertical bar handle next to the centre reveal line (or at the free edge of a single door).
  const gap = Math.min(FR * 0.5, Math.max(0.3, D * 0.01))
  const pT = Math.max(MIN_SIZE, FR - gap)
  const zPanel = -D / 2 + gap
  const y0 = ph + 0.5, y1 = Math.max(y0, H - wt - 0.5)
  if (y1 - y0 > MIN_SIZE) {
    const n = W >= 60 ? 2 : 1
    const dw = Math.max(MIN_SIZE, W / n)
    const dh = y1 - y0
    const hl = Math.min(dh * 0.35, 20)
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + i * dw
      box(c, x0 + dw / 2, y0, zPanel + pT / 2, Math.max(MIN_SIZE, dw - 1.2), dh, pT, s.light)
      const hx = n === 2 ? (i === 0 ? -3 : 3) : W / 2 - Math.min(dw * 0.15, 4)
      barHandle(c, s, hx, Math.max(y0, y1 - 4 - hl), zPanel, gap, hl, true)
    }
  }
  // Recessed stainless bowl: 4 thin inner walls, darker bottom plate, drain disc, and rim.
  const wallT = 1
  span(c, hx0, hx1, bowlBot, H, hz0, hz0 + wallT, s.metal)
  span(c, hx0, hx1, bowlBot, H, hz1 - wallT, hz1, s.metal)
  span(c, hx0, hx0 + wallT, bowlBot, H, hz0 + wallT, hz1 - wallT, s.metal)
  span(c, hx1 - wallT, hx1, bowlBot, H, hz0 + wallT, hz1 - wallT, s.metal)
  span(c, hx0 + wallT, hx1 - wallT, bowlBot, bowlBot + 1, hz0 + wallT, hz1 - wallT, shade(s.metal, 0.85))
  cyl(c, 0, bowlBot + 1.1, (hz0 + hz1) / 2, 5, 0.3, 5, s.deep)
  box(c, 0, H, hz0 - 0.6, hx1 - hx0 + 2.4, 0.4, 1.2, s.metal, { overTop: 0.4 })
  box(c, 0, H, hz1 + 0.6, hx1 - hx0 + 2.4, 0.4, 1.2, s.metal, { overTop: 0.4 })
  box(c, hx0 - 0.6, H, (hz0 + hz1) / 2, 1.2, 0.4, hz1 - hz0, s.metal, { overTop: 0.4 })
  box(c, hx1 + 0.6, H, (hz0 + hz1) / 2, 1.2, 0.4, hz1 - hz0, s.metal, { overTop: 0.4 })
  // Gooseneck tap at the back (+z), rising above H via overTop (<= 30 cm).
  const tz = D / 2 - 7
  cyl(c, 0, H, tz, 2.6, 18, 2.6, s.metal, { overTop: 30 })
  box(c, 0, H + 17, tz - 2.5, 2.2, 5, 2.2, s.metal, { rotationX: -Math.PI / 4, overTop: 30 })
  box(c, 0, H + 20, tz - 7.5, 2.2, 2.2, 8, s.metal, { overTop: 30 })
  cyl(c, 0, H + 16.5, tz - 11.5, 2, 4, 2, s.metal, { overTop: 30 })
  box(c, 3.2, H + 6, tz, 4.5, 1.2, 1.5, s.metal, { overTop: 30 })
}

/**
 * Free-standing cooker: a recessed plinth, the body with a 4 cm worktop at counter height, a hob with 4
 * burner rings and their pan supports, a control strip with 4 knobs, and an oven door with a glass window
 * and a bar handle. The front is -z.
 */
function cooker(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gap = frontGap(c)
  // A built-in unit at counter height gets a 4 cm worktop, so its top is level with the counter.
  const bodyH = H >= 88 ? H - 4 : H
  const zFace = -D / 2 + gap + FR // plain front plane of the body
  const ph = Math.min(bodyH * 0.2, clamp(bodyH * 0.06, 1, 6)) // plinth
  box(c, 0, 0, (zFace + 1 + D / 2) / 2, Math.max(MIN_SIZE, W - 4), ph, Math.max(MIN_SIZE, D / 2 - zFace - 1), s.dark)
  span(c, -W / 2, W / 2, ph, bodyH, zFace, D / 2, s.base)
  // Hob: the 4 cm worktop, or a thin hob plate on a lower unit.
  if (H >= 88) box(c, 0, H - 4, 0, W, 4, D, s.light)
  else if (bodyH > 2) box(c, 0, bodyH - 2, 0, W, 2, D, s.dark)
  // 4 burner rings on the hob, each in a pan support of 2 crossed metal bars.
  const ring = Math.min(W, D) * 0.2
  const bar = Math.max(MIN_SIZE, ring * 0.14)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const bx = sx * W * 0.23, bz = sz * D * 0.23
    cyl(c, bx, H, bz, ring, 1.2, ring, s.metal, { overTop: 2 })
    box(c, bx, H + 1.2, bz, ring * 1.7, 0.6, bar, s.metal, { overTop: 2 })
    box(c, bx, H + 1.2, bz, bar, 0.6, ring * 1.7, s.metal, { overTop: 2 })
  }
  // Control strip with 4 knobs, above the oven door.
  const stripH = Math.max(2, Math.min(bodyH * 0.1, 9))
  const stripY1 = Math.max(ph + 2, bodyH - 1.5), stripY0 = Math.max(ph + 1, stripY1 - stripH)
  span(c, -W / 2 + 0.5, W / 2 - 0.5, stripY0, stripY1, zFace - FR, zFace, s.dark)
  const kd = Math.max(MIN_SIZE, Math.min(stripH * 0.75, 4.5))
  const kT = Math.max(MIN_SIZE, gap * 0.8)
  for (let i = 0; i < 4; i++) {
    const kx = (i - 1.5) * Math.min(W * 0.2, 11)
    cyl(c, kx, (stripY0 + stripY1) / 2 - kd / 2, -D / 2 + kT / 2, kd, kT, kd, s.metal, { rotationX: Math.PI / 2 })
  }
  // Oven door: a panel with a translucent glass window, and a bar handle above the window.
  const dY0 = ph + 0.5, dY1 = Math.max(dY0, stripY0 - 0.5)
  if (dY1 - dY0 > MIN_SIZE) {
    const dh = dY1 - dY0
    box(c, 0, dY0, zFace - FR / 2, Math.max(MIN_SIZE, W - 2), dh, FR, s.light)
    const gw = Math.max(MIN_SIZE, (W - 2) * 0.72), gh = Math.max(MIN_SIZE, dh * 0.5)
    box(c, 0, dY0 + dh * 0.12, zFace - FR - 0.3, gw, gh, 0.5, GLASS_COLOR, { translucent: true })
    barHandle(c, s, 0, dY1 - Math.min(5, dh * 0.3), zFace - FR, gap, Math.min(W * 0.8, 46))
  }
}

function appliance(c: Ctx, s: Shades) {
  const { W, D, H } = c
  if (H >= 140) {
    span(c, -W / 2, W / 2, 0, H, -D / 2 + FR, D / 2, s.base)
    const sp = H * 0.68
    span(c, -W / 2 + 1, W / 2 - 1, 1, sp - 1, -D / 2, -D / 2 + FR, s.light)
    span(c, -W / 2 + 1, W / 2 - 1, sp + 1, H - 1, -D / 2, -D / 2 + FR, s.light)
    box(c, 0, sp - 1, -D / 2 + FR * 0.75, W - 2, 2, FR / 2, s.dark)
  } else {
    // A built-in appliance at counter height gets a 4 cm worktop, so its top is level with the counter.
    const bodyH = H >= 88 ? H - 4 : H
    span(c, -W / 2, W / 2, 0, bodyH, -D / 2 + FR, D / 2, s.base)
    span(c, -W / 2 + 1, W / 2 - 1, 1, bodyH * 0.84, -D / 2, -D / 2 + FR, s.light)
    span(c, -W / 2 + 1, W / 2 - 1, bodyH * 0.86, bodyH - 1, -D / 2, -D / 2 + FR, s.dark)
    if (H >= 88) box(c, 0, H - 4, 0, W, 4, D, s.light)
  }
}

function drumAppliance(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const bodyH = H >= 88 ? H - 4 : H
  span(c, -W / 2, W / 2, 0, bodyH, -D / 2 + FR, D / 2, s.base)
  span(c, -W / 2 + 1, W / 2 - 1, 1, bodyH * 0.84, -D / 2 + FR / 2, -D / 2 + FR, s.light)
  span(c, -W / 2 + 1, W / 2 - 1, bodyH * 0.86, bodyH - 1, -D / 2 + 0.4, -D / 2 + FR, s.dark)
  // Dial and detergent drawer on the control strip, staggered in z to avoid z-fighting.
  const stripBot = bodyH * 0.86
  const stripH = Math.max(2, bodyH - 1 - stripBot)
  const dialD = Math.min(4.5, stripH * 0.65)
  cyl(c, 0, stripBot + (stripH - dialD) / 2, -D / 2 + 0.2, dialD, 0.4, dialD, s.metal, { rotationX: Math.PI / 2 })
  box(c, -W * 0.28, stripBot + stripH * 0.22, -D / 2 + 0.25, Math.max(4, W * 0.26), stripH * 0.55, 0.3, s.light)
  // Round door: metal ring around a dark glass disc.
  const dd = Math.min(W, D) * 0.6
  const gd = dd * 0.76
  cyl(c, 0, bodyH * 0.42 - dd / 2, -D / 2 + 0.4, dd, FR * 0.5, dd, s.metal, { rotationX: Math.PI / 2 })
  cyl(c, 0, bodyH * 0.42 - gd / 2, -D / 2 + 0.3, gd, FR * 0.5, gd, s.deep, { rotationX: Math.PI / 2 })
  if (H >= 88) box(c, 0, H - 4, 0, W, 4, D, s.light)
}

/**
 * American fridge: a tall carcass, 2 tall doors with a reveal line, long vertical bar handles beside the
 * centre gap, an ice and water dispenser on one door, and a plinth grille at the bottom. The front is -z.
 */
function americanFridge(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const gap = frontGap(c)
  const ph = Math.min(H * 0.08, clamp(H * 0.03, 2, 8)) // plinth
  const zFace = -D / 2 + gap + FR // plain front plane of the carcass
  span(c, -W / 2, W / 2, 0, H, zFace, D / 2, s.base)
  // Plinth grille: a dark band across the bottom with 2 metal slats.
  const gz = zFace - FR / 2
  box(c, 0, 0, gz, Math.max(MIN_SIZE, W - 3), ph, FR, s.deep)
  for (let i = 0; i < 2; i++) {
    box(c, 0, ph * (0.25 + i * 0.4), gz - FR / 2 - 0.15, Math.max(MIN_SIZE, W - 8), Math.max(MIN_SIZE, ph * 0.15), 0.4, s.metal)
  }
  // 2 tall doors side by side, with a reveal line at each side and in the middle.
  const dGap = Math.min(1.5, W * 0.02)
  const dw = Math.max(MIN_SIZE, (W - 3 * dGap) / 2)
  const y0 = ph + 0.6, y1 = Math.max(y0, H - 0.8)
  const dh = Math.max(MIN_SIZE, y1 - y0)
  for (let i = 0; i < 2; i++) {
    box(c, -W / 2 + dGap + i * (dw + dGap) + dw / 2, y0, zFace - FR / 2, dw, dh, FR, s.light)
  }
  // Long vertical bar handles, one each side of the centre reveal line.
  const hl = Math.min(dh * 0.5, 90)
  for (const sx of [-1, 1]) barHandle(c, s, sx * (dGap + 3), y0 + dh * 0.28, zFace - FR, gap, hl, true)
  // Ice and water dispenser, recessed in the -x door: a dark panel with a metal button above it.
  const dz = zFace - FR
  const dwar = Math.max(MIN_SIZE, dw * 0.5), ddis = Math.max(MIN_SIZE, dh * 0.16)
  const dx = -W / 2 + dGap + dw / 2
  box(c, dx, y0 + dh * 0.42, dz - 0.35, dwar, ddis, 0.5, s.deep)
  box(c, dx, y0 + dh * 0.42 + ddis + 0.6, dz - 0.3, dwar * 0.5, Math.max(MIN_SIZE, ddis * 0.16), 0.5, s.metal)
}

/**
 * Bathtub: a base, 4 outer apron walls, a dark inner basin with rounded corners, a rim frame on the four
 * sides, a tap and a drain at the -x end, and an overflow at the +x end. The long side the user steps over
 * is -z.
 */
function bathtub(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(D * 0.3, clamp(D * 0.1, 4, 12)) // apron wall thickness
  const baseH = Math.min(H * 0.6, clamp(H * 0.28, 5, 22)) // base, up to the basin floor
  const rimT = Math.min(H * 0.3, clamp(H * 0.04, 1, 3)) // rim thickness
  const wallTop = Math.max(baseH, H - rimT) // top of the apron walls, under the rim
  const ix0 = -W / 2 + t, ix1 = W / 2 - t, iz0 = -D / 2 + t, iz1 = D / 2 - t
  // Base and the 4 apron walls.
  box(c, 0, 0, 0, W, baseH, D, s.dark)
  span(c, -W / 2, W / 2, baseH, wallTop, -D / 2, -D / 2 + t, s.base)
  span(c, -W / 2, W / 2, baseH, wallTop, D / 2 - t, D / 2, s.base)
  if (ix1 > ix0) for (const sx of [-1, 1]) {
    span(c, sx < 0 ? -W / 2 : W / 2 - t, sx < 0 ? -W / 2 + t : W / 2, baseH, wallTop, iz0, iz1, s.base)
  }
  // Inner basin: a deep plate with rounded corners, which reads through the open rim.
  const iw = Math.max(MIN_SIZE, ix1 - ix0), id = Math.max(MIN_SIZE, iz1 - iz0)
  const ir = Math.min(Math.min(iw, id), clamp(Math.min(iw, id) * 0.22, 3, 26))
  if (wallTop > baseH) rbox(c, 0, baseH, 0, iw, Math.min(0.8, wallTop - baseH), id, s.deep, [ir, ir, ir, ir])
  // Rim frame at the top: a slab on each of the 4 sides.
  span(c, -W / 2, W / 2, H - rimT, H, -D / 2, iz0, s.light)
  span(c, -W / 2, W / 2, H - rimT, H, iz1, D / 2, s.light)
  for (const sx of [-1, 1]) {
    span(c, sx < 0 ? -W / 2 : ix1, sx < 0 ? ix0 : W / 2, H - rimT, H, iz0, iz1, s.light)
  }
  // Tap at the -x end: a riser on the rim with a spout over the basin, all at or below H.
  const tx = -W / 2 + t * 0.9
  const riserH = Math.min(H, Math.max(MIN_SIZE, H * 0.35))
  cyl(c, tx, Math.max(0, H - riserH), 0, 2.6, riserH, 2.6, s.metal)
  box(c, tx + Math.min(6, iw * 0.12), Math.max(0, H - 2.6), 0, Math.min(12, iw * 0.24), 1.6, 2.4, s.metal)
  // Drain in the basin floor at the same end, and an overflow slot at the other end.
  cyl(c, -W / 2 + t + Math.min(10, iw * 0.12), baseH, 0, 5, 0.6, 5, s.metal)
  box(c, W / 2 - t - 0.3, baseH + (wallTop - baseH) * 0.7, 0, 0.6, 3, Math.min(6, id * 0.3), s.metal)
}

/**
 * Shower: a tray with a rim and a drain, 2 translucent glass panels (the +z side and the +x side), and a
 * metal shower column in the back corner with a mixer, an arm and a head. The user stands at -z / -x.
 */
function shower(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const tray = Math.min(H * 0.4, clamp(H * 0.03, 3, 8)) // tray height
  const gt = Math.min(1.4, Math.min(W, D) * 0.012 + 0.4) // glass thickness
  const glassTop = Math.max(tray + MIN_SIZE, H)
  const m = Math.min(W, D)
  // Tray: the pan, a slightly raised rim and a drain in the middle.
  const rim = Math.min(tray * 0.4, 2)
  box(c, 0, 0, 0, W, Math.max(MIN_SIZE, tray - rim), D, s.light)
  box(c, 0, Math.max(0, tray - rim), 0, W - 4, rim, D - 4, s.base)
  cyl(c, 0, Math.max(0, tray - rim * 0.5 - 0.3), 0, m * 0.14, 0.6, m * 0.14, s.metal)
  // 2 glass panels: the +z back side and the +x side.
  box(c, 0, tray, D / 2 - gt / 2, W, Math.max(MIN_SIZE, glassTop - tray), gt, GLASS_COLOR, { translucent: true })
  box(c, W / 2 - gt / 2, tray, -gt / 2, gt, Math.max(MIN_SIZE, glassTop - tray), Math.max(MIN_SIZE, D - gt), GLASS_COLOR, { translucent: true })
  // Shower column in the +x +z corner, with a mixer and its lever, an arm and a head.
  const colX = W / 2 - Math.min(m * 0.16, 14)
  const colZ = D / 2 - Math.min(m * 0.16, 14)
  const colT = Math.max(1.6, Math.min(m * 0.05, 4))
  const headY = Math.max(tray, H - Math.max(2, m * 0.02))
  cyl(c, colX, tray, colZ, colT, Math.max(MIN_SIZE, headY - tray), colT, s.metal)
  const mixY = tray + (headY - tray) * 0.42
  box(c, colX - colT * 0.6, mixY, colZ, colT * 2.2, Math.max(2, m * 0.05), colT * 2.2, s.metal)
  box(c, colX - colT * 2.4, mixY + 1, colZ, Math.max(2, m * 0.08), 1.4, 1.4, s.metal)
  const armLen = Math.max(MIN_SIZE, Math.min(m * 0.3, 26))
  box(c, colX - armLen / 2, headY - 3, colZ, armLen, 1.6, 1.6, s.metal)
  cyl(c, colX - armLen, headY - 2, colZ, Math.max(MIN_SIZE, m * 0.14), 2, Math.max(MIN_SIZE, m * 0.14), s.metal)
}

/**
 * Toilet: a pedestal, an oval bowl, a seat ring with a closed lid (seat height about 41 cm), and a cistern
 * at the back (+z) with its lid and a flush button. The user faces -z.
 */
function toilet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const seatY = clamp(H * 0.52, 38, 44) // top of the seat ring, about 41 cm
  const bowlD = Math.min(D * 0.64, Math.max(MIN_SIZE, D - 6)) // depth of the bowl pan
  const bowlW = Math.max(MIN_SIZE, Math.min(W * 0.9, W - 1.5))
  const bowlZ0 = -D / 2 + 1 // front edge of the bowl
  const bowlZ = bowlZ0 + bowlD / 2
  // Cistern at the back (+z), from the back edge of the bowl to the back edge of the item.
  const cistZ0 = bowlZ0 + bowlD
  const cistD = Math.max(MIN_SIZE, D / 2 - cistZ0)
  const cistZ = cistZ0 + cistD / 2
  const cistLid = Math.min(4, Math.max(MIN_SIZE, H * 0.06))
  const pedTop = Math.max(MIN_SIZE, seatY * 0.4)
  // Pedestal and the oval bowl.
  cyl(c, 0, 0, bowlZ, bowlW * 0.45, pedTop, bowlD * 0.5, s.light)
  cyl(c, 0, pedTop, bowlZ, bowlW, Math.max(MIN_SIZE, seatY - 1.5 - pedTop), bowlD, s.light)
  // Seat ring and closed lid on top of the bowl.
  cyl(c, 0, seatY - 1.5, bowlZ, Math.min(W, bowlW * 1.02), 2, Math.min(D, bowlD * 1.02), s.base)
  cyl(c, 0, seatY + 0.5, bowlZ, bowlW * 0.94, Math.max(MIN_SIZE, Math.min(2, H - seatY - 0.5)), bowlD * 0.94, s.light)
  // Cistern: body, lid and a ceramic flush button that stands a little above the lid.
  const cistTop = Math.max(seatY + 4, H - cistLid)
  box(c, 0, seatY, cistZ, W, Math.max(MIN_SIZE, cistTop - seatY), cistD, s.base)
  box(c, 0, Math.max(seatY, cistTop), cistZ, W, cistLid, cistD, s.light)
  const btn = Math.max(MIN_SIZE, Math.min(W * 0.3, 5))
  cyl(c, 0, Math.max(0, H - 1), cistZ, btn, Math.min(1, H), Math.min(btn, cistD * 0.6), s.metal)
}

function basin(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const hc = H - 10
  counterBody(c, s, hc)
  const ph = Math.min(8, hc * 0.1)
  const ceramic = shade(s.light, 1.65)
  const n = W >= 100 ? 2 : 1, w = W / n
  const bh = Math.max(2, H - hc)
  const bd = D * 0.6
  const bcz = -D * 0.05
  const tz = bcz + bd / 2 + 3.5
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + w * i, x1 = x0 + w, x = (x0 + x1) / 2
    // Vanity drawer + 2 door fronts below the worktop.
    const drawerBot = Math.max(ph + 2, hc - 4 - 16)
    span(c, x0 + 1, x1 - 1, drawerBot, hc - 4 - 1, -D / 2, -D / 2 + FR, s.light)
    if (drawerBot - 1 > ph + 1) {
      span(c, x0 + 1, x - 0.5, ph + 1, drawerBot - 1, -D / 2, -D / 2 + FR, s.light)
      span(c, x + 0.5, x1 - 1, ph + 1, drawerBot - 1, -D / 2, -D / 2 + FR, s.light)
    }
    // Vessel basin (white ceramic), dark inner recess 1 mm higher, and drain 1 mm above recess (all <= H).
    const bw = w * 0.7
    rbox(c, x, hc, bcz, bw, bh - 0.2, bd, ceramic, [8, 8, 8, 8])
    rbox(c, x, H - 1.1, bcz, bw * 0.82, 1.0, bd * 0.75, s.deep, [6, 6, 6, 6])
    cyl(c, x, H - 0.2, bcz, 4, 0.2, 4, s.metal)
    // Tap behind the bowl: column, spout over bowl, lever (all <= H).
    cyl(c, x, hc, tz, 2.5, Math.max(1, bh - 1.5), 2.5, s.metal)
    box(c, x, H - 2.5, tz - 4, 2, 1.5, 8, s.metal)
    box(c, x, H - 1.0, tz, 3, 1.0, 2, s.metal)
  }
}

type PersonMetrics = {
  headH: number; neckH: number; torsoH: number; pelvisH: number; legH: number
  headW: number; headD: number; neckW: number; neckD: number
  torsoW: number; torsoD: number; pelvisW: number; pelvisD: number
  armW: number; armX: number; upperArmH: number; forearmH: number
  legW: number; legX: number; footH: number; footL: number; footW: number
}

/** Body segment sizes from stature S; S < 130 uses child proportions (larger head, shorter legs). */
function personMetrics(c: Ctx, S: number): PersonMetrics {
  const { W, D } = c
  const child = S < 130
  const headH = S / (child ? 5.5 : 7.5)
  const neckH = S * 0.025
  const torsoH = S * (child ? 0.27 : 0.28)
  const pelvisH = S * (child ? 0.075 : 0.08)
  const legH = Math.max(0, S - headH - neckH - torsoH - pelvisH)

  const armW = Math.min(W * 0.16, S * 0.055)
  const torsoW = Math.min(Math.max(MIN_SIZE, W - 2 * armW - 1), S * 0.19)
  const armX = torsoW / 2 + armW / 2 + 0.5
  const torsoD = Math.min(D * 0.65, S * 0.12)
  const headW = Math.min(W * 0.45, headH * 0.78)
  const headD = Math.min(D * 0.65, headH * 0.85)
  const neckW = headW * 0.55
  const neckD = headD * 0.55
  const pelvisW = torsoW * 0.92
  const pelvisD = torsoD * 0.92
  const legW = Math.min(pelvisW * 0.44, S * 0.075)
  const legX = pelvisW * 0.25
  const footH = Math.max(2, S * 0.035)
  const footL = Math.min(D * 0.85, S * 0.145)
  const footW = legW * 0.95
  return {
    headH, neckH, torsoH, pelvisH, legH,
    headW, headD, neckW, neckD, torsoW, torsoD, pelvisW, pelvisD,
    armW, armX, upperArmH: torsoH * 0.54, forearmH: torsoH * 0.46,
    legW, legX, footH, footL, footW,
  }
}

/**
 * Upper body from the pelvis up, centred on `cz`. With `maxBackZ`, the block moves forward only as far as
 * needed so no part's back face passes it (a seated person must clear the backrest behind it).
 */
function personUpperBody(c: Ctx, s: Shades, m: PersonMetrics, pelvisY0: number, cz: number, maxBackZ?: number) {
  const depth = Math.max(m.pelvisD, m.torsoD, m.neckD, m.headD)
  const z = maxBackZ === undefined ? cz : cz - Math.max(0, cz + depth / 2 - maxBackZ)
  const pr = Math.min(m.pelvisW, m.pelvisD) * 0.25
  const tr = Math.min(m.torsoW, m.torsoD) * 0.28
  rbox(c, 0, pelvisY0, z, m.pelvisW, m.pelvisH, m.pelvisD, s.dark, [pr, pr, pr, pr])
  const torsoY0 = pelvisY0 + m.pelvisH
  rbox(c, 0, torsoY0, z, m.torsoW, m.torsoH, m.torsoD, s.base, [tr, tr, tr, tr])
  const neckY0 = torsoY0 + m.torsoH
  cyl(c, 0, neckY0, z, m.neckW, m.neckH, m.neckD, s.light)
  cyl(c, 0, neckY0 + m.neckH, z, m.headW, m.headH, m.headD, s.light)
}

function swingLimb(c: Ctx, cx: number, jointY: number, jointZ: number, len: number, thick: number, angle: number, color: string) {
  const cy = jointY - (len / 2) * Math.cos(angle)
  const cz = jointZ - (len / 2) * Math.sin(angle)
  const ey = Math.abs(Math.cos(angle)) * len + Math.abs(Math.sin(angle)) * thick
  cyl(c, cx, cy - ey / 2, cz, thick, len, thick, color, { rotationX: angle })
}

function personStand(c: Ctx, s: Shades) {
  const m = personMetrics(c, c.H)
  const thighH = m.legH * 0.5, shinH = Math.max(0, m.legH * 0.5 - m.footH)
  const shoulderY = m.legH + m.pelvisH + m.torsoH * 0.95
  for (const sx of [-1, 1]) {
    box(c, sx * m.legX, 0, -m.footL * 0.18, m.footW, m.footH, m.footL, s.dark)
    cyl(c, sx * m.legX, m.footH, 0, m.legW * 0.85, shinH, m.legW * 0.85, s.dark)
    cyl(c, sx * m.legX, m.footH + shinH, 0, m.legW, thighH, m.legW, s.dark)
    cyl(c, sx * m.armX, shoulderY - m.upperArmH, 0, m.armW, m.upperArmH, m.armW, s.base)
    cyl(c, sx * m.armX, shoulderY - m.upperArmH - m.forearmH, 0, m.armW * 0.85, m.forearmH, m.armW * 0.85, s.light)
  }
  personUpperBody(c, s, m, m.legH, 0)
}

function personWalk(c: Ctx, s: Shades) {
  const m = personMetrics(c, c.H)
  const thighH = m.legH * 0.5, shinH = Math.max(0, m.legH * 0.5 - m.footH)
  // Cap the stride angle so both feet fit inside D without clamping behind the ankle.
  const maxStride = Math.max(0, c.D / 2 - m.footL * 0.68)
  const legLen = thighH + shinH
  const sinA = legLen > 0 ? Math.min(Math.sin((22 * Math.PI) / 180), maxStride / legLen) : 0
  const a = Math.asin(sinA)
  const hipY = m.footH + legLen * Math.cos(a)
  const shoulderY = hipY + m.pelvisH + m.torsoH * 0.95
  for (const sx of [-1, 1]) {
    const legA = sx < 0 ? a : -a
    const armA = -legA * 1.2
    swingLimb(c, sx * m.legX, hipY, 0, thighH, m.legW, legA, s.dark)
    const kneeY = hipY - thighH * Math.cos(legA), kneeZ = -thighH * Math.sin(legA)
    swingLimb(c, sx * m.legX, kneeY, kneeZ, shinH, m.legW * 0.85, legA, s.dark)
    const ankleZ = kneeZ - shinH * Math.sin(legA)
    box(c, sx * m.legX, 0, ankleZ - m.footL * 0.18, m.footW, m.footH, m.footL, s.dark)
    swingLimb(c, sx * m.armX, shoulderY, 0, m.upperArmH, m.armW, armA, s.base)
    const elbowY = shoulderY - m.upperArmH * Math.cos(armA), elbowZ = -m.upperArmH * Math.sin(armA)
    swingLimb(c, sx * m.armX, elbowY, elbowZ, m.forearmH, m.armW * 0.85, armA, s.light)
  }
  personUpperBody(c, s, m, hipY, 0)
}

/** Back of a seated person, item-local z: 1 cm in front of the backrest of a 50 cm deep dining chair at the same centre. */
const SEATED_BACK_Z = 20

/** Sitting surface of a seated person: the top of a sofa cushion (about 46 cm) and of a dining chair seat. */
const SIT_Y = 46

function personSit(c: Ctx, s: Shades) {
  // The thighs and the pelvis rest on the seat: their bottom is at seatY.
  const seatY = Math.min(SIT_Y, c.H * 0.45)
  const S = Math.max(MIN_SIZE, (c.H - seatY) / 0.52)
  const m = personMetrics(c, S)
  const pelvisZ = Math.min(c.D / 2 - m.pelvisD / 2 - 2, SEATED_BACK_Z - m.pelvisD / 2)
  const depth = Math.max(m.pelvisD, m.torsoD, m.neckD, m.headD)
  const bodyZ = pelvisZ - Math.max(0, pelvisZ + depth / 2 - SEATED_BACK_Z)
  const thighT = Math.min(seatY * 0.4, Math.max(4, m.legW))
  const thighY0 = seatY
  // Keep the knee far enough back that the foot fits inside -D/2 without clamping behind the ankle.
  const minKneeZ = -c.D / 2 + m.footL * 0.68
  const kneeZ = Math.max(minKneeZ, bodyZ - Math.min(c.D * 0.58, m.legH * 0.52))
  const thighSpan = Math.max(thighT, bodyZ - kneeZ + thighT * 0.5)
  const thighCz = (bodyZ + kneeZ) / 2
  const shinH = Math.max(0, seatY + thighT * 0.5 - m.footH)
  const shoulderY = seatY + m.pelvisH + m.torsoH * 0.95
  const forearmT = m.armW * 0.85
  const elbowY = seatY + thighT // forearms rest on the thighs
  const forearmLen = Math.max(m.armW, m.forearmH * 0.95)
  const handL = m.armW * 0.95
  const handH = forearmT * 0.75
  const thighR = Math.min(m.legW, thighT) * 0.42
  for (const sx of [-1, 1]) {
    rbox(c, sx * m.legX, thighY0, thighCz, m.legW, thighT, thighSpan, s.dark, [thighR, thighR, thighR, thighR])
    cyl(c, sx * m.legX, m.footH, kneeZ, m.legW * 0.85, shinH, m.legW * 0.85, s.dark)
    box(c, sx * m.legX, 0, kneeZ - m.footL * 0.18, m.footW, m.footH, m.footL, s.dark)
    // Shoulder -> upper arm -> forearm -> hand chain, overlapping at elbow and wrist.
    cyl(c, sx * m.armX, elbowY, bodyZ, m.armW, Math.max(MIN_SIZE, shoulderY - elbowY), m.armW, s.base)
    const forearmCz = bodyZ - forearmLen / 2 + m.armW * 0.25
    cyl(c, sx * m.armX * 0.92, elbowY, forearmCz, forearmT, forearmLen, forearmT, s.light, { rotationX: Math.PI / 2 })
    const handCz = forearmCz - forearmLen / 2 - handL * 0.3
    rbox(c, sx * m.armX * 0.92, elbowY + (forearmT - handH) / 2, handCz, forearmT, handH, handL, s.light, [1.5, 1.5, 1.5, 1.5])
  }
  personUpperBody(c, s, m, seatY, bodyZ, SEATED_BACK_Z)
}

function personSitFloor(c: Ctx, s: Shades) {
  const S = Math.max(MIN_SIZE, c.H / 0.55)
  const m = personMetrics(c, S)
  const pelvisZ = c.D / 2 - m.pelvisD / 2 - 1
  const legT = Math.min(c.H * 0.25, Math.max(3.5, m.legW))
  const shinT = legT * 0.88
  const maxLegLen = Math.max(MIN_SIZE, pelvisZ - (-c.D / 2 + m.footH / 2))
  const legLen = Math.min(maxLegLen, m.legH * 0.9)
  const kneeZ = pelvisZ - legLen * 0.52
  const ankleZ = pelvisZ - legLen
  const footUpH = Math.min(c.H, m.footL * 0.85)
  const shoulderY = m.pelvisH + m.torsoH * 0.95
  const elbowY = Math.max(legT + 1, shoulderY - m.upperArmH * 1.15)
  const forearmAngle = 1.15
  const forearmT = m.armW * 0.85
  const handW = forearmT
  const handH = forearmT * 0.65
  const handL = m.armW * 0.95
  for (const sx of [-1, 1]) {
    cyl(c, sx * m.legX, 0, (pelvisZ + kneeZ) / 2, legT, legLen * 0.54, legT, s.dark, { rotationX: Math.PI / 2 })
    cyl(c, sx * m.legX, (legT - shinT) * 0.1, (kneeZ + ankleZ) / 2, shinT, legLen * 0.5, shinT, s.dark, { rotationX: Math.PI / 2 })
    box(c, sx * m.legX, 0, ankleZ, m.footW, footUpH, m.footH, s.dark)
    // Shoulder -> upper arm -> angled forearm -> hand resting near the thighs/floor.
    cyl(c, sx * m.armX, elbowY, pelvisZ, m.armW, Math.max(MIN_SIZE, shoulderY - elbowY), m.armW, s.base)
    swingLimb(c, sx * m.armX * 0.94, elbowY, pelvisZ, m.forearmH, forearmT, forearmAngle, s.light)
    const handY = elbowY - m.forearmH * Math.cos(forearmAngle)
    const handZ = pelvisZ - m.forearmH * Math.sin(forearmAngle)
    rbox(c, sx * m.armX * 0.94, Math.max(0, handY - handH / 2), handZ - handL * 0.2, handW, handH, handL, s.light, [1.5, 1.5, 1.5, 1.5])
  }
  personUpperBody(c, s, m, 0, pelvisZ)
}

/** Single-solid fallback: rounded box, plain box or cylinder, with the item's own colour and corners. */
function single(c: Ctx, shape: 'rect' | 'circle', radii: Radii, color: string) {
  const { W, D, H } = c
  if (shape === 'circle') cyl(c, 0, 0, 0, W, H, D, color)
  else if (radii.some((r) => r > 0)) rbox(c, 0, 0, 0, W, H, D, color, radii)
  else box(c, 0, 0, 0, W, H, D, color)
}

const BUILDERS: Partial<Record<FurnitureArchetype, (c: Ctx, s: Shades) => void>> = {
  ...KITCHEN_LIGHTS_BUILDERS, ...LIVING_BUILDERS, ...ROOMS_BUILDERS, ...OUTDOOR_BUILDERS,
  bed, cot, sofa, cornerSofa, chair, officeChair, table, desk, roundTable, pedestal, tallStorage, bookshelf, wallShelf,
  lowStorage, storageSeat, tvUnit, counter, sink, cooker, appliance, drumAppliance, americanFridge, bathtub, shower, toilet, basin,
  personStand, personWalk, personSit, personSitFloor,
}

/**
 * The parts that make one furniture item, in item-local cm (see the file header). Never empty.
 * `cornerRadiiCm` are the item's own (already flipped) radii; they are used by the single-solid shapes.
 * `simplified` (many items in the scene) returns one solid per item.
 */
export function furnitureParts(
  f: FurnitureItem,
  heightCm: number,
  cornerRadiiCm: Radii,
  opts: { simplified?: boolean } = {},
): FurniturePartData[] {
  const H = pos(heightCm)
  const c: Ctx = {
    W: pos(f.widthCm), D: pos(f.depthCm), H,
    lift: H <= RUG_MAX_HEIGHT ? RUG_LIFT : 0,
    flipX: !!f.flipX, flipY: !!f.flipY, parts: [], radii: cornerRadiiCm,
  }
  const s = deriveShades(f.color)
  const kind = opts.simplified ? 'box' : furnitureArchetype(f, H)
  const build = BUILDERS[kind]
  if (build) build(c, s)
  else single(c, f.shape, cornerRadiiCm, s.base)
  if (c.parts.length === 0) single(c, f.shape, cornerRadiiCm, s.base)
  return c.parts
}
