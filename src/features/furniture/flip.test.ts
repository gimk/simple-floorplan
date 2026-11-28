// Flip (Shift+H / Shift+V): the flag of one item toggles and its rotation mirrors (360 - deg, so the
// item mirrors on a screen axis and does not move), a multi-selection also mirrors its centres, the
// stored flag is cleaned up when it goes back to false, and the schema takes flipX / flipY. Units: cm
// and degrees.
import { beforeEach, describe, expect, it } from 'vitest'
import { createArtboard, createDefaultProject, parseProjectDoc } from '../../model/schema'
import { useDoc } from '../../model/store'
import type { Artboard, FurnitureItem } from '../../model/types'
import { useUi } from '../../shell/uiStore'
import { applyFlipPatches, flippedAngle, flipPatches, flipSelection } from './flip'

const item = (p: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id: 'f1', name: 'Sofa', shape: 'rect', xCm: 100, yCm: 200, widthCm: 100, depthCm: 50, rotationDeg: 0, color: '#4b5563',
  ...p,
})

const board = (furniture: FurnitureItem[]): Artboard => ({ ...createArtboard('Plan A'), id: 'ab1', precisionCm: 1, rooms: [], furniture })

const s = () => useDoc.getState()
const ui = () => useUi.getState()
const past = () => useDoc.temporal.getState().pastStates.length
const find = (id: string) => s().doc.artboards[0].furniture.find((f) => f.id === id)!

const hydrate = (...furniture: FurnitureItem[]) => s().hydrate({ ...createDefaultProject(), artboards: [board(furniture)] })

beforeEach(() => {
  s().resetDoc()
  ui().set({ selection: { kind: 'none' }, activeArtboardId: null, mode: 'design' })
})

describe('flippedAngle', () => {
  it('mirrors the rotation horizontally with 360 - deg', () => {
    expect(flippedAngle(0, 'x')).toBe(0)
    expect(flippedAngle(90, 'x')).toBe(270)
    expect(flippedAngle(30, 'x')).toBe(330)
    expect(flippedAngle(270, 'x')).toBe(90)
  })

  it('mirrors the rotation vertically with 360 - deg too', () => {
    expect(flippedAngle(0, 'y')).toBe(0)
    expect(flippedAngle(90, 'y')).toBe(270)
    expect(flippedAngle(30, 'y')).toBe(330)
    expect(flippedAngle(200, 'y')).toBe(160)
  })

  it('stays inside [0, 360) and rounds to 0.1 degree', () => {
    expect(flippedAngle(360, 'x')).toBe(0)
    expect(flippedAngle(360, 'y')).toBe(0)
    expect(flippedAngle(-90, 'x')).toBe(90)
    expect(flippedAngle(33.33, 'x')).toBe(326.7)
  })
})

/** Screen position of a local point: the item transform `rotate(deg) scale(sx, sy)`. */
const onScreen = (p: readonly [number, number], deg: number, flipX: boolean, flipY: boolean): [number, number] => {
  const r = (deg * Math.PI) / 180
  const x = (flipX ? -1 : 1) * p[0]
  const y = (flipY ? -1 : 1) * p[1]
  return [Math.cos(r) * x - Math.sin(r) * y, Math.sin(r) * x + Math.cos(r) * y]
}

/** Mirror of a screen point across the axis: 'x' mirrors left/right, 'y' mirrors up/down. */
const mirrored = (p: readonly [number, number], axis: 'x' | 'y'): [number, number] =>
  axis === 'x' ? [-p[0], p[1]] : [p[0], -p[1]]

