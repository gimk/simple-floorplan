// SSR test: the artboard layer draws only the artboards of the ACTIVE PAGE.
//
// react-dom/server asks zustand for the SERVER snapshot, which is the state frozen when the store
// was created: a document seeded inside a test would not be visible. The store module is therefore
// replaced by a fixed two-page document:
//   page 1 (`p1`, the active page) -> "Plan One"
//   page 2 (`p2`)                 -> "Plan Two"
// The UI store is the real one: its initial state has `activePageId: null`, which means page 1.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ProjectDoc } from '../../model/types'

const { fakeDoc } = vi.hoisted(() => {
  const board = (id: string, name: string, xCm: number, pageId: string) => ({
    id,
    name,
    xCm,
    yCm: 0,
    ceilingHeightCm: 250,
    precisionCm: 1,
    pageId,
    rooms: [],
    openings: [],
    furniture: [],
  })
  const doc = {
    schemaVersion: 3,
    id: 'proj',
    title: 'Two pages',
    refImages: [],
    pages: [
      { id: 'p1', name: 'Page 1' },
      { id: 'p2', name: 'Page 2' },
    ],
    artboards: [board('ab1', 'Plan One', 0, 'p1'), board('ab2', 'Plan Two', 3000, 'p2')],
  } as unknown as ProjectDoc
  return { fakeDoc: doc }
})

vi.mock('../../model/store', () => {
  const getState = () => ({ doc: fakeDoc, update: () => {}, undo: () => {}, redo: () => {} })
  const useDoc = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  const bounds = () => ({ minX: 0, minY: 0, maxX: 3600, maxY: 450 })
  return { useDoc, artboardBounds: bounds, docBounds: bounds, ARTBOARD_GAP_CM: 150 }
})

// Imported after the mock so the layer sees the fake store.
import { ArtboardsLayer } from './ArtboardsLayer'

describe('ArtboardsLayer and pages', () => {
  it('draws the artboards of the active page only', () => {
    const html = renderToStaticMarkup(<ArtboardsLayer />)
    expect(html).toContain('data-artboard-frame="ab1"')
    expect(html).toContain('aria-label="Artboard Plan One"')
    // Nothing of page 2: no frame, no header, no resize zone.
    expect(html).not.toContain('ab2')
    expect(html).not.toContain('Plan Two')
    expect((html.match(/data-artboard-frame=/g) ?? []).length).toBe(1)
  })
})
