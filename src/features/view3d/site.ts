// Pure site maths of the 3D view: where the sun is (from the project north) and how far the
// distant landscape drops under the horizon (from the floor level of the artboard).
// No three.js import, so the unit tests stay fast. 3D axes: X = plan x, Y up, Z = plan y.

/** Sun time slider: sunrise and sunset, default hour and step (local summer time, a mid-latitude day). */
export const SUNRISE_H = 6
export const SUNSET_H = 20
/** Last hour of the Sun time slider: after sunset it goes on into the evening and the night. */
export const SLIDER_END_H = 23
/** The sun fades out in this time after sunset (hours). */
const SUN_FADE_H = 0.5
/** Full night this long after sunset (hours): the sky light is then at its night level. */
const DUSK_H = 1.5
/** Sky light (hemisphere, fill, environment, background) at night, as a part of the day level. */
export const NIGHT_SKY = 0.1
export const DEFAULT_SUN_HOUR = 14
export const SUN_HOUR_STEP = 0.25
/** Hour of the highest sun, and its elevation in degrees. */
const SOLAR_NOON_H = 13
const MAX_ELEVATION_DEG = 55
/** Azimuth at sunrise and sunset, degrees clockwise from north (north-east to north-west, a summer day). */
const RISE_AZIMUTH_DEG = 70
const SET_AZIMUTH_DEG = 290
/** The sun never goes lower than this, so the rooms keep some direct light at the ends of the slider. */
const MIN_ELEVATION_DEG = 3
/** Storey height used to turn a floor level into an eye height, metres. */
export const FLOOR_HEIGHT_M = 3

export type Dir3 = { x: number; y: number; z: number }

/** Hour of the slider, clamped to sunrise .. SLIDER_END_H. */
export const clampSunHour = (h: number): number =>
  Number.isFinite(h) ? Math.min(SLIDER_END_H, Math.max(SUNRISE_H, h)) : DEFAULT_SUN_HOUR

/**
 * Sun position at a local hour: the azimuth (degrees clockwise from north) goes linearly from
 * north-east at sunrise to north-west at sunset, through south at solar noon; the elevation is a
 * sine arc that peaks at solar noon. A simple model, not an ephemeris.
 */
export function sunPosition(hour: number): { azimuthDeg: number; elevationDeg: number } {
  // After sunset the sun stays where it set: `daylight` turns it off.
  const h = Math.min(SUNSET_H, clampSunHour(hour))
  const azimuthDeg = h <= SOLAR_NOON_H
    ? RISE_AZIMUTH_DEG + ((h - SUNRISE_H) / (SOLAR_NOON_H - SUNRISE_H)) * (180 - RISE_AZIMUTH_DEG)
    : 180 + ((h - SOLAR_NOON_H) / (SUNSET_H - SOLAR_NOON_H)) * (SET_AZIMUTH_DEG - 180)
  const arc = h <= SOLAR_NOON_H ? (h - SUNRISE_H) / (SOLAR_NOON_H - SUNRISE_H) : (SUNSET_H - h) / (SUNSET_H - SOLAR_NOON_H)
  const elevationDeg = Math.max(MIN_ELEVATION_DEG, MAX_ELEVATION_DEG * Math.sin((arc * Math.PI) / 2))
  return { azimuthDeg, elevationDeg }
}

/** Short label of an hour of the slider: 14.25 = "14:15". */
export function formatHour(hour: number): string {
  const total = Math.round(clampSunHour(hour) * 60)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Unit vector from the scene to the sun at `hour`. No project north = north up.
 */
export function sunDirection(northDeg: number | undefined, hour: number = DEFAULT_SUN_HOUR): Dir3 {
  const { azimuthDeg, elevationDeg } = sunPosition(hour)
  // Plan angle clockwise from the top of the plan; the plan top is -Z in 3D.
  const t = (((northDeg ?? 0) + azimuthDeg) * Math.PI) / 180
  const el = (elevationDeg * Math.PI) / 180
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

/**
 * Strength and colour of the sun light at an elevation: a low sun is weaker (down to 35 %) and
 * warmer (up to 70 % of the way to an orange glow under 25 degrees).
 */
export function sunLight(elevationDeg: number): { scale: number; warmth: number } {
  const scale = Math.min(1, Math.max(0.35, Math.sin((elevationDeg * Math.PI) / 180) / Math.sin(Math.PI / 6)))
  const warmth = Math.min(1, Math.max(0, 1 - elevationDeg / 25)) * 0.7
  return { scale, warmth }
}

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

/**
 * Daylight at an hour of the slider, as parts of the day level: `sun` (direct sun, 1 until sunset,
 * then 0 after SUN_FADE_H) and `sky` (sky light, 1 until sunset, then down to NIGHT_SKY at full night).
 */
export function daylight(hour: number): { sun: number; sky: number } {
  const after = clampSunHour(hour) - SUNSET_H
  if (after <= 0) return { sun: 1, sky: 1 }
  return { sun: 1 - smooth(after / SUN_FADE_H), sky: 1 - (1 - NIGHT_SKY) * smooth(after / DUSK_H) }
}
