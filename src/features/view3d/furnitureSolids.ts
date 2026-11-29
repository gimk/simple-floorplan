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
  /** Light source (bulb, shade, diffuser): drawn glowing in its colour. */
  emissive?: boolean
}

/** The 3D model kinds. Same list as FURNITURE_MODELS of the data model. */
export type FurnitureArchetype = FurnitureModel

/** Same values as RUG_MAX_HEIGHT_CM / RUG_LIFT_CM in buildScene.ts (not imported: buildScene imports this file). */
const RUG_MAX_HEIGHT = 2
const RUG_LIFT = 0.5
export const GLASS_COLOR = '#9fd3ff'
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
  if (has('wardrobe', 'shoe cabinet')) return 'tallStorage'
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
export const span = (c: Ctx, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
  box(c, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color)

function bed(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const fh = H * 0.4, mh = H * 0.32, hb = 6
  span(c, -W / 2, W / 2, 0, fh, -D / 2, D / 2 - hb, s.dark)
  span(c, -W / 2 + 2, W / 2 - 2, fh, fh + mh, -D / 2 + 1, D / 2 - hb, s.light)
  box(c, 0, 0, D / 2 - hb / 2, W, H, hb, s.deep)
  const top = fh + mh, ph = Math.min(9, H - top), pz = D / 2 - hb - 1 - Math.min(35, D * 0.18) / 2
  const pillow = shade(s.base, 1.45), psz = Math.min(35, D * 0.18)
  if (W >= 110) {
    const pw = Math.min(65, (W - 8) / 2 - 2)
    box(c, -(pw / 2 + 2), top, pz, pw, ph, psz, pillow)
    box(c, pw / 2 + 2, top, pz, pw, ph, psz, pillow)
  } else {
    box(c, 0, top, pz, Math.min(60, W - 12), ph, psz, pillow)
  }
}

function cot(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Corner posts, a bottom and a top rail on each side, and round vertical bars between the rails.
  const t = 4, r = 4, bar = 2, pitch = 7.5
  const mY = H * 0.2, rail0 = Math.max(0, mY - r)
  box(c, 0, mY, 0, W - 2 * t, 8, D - 2 * t, s.light)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - t / 2), 0, sz * (D / 2 - t / 2), t, H, t, s.dark)
  }
  const barY0 = rail0 + r, barH = H - r - barY0
  const bars = (len: number) => Math.max(1, Math.round(len / pitch) - 1)
  // Long sides (along z, at x = ±).
  const lz = D - 2 * t, nz = bars(lz)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - t / 2)
    box(c, x, rail0, 0, t, r, lz, s.dark)
    box(c, x, H - r, 0, t, r, lz, s.dark)
    for (let i = 1; i <= nz; i++) cyl(c, x, barY0, -lz / 2 + (lz * i) / (nz + 1), bar, barH, bar, s.base)
  }
  // Short sides (along x, at z = ±).
  const lx = W - 2 * t, nx = bars(lx)
  for (const sz of [-1, 1]) {
    const z = sz * (D / 2 - t / 2)
    box(c, 0, rail0, z, lx, r, t, s.dark)
    box(c, 0, H - r, z, lx, r, t, s.dark)
    for (let i = 1; i <= nx; i++) cyl(c, -lx / 2 + (lx * i) / (nx + 1), barY0, z, bar, barH, bar, s.base)
  }
}

function sofa(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const sh = H * 0.38, bt = Math.min(24, D * 0.26), aw = clamp(W * 0.1, 10, 18)
  span(c, -W / 2 + aw, W / 2 - aw, 0, sh, -D / 2, D / 2 - bt, s.dark)
  box(c, 0, 0, D / 2 - bt / 2, W, H, bt, s.base)
  box(c, -(W / 2 - aw / 2), 0, -bt / 2, aw, H * 0.65, D - bt, s.base)
  box(c, W / 2 - aw / 2, 0, -bt / 2, aw, H * 0.65, D - bt, s.base)
  const n = W >= 200 ? 3 : W >= 130 ? 2 : 1, iw = W - 2 * aw, cw = iw / n
  for (let i = 0; i < n; i++) {
    span(c, -iw / 2 + i * cw + 0.5, -iw / 2 + (i + 1) * cw - 0.5, sh, sh + H * 0.12, -D / 2 + 1, D / 2 - bt, s.light)
  }
}

