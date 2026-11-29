// Pure site maths of the 3D view: where the sun is (from the project north) and how far the
// distant landscape drops under the horizon (from the floor level of the artboard).
// No three.js import, so the unit tests stay fast. 3D axes: X = plan x, Y up, Z = plan y.

/** Sun azimuth, degrees clockwise from north: south-south-west, an early afternoon sun. */
export const SUN_AZIMUTH_DEG = 200
/** Sun elevation above the horizon, degrees. */
export const SUN_ELEVATION_DEG = 50
/** Storey height used to turn a floor level into an eye height, metres. */
export const FLOOR_HEIGHT_M = 3

export type Dir3 = { x: number; y: number; z: number }

/** Direction to the sun before the project had a north: up, right and to the front (kept for old files). */
const LEGACY_SUN: Dir3 = (() => {
  const l = Math.hypot(0.8, 1.8, 0.5)
  return { x: 0.8 / l, y: 1.8 / l, z: 0.5 / l }
})()

/**
 * Unit vector from the scene to the sun. With no project north, the old fixed direction.
 * With a north, the sun stands at `SUN_AZIMUTH_DEG` from north, `SUN_ELEVATION_DEG` high.
 */
export function sunDirection(northDeg: number | undefined): Dir3 {
  if (northDeg === undefined) return LEGACY_SUN
  // Plan angle clockwise from the top of the plan; the plan top is -Z in 3D.
  const t = ((northDeg + SUN_AZIMUTH_DEG) * Math.PI) / 180
  const el = (SUN_ELEVATION_DEG * Math.PI) / 180
  const h = Math.cos(el)
  return { x: Math.sin(t) * h + 0, y: Math.sin(el), z: -Math.cos(t) * h + 0 }
}

/** Eye height above a ground-floor eye, metres: 0 on the ground floor, in a basement or when not set. */
export const eyeLiftM = (floor: number | undefined): number => Math.max(0, floor ?? 0) * FLOOR_HEIGHT_M

/**
 * How far (panorama px) the foot of a landscape layer at `distM` drops under the horizon for an
 * eye `liftM` metres higher: atan(lift / distance), at `texH / PI` px per radian.
 */
export const horizonDropPx = (liftM: number, distM: number, texH: number): number =>
  liftM > 0 && distM > 0 ? (Math.atan(liftM / distM) * texH) / Math.PI : 0