describe('flipPatches', () => {
  it('changes only the flag of an unrotated single item', () => {
    const patches = flipPatches([item({ id: 'a' })], { minX: 0, minY: 0, maxX: 100, maxY: 100 }, 'x')
    expect(patches.get('a')).toEqual({ flipX: true, rotationDeg: 0 })
  })

  it('mirrors the rotation of a single item flipped horizontally: 90 -> 270', () => {
    const patches = flipPatches([item({ id: 'a', rotationDeg: 90 })], { minX: 0, minY: 0, maxX: 100, maxY: 100 }, 'x')
    expect(patches.get('a')).toEqual({ flipX: true, rotationDeg: 270 })
  })

  it('mirrors the rotation of a single item flipped vertically: 30 -> 330', () => {
    const patches = flipPatches([item({ id: 'a', rotationDeg: 30 })], { minX: 0, minY: 0, maxX: 100, maxY: 100 }, 'y')
    expect(patches.get('a')).toEqual({ flipY: true, rotationDeg: 330 })
  })

  it('gives the mirror on screen of every local point, on both axes', () => {
    const points: [number, number][] = [
      [50, 25],
      [-40, 10],
      [0, -25],
    ]
    for (const deg of [90, 37]) {
      for (const axis of ['x', 'y'] as const) {
        const flipX = false
        const flipY = false
        const patch = flipPatches([item({ id: 'a', rotationDeg: deg })], null, axis).get('a')!
        const afterX = patch.flipX ?? flipX
        const afterY = patch.flipY ?? flipY
        const afterDeg = patch.rotationDeg ?? deg
        for (const p of points) {
          const before = onScreen(p, deg, flipX, flipY)
          const after = onScreen(p, afterDeg, afterX, afterY)
          const want = mirrored(before, axis)
          expect(after[0]).toBeCloseTo(want[0], 6)
          expect(after[1]).toBeCloseTo(want[1], 6)
        }
      }
    }
  })

  it('toggles back to false when the flag is already set', () => {
    const patches = flipPatches([item({ id: 'a', flipY: true })], null, 'y')
    expect(patches.get('a')).toEqual({ flipY: false, rotationDeg: 0 })
  })

  it('mirrors the centres across the selection centre for 2+ items', () => {
    const items = [item({ id: 'a', xCm: 100, rotationDeg: 90 }), item({ id: 'b', xCm: 300, rotationDeg: 0 })]
    const bounds = { minX: 0, minY: 0, maxX: 400, maxY: 200 }
    const patches = flipPatches(items, bounds, 'x')
    // Centre x = 200: 100 -> 300, 300 -> 100.
    expect(patches.get('a')).toEqual({ flipX: true, rotationDeg: 270, xCm: 300 })
    expect(patches.get('b')).toEqual({ flipX: true, rotationDeg: 0, xCm: 100 })
  })

  it('mirrors y for the vertical flip', () => {
    const items = [item({ id: 'a', yCm: 100, rotationDeg: 15 }), item({ id: 'b', yCm: 500 })]
    const patches = flipPatches(items, { minX: 0, minY: 0, maxX: 100, maxY: 600 }, 'y')
    // Centre y = 300: 100 -> 500, 500 -> 100.
    expect(patches.get('a')).toEqual({ flipY: true, rotationDeg: 345, yCm: 500 })
    expect(patches.get('b')).toEqual({ flipY: true, rotationDeg: 0, yCm: 100 })
  })
})

describe('applyFlipPatches', () => {
  it('stores true and deletes the flag when it is false again', () => {
    const ab = board([item({ id: 'a', flipX: true })])
    applyFlipPatches(ab, new Map([['a', { flipX: false }]]))
    expect('flipX' in ab.furniture[0]).toBe(false)
    applyFlipPatches(ab, new Map([['a', { flipY: true }]]))
    expect(ab.furniture[0].flipY).toBe(true)
  })
})

describe('flipSelection action', () => {
  it('flips one item in one undo step, without moving it', () => {
    hydrate(item({ id: 'a', rotationDeg: 90 }))
    ui().set({ selection: { kind: 'furniture', artboardId: 'ab1', furnitureId: 'a' } })
    const before = past()
    expect(flipSelection('x')).toBe(true)
    // The rotation mirrors (90 -> 270); the centre stays where it was.
    expect(find('a')).toMatchObject({ flipX: true, rotationDeg: 270, xCm: 100, yCm: 200 })
    expect(past()).toBe(before + 1)
    // A second flip toggles the flag back off, mirrors the rotation back, and stores nothing.
    expect(flipSelection('x')).toBe(true)
    expect(find('a').flipX).toBeUndefined()
    expect(find('a').rotationDeg).toBe(90)
    s().undo()
    expect(find('a').flipX).toBe(true)
    expect(find('a').rotationDeg).toBe(270)
    s().undo()
    expect(find('a').flipX).toBeUndefined()
    expect(find('a').rotationDeg).toBe(90)
  })

  it('flips a multi-selection, rotations included', () => {
    hydrate(item({ id: 'a', xCm: 100, rotationDeg: 90 }), item({ id: 'b', xCm: 300 }))
    ui().set({ selection: { kind: 'furnitureMulti', artboardId: 'ab1', furnitureIds: ['a', 'b'] } })
    expect(flipSelection('x')).toBe(true)
    // The selection box of the rotated item a (100 x 50 at 90 deg) runs from x 75 to x 125, so the
    // bounds are 75..350 and their centre is 212.5: 100 -> 325, 300 -> 125.
    expect(find('a')).toMatchObject({ flipX: true, xCm: 325, rotationDeg: 270 })
    expect(find('b')).toMatchObject({ flipX: true, xCm: 125, rotationDeg: 0 })
  })

  it('does nothing without a furniture selection', () => {
    hydrate(item({ id: 'a' }))
    ui().set({ selection: { kind: 'none' } })
    expect(flipSelection('y')).toBe(false)
  })
})

describe('schema', () => {
  const project = (furniture: unknown[]) => ({
    schemaVersion: 3,
    id: 'p1',
    title: 'T',
    refImages: [],
    artboards: [{ ...createArtboard('Plan A'), id: 'ab1', furniture }],
  })

  it('accepts flipX and flipY', () => {
    const r = parseProjectDoc(project([item({ id: 'a', flipX: true, flipY: true })]))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.doc.artboards[0].furniture[0]).toMatchObject({ flipX: true, flipY: true })
  })

  it('rejects a non-boolean flip flag', () => {
    expect(parseProjectDoc(project([item({ id: 'a', flipX: 'yes' as unknown as boolean })])).ok).toBe(false)
  })

  it('still accepts an item without the flags', () => {
    expect(parseProjectDoc(project([item({ id: 'a' })])).ok).toBe(true)
  })
})
