import { describe, expect, it } from 'vitest'
import type { FloorMeshData, SceneBounds, Pt } from './buildScene'
import {
  CEILING_CLEARANCE_CM,
  DEFAULT_WALK_EYE_HEIGHT_CM,
  DEFAULT_WALK_FOV_DEG,
  MAX_PITCH_RAD,
  MAX_TOUCH_LOOK_DEG_PER_PX,
  MAX_WALK_FOV_DEG,
  MIN_TOUCH_LOOK_DEG_PER_PX,
  MIN_WALK_EYE_HEIGHT_CM,
  MIN_WALK_FOV_DEG,
  MOUSE_SENSITIVITY_RAD_PER_PX,
  TOUCH_LOOK_DEG_PER_PX,
  TOUCH_REFERENCE_WIDTH_PX,
  TOUCH_SWIPE_DEG,
  WALK_SPEED_CM_S,
  WALK_SPRINT_MULT,
  applyLookDelta,
  clampEyeHeight,
  clampFov,
  computeWalkSpawn,
  forwardDirection,
  stepWalkPose,
  touchLookSensitivity,
  clampTouchLookScale,
} from './walkMode'
import type { WalkInput, WalkPose } from './walkMode'

const NO_INPUT: WalkInput = { forward: false, back: false, left: false, right: false, sprint: false }
const input = (p: Partial<WalkInput> = {}): WalkInput => ({ ...NO_INPUT, ...p })
const pose = (p: Partial<WalkPose> = {}): WalkPose => ({ x: 0, y: DEFAULT_WALK_EYE_HEIGHT_CM, z: 0, yaw: 0, pitch: 0, ...p })

const bounds = (p: Partial<SceneBounds> = {}): SceneBounds => ({
  minX: 0, maxX: 1000, minZ: 0, maxZ: 1000, centerX: 500, centerZ: 500, sizeX: 1000, sizeZ: 1000, maxY: 250, ...p,
})

/** Rectangle floor outline, axis aligned, positive winding. */
const rect = (x0: number, z0: number, x1: number, z1: number): Pt[] => [
  { x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 },
]
const floor = (name: string, vertices: Pt[]): FloorMeshData => ({ roomId: name, name, vertices })

describe('clampEyeHeight', () => {
  it('keeps a normal height under a normal ceiling', () => {
    expect(clampEyeHeight(165, 250)).toBe(165)
    expect(clampEyeHeight(120, 250)).toBe(120)
  })

  it('raises a height below the minimum', () => {
    expect(clampEyeHeight(10, 250)).toBe(MIN_WALK_EYE_HEIGHT_CM)
    expect(clampEyeHeight(-500, 250)).toBe(MIN_WALK_EYE_HEIGHT_CM)
  })

  it('keeps CEILING_CLEARANCE_CM under the ceiling', () => {
    expect(clampEyeHeight(400, 250)).toBe(250 - CEILING_CLEARANCE_CM)
    expect(clampEyeHeight(230, 220)).toBe(220 - CEILING_CLEARANCE_CM)
  })

  it('never goes under the 50 cm floor of a low ceiling', () => {
    expect(clampEyeHeight(165, 40)).toBe(50)
    expect(clampEyeHeight(165, 10)).toBe(50)
    expect(clampEyeHeight(165, 60)).toBe(50)
  })

  it('uses the default height for a non-finite height', () => {
    expect(clampEyeHeight(Number.NaN, 250)).toBe(DEFAULT_WALK_EYE_HEIGHT_CM)
    expect(clampEyeHeight(Number.POSITIVE_INFINITY, 250)).toBe(DEFAULT_WALK_EYE_HEIGHT_CM)
    expect(clampEyeHeight(Number.NEGATIVE_INFINITY, 250)).toBe(DEFAULT_WALK_EYE_HEIGHT_CM)
  })

  it('clamps the default height when the ceiling is low', () => {
    expect(clampEyeHeight(Number.NaN, 100)).toBe(100 - CEILING_CLEARANCE_CM)
    expect(clampEyeHeight(Number.NaN, 20)).toBe(50)
  })
})

