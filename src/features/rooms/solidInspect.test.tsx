// SSR smoke test of the room Type row and of the solid rules of the Inspect card.
//
// react-dom/server asks zustand for the SERVER snapshot, which is the state frozen when the store was
// created: the store module is therefore replaced by a fixed fake document:
//   artboard "ab1" (Plan A)
//     r1 = 400 x 300 cm room (12 m²) with a fence on its second wall
//     s1 = 100 x 100 cm solid (column) inside r1, with a stale fence mark on its first side
//     s2 = 100 x 100 cm solid inside r1, touching s1 on the right
// The interactive behaviour (kind change, merge) is not covered here: it needs a live store.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ProjectDoc } from '../../model/types'

const { AB, fakeDoc } = vi.hoisted(() => {
  const rect = (id: string, x0: number, y0: number, x1: number, y1: number, extra: Record<string, unknown> = {}) => ({
    id,
    name: id.toUpperCase(),
    vertices: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    ...extra,
  })
  const doc: ProjectDoc = {
    schemaVersion: 3,
    id: 'p1',
    title: 'Test project',
    refImages: [],
    artboards: [
      {
        id: 'ab1',
        name: 'Plan A',
        xCm: 0,
        yCm: 0,
        ceilingHeightCm: 250,
        precisionCm: 1,
        rooms: [
          rect('r1', 0, 0, 400, 300, { wallKinds: { '1': 'fence' } }),
          rect('s1', 100, 100, 200, 200, { kind: 'solid', wallKinds: { '0': 'fence' } }),
          rect('s2', 200, 100, 300, 200, { kind: 'solid' }),
        ],
        openings: [],
        furniture: [],
      },
    ],
  }
  return { AB: 'ab1', fakeDoc: doc }
})

vi.mock('../../model/store', () => {
  const getState = () => ({ doc: fakeDoc, update: () => {}, undo: () => {}, redo: () => {} })
  const useDoc = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  const bounds = () => ({ minX: 0, minY: 0, maxX: 400, maxY: 300 })
  return { useDoc, artboardBounds: bounds, docBounds: bounds, ARTBOARD_GAP_CM: 150 }
})

// Imported after the mock so the fake store is the one the card sees.
import { RoomInspect } from './RoomInspect'

describe('RoomInspect Type row', () => {
  it('offers Room and Solid as a radio group on a room', () => {
    const html = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['r1']} />)
    expect(html).toContain('aria-label="Room type"')
    expect(html).toContain('role="radiogroup"')
    expect(html.match(/role="radio"/g)).toHaveLength(2)
    const group = html.slice(html.indexOf('aria-label="Room type"'))
    expect(group).toMatch(/aria-checked="true"[^>]*title="Room"/)
    expect(group).not.toMatch(/aria-checked="true"[^>]*title="Solid"/)
  })

  it('checks Solid on a solid', () => {
    const html = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['s1']} />)
    const group = html.slice(html.indexOf('aria-label="Room type"'))
    expect(group).toMatch(/aria-checked="true"[^>]*title="Solid"/)
    expect(group).not.toMatch(/aria-checked="true"[^>]*title="Room"/)
  })

  it('hides the area, and keeps the perimeter and the wall lengths, on a solid', () => {
    const solid = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['s1']} />)
    expect(solid).toContain('>Solid<')
    expect(solid).not.toContain('>Area<')
    expect(solid).toContain('Perimeter')
    // 4 x 1 m sides = 4 m
    expect(solid).toContain('4,00 m')
    expect(solid).toContain('aria-label="Length of wall 1 (cm)"')
    expect(solid).toContain('>W01</button>')
    expect(solid).toContain('Delete Solid')
    // A solid has no wall kind: the stale fence mark is not shown.
    expect(solid).not.toContain('data-testid="wall-fence-badge"')
  })

  it('keeps the area on a room, and shows its fence badge', () => {
    const room = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['r1']} />)
    expect(room).toContain('>Room<')
    expect(room).toContain('>Area<')
    // The r1 area loses the 1 m² of each of the two solids that sit inside it: 12 - 2 = 10 m².
    expect(room).toContain('10,00 m²')
    expect(room).toContain('data-testid="wall-fence-badge"')
    expect(room).toContain('Delete Room')
  })
})

describe('RoomInspect multi-selection of solids and rooms', () => {
  it('disables Merge when the selection mixes a solid and a room', () => {
    const html = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['r1', 's1']} />)
    expect(html).toContain('Merge Rooms')
    expect(html).toContain('disabled')
    expect(html).toContain('A solid and a room cannot be merged')
    // A solid row shows no area of its own.
    expect(html).toContain('>Solid</span>')
  })

  it('keeps Merge for a selection of solids that touch', () => {
    const html = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['s1', 's2']} />)
    expect(html).toContain('Merge Rooms')
    expect(html).not.toContain('A solid and a room cannot be merged')
    expect(html).not.toContain('Rooms must touch')
  })

  it('keeps Merge for two rooms that touch', () => {
    const html = renderToStaticMarkup(<RoomInspect artboardId={AB} roomIds={['r1']} />)
    expect(html).not.toContain('Merge Rooms')
  })
})
