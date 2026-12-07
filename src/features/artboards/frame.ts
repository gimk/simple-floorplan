// Pure artboard geometry: the Figma-style frame rectangle in world cm and the areas.
// No React here, so the unit tests can import it in the node environment.
import polygonClipping from 'polygon-clipping'
import type { Ring } from 'polygon-clipping'
import { area } from '../../model/geometry'
import type { Vec } from '../../model/geometry'
import { isSolid, realRooms } from '../../model/solids'
import type { Artboard, Room } from '../../model/types'

/** Empty space kept around the rooms, doors and furniture of an artboard. */
export const ARTBOARD_PAD_CM = 40

/** Smallest frame, so an empty artboard still looks like a page. */
export const MIN_ARTBOARD_WIDTH_CM = 600
export const MIN_ARTBOARD_HEIGHT_CM = 450

/** World rectangle of an artboard frame (cm, y points down). */
export type ArtboardFrame = {
  /** World x of the left edge. */
  x: number
  /** World y of the top edge. */
  y: number
  width: number
  height: number
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Content extent of an artboard in artboard-local cm. Always includes the origin; negatives count. */
function contentExtent(a: Artboard) {
  let minX = 0, minY = 0, maxX = 0, maxY = 0
  const grow = (x0: number, y0: number, x1: number, y1: number) => {
    minX = Math.min(minX, x0); minY = Math.min(minY, y0); maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1)
  }
  for (const r of a.rooms) for (const v of r.vertices) grow(v.x, v.y, v.x, v.y)
  for (const o of a.openings) grow(o.xCm, o.yCm, o.xCm, o.yCm)
  for (const f of a.furniture) grow(f.xCm - f.widthCm / 2, f.yCm - f.depthCm / 2, f.xCm + f.widthCm / 2, f.yCm + f.depthCm / 2)
  return { minX, minY, maxX, maxY }
}

/**
 * Frame of an artboard: its content (rooms, openings, furniture, negative local coords too) grown
 * by `ARTBOARD_PAD_CM` on every side, at least `MIN_ARTBOARD_WIDTH_CM` x `MIN_ARTBOARD_HEIGHT_CM`.
 * Explicit `a.widthCm` / `a.heightCm` raise the minimum (still clamped to the global minimum, and
 * the frame still grows when the content is bigger). Extra space goes to the right and bottom.
 */
export function artboardFrame(a: Artboard): ArtboardFrame {
  const c = contentExtent(a)
  const minW = Math.max(a.widthCm ?? 0, MIN_ARTBOARD_WIDTH_CM)
  const minH = Math.max(a.heightCm ?? 0, MIN_ARTBOARD_HEIGHT_CM)
  const width = Math.max(c.maxX - c.minX + 2 * ARTBOARD_PAD_CM, minW)
  const height = Math.max(c.maxY - c.minY + 2 * ARTBOARD_PAD_CM, minH)
  const x = a.xCm + c.minX - ARTBOARD_PAD_CM
  const y = a.yCm + c.minY - ARTBOARD_PAD_CM
  return { x, y, width, height, minX: x, minY: y, maxX: x + width, maxY: y + height }
}

/** Artboard under the world point (frame contains it); else the active one; else the first. */
export function pickArtboard(artboards: Artboard[], world: { x: number; y: number }, activeId: string | null): Artboard {
  const hit = artboards.find((a) => {
    const f = artboardFrame(a)
    return world.x >= f.minX && world.x <= f.maxX && world.y >= f.minY && world.y <= f.maxY
  })
  return hit ?? artboards.find((a) => a.id === activeId) ?? artboards[0]
}

/** Area of one room in m² (cm² / 10 000), without the solids that cut it. */
export const roomAreaM2 = (r: Room): number => area(r.vertices) / 10_000

/** Closed polygon-clipping ring of a vertex list. */
const toRing = (vs: Vec[]): Ring => {
  const r: Ring = vs.map((p) => [p.x, p.y] as [number, number])
  if (r.length) r.push([r[0][0], r[0][1]])
  return r
}

/** Area of a polygon-clipping result, in cm²: every outer ring minus its holes. */
function multiPolygonAreaCm2(polys: Ring[][]): number {
  let sum = 0
  for (const poly of polys) {
    poly.forEach((ring, i) => {
      const pts = ring.slice(0, -1).map(([x, y]) => ({ x, y }))
      sum += i === 0 ? area(pts) : -area(pts)
    })
  }
  return sum
}

/**
 * Net area of one room in m²: the polygon area minus the part of every solid of `rooms` that
 * overlaps it (a column, a duct, a shaft). The solids are united first, so two solids that overlap
 * each other are subtracted once. A solid itself has no area: 0.
 */
export function roomNetAreaM2(room: Room, rooms: Room[]): number {
  if (isSolid(room)) return 0
  if (room.vertices.length < 3) return 0
  const grossCm2 = area(room.vertices)
  const solids = rooms.filter((r) => isSolid(r) && r.vertices.length >= 3)
  if (solids.length === 0) return grossCm2 / 10_000
  const [first, ...rest]: Ring[][] = solids.map((s) => [toRing(s.vertices)])
  // `polygon-clipping` needs one geometry argument plus at least one more: a single solid is used
  // as it is.
  const union = rest.length === 0 ? first : polygonClipping.union(first, ...rest)
  const overlapCm2 = multiPolygonAreaCm2(polygonClipping.intersection([toRing(room.vertices)], union))
  return Math.max(0, grossCm2 - overlapCm2) / 10_000
}

/** Total floor area of an artboard in m²: the sum of the net area of its real rooms. */
export const artboardAreaM2 = (a: Artboard): number =>
  realRooms(a.rooms).reduce((sum, r) => sum + roomNetAreaM2(r, a.rooms), 0)
