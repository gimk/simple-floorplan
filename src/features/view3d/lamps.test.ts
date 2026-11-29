import { describe, expect, it } from 'vitest'
import type { FurniturePartData } from './furnitureSolids'
import { LUX_TO_SCENE, MERGE_DIST_CM, lampIntensity, lampOfItem, selectLamps } from './lamps'

const part = (p: Partial<FurniturePartData>): FurniturePartData => ({
  kind: 'box', cx: 0, cy: 0, cz: 0, sx: 10, sy: 10, sz: 10, color: '#fff', ...p,
})
const item = { id: 'l', x: 100, z: 50, rotationY: 0, heightCm: 160, elevationCm: 0 }
const square = (x0: number, z0: number, x1: number, z1: number) => [
  { x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 },
]

describe('lamp lights', () => {
  it('only lamp models give a light', () => {
    expect(lampOfItem(item, 'sofa', [part({ emissive: true })])).toBeNull()
    expect(lampOfItem(item, 'tv', [part({ emissive: true })])).toBeNull()
    expect(lampOfItem(item, 'floorLamp', [])?.kind).toBe('point')
    expect(lampOfItem(item, 'pendantLight', [])?.kind).toBe('spot')
  })

  it('puts the light at the volume centre of the glowing parts, turned with the item', () => {
    const parts = [
      part({ cx: 10, cy: 140, cz: 0, emissive: true }),
      part({ cx: 10, cy: 150, cz: 0, emissive: true }),
      part({ cx: 0, cy: 10, cz: 0, sx: 40, sy: 4, sz: 40 }), // base: not glowing
    ]
    const l = lampOfItem(item, 'floorLamp', parts)!
    expect(l).toMatchObject({ itemIds: ['l'], x: 110, z: 50 })
    expect(l.y).toBeCloseTo(145)
    // rotationY +90 degrees turns local +x to world -z.
    const r = lampOfItem({ ...item, rotationY: Math.PI / 2 }, 'floorLamp', parts)!
    expect(r.x).toBeCloseTo(100)
    expect(r.z).toBeCloseTo(40)
  })

  it('falls back to near the top of the item with no glowing part', () => {
    const l = lampOfItem({ ...item, elevationCm: 100, heightCm: 20 }, 'ceilingLight', [part({})])!
    expect(l.y).toBeCloseTo(117)
    expect([l.x, l.z]).toEqual([100, 50])
  })

  it('merges near lamps of one room, keeps the strongest, and gives the room range', () => {
    const rooms = [{ roomId: 'A', vertices: square(0, 0, 400, 300) }, { roomId: 'B', vertices: square(400, 0, 800, 300) }]
    const at = (id: string, x: number, lumens: number) => ({ itemIds: [id], kind: 'point' as const, x, y: 100, z: 150, lumens })
    const out = selectLamps([at('a1', 100, 400), at('a2', 100 + MERGE_DIST_CM - 1, 400), at('b', 420, 1500), at('c', 380, 100)], rooms, 2)
    // Strongest first; the weak lamp 'c' falls out of the budget of 2.
    expect(out.map((l) => l.itemIds)).toEqual([['b'], ['a1', 'a2']])
    const merged = out.find((l) => l.itemIds.length === 2)!
    expect(merged.lumens).toBe(800)
    expect(merged.roomId).toBe('A')
    // The farthest corner of room A from the merged light, plus the margin.
    expect(merged.rangeCm).toBeCloseTo(Math.hypot(400 - merged.x, 150) + 80)
    // Lamps on both sides of a wall do not merge, even when near.
    const two = selectLamps([at('x', 390, 500), at('y', 410, 500)], rooms, 8)
    expect(two).toHaveLength(2)
  })

  it('outside every room a lamp gets a fixed range', () => {
    const out = selectLamps([{ itemIds: ['o'], kind: 'point', x: -500, y: 100, z: 0, lumens: 300 }], [], 8)
    expect(out[0]).toMatchObject({ roomId: null, rangeCm: 600 })
  })

  it('scales the intensity for a cm scene: 1500 lm at 2.45 m gives about 1 scene unit', () => {
    const i = lampIntensity(1500, 'point')
    expect(i / 245 ** 2).toBeCloseTo((1500 / (4 * Math.PI) / 2.45 ** 2) * LUX_TO_SCENE, 6)
    // A spot puts the same flux in a smaller cone: a higher intensity.
    expect(lampIntensity(1500, 'spot')).toBeGreaterThan(i)
  })
})