describe('clampFov', () => {
  it('keeps a field of view inside the range', () => {
    expect(clampFov(65)).toBe(65)
    expect(clampFov(MIN_WALK_FOV_DEG)).toBe(MIN_WALK_FOV_DEG)
    expect(clampFov(MAX_WALK_FOV_DEG)).toBe(MAX_WALK_FOV_DEG)
  })

  it('raises a narrow field of view to the minimum', () => {
    expect(clampFov(5)).toBe(MIN_WALK_FOV_DEG)
    expect(clampFov(-90)).toBe(MIN_WALK_FOV_DEG)
  })

  it('lowers a wide field of view to the maximum', () => {
    expect(clampFov(200)).toBe(MAX_WALK_FOV_DEG)
    expect(clampFov(110.5)).toBe(MAX_WALK_FOV_DEG)
  })

  it('uses the default for a non-finite value', () => {
    expect(clampFov(Number.NaN)).toBe(DEFAULT_WALK_FOV_DEG)
    expect(clampFov(Number.POSITIVE_INFINITY)).toBe(DEFAULT_WALK_FOV_DEG)
    expect(clampFov(Number.NEGATIVE_INFINITY)).toBe(DEFAULT_WALK_FOV_DEG)
  })
})

describe('computeWalkSpawn', () => {
  it('spawns at the scene centre when it lies on a floor', () => {
    const scene = {
      bounds: bounds(),
      floors: [floor('big', rect(0, 0, 1000, 1000))],
    }
    expect(computeWalkSpawn(scene, 165)).toEqual({ x: 500, y: 165, z: 500, yaw: 0, pitch: 0 })
  })

  it('spawns at the centre even when another floor is larger', () => {
    const scene = {
      bounds: bounds({ centerX: 50, centerZ: 50 }),
      floors: [floor('small', rect(0, 0, 100, 100)), floor('big', rect(500, 500, 2000, 2000))],
    }
    expect(computeWalkSpawn(scene, 165)).toMatchObject({ x: 50, z: 50 })
  })

  it('falls back to the centroid of the largest floor when the centre is outside every floor', () => {
    const scene = {
      bounds: bounds({ centerX: 300, centerZ: 300 }),
      floors: [floor('small', rect(0, 0, 100, 100)), floor('big', rect(400, 400, 800, 600))],
    }
    // Largest area = 400 x 200 = 80 000 cm², centroid (600, 500).
    expect(computeWalkSpawn(scene, 165)).toEqual({ x: 600, y: 165, z: 500, yaw: 0, pitch: 0 })
  })

  it('picks the largest room of an offset plan, not the first one', () => {
    const scene = {
      bounds: bounds({ centerX: 1000, centerZ: 1000 }),
      floors: [
        floor('hall', rect(0, 0, 200, 200)),
        floor('living', rect(2000, 2000, 2600, 2500)),
      ],
    }
    expect(computeWalkSpawn(scene, 165)).toMatchObject({ x: 2300, z: 2250 })
  })

  it('uses a point of a concave floor when its vertex centroid is outside', () => {
    // U-shaped room: the average of the vertices falls in the notch, outside the outline.
    const u: Pt[] = [
      { x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 300 }, { x: 120, z: 300 },
      { x: 120, z: 0 }, { x: 220, z: 0 }, { x: 220, z: 300 }, { x: 0, z: 300 },
    ]
    const scene = { bounds: bounds({ centerX: 5000, centerZ: 5000 }), floors: [floor('u', u)] }
    const spawn = computeWalkSpawn(scene, 165)
    // Whatever the fallback, the eye must be somewhere the user can stand: on a floor-ish point of the room.
    expect(spawn.z).toBeGreaterThanOrEqual(0)
    expect(spawn.z).toBeLessThanOrEqual(300)
    expect(spawn.x).toBeGreaterThanOrEqual(0)
    expect(spawn.x).toBeLessThanOrEqual(220)
  })

  it('spawns at the head of the first edge when no inward point of the polygon is found', () => {
    // Two identical-only-in-part vertices give a straight first edge whose midpoint is on the outline.
    const line: Pt[] = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 20, z: 0 }]
    const scene = { bounds: bounds({ centerX: 900, centerZ: 900 }), floors: [floor('degenerate', line)] }
    const spawn = computeWalkSpawn(scene, 165)
    expect(spawn).toEqual({ x: 0, y: 165, z: 0, yaw: 0, pitch: 0 })
  })

  it('falls back to the scene centre when there is no floor', () => {
    const scene = { bounds: bounds({ centerX: 42, centerZ: 84 }), floors: [] }
    expect(computeWalkSpawn(scene, 165)).toEqual({ x: 42, y: 165, z: 84, yaw: 0, pitch: 0 })
  })

  it('always starts looking north with no pitch and at the asked eye height', () => {
    const scene = { bounds: bounds(), floors: [floor('big', rect(0, 0, 1000, 1000))] }
    expect(computeWalkSpawn(scene, 120)).toMatchObject({ y: 120, yaw: 0, pitch: 0 })
  })
})