function cornerSofa(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const sh = H * 0.38, ds = clamp(D * 0.56, 40, 100), bt = Math.min(22, ds * 0.3)
  const cw = clamp(W * 0.36, 40, 100), aw = clamp(W * 0.065, 8, 18)
  const cushion = sh + H * 0.12
  // Main seat along the back, then the chaise running forward along +x.
  // Seats stop at the arms and the back so no two solids share a coplanar face.
  span(c, -W / 2 + aw, W / 2 - aw, 0, sh, D / 2 - ds, D / 2 - bt, s.dark)
  span(c, W / 2 - cw, W / 2 - aw, 0, sh, -D / 2, D / 2 - ds, s.dark)
  span(c, -W / 2, W / 2, 0, H, D / 2 - bt, D / 2, s.base)
  span(c, -W / 2, -W / 2 + aw, 0, H * 0.65, D / 2 - ds, D / 2 - bt, s.base)
  span(c, W / 2 - aw, W / 2, 0, H * 0.65, -D / 2, D / 2 - bt, s.base)
  const x0 = -W / 2 + aw, x1 = W / 2 - cw
  const n = x1 - x0 >= 110 ? 2 : 1, w = (x1 - x0) / n
  for (let i = 0; i < n; i++) span(c, x0 + i * w + 0.5, x0 + (i + 1) * w - 0.5, sh, cushion, D / 2 - ds + 1, D / 2 - bt, s.light)
  span(c, W / 2 - cw + 0.5, W / 2 - aw, sh, cushion, -D / 2 + 1, D / 2 - ds - 0.5, s.light)
}

function chair(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const sy0 = H * 0.45, st = 5, leg = clamp(Math.min(W, D) * 0.08, 2.5, 5)
  box(c, 0, sy0, 0, W, st, D, s.base)
  box(c, 0, sy0 + st, D / 2 - 2, W, H - sy0 - st, 4, s.light)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - leg / 2 - 1), 0, sz * (D / 2 - leg / 2 - 1), leg, sy0, leg, s.dark)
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

function table(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(4, H * 0.2), leg = clamp(Math.min(W, D) * 0.07, 3, 7)
  const r = clamp(Math.max(...c.radii.map(pos)), 0, Math.min(W, D) / 2)
  // The leg's outer corner must stay inside the curved corner: inset by about 0.3 * r more.
  const ix = leg / 2 + 3 + (r > 0 ? r * 0.3 : 0)
  if (r > 0) rbox(c, 0, H - t, 0, W, t, D, s.base, c.radii)
  else box(c, 0, H - t, 0, W, t, D, s.base)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(c, sx * (W / 2 - ix), 0, sz * (D / 2 - ix), leg, H - t, leg, s.dark)
  }
}

function desk(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = Math.min(4, H * 0.1), p = 3
  box(c, 0, H - t, 0, W, t, D, s.base)
  box(c, -(W / 2 - p / 2 - 2), 0, 0, p, H - t, D - 6, s.dark)
  box(c, W / 2 - p / 2 - 2, 0, 0, p, H - t, D - 6, s.dark)
  box(c, 0, H - t - H * 0.3, D / 2 - 5, W - 2 * (p + 2), H * 0.3, 2, s.deep)
}

function roundTable(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = 3.5, ft = 2.5
  cyl(c, 0, H - t, 0, W, t, D, s.base)
  const long = Math.max(W, D), short = Math.min(W, D)
  if (long > 1.35 * short) {
    // Oval: two pedestals along the long axis, each with a round foot disc.
    const alongX = W >= D
    const off = long * 0.24
    const col = Math.max(4, short * 0.12), foot = short * 0.5
    for (const k of [-1, 1]) {
      const px = alongX ? k * off : 0, pz = alongX ? 0 : k * off
      cyl(c, px, ft, pz, col, H - t - ft, col, s.dark)
      cyl(c, px, 0, pz, foot, ft, foot, s.dark)
    }
    return
  }
  cyl(c, 0, ft, 0, Math.max(4, W * 0.12), H - t - ft, Math.max(4, D * 0.12), s.dark)
  cyl(c, 0, 0, 0, W * 0.5, ft, D * 0.5, s.dark)
}

function pedestal(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = 3
  span(c, -W / 2 + 2, W / 2 - 2, 0, H - t, -D / 2 + FR, D / 2 - 2, s.base)
  box(c, 0, H - t, 0, W, t, D, s.light)
  box(c, 0, (H - t) * 0.45, -D / 2 + FR / 2, W - 8, (H - t) * 0.4, FR, s.dark)
}

