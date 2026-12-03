import { describe, expect, it, vi } from 'vitest'
import type { Artboard, FurnitureItem } from '../../model/types'
import * as furnitureSolids from '../view3d/furnitureSolids'
import { WALL_MOUNTED_MODELS, isWallMounted, snapToWall } from './wallMount'

function makeItem(p: Partial<FurnitureItem> = {}): FurnitureItem {
  return {
    id: 'f1',
    name: 'Cabinet',
    shape: 'rect',
    xCm: 200,
    yCm: 20,
    widthCm: 80,
    depthCm: 30,
    rotationDeg: 0,
    color: '#4b5563',
    ...p,
  }
}

function makeArtboard(rooms: Artboard['rooms'], wallThicknessCm = 10): Artboard {
  return {
    id: 'ab1',
    name: 'Plan',
    xCm: 0,
    yCm: 0,
    ceilingHeightCm: 250,
    precisionCm: 1,
    wallThicknessCm,
    rooms,
    openings: [],
    furniture: [],
  }
}

const rectRoom = (x0: number, y0: number, x1: number, y1: number) => ({
  id: 'r1',
  name: 'Room',
  vertices: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
})

describe('isWallMounted', () => {
  it('returns true for wall-mounted models and false for floor furniture', () => {
    const spy = vi.spyOn(furnitureSolids, 'furnitureArchetype')
    for (const model of WALL_MOUNTED_MODELS) {
      spy.mockReturnValueOnce(model as FurnitureItem['model'] & string as never)
      expect(isWallMounted(makeItem({ name: model }))).toBe(true)
    }
    spy.mockRestore()
    expect(isWallMounted(makeItem({ model: 'sofa' }))).toBe(false)
    expect(isWallMounted(makeItem({ name: 'Bed' }))).toBe(false)
  })

  it('hangs the wall and round mirrors on the wall, and keeps the floor mirror on the floor', () => {
    expect(isWallMounted(makeItem({ name: 'Wall Mirror', model: 'wallMirror' }))).toBe(true)
    expect(isWallMounted(makeItem({ name: 'Round Mirror', model: 'roundMirror' }))).toBe(true)
    expect(isWallMounted(makeItem({ name: 'Floor Mirror', model: 'floorMirror' }))).toBe(false)
  })
})

describe('snapToWall', () => {
  it('snaps to a straight inner wall face and rotates back (+Y) to face the wall', () => {
    const ab = makeArtboard([rectRoom(0, 0, 400, 300)], 10)
    // Top wall is y = 0, room is y > 0. Item depth = 30 -> centre at y = 15 touches y = 0.
    const res = snapToWall(makeItem({ xCm: 200, yCm: 25, depthCm: 30, rotationDeg: 0 }), ab)
    expect(res.snapped).toBe(true)
    if (res.snapped) {
      expect(res.xCm).toBeCloseTo(200, 5)
      expect(res.yCm).toBeCloseTo(15, 5)
      expect(res.rotationDeg).toBeCloseTo(180, 5)
    }
  })

  it('accounts for wall thickness and snaps to the face on the item side', () => {
    const ab = makeArtboard([rectRoom(0, 0, 400, 300)], 20)
    // Inside the room near the left wall (x = 0): centre at x = 25, depth = 30 -> snaps to inner face x = 0 (centre at x = 15).
    const inside = snapToWall(makeItem({ xCm: 25, yCm: 150, depthCm: 30 }), ab)
    expect(inside.snapped).toBe(true)
    if (inside.snapped) {
      expect(inside.xCm).toBeCloseTo(15, 5)
      expect(inside.yCm).toBeCloseTo(150, 5)
      expect(inside.rotationDeg).toBeCloseTo(90, 5)
    }

    // Outside the room near the left wall's outer face (x = -20): centre at x = -40, depth = 30 -> snaps to x = -35.
    const outside = snapToWall(makeItem({ xCm: -40, yCm: 150, depthCm: 30 }), ab)
    expect(outside.snapped).toBe(true)
    if (outside.snapped) {
      expect(outside.xCm).toBeCloseTo(-35, 5)
      expect(outside.yCm).toBeCloseTo(150, 5)
      expect(outside.rotationDeg).toBeCloseTo(270, 5)
    }
  })

  it('does not snap when the item is far away from every wall', () => {
    const ab = makeArtboard([rectRoom(0, 0, 400, 300)], 10)
    const res = snapToWall(makeItem({ xCm: 200, yCm: 150, depthCm: 30, rotationDeg: 42 }), ab)
    expect(res.snapped).toBe(false)
    expect(res.xCm).toBe(200)
    expect(res.yCm).toBe(150)
    expect(res.rotationDeg).toBe(42)
  })

  it('snaps to a rotated (45 deg) wall and turns the item to match', () => {
    // Diamond-like rotated room: edge 0 goes from (0, 0) to (200, 200), room interior is to the right/below?
    // Clockwise polygon: (0,0) -> (200,200) -> (0,400) -> (-200,200).
    // Edge 0 vector = (200, 200), outward normal = (1/sqrt2, -1/sqrt2), inward normal = (-1/sqrt2, 1/sqrt2).
    const ab = makeArtboard([
      {
        id: 'r-rot',
        name: 'Angled',
        vertices: [
          { x: 0, y: 0 },
          { x: 200, y: 200 },
          { x: 0, y: 400 },
          { x: -200, y: 200 },
        ],
      },
    ], 10)
    // Midpoint of edge 0 is (100, 100). Step 20 cm inward along (-1/sqrt2, 1/sqrt2).
    const s2 = Math.SQRT1_2
    const res = snapToWall(makeItem({ xCm: 100 - 20 * s2, yCm: 100 + 20 * s2, depthCm: 20 }), ab)
    expect(res.snapped).toBe(true)
    if (res.snapped) {
      // Back touches edge 0 -> centre is depth/2 = 10 cm inward from (100, 100).
      expect(res.xCm).toBeCloseTo(100 - 10 * s2, 4)
      expect(res.yCm).toBeCloseTo(100 + 10 * s2, 4)
      // faceNormal = (-s2, s2) -> atan2(-s2, -s2) = -135 deg -> 225 deg.
      expect(res.rotationDeg).toBeCloseTo(225, 4)
    }
  })
})
