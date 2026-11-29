// Lamp lights of the 3D view: which furniture items emit light, from where, and how strongly.
// Pure maths (no three.js import), so the unit tests stay fast. 3D axes: X = plan x, Y up, Z = plan y, cm.
//
// The budget keeps the renderer light: three.js shades every light in every pixel, and a point light
// shadow is 6 render passes. So only a few lights are real (near lamps of one room merge into one),
// and only the strongest of them cast a shadow.

import type { FurnitureModel } from '../../model/types'
import type { FurniturePartData } from './furnitureSolids'

export type LampKind = 'point' | 'spot'

/** One light of the scene, in world cm. A spot light points straight down. */
export type LampData = {
  /** Ids of the furniture items that this light stands for (more than one after a merge). */
  itemIds: string[]
  kind: LampKind
  x: number
  y: number
  z: number
  /** Luminous flux, lumen. */
  lumens: number
  /** Distance where the light stops, cm: about the size of the lamp's room. */
  rangeCm: number
  /** Room that holds the lamp, or null when it stands outside every room. */
  roomId: string | null
}

/** Light of each lamp model: kind and luminous flux of a typical warm white (2700-3000 K) fitting. */
export const LAMP_SPECS: Partial<Record<FurnitureModel, { kind: LampKind; lumens: number }>> = {
  ceilingLight: { kind: 'point', lumens: 1500 },
  chandelier: { kind: 'point', lumens: 2500 },
  pendantLight: { kind: 'spot', lumens: 1000 },
  trackLight: { kind: 'spot', lumens: 800 },
  floorLamp: { kind: 'point', lumens: 1200 },
  tableLamp: { kind: 'point', lumens: 450 },
  wallLight: { kind: 'point', lumens: 500 },
}

/** Warm white of every lamp (about 2900 K). */
export const LAMP_COLOR = 0xffe0b5
/** Half angle of the cone of a spot light, radians (a wide pendant or track beam). */
export const SPOT_ANGLE = 1.0
/** Soft edge of a spot cone (three.js penumbra, 0..1). */
export const SPOT_PENUMBRA = 0.7
/** Lamps of the same room nearer than this merge into one light, cm. */
export const MERGE_DIST_CM = 120
/** Range of a lamp outside every room, cm. */
const FREE_RANGE_CM = 600
/** Extra range past the farthest corner of the room, cm (the light reaches the walls with no cut). */
const RANGE_MARGIN_CM = 80
/**
 * Scene light per lux. The scene lights are not photometric (the sun is a few units, not 100 000 lux)
 * and there is no light bounce, so a lamp is scaled to sit well beside the sun and the sky:
 * about 25 lux on the floor gives the light of the day studio.
 */
export const LUX_TO_SCENE = 0.05

export type LampBudget = { lights: number; shadows: number }
/** Desktop: 8 lights, 4 of them with a shadow. Touch screens (phones, tablets): 4 lights, no shadow. */
export const DESKTOP_LAMP_BUDGET: LampBudget = { lights: 8, shadows: 4 }
export const TOUCH_LAMP_BUDGET: LampBudget = { lights: 4, shadows: 0 }

type Pt = { x: number; z: number }

/**
 * The light of one furniture item, or null when the item is not a lamp. `parts` are the item's detailed
 * parts (item-local cm, already lifted by the elevation); the light sits at the volume centre of the
 * glowing parts, or near the top of the item when it has none.
 */
export function lampOfItem(
  item: { id: string; x: number; z: number; rotationY: number; heightCm: number; elevationCm: number },
  model: FurnitureModel,
  parts: readonly FurniturePartData[],
): Omit<LampData, 'rangeCm' | 'roomId'> | null {
  const spec = LAMP_SPECS[model]
  if (!spec) return null
  let wx = 0, wy = 0, wz = 0, wt = 0
  for (const p of parts) {
    if (!p.emissive) continue
    const v = Math.max(1e-3, p.sx * p.sy * p.sz)
    wx += p.cx * v; wy += p.cy * v; wz += p.cz * v; wt += v
  }
  const lx = wt > 0 ? wx / wt : 0
  const ly = wt > 0 ? wy / wt : item.elevationCm + item.heightCm * 0.85
  const lz = wt > 0 ? wz / wt : 0
  // Item-local to world: three.js rotateY turns +x towards -z.
  const c = Math.cos(item.rotationY), s = Math.sin(item.rotationY)
  return {
    itemIds: [item.id], kind: spec.kind, lumens: spec.lumens,
    x: item.x + lx * c + lz * s, y: ly, z: item.z - lx * s + lz * c,
  }
}

/**
 * Merge the lamps of one room that are nearer than MERGE_DIST_CM (lumen-weighted position, summed
 * flux), then keep the `max` strongest. Each light gets the range of its room. Stable order:
 * strongest first, ties in input order.
 */
export function selectLamps(
  lamps: readonly Omit<LampData, 'rangeCm' | 'roomId'>[],
  rooms: readonly { roomId: string; vertices: readonly Pt[] }[],
  max: number,
): LampData[] {
  const roomOf = (p: Pt) => rooms.find((r) => pointInPolygon(p, r.vertices)) ?? null
  const merged: (LampData & { room: (typeof rooms)[number] | null })[] = []
  for (const l of lamps) {
    const room = roomOf(l)
    const near = merged.find((m) => m.room === room && Math.hypot(m.x - l.x, m.z - l.z) < MERGE_DIST_CM)
    if (near) {
      const t = near.lumens + l.lumens
      near.x = (near.x * near.lumens + l.x * l.lumens) / t
      near.y = (near.y * near.lumens + l.y * l.lumens) / t
      near.z = (near.z * near.lumens + l.z * l.lumens) / t
      if (l.lumens > near.lumens) near.kind = l.kind
      near.lumens = t
      near.itemIds.push(...l.itemIds)
    } else merged.push({ ...l, itemIds: [...l.itemIds], room, roomId: room?.roomId ?? null, rangeCm: FREE_RANGE_CM })
  }
  for (const m of merged) {
    if (m.room && m.room.vertices.length > 0) {
      m.rangeCm = Math.max(...m.room.vertices.map((v) => Math.hypot(v.x - m.x, v.z - m.z))) + RANGE_MARGIN_CM
    }
  }
  return merged
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.lumens - a.m.lumens || a.i - b.i)
    .slice(0, Math.max(0, max))
    .map(({ m }) => ({ itemIds: m.itemIds, kind: m.kind, x: m.x, y: m.y, z: m.z, lumens: m.lumens, rangeCm: m.rangeCm, roomId: m.roomId }))
}

/**
 * three.js intensity of a lamp (candela, physical decay 2) in a cm scene. A point light spreads its flux
 * over the full sphere (4 pi sr); a spot light over its cone (2 pi (1 - cos angle) sr). The scene is in cm,
 * so the 1 / d^2 fall-off is 10 000 times smaller than in metres: scale it back.
 */
export function lampIntensity(lumens: number, kind: LampKind, angle = SPOT_ANGLE): number {
  const sr = kind === 'spot' ? 2 * Math.PI * (1 - Math.cos(angle)) : 4 * Math.PI
  return (lumens / sr) * 1e4 * LUX_TO_SCENE
}

function pointInPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j]
    if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}