describe('stepWalkPose', () => {
  const step = pose()

  it('walks north (towards -Z) on forward at yaw = 0', () => {
    const next = stepWalkPose(step, input({ forward: true }), 0.1)
    expect(next.x).toBeCloseTo(0, 10)
    expect(next.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
    expect(next.y).toBe(step.y)
    expect(next.yaw).toBe(0)
    expect(next.pitch).toBe(0)
  })

  it('walks south on back at yaw = 0', () => {
    expect(stepWalkPose(step, input({ back: true }), 0.1).z).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
  })

  it('strafes east on right and west on left at yaw = 0', () => {
    expect(stepWalkPose(step, input({ right: true }), 0.1).x).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
    expect(stepWalkPose(step, input({ left: true }), 0.1).x).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
    expect(stepWalkPose(step, input({ left: true }), 0.1).z).toBeCloseTo(0, 10)
  })

  it('walks towards -X on forward at yaw = PI / 2', () => {
    const turned = pose({ yaw: Math.PI / 2 })
    const next = stepWalkPose(turned, input({ forward: true }), 0.1)
    expect(next.x).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
    expect(next.z).toBeCloseTo(0, 10)
  })

  it('strafes towards -Z on right at yaw = PI / 2', () => {
    const turned = pose({ yaw: Math.PI / 2 })
    const next = stepWalkPose(turned, input({ right: true }), 0.1)
    expect(next.x).toBeCloseTo(0, 10)
    expect(next.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
  })

  it('keeps the same speed on a diagonal', () => {
    const next = stepWalkPose(step, input({ forward: true, right: true }), 0.1)
    const dist = Math.hypot(next.x, next.z)
    expect(dist).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
    expect(next.x).toBeGreaterThan(0)
    expect(next.z).toBeLessThan(0)
  })

  it('cancels opposite keys', () => {
    expect(stepWalkPose(step, input({ forward: true, back: true }), 0.1)).toBe(step)
    expect(stepWalkPose(step, input({ left: true, right: true }), 0.1)).toBe(step)
  })

  it('applies the sprint multiplier', () => {
    const walk = stepWalkPose(step, input({ forward: true }), 0.1)
    const run = stepWalkPose(step, input({ forward: true, sprint: true }), 0.1)
    expect(run.z).toBeCloseTo(-WALK_SPEED_CM_S * WALK_SPRINT_MULT * 0.1, 10)
    expect(run.z / walk.z).toBeCloseTo(WALK_SPRINT_MULT, 10)
  })

  it('clamps a long frame to 0.1 s', () => {
    const next = stepWalkPose(step, input({ forward: true }), 1)
    expect(next.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
  })

  it('does not move without a key or without time', () => {
    expect(stepWalkPose(step, NO_INPUT, 0.1)).toBe(step)
    expect(stepWalkPose(step, input({ forward: true }), 0)).toBe(step)
    expect(stepWalkPose(step, input({ forward: true }), -0.5)).toBe(step)
  })

  it('does not change y, yaw or pitch', () => {
    const start = pose({ x: 10, y: 150, z: -20, yaw: 0.7, pitch: -0.2 })
    const next = stepWalkPose(start, input({ forward: true, sprint: true }), 0.05)
    expect(next.y).toBe(start.y)
    expect(next.yaw).toBe(start.yaw)
    expect(next.pitch).toBe(start.pitch)
  })
})

describe('stepWalkPose with the touch joystick', () => {
  const step = pose()
  const stick = (x: number, y: number): WalkInput => input({ analog: { x, y } })

  it('walks forward on a full forward stick, same speed as the W key', () => {
    const next = stepWalkPose(step, stick(0, 1), 0.1)
    expect(next.x).toBeCloseTo(0, 10)
    expect(next.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
  })

  it('scales the distance with the stick magnitude', () => {
    const half = stepWalkPose(step, stick(0, 0.5), 0.1)
    expect(half.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1 * 0.5, 10)
    const quarter = stepWalkPose(step, stick(0, 0.25), 0.2)
    expect(quarter.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1 * 0.25, 10)
  })

  it('strafes east on a right stick and west on a left stick', () => {
    expect(stepWalkPose(step, stick(1, 0), 0.1).x).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
    expect(stepWalkPose(step, stick(-1, 0), 0.1).x).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
    expect(stepWalkPose(step, stick(0, -1), 0.1).z).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
  })

  it('keeps a full diagonal at the walking speed', () => {
    const next = stepWalkPose(step, stick(Math.SQRT1_2, Math.SQRT1_2), 0.1)
    expect(Math.hypot(next.x, next.z)).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
  })

  it('adds the stick to the keys, clamped to one walking speed', () => {
    const both = stepWalkPose(step, input({ forward: true, analog: { x: 0, y: 1 } }), 0.1)
    expect(both.z).toBeCloseTo(-WALK_SPEED_CM_S * 0.1, 10)
    const skew = stepWalkPose(step, input({ right: true, analog: { x: 0, y: 1 } }), 0.1)
    expect(Math.hypot(skew.x, skew.z)).toBeCloseTo(WALK_SPEED_CM_S * 0.1, 10)
  })

  it('applies the sprint multiplier to the stick', () => {
    const run = stepWalkPose(step, input({ sprint: true, analog: { x: 0, y: 0.5 } }), 0.1)
    expect(run.z).toBeCloseTo(-WALK_SPEED_CM_S * WALK_SPRINT_MULT * 0.1 * 0.5, 10)
  })

  it('stays put on a resting stick, a null stick or a bad stick', () => {
    expect(stepWalkPose(step, stick(0, 0), 0.1)).toBe(step)
    expect(stepWalkPose(step, input({ analog: null }), 0.1)).toBe(step)
    expect(stepWalkPose(step, stick(Number.NaN, Number.POSITIVE_INFINITY), 0.1)).toBe(step)
  })
})

describe('applyLookDelta', () => {
  it('turns right (negative yaw) when the mouse moves right', () => {
    const next = applyLookDelta(0, 0, 100, 0)
    expect(next.yaw).toBeCloseTo(-100 * MOUSE_SENSITIVITY_RAD_PER_PX, 12)
    expect(next.pitch).toBe(0)
  })

  it('turns left when the mouse moves left', () => {
    expect(applyLookDelta(0, 0, -50, 0).yaw).toBeCloseTo(50 * MOUSE_SENSITIVITY_RAD_PER_PX, 12)
  })

  it('looks down (negative pitch) when the mouse moves down', () => {
    const next = applyLookDelta(0.3, 0.1, 0, 100)
    expect(next.pitch).toBeCloseTo(0.1 - 100 * MOUSE_SENSITIVITY_RAD_PER_PX, 12)
    expect(next.yaw).toBe(0.3)
  })

  it('adds to the current yaw and pitch', () => {
    const next = applyLookDelta(1, 0.5, 10, 10)
    expect(next.yaw).toBeCloseTo(1 - 10 * MOUSE_SENSITIVITY_RAD_PER_PX, 12)
    expect(next.pitch).toBeCloseTo(0.5 - 10 * MOUSE_SENSITIVITY_RAD_PER_PX, 12)
  })

  it('clamps pitch to +/- MAX_PITCH_RAD and leaves yaw free', () => {
    expect(applyLookDelta(0, 0, 0, -100000).pitch).toBeCloseTo(MAX_PITCH_RAD, 12)
    expect(applyLookDelta(0, 0, 0, 100000).pitch).toBeCloseTo(-MAX_PITCH_RAD, 12)
    expect(applyLookDelta(0, MAX_PITCH_RAD, 0, -10).pitch).toBe(MAX_PITCH_RAD)
    expect(applyLookDelta(0, -MAX_PITCH_RAD, 0, 10).pitch).toBe(-MAX_PITCH_RAD)
    expect(applyLookDelta(0, 0, 100000, 0).yaw).toBeLessThan(-100)
  })

  it('takes a custom sensitivity', () => {
    const next = applyLookDelta(0, 0, 10, 10, 0.01)
    expect(next.yaw).toBeCloseTo(-0.1, 12)
    expect(next.pitch).toBeCloseTo(-0.1, 12)
  })
})

describe('touchLookSensitivity', () => {
  const degPerPx = (widthPx: number) => (touchLookSensitivity(widthPx) * 180) / Math.PI

  it('is 100 / 720 deg per px at the reference width', () => {
    expect(degPerPx(TOUCH_REFERENCE_WIDTH_PX)).toBeCloseTo(TOUCH_LOOK_DEG_PER_PX, 12)
    expect(degPerPx(TOUCH_REFERENCE_WIDTH_PX)).toBeCloseTo(100 / 720, 12)
  })

  it('uses the lower defaults', () => {
    expect(TOUCH_SWIPE_DEG).toBe(100)
    expect(MAX_TOUCH_LOOK_DEG_PER_PX).toBe(0.35)
    expect(MIN_TOUCH_LOOK_DEG_PER_PX).toBe(0.08)
  })

  it('multiplies by the user scale and clamps the scale to 0.4..2', () => {
    const base = touchLookSensitivity(390)
    expect(touchLookSensitivity(390, 2)).toBeCloseTo(base * 2, 12)
    expect(touchLookSensitivity(390, 0.5)).toBeCloseTo(base * 0.5, 12)
    expect(touchLookSensitivity(390, 100)).toBeCloseTo(base * 2, 12)
    expect(touchLookSensitivity(390, 0)).toBeCloseTo(base * 0.4, 12)
    expect(touchLookSensitivity(390, Number.NaN)).toBeCloseTo(base, 12)
    expect(clampTouchLookScale(1.3)).toBe(1.3)
  })

  it('turns a full width swipe by about 100 degrees on a phone', () => {
    // 390 px is a common phone width in CSS pixels.
    expect(degPerPx(390) * 390).toBeCloseTo(TOUCH_SWIPE_DEG, 6)
    expect(degPerPx(430) * 430).toBeCloseTo(TOUCH_SWIPE_DEG, 6)
  })

  it('is faster on a narrow view and slower on a wide one', () => {
    expect(touchLookSensitivity(320)).toBeGreaterThan(touchLookSensitivity(720))
    expect(touchLookSensitivity(1024)).toBeLessThan(touchLookSensitivity(720))
  })

  it('stays inside the slow and fast limits', () => {
    expect(degPerPx(120)).toBeCloseTo(MAX_TOUCH_LOOK_DEG_PER_PX, 12)
    expect(degPerPx(4000)).toBeCloseTo(MIN_TOUCH_LOOK_DEG_PER_PX, 12)
  })

  it('falls back to the reference on a width that is not usable', () => {
    expect(degPerPx(0)).toBeCloseTo(TOUCH_LOOK_DEG_PER_PX, 12)
    expect(degPerPx(-100)).toBeCloseTo(TOUCH_LOOK_DEG_PER_PX, 12)
    expect(degPerPx(Number.NaN)).toBeCloseTo(TOUCH_LOOK_DEG_PER_PX, 12)
  })

  it('works with applyLookDelta and keeps the pitch clamp', () => {
    const next = applyLookDelta(0, 0, 390, 0, touchLookSensitivity(390))
    expect((next.yaw * 180) / Math.PI).toBeCloseTo(-TOUCH_SWIPE_DEG, 6)
    const down = applyLookDelta(0, 0, 0, -100000, touchLookSensitivity(390))
    expect(down.pitch).toBe(MAX_PITCH_RAD)
  })
})

describe('forwardDirection', () => {
  it('looks down -Z at yaw = 0 and pitch = 0', () => {
    const v = forwardDirection(0, 0)
    expect(v.x).toBeCloseTo(0, 12)
    expect(v.y).toBeCloseTo(0, 12)
    expect(v.z).toBeCloseTo(-1, 12)
  })

  it('looks up with a positive pitch', () => {
    const v = forwardDirection(0, Math.PI / 4)
    expect(v.y).toBeCloseTo(Math.SQRT1_2, 12)
    expect(v.z).toBeCloseTo(-Math.SQRT1_2, 12)
    expect(v.x).toBeCloseTo(0, 12)
  })

  it('looks down with a negative pitch', () => {
    expect(forwardDirection(0, -Math.PI / 4).y).toBeCloseTo(-Math.SQRT1_2, 12)
  })

  it('turns towards -X at yaw = PI / 2', () => {
    const v = forwardDirection(Math.PI / 2, 0)
    expect(v.x).toBeCloseTo(-1, 12)
    expect(v.z).toBeCloseTo(0, 12)
  })

  it('stays a unit vector for any yaw and pitch', () => {
    const angles = [-3, -1.2, 0, 0.4, 1, 2.5, Math.PI]
    for (const yaw of angles) {
      for (const pitch of angles) {
        const v = forwardDirection(yaw, pitch)
        expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 12)
      }
    }
  })

  it('agrees with the walking direction on the floor plane at yaw only', () => {
    const yaw = 0.9
    const moved = stepWalkPose(pose({ yaw }), input({ forward: true }), 0.1)
    const dir = forwardDirection(yaw, 0)
    expect(moved.x).toBeCloseTo(dir.x * WALK_SPEED_CM_S * 0.1, 10)
    expect(moved.z).toBeCloseTo(dir.z * WALK_SPEED_CM_S * 0.1, 10)
  })
})
