// Walk mode maths for the 3D view. Pure: no Three.js, no React, no DOM.
// Space is the scene space of buildScene (cm, X right = east, Y up, Z = plan y = south).
// The eye pose uses a YXZ Euler order on a camera that looks down -Z at yaw = 0.
import type { SceneData, FloorMeshData, Pt } from './buildScene'

/** Eye height used when the walk mode starts, in cm. */
export const DEFAULT_WALK_EYE_HEIGHT_CM = 165
/** Lowest eye height the user can set, in cm. */
export const MIN_WALK_EYE_HEIGHT_CM = 40
/** Space kept between the eye and the ceiling, in cm. */
export const CEILING_CLEARANCE_CM = 15
/** Vertical field of view of the walk camera, in degrees. */
export const DEFAULT_WALK_FOV_DEG = 50
/** Narrowest walk field of view, in degrees. */
export const MIN_WALK_FOV_DEG = 30
/** Widest walk field of view, in degrees. */
export const MAX_WALK_FOV_DEG = 110
/** Walking speed of the eye on the floor plane, in cm/s. */
export const WALK_SPEED_CM_S = 130
/** Multiplier of the walking speed while the sprint key is held. */
export const WALK_SPRINT_MULT = 1.6
/** Free-look sensitivity, in radians of turn per pixel of mouse travel. */
export const MOUSE_SENSITIVITY_RAD_PER_PX = 0.0022
/** Pitch limit, in radians: just short of straight up or straight down. */
export const MAX_PITCH_RAD = Math.PI / 2 - 0.05
/** Turn of touch look for a swipe as wide as the view, in degrees. */
export const TOUCH_SWIPE_DEG = 100
/** Width of the view at which a touch swipe turns TOUCH_LOOK_DEG_PER_PX degrees per pixel. */
export const TOUCH_REFERENCE_WIDTH_PX = 720
/** Touch look sensitivity at TOUCH_REFERENCE_WIDTH_PX, in degrees of turn per pixel (100 / 720). */
export const TOUCH_LOOK_DEG_PER_PX = TOUCH_SWIPE_DEG / TOUCH_REFERENCE_WIDTH_PX
/** Slowest touch look, in degrees per pixel: wide tablet and desktop touch screens. */
export const MIN_TOUCH_LOOK_DEG_PER_PX = 0.08
/** Fastest touch look, in degrees per pixel: narrow phone screens. */
export const MAX_TOUCH_LOOK_DEG_PER_PX = 0.35

/** Lowest user scale of the touch look speed. */
export const MIN_TOUCH_LOOK_SCALE = 0.4
/** Highest user scale of the touch look speed. */
export const MAX_TOUCH_LOOK_SCALE = 2
/** Touch look speed scale used by default (no change). */
export const DEFAULT_TOUCH_LOOK_SCALE = 1

/** Where the eye is and where it looks. Angles are in radians. */
export interface WalkPose {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
}

/** The keys and the joystick the walk mode reads each frame. */
export interface WalkInput {
  forward: boolean
  back: boolean
  left: boolean
  right: boolean
  sprint: boolean
  /** Touch joystick reading: x = strafe (right positive), y = forward (up positive), -1..1. */
  analog?: { x: number; y: number } | null
}

/** Eye height limited to the walk range and kept CEILING_CLEARANCE_CM under the ceiling. */
export function clampEyeHeight(heightCm: number, ceilingHeightCm: number): number {
  const maxCm = Math.max(50, ceilingHeightCm - CEILING_CLEARANCE_CM)
  const wanted = Number.isFinite(heightCm) ? heightCm : DEFAULT_WALK_EYE_HEIGHT_CM
  return Math.min(Math.max(wanted, MIN_WALK_EYE_HEIGHT_CM), maxCm)
}

/** Field of view limited to the walk range; a non-finite value gives the default. */
export function clampFov(fovDeg: number): number {
  if (!Number.isFinite(fovDeg)) return DEFAULT_WALK_FOV_DEG
  return Math.min(Math.max(fovDeg, MIN_WALK_FOV_DEG), MAX_WALK_FOV_DEG)
}

/** True when `p` lies inside `poly` (even-odd ray casting on the floor plane, x/z). */
function pointInPolygon(x: number, z: number, vertices: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const a = vertices[i]
    const b = vertices[j]
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

/** Area of a floor outline in cm², whatever its winding. */
function polygonArea(vertices: readonly Pt[]): number {
  let twice = 0
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    twice += vertices[j].x * vertices[i].z - vertices[i].x * vertices[j].z
  }
  return Math.abs(twice) / 2
}

/** Average of the outline vertices (a point of the outline for convex rooms). */
function polygonCentroid(vertices: readonly Pt[]): Pt {
  let sx = 0
  let sz = 0
  for (const v of vertices) {
    sx += v.x
    sz += v.z
  }
  return { x: sx / vertices.length, z: sz / vertices.length }
}

