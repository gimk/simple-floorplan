// SSR test: the Inspect card shows an artboard of the ACTIVE PAGE only.
//
// Bug it locks down: the card used to read every artboard of the document and fall back to the first
// one, so it showed an artboard of another page when the active page was empty, and it kept showing
// an artboard the user had just moved to another page.
//
// react-dom/server asks zustand for the SERVER snapshot (the state frozen when the store was
// created), so a document seeded inside a test would not be visible: the two stores are replaced by
// fixed fakes.
//   page 1 (`p1`) -> no artboard
//   page 2 (`p2`) -> "Plan Two"
// The active page and the active artboard are read from `ui` in each test.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ProjectDoc } from '../../model/types'

const { fakeDoc, ui } = vi.hoisted(() => {
  const doc = {
    schemaVersion: 3,
    id: 'proj',
    title: 'Two pages',
    northDeg: 0,
    refImages: [],
    pages: [
      { id: 'p1', name: 'Page 1' },
      { id: 'p2', name: 'Page 2' },
    ],
    artboards: [
      {
        id: 'ab2',
        name: 'Plan Two',
        xCm: 0,
        yCm: 0,
        ceilingHeightCm: 250,
        precisionCm: 1,
        wallThicknessCm: 10,
        pageId: 'p2',
        rooms: [],
        openings: [],
        furniture: [],
      },
    ],
  } as unknown as ProjectDoc
  const ui = { activePageId: 'p1', activeArtboardId: null as string | null }
  return { fakeDoc: doc, ui }
})

vi.mock('../../model/store', () => {
  const getState = () => ({ doc: fakeDoc, update: () => {}, undo: () => {}, redo: () => {} })
  const useDoc = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  return { useDoc }
})

vi.mock('../../shell/uiStore', () => {
  const getState = () => ({
    activePageId: ui.activePageId,
    activeArtboardId: ui.activeArtboardId,
    viewerMode: false,
    mode: 'plan',
    tool: 'select',
    selection: { kind: 'none' as const },
    placingOpeningKind: null,
    calibratingImageId: null,
    view: { x: 0, y: 0, zoom: 1 },
    pageViews: {},
    set: () => {},
  })
  const useUi = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  return { useUi, isViewerMode: () => false }
})

// Imported after the mocks so the card sees the fake stores.
import { ArtboardInspect } from './ArtboardInspect'

const show = (activePageId: string, activeArtboardId: string | null = null) => {
  ui.activePageId = activePageId
  ui.activeArtboardId = activeArtboardId
}

describe('ArtboardInspect and pages', () => {
  it('renders nothing when the active page has no artboard', () => {
    show('p1')
    // The card asks for the artboard of page 2: it is not on page 1, and page 1 has no artboard.
    expect(renderToStaticMarkup(<ArtboardInspect artboardId="ab2" />)).toBe('')
  })

  it('renders nothing when another page holds the active artboard', () => {
    // Stale UI state after a move or a page switch: no artboard of page 1 to fall back on.
    show('p1', 'ab2')
    expect(renderToStaticMarkup(<ArtboardInspect />)).toBe('')
  })

  it('shows the artboard when the active page holds it', () => {
    show('p2')
    const html = renderToStaticMarkup(<ArtboardInspect artboardId="ab2" />)
    expect(html).toContain('>Artboard<')
    expect(html).toContain('value="Plan Two"')
    // The measured values (total area, rooms) now live in the left panel: the card shows the name.
    expect(html).toContain('aria-label="Artboard name"')
  })
})