function tallStorage(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const ph = Math.min(8, H * 0.06)
  box(c, 0, 0, FR / 2 + 1.5, W - 6, ph, D - FR - 3, s.dark)
  span(c, -W / 2, W / 2, ph, H, -D / 2 + FR, D / 2, s.base)
  const dh = H - ph - 3
  span(c, -W / 2 + 1.5, -0.5, ph + 1.5, ph + 1.5 + dh, -D / 2, -D / 2 + FR, s.light)
  span(c, 0.5, W / 2 - 1.5, ph + 1.5, ph + 1.5 + dh, -D / 2, -D / 2 + FR, s.light)
}

function bookshelf(c: Ctx, s: Shades) {
  const { W, D, H } = c
  box(c, 0, 0, FR / 2, W, H, D - FR, s.dark)
  const n = H >= 140 ? 4 : 3
  for (let i = 1; i <= n; i++) box(c, 0, (H * i) / (n + 1) - 1.5, -D / 2 + FR / 2, W - 6, 3, FR, s.light)
}

/** Low cabinet body of height `hs` (drawer fronts or door fronts). */
function lowStorageBody(c: Ctx, s: Shades, hs: number) {
  const { W, D } = c
  const ph = Math.min(6, hs * 0.08)
  box(c, 0, 0, FR / 2 + 1.5, W - 6, ph, D - FR - 3, s.dark)
  span(c, -W / 2, W / 2, ph, hs, -D / 2 + FR, D / 2, s.base)
  const bh = hs - ph
  if (W < 100) {
    const n = bh >= 60 ? 4 : 3, h = bh / n
    for (let i = 0; i < n; i++) span(c, -W / 2 + 2, W / 2 - 2, ph + i * h + 1, ph + (i + 1) * h - 1, -D / 2, -D / 2 + FR, s.light)
  } else {
    const n = W >= 150 ? 4 : 3, w = W / n
    for (let i = 0; i < n; i++) span(c, -W / 2 + i * w + 1.5, -W / 2 + (i + 1) * w - 1.5, ph + 2, hs - 2, -D / 2, -D / 2 + FR, s.light)
  }
}

function lowStorage(c: Ctx, s: Shades) {
  lowStorageBody(c, s, c.H)
}

/** TV unit: a low cabinet with a flat-screen TV standing on top. */
function tvUnit(c: Ctx, s: Shades) {
  const { W, D, H } = c
  // Cabinet height: a real stand is about 50 cm; a short item gives the cabinet a bit less than half.
  const sh = H >= 80 ? Math.min(50, H * 0.42) : H * 0.45
  lowStorageBody(c, s, sh)
  const gap = 8 // foot + neck under the panel
  const ph = Math.min(H - sh - gap, (W * 0.9) * 9 / 16)
  if (ph < 10) return
  const tw = ph * 16 / 9
  const frame = shade(s.base, 0.18)
  const screen = shade(s.base, 0.08)
  const y0 = sh + gap
  // Foot plate on the cabinet top, and a neck up to the panel.
  box(c, 0, sh, 0, Math.min(tw * 0.35, 40), 1.5, Math.min(D * 0.5, 22), frame)
  box(c, 0, sh + 1.5, 0, 6, gap - 1.5 + 2, 3, frame)
  // Panel (bezel), 4 cm deep, centred in depth.
  box(c, 0, y0, 0, tw, ph, 4, frame)
  // Screen face on the front (-z) side of the panel.
  box(c, 0, y0 + 1, -2.2, tw - 2, ph - 2, 0.4, screen)
}

/** Kitchen carcass: toe-kick plinth, cabinet, worktop. `hc` is the total height of the counter. */
function counterBody(c: Ctx, s: Shades, hc: number) {
  const { W, D } = c
  const ph = Math.min(8, hc * 0.1), wt = 4
  box(c, 0, 0, (FR + 1) / 2, W - 4, ph, D - FR - 5, s.dark)
  span(c, -W / 2, W / 2, ph, hc - wt, -D / 2 + FR, D / 2, s.base)
  box(c, 0, hc - wt, 0, W, wt, D, s.light)
}

