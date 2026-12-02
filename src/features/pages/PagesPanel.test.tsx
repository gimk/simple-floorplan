// SSR test of the page list panel (react-dom/server, no DOM library installed).
// The store modules are replaced by fixed fakes, because react-dom/server asks zustand for the
// SERVER snapshot (the state frozen when the store was created), so a document seeded inside a
// test would not be visible:
//   pages  : p1 "Page 1", p2 "Ground floor", p3 "Roof"   (p2 is the active page)
//   artboards: a1 and a2 on p1, a3 on p2, none on p3
//   images : img1 on p1
// The interactive behaviour (click, double-click, F2, the menu items) needs a DOM and is not
// covered here; the page keys and the list helpers have their own tests.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ProjectDoc } from '../../model/types'

const { fakeDoc, pages } = vi.hoisted(() => {
  const list = [
    { id: 'p1', name: 'Page 1' },
    { id: 'p2', name: 'Ground floor' },
    { id: 'p3', name: 'Roof' },
  ]
  const artboard = (id: string, pageId: string) => ({
    id,
    name: `Plan ${id}`,
    xCm: 0,
    yCm: 0,
    ceilingHeightCm: 250,
    precisionCm: 1,
    wallThicknessCm: 10,
    rooms: [],
    openings: [],
    furniture: [],
    pageId,
  })
  const doc: ProjectDoc = {
    schemaVersion: 3,
    id: 'prj',
    title: 'Test project',
    refImages: [
      {
        id: 'img1',
        name: 'Scan',
        src: 'data:image/png;base64,AAAA',
        naturalWidth: 100,
        naturalHeight: 100,
        xCm: 0,
        yCm: 0,
        cmPerPx: 1,
        rotationDeg: 0,
        opacity: 1,
        visible: true,
        locked: false,
        pageId: 'p1',
      },
    ],
    pages: list,
    artboards: [artboard('a1', 'p1'), artboard('a2', 'p1'), artboard('a3', 'p2')],
  } as unknown as ProjectDoc
  return { fakeDoc: doc, pages: list }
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
    activePageId: 'p2',
    viewerMode: false,
    view: { x: 0, y: 0, zoom: 1 },
    pageViews: {},
    activeArtboardId: 'a3',
    selection: { kind: 'none' },
    tool: 'select',
    placingOpeningKind: null,
    calibratingImageId: null,
    set: () => {},
  })
  const useUi = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  return { useUi, isViewerMode: () => false }
})

// Imported after the mocks so the panel sees the fake stores.
import { PagesPanel } from './PagesPanel'

const render = () => renderToStaticMarkup(<PagesPanel />)

describe('PagesPanel', () => {
  it('is a "Pages" section with an add button whose name is "Add page"', () => {
    const html = render()
    expect(html).toContain('>Pages<')
    expect(html).toContain('aria-label="Add page"')
    expect(html).toContain('aria-label="Project pages"')
  })

  it('renders one row per page, in document order', () => {
    const html = render()
    expect((html.match(/data-page-id="/g) ?? []).length).toBe(pages.length)
    expect(html.indexOf('data-page-id="p1"')).toBeLessThan(html.indexOf('data-page-id="p2"'))
    expect(html.indexOf('data-page-id="p2"')).toBeLessThan(html.indexOf('data-page-id="p3"'))
    for (const page of pages) expect(html).toContain(`aria-label="Show page ${page.name}"`)
  })

  it('marks the active page and only that one', () => {
    const html = render()
    expect(html).toContain('data-page-id="p2" aria-current="true"')
    const active = (html.match(/aria-current="true"/g) ?? []).length
    expect(active).toBe(1)
    // the active row is the accent-tinted one, like every selected row of the app
    expect(html).toContain('bg-accent-tint')
  })

  it('gives each row a menu button that is always there', () => {
    const html = render()
    for (const page of pages) expect(html).toContain(`aria-label="Page menu: ${page.name}"`)
    expect((html.match(/aria-label="Page menu: /g) ?? []).length).toBe(pages.length)
  })

  it('keeps the list in its own scroll box, at most about 30% of the panel height', () => {
    const html = render()
    expect(html).toContain('max-h-[30dvh]')
    expect(html).toContain('overflow-y-auto')
  })

  it('renders a single-row list for a one-page document', () => {
    const all = fakeDoc.pages ?? []
    try {
      fakeDoc.pages = [all[0]]
      const html = render()
      expect((html.match(/data-page-id="/g) ?? []).length).toBe(1)
      expect(html).toContain('aria-label="Show page Page 1"')
    } finally {
      fakeDoc.pages = all
    }
  })

  it('makes each row draggable when there are several pages', () => {
    const html = render()
    expect((html.match(/draggable="true"/g) ?? []).length).toBe(pages.length)
  })

  it('does not make the only row of a one-page project draggable', () => {
    const all = fakeDoc.pages ?? []
    try {
      fakeDoc.pages = [all[0]]
      const html = render()
      expect(html).not.toContain('draggable="true"')
    } finally {
      fakeDoc.pages = all
    }
  })

  it('hides the drag grip on a one-page project, and shows it otherwise', () => {
    expect(render()).toContain('cursor-grab')
    const all = fakeDoc.pages ?? []
    try {
      fakeDoc.pages = [all[0]]
      expect(render()).not.toContain('cursor-grab')
    } finally {
      fakeDoc.pages = all
    }
  })
})
