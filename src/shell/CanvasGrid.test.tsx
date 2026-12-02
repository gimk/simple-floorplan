// The background grid is hidden in Design mode, drawn in Plan mode, and only knows the artboards of
// the ACTIVE PAGE.
//
// react-dom/server asks zustand for the SERVER snapshot, which is the state frozen when the store was
// created: a document seeded inside a test would not be visible. The store module is therefore
// replaced by a fixed two-page document:
//   page 1 (`p1`, the active page) -> "Plan One" (ab1, x = 120) and "Plan Two" (ab2, x = 1200)
//   page 2 (`p2`)                 -> "Plan Far" (ab3, x = 4000)
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Artboard, ProjectDoc } from '../model/types'
import { artboardFrame } from '../features/artboards/frame'
import { CANVAS_PAPER } from './canvasTokens'
import { gridStep } from './viewMath'

const ui = vi.hoisted(() => ({
  mode: 'design' as 'plan' | 'design',
  showGrid: true,
  activeArtboardId: null as string | null,
  activePageId: null as string | null,
}))

const { fakeDoc } = vi.hoisted(() => {
  const board = (id: string, name: string, xCm: number, pageId: string) => ({
    id,
    name,
    xCm,
    yCm: 240,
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
    artboards: [board('ab1', 'Plan One', 120, 'p1'), board('ab2', 'Plan Two', 1200, 'p1'), board('ab3', 'Plan Far', 4000, 'p2')],
  }
  return { fakeDoc: doc }
})

vi.mock('./uiStore', () => {
  const state = () => ({ ...ui, view: { x: 0, y: 0, zoom: 1 } })
  type State = ReturnType<typeof state>
  const useUi = (sel: (s: State) => unknown) => sel(state())
  useUi.getState = state
  return { useUi }
})
vi.mock('../canvas/Viewport', () => ({
  useViewport: () => ({ zoom: 1, px: (n: number) => n, svg: null, subscribeLive: () => () => {} }),
}))
vi.mock('../model/store', () => {
  const getState = () => ({ doc: fakeDoc as unknown as ProjectDoc })
  const useDoc = Object.assign(
    (selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()),
    { getState, getInitialState: getState, setState: () => {}, subscribe: () => () => {} },
  )
  return { useDoc }
})

const { CanvasGrid } = await import('./CanvasGrid')

/** The `<pattern>` start tag: it carries the world origin the grid hangs from. */
const patternOf = (html: string) => /<pattern[\s\S]*?>/.exec(html)?.[0] ?? ''
/** Number of artboard paper covers (an opaque white rect per artboard). */
const paperCovers = (html: string) => html.split(`fill="${CANVAS_PAPER}"`).length - 1
const frameOf = (id: string) => artboardFrame(fakeDoc.artboards.find((a) => a.id === id) as unknown as Artboard)

describe('CanvasGrid', () => {
  it('renders nothing in Design mode', () => {
    ui.mode = 'design'
    expect(renderToStaticMarkup(<CanvasGrid />)).toBe('')
  })
  it('renders the grid pattern in Plan mode', () => {
    ui.mode = 'plan'
    ui.showGrid = true
    expect(renderToStaticMarkup(<CanvasGrid />)).toContain('canvas-grid-pattern')
  })
  it('renders nothing when Cmd/Ctrl+\' hid the grid', () => {
    ui.mode = 'plan'
    ui.showGrid = false
    expect(renderToStaticMarkup(<CanvasGrid />)).toBe('')
  })

  it('covers the artboards of the active page only', () => {
    ui.mode = 'plan'
    ui.showGrid = true
    ui.activePageId = 'p1'
    ui.activeArtboardId = null
    const html = renderToStaticMarkup(<CanvasGrid />)
    expect(paperCovers(html)).toBe(2)
    expect(html).toContain(`x="${frameOf('ab1').x}"`)
    expect(html).toContain(`x="${frameOf('ab2').x}"`)
    // The artboard of page 2 gets no paper cover.
    expect(html).not.toContain(`x="${frameOf('ab3').x}"`)
  })

  it('hangs the grid from the first artboard of the active page when activeArtboardId is on another page', () => {
    ui.mode = 'plan'
    ui.showGrid = true
    ui.activePageId = 'p1'
    // Half a grid step, exactly as the pattern is drawn (see CanvasGrid).
    const half = gridStep(1) / 2
    ui.activeArtboardId = 'ab3' // page 2: not in the active page, so ab1 wins
    const onAnotherPage = patternOf(renderToStaticMarkup(<CanvasGrid />))
    expect(onAnotherPage).toContain(`x="${120 - half}"`)
    expect(onAnotherPage).toContain(`y="${240 - half}"`)
    // An artboard of the active page still wins over the first one.
    ui.activeArtboardId = 'ab2'
    expect(patternOf(renderToStaticMarkup(<CanvasGrid />))).toContain(`x="${1200 - half}"`)
  })
})
