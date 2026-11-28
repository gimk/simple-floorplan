// The 2D selection -> 3D ids mapping behind the vermilion highlight (View3D.setSelection).
import { describe, expect, it } from 'vitest'
import { isEmptySelection, selectionKeys } from './selectionTargets'

const A = 'art-1'

describe('selectionKeys', () => {
  it('maps a wall selection to its wall id', () => {
    const keys = selectionKeys({ kind: 'wall', artboardId: A, roomId: 'r1', edgeIndex: 2 }, A)
    expect([...keys.walls]).toEqual(['r1:2'])
    expect(isEmptySelection(keys)).toBe(false)
  })

  it('maps a room selection to the room id (its walls and floor follow)', () => {
    const keys = selectionKeys({ kind: 'room', artboardId: A, roomIds: ['r1', 'r2'] }, A)
    expect([...keys.rooms]).toEqual(['r1', 'r2'])
  })

  it('maps single and multiple furniture selections to item ids', () => {
    expect([...selectionKeys({ kind: 'furniture', artboardId: A, furnitureId: 'f1' }, A).furniture]).toEqual(['f1'])
    expect([...selectionKeys({ kind: 'furnitureMulti', artboardId: A, furnitureIds: ['f1', 'f2'] }, A).furniture])
      .toEqual(['f1', 'f2'])
  })

  it('maps a mixed selection through its items', () => {
    const keys = selectionKeys({
      kind: 'multi',
      artboardId: A,
      items: [
        { kind: 'room', roomId: 'r1' },
        { kind: 'wall', roomId: 'r2', edgeIndex: 0 },
        { kind: 'opening', openingId: 'o1' },
        { kind: 'furniture', furnitureId: 'f9' },
      ],
    }, A)
    expect([...keys.rooms]).toEqual(['r1'])
    expect([...keys.walls]).toEqual(['r2:0'])
    expect([...keys.furniture]).toEqual(['f9'])
  })

  it('covers nothing for an empty selection, an artboard, a vertex or a selection of another artboard', () => {
    expect(isEmptySelection(selectionKeys({ kind: 'none' }, A))).toBe(true)
    expect(isEmptySelection(selectionKeys({ kind: 'artboard', artboardId: A }, A))).toBe(true)
    expect(isEmptySelection(selectionKeys({ kind: 'vertex', artboardId: A, roomId: 'r1', vertexIndex: 0 }, A))).toBe(true)
    // The 3D scene draws one artboard: a selection of another one highlights nothing there.
    expect(isEmptySelection(selectionKeys({ kind: 'wall', artboardId: 'other', roomId: 'r1', edgeIndex: 0 }, A))).toBe(true)
  })
})