/** Start pose of the walk mode: the scene centre when it is on a floor, else a point of the largest floor. */
export function computeWalkSpawn(scene: Pick<SceneData, 'bounds' | 'floors'>, eyeHeightCm: number): WalkPose {
  const { bounds, floors } = scene
  const pose = (x: number, z: number): WalkPose => ({ x, y: eyeHeightCm, z, yaw: 0, pitch: 0 })
  const { centerX, centerZ } = bounds

  if (floors.length === 0) return pose(centerX, centerZ)
  if (floors.some((f) => pointInPolygon(centerX, centerZ, f.vertices))) return pose(centerX, centerZ)

  let largest: FloorMeshData | null = null
  let largestArea = -Infinity
  for (const f of floors) {
    const a = polygonArea(f.vertices)
    if (a > largestArea) {
      largestArea = a
      largest = f
    }
  }
  if (!largest) return pose(centerX, centerZ)

  const vertices = largest.vertices
  const centroid = polygonCentroid(vertices)
  if (pointInPolygon(centroid.x, centroid.z, vertices)) return pose(centroid.x, centroid.z)

  // Concave outline: step from the middle of the first edge slightly towards the centroid.
  const first = vertices[0]
  const second = vertices[1] ?? first
  const midX = (first.x + second.x) / 2
  const midZ = (first.z + second.z) / 2
  const dx = centroid.x - midX
  const dz = centroid.z - midZ
  const len = Math.hypot(dx, dz)
  if (len > 1e-6) {
    const shift = Math.min(1, len / 2)
    const inX = midX + (dx / len) * shift
    const inZ = midZ + (dz / len) * shift
    if (pointInPolygon(inX, inZ, vertices)) return pose(inX, inZ)
  }
  return pose(first.x, first.z)
}

/**
 * Next eye pose after `dtSec` of walking. y, yaw and pitch are unchanged; there is no wall collision.
 * The keys give a direction and the joystick adds an analog direction of magnitude 0..1, so a
 * half pushed stick walks at half speed. The combined length is clamped to 1: keys plus stick,
 * and the two keys of a diagonal, never walk faster than one key.
 */
export function stepWalkPose(pose: WalkPose, input: WalkInput, dtSec: number): WalkPose {
  if (dtSec <= 0) return pose
  const keysForward = (input.forward ? 1 : 0) - (input.back ? 1 : 0)
  const keysRight = (input.right ? 1 : 0) - (input.left ? 1 : 0)
  const analogX = Number.isFinite(input.analog?.x) ? (input.analog?.x as number) : 0
  const analogY = Number.isFinite(input.analog?.y) ? (input.analog?.y as number) : 0
  const moveForward = keysForward + analogY
  const moveRight = keysRight + analogX
  const len = Math.hypot(moveForward, moveRight)
  if (len < 1e-6) return pose

  const dt = Math.min(dtSec, 0.1)
  const fwd = moveForward / len
  const rgt = moveRight / len
  const amount = Math.min(1, len)
  const speed = WALK_SPEED_CM_S * (input.sprint ? WALK_SPRINT_MULT : 1)
  const dist = speed * dt * amount

  // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw) on the floor plane.
  const sinYaw = Math.sin(pose.yaw)
  const cosYaw = Math.cos(pose.yaw)
  return {
    x: pose.x + (-sinYaw * fwd + cosYaw * rgt) * dist,
    y: pose.y,
    z: pose.z + (-cosYaw * fwd - sinYaw * rgt) * dist,
    yaw: pose.yaw,
    pitch: pose.pitch,
  }
}

/** Yaw and pitch after a mouse move of (dx, dy) pixels. Right turns right, down looks down. */
export function applyLookDelta(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
  sensitivity = MOUSE_SENSITIVITY_RAD_PER_PX,
): { yaw: number; pitch: number } {
  const nextYaw = yaw - dx * sensitivity
  const nextPitch = Math.min(Math.max(pitch - dy * sensitivity, -MAX_PITCH_RAD), MAX_PITCH_RAD)
  return { yaw: nextYaw, pitch: nextPitch }
}

/**
 * Touch look sensitivity, in radians per pixel, for a view `widthPx` wide.
 * A swipe as wide as the view turns TOUCH_SWIPE_DEG, kept inside the slow / fast limits, so a
 * phone swipe and a tablet swipe feel the same. A width that is not usable gives the reference.
 * `scale` is the user look speed (0.4 to 2), applied after the limits.
 */
export function touchLookSensitivity(widthPx: number, scale: number = DEFAULT_TOUCH_LOOK_SCALE): number {
  const degPerPx = Number.isFinite(widthPx) && widthPx > 0 ? TOUCH_SWIPE_DEG / widthPx : TOUCH_LOOK_DEG_PER_PX
  const clamped = Math.min(Math.max(degPerPx, MIN_TOUCH_LOOK_DEG_PER_PX), MAX_TOUCH_LOOK_DEG_PER_PX)
  return (clamped * clampTouchLookScale(scale) * Math.PI) / 180
}

/** User look speed scale limited to its range; a non-finite value gives 1. */
export function clampTouchLookScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_TOUCH_LOOK_SCALE
  return Math.min(Math.max(scale, MIN_TOUCH_LOOK_SCALE), MAX_TOUCH_LOOK_SCALE)
}

/** Unit forward vector of the YXZ rotation (pitch, yaw, 0). */
export function forwardDirection(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const cosP = Math.cos(pitch)
  return { x: -Math.sin(yaw) * cosP, y: Math.sin(pitch), z: -Math.cos(yaw) * cosP }
}
