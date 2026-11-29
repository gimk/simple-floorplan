// Pure compass maths for an artboard: the plan orientation (north) and the floor level of the
// apartment. No React here, so the canvas, the SVG export and the Worker can share it.
// Angles are degrees clockwise from the top of the plan (screen up, plan -y), because y points down.
import type { ProjectDoc } from '../../model/types'

/** Lowest and highest floor level that the UI and the commands accept. */
export const MIN_FLOOR = -10
export const MAX_FLOOR = 200

/** Angle in [0, 360), rounded to 0.1 degree so a drag does not store long decimals. */
export function normalizeDeg(deg: number): number {
  const r = Math.round((((deg % 360) + 360) % 360) * 10) / 10
  return r === 360 ? 0 : r
}

/** Direction of north on the plans of a project: degrees clockwise from the top of the plan. Omitted = 0, north up. */
export const northDegOf = (doc: Pick<ProjectDoc, 'northDeg'>): number => normalizeDeg(doc.northDeg ?? 0)

/** Short label of a floor level: 0 = "Ground floor", 3 = "Floor 3", -1 = "Basement 1". */
export function floorLabel(floor: number): string {
  if (floor === 0) return 'Ground floor'
  return floor > 0 ? `Floor ${floor}` : `Basement ${-floor}`
}

/**
 * Plan angle (clockwise from up) of the direction from the centre to a point. A compass drag
 * uses it: the needle points at the pointer.
 */
export function angleToPoint(cx: number, cy: number, x: number, y: number): number {
  return normalizeDeg((Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI)
}

/** Snap an angle to a step in degrees (5 = the compass drag step). */
export const snapDeg = (deg: number, step: number): number => normalizeDeg(Math.round(deg / step) * step)

export type CompassGeometry = {
  /** Needle half that points north (filled dark). SVG polygon points. */
  north: string
  /** Needle half that points south (outlined). SVG polygon points. */
  south: string
  /** Centre of the "N" letter, outside the ring on the north side. */
  label: { x: number; y: number }
}

/**
 * Needle and "N" label of a compass of radius `r` at (cx, cy), rotated so the north tip points
 * `northDeg` clockwise from the top of the plan.
 */
export function compassGeometry(cx: number, cy: number, r: number, northDeg: number): CompassGeometry {
  const a = (northDeg * Math.PI) / 180
  // Unit vector to north (plan coords, y down) and its perpendicular.
  const ux = Math.sin(a), uy = -Math.cos(a)
  const px = -uy, py = ux
  const tip = r * 0.78, half = r * 0.26
  const pt = (along: number, side: number) => `${round(cx + ux * along + px * side)},${round(cy + uy * along + py * side)}`
  const label = { x: round(cx + ux * (r + r * 0.55)), y: round(cy + uy * (r + r * 0.55)) }
  return {
    north: [pt(tip, 0), pt(0, half), pt(0, -half)].join(' '),
    south: [pt(-tip, 0), pt(0, half), pt(0, -half)].join(' '),
    label,
  }
}

const round = (v: number) => Math.round(v * 1000) / 1000 + 0
