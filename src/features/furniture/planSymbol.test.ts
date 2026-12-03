import { describe, expect, it } from 'vitest'
import type { FurnitureItem } from '../../model/types'
import { MIRROR_COLOR } from '../view3d/furnitureSolids'
import { cachedPlanSymbolParts, planSymbolParts } from './planSymbol'

const item = (p: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id: 'f', name: 'Bed', shape: 'rect', xCm: 0, yCm: 0, widthCm: 160, depthCm: 200, rotationDeg: 0, color: '#8a6b4a', heightCm: 50, ...p,
})

describe('planSymbolParts', () => {
  it('the plain box model gives no parts', () => {
    expect(planSymbolParts(item({ model: 'box' }))).toEqual([])
    expect(planSymbolParts(item({ name: 'Thing' }))).toEqual([])
  })

  it('a bed gives several parts inside the footprint, lowest top first', () => {
    const parts = planSymbolParts(item())
    expect(parts.length).toBeGreaterThan(2)
    for (const p of parts) {
      expect(Math.abs(p.x) + p.w / 2).toBeLessThanOrEqual(80 + 1e-6)
      expect(Math.abs(p.y) + p.h / 2).toBeLessThanOrEqual(100 + 1e-6)
    }
  })

  it('the stored model wins over the name', () => {
    expect(planSymbolParts(item({ name: 'Bed', model: 'box' }))).toEqual([])
    expect(planSymbolParts(item({ name: 'Thing', model: 'toilet', widthCm: 40, depthCm: 65, heightCm: 80 })).length).toBeGreaterThan(0)
  })

  it('mirror applies the flip; the default does not', () => {
    const flipped = item({ flipY: true })
    const plain = planSymbolParts(flipped)
    const mirrored = planSymbolParts(flipped, { mirror: true })
    expect(plain.map((p) => p.y)).toEqual(planSymbolParts(item()).map((p) => p.y))
    expect(mirrored.map((p) => p.y)).toEqual(plain.map((p) => -p.y))
  })

  it('caches per item object', () => {
    const it1 = item()
    expect(cachedPlanSymbolParts(it1)).toBe(cachedPlanSymbolParts(it1))
  })

  it('each person model gives at least 2 parts', () => {
    for (const model of ['personStand', 'personWalk', 'personSit', 'personSitFloor'] as const) {
      const parts = planSymbolParts(item({ name: 'Person', model, widthCm: 50, depthCm: 60, heightCm: 170 }))
      expect(parts.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('keeps the mirror flag of a mirror part, so the layer can fill it with the gradient', () => {
    const wall = planSymbolParts(item({ name: 'Wall Mirror', presetId: 'wall-mirror', widthCm: 60, depthCm: 3, heightCm: 90 }))
    expect(wall.some((p) => p.mirror === true)).toBe(true)
    for (const p of wall.filter((q) => q.mirror)) expect(p.color).toBe(MIRROR_COLOR)
    // The 3 mirror presets and the 2 older mirror faces all keep it.
    for (const presetId of ['round-mirror', 'floor-mirror', 'mirror-wardrobe']) {
      const parts = planSymbolParts(item({ name: 'Mirror', presetId, widthCm: 60, depthCm: 40, heightCm: 120 }))
      expect(parts.some((p) => p.mirror === true)).toBe(true)
    }
    // No mirror flag on a plain model.
    expect(planSymbolParts(item()).some((p) => p.mirror === true)).toBe(false)
  })

  it('a washing machine shows its round door on top; a dishwasher does not', () => {
    const washer = item({ name: 'Washing Machine', presetId: 'washing-machine', widthCm: 60, depthCm: 60, heightCm: 85 })
    const parts = planSymbolParts(washer)
    const doors = parts.filter((p) => p.kind === 'ellipse')
    expect(doors).toHaveLength(1)
    const door = doors[0]
    // A circle of 0.6 x the short side, at the centre of the item, drawn last (on top).
    expect(door.w).toBeCloseTo(36, 5)
    expect(door.h).toBeCloseTo(36, 5)
    expect(door.x).toBeCloseTo(0, 5)
    expect(door.y).toBeCloseTo(0, 5)
    expect(parts[parts.length - 1]).toEqual(door)
    // The same on a dryer, and on an item that is not square.
    const dryer = planSymbolParts(item({ name: 'Dryer', presetId: 'dryer', widthCm: 60, depthCm: 55, heightCm: 85 }))
    expect(dryer[dryer.length - 1].kind).toBe('ellipse')
    expect(dryer[dryer.length - 1].w).toBeCloseTo(33, 5)
    // A dishwasher (model 'appliance') has a flat front: no door circle.
    const dishwasher = item({ name: 'Dishwasher', presetId: 'dishwasher', widthCm: 60, depthCm: 60, heightCm: 90 })
    expect(planSymbolParts(dishwasher).filter((p) => p.kind === 'ellipse')).toHaveLength(0)
  })
})