function counter(c: Ctx, s: Shades) {
  counterBody(c, s, c.H)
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

function cooker(c: Ctx, s: Shades) {
  const { W, D, H } = c
  span(c, -W / 2, W / 2, 0, H - 2, -D / 2 + FR, D / 2, s.base)
  box(c, 0, H * 0.18, -D / 2 + FR / 2, W - 8, H * 0.5, FR, s.dark)
  box(c, 0, H - 2, 0, W, 2, D, s.dark)
  const bd = Math.min(W, D) * 0.26
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(c, sx * W * 0.22, H, sz * D * 0.22, bd, 1, bd, s.metal, { overTop: 2 })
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

function americanFridge(c: Ctx, s: Shades) {
  const { W, D, H } = c
  span(c, -W / 2, W / 2, 0, H, -D / 2 + FR, D / 2, s.base)
  span(c, -W / 2 + 1, -1, 1, H - 1, -D / 2, -D / 2 + FR, s.light)
  span(c, 1, W / 2 - 1, 1, H - 1, -D / 2, -D / 2 + FR, s.light)
  box(c, 0, 1, -D / 2 + FR * 0.75, 2, H - 2, FR / 2, s.dark)
}

function bathtub(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const lowH = H * 0.62, rimTop = H - 5, t = 7
  rbox(c, 0, 0, 0, W, lowH, D, s.base, [Math.min(14, D / 2), Math.min(14, D / 2), Math.min(14, D / 2), Math.min(14, D / 2)])
  rbox(c, 0, lowH, 0, W - 2 * t, 1.5, D - 2 * t, s.light, [8, 8, 8, 8])
  box(c, 0, lowH, -(D / 2 - t / 2), W, rimTop - lowH, t, s.base)
  box(c, 0, lowH, D / 2 - t / 2, W, rimTop - lowH, t, s.base)
  box(c, -(W / 2 - t / 2), lowH, 0, t, rimTop - lowH, D - 2 * t, s.base)
  box(c, W / 2 - t / 2, lowH, 0, t, rimTop - lowH, D - 2 * t, s.base)
  cyl(c, -(W / 2 - t / 2), rimTop, 0, 4.5, 5, 4.5, s.metal)
}

function shower(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const tray = 6, gh = H - tray - 8
  box(c, 0, 0, 0, W, tray, D, s.light)
  box(c, 0, tray, D / 2 - 0.5, W, gh, 1, GLASS_COLOR, { translucent: true })
  box(c, W / 2 - 0.5, tray, -0.5, 1, gh, D - 1, GLASS_COLOR, { translucent: true })
  cyl(c, W / 2 - 15, H * 0.7, D / 2 - 15, 2.5, H * 0.3 - 2, 2.5, s.metal)
  cyl(c, W / 2 - 15, H - 2, D / 2 - 15, 10, 2, 10, s.metal)
}

function toilet(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const cd = D * 0.22, bh = H * 0.45, bz = D - cd + 1
  box(c, 0, 0, D / 2 - cd / 2, W, H * 0.85, cd, s.light)
  cyl(c, 0, 0, -D / 2 + bz / 2, W * 0.95, bh, bz, s.base)
  cyl(c, 0, bh, -D / 2 + bz / 2, W * 0.9, 2.5, bz * 0.92, s.light)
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

function personSit(c: Ctx, s: Shades) {
  const seatY = Math.min(45, c.H * 0.45)
  const S = Math.max(MIN_SIZE, (c.H - seatY) / 0.52)
  const m = personMetrics(c, S)
  const pelvisZ = Math.min(c.D / 2 - m.pelvisD / 2 - 2, SEATED_BACK_Z - m.pelvisD / 2)
  const depth = Math.max(m.pelvisD, m.torsoD, m.neckD, m.headD)
  const bodyZ = pelvisZ - Math.max(0, pelvisZ + depth / 2 - SEATED_BACK_Z)
  const thighT = Math.min(seatY * 0.4, Math.max(4, m.legW))
  const thighY0 = Math.max(0, seatY - thighT)
  // Keep the knee far enough back that the foot fits inside -D/2 without clamping behind the ankle.
  const minKneeZ = -c.D / 2 + m.footL * 0.68
  const kneeZ = Math.max(minKneeZ, bodyZ - Math.min(c.D * 0.58, m.legH * 0.52))
  const thighSpan = Math.max(thighT, bodyZ - kneeZ + thighT * 0.5)
  const thighCz = (bodyZ + kneeZ) / 2
  const shinH = Math.max(0, seatY - thighT * 0.35 - m.footH)
  const shoulderY = seatY + m.pelvisH + m.torsoH * 0.95
  const forearmT = m.armW * 0.85
  const elbowY = seatY + Math.max(2, m.pelvisH * 0.5)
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
  bed, cot, sofa, cornerSofa, chair, officeChair, table, desk, roundTable, pedestal, tallStorage, bookshelf,
  lowStorage, tvUnit, counter, sink, cooker, appliance, drumAppliance, americanFridge, bathtub, shower, toilet, basin,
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
