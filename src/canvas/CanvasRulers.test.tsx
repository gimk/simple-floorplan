// SSR smoke test of the live cm rulers (no DOM library in this repo, same approach as
// panel-audit.test.tsx): the overlay only exists while the grid is on, the editor is not the phone
// viewer and the UI is visible. Zustand serves its INITIAL state to a server render, so the store
// is a fake here: the test flips its three flags instead of calling setState.
//
// A server render cannot paint a <canvas>, so the origin math is checked on the pure helpers the
// component exports: which artboard the rulers count from, the visible range in artboard-local cm,
// the screen position of a tick, and the world span that a selection highlights. Together they pin
// the Figma behaviour: `0` on the artboard top-left corner, artboard-local labels, the same ticks
// when no artboard exists, and the exact X / Y span of the selected object.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Artboard, FurnitureItem, ProjectDoc, RefImage, Room, Selection } from '../model/types'

const { state, page, doc } = vi.hoisted(() => {
  /** Minimal artboard at artboard-local origin with no content: the frame is the 600 x 450 cm minimum. */
  const artboard = (id: string, xCm: number, yCm: number): Artboard =>
    ({ id, name: id, xCm, yCm, rooms: [], openings: [], furniture: [] }) as unknown as Artboard
  /** 400 x 300 cm room on the artboard origin, four vertices in the order top-left ... bottom-left. */
  const room: Room = {
    id: 'r1',
    name: 'Living',
    vertices: [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
      { x: 0, y: 300 },
    ],
  }
  /** 60 x 60 cm chair at artboard-local (120, 80) with no rotation: local box 90..150 x 50..110. */
  const chair = {
    id: 'f1',
    name: 'Chair',
    shape: 'rect',
    xCm: 120,
    yCm: 80,
    widthCm: 60,
    depthCm: 60,
    rotationDeg: 0,
    color: '#C9C4B8',
  } as unknown as FurnitureItem
  /** Reference image at world (500, 600), 400 x 300 px at 0.5 cm per px -> 200 x 150 cm. */
  const image = {
    id: 'i1',
    name: 'Scan',
    src: 'data:,',
    naturalWidth: 400,
    naturalHeight: 300,
    xCm: 500,
    yCm: 600,
    cmPerPx: 0.5,
    rotationDeg: 0,
    opacity: 1,
    visible: true,
    locked: false,
  } as unknown as RefImage
  const full = { ...(artboard('c', 100, 200) as object), rooms: [room], furniture: [chair] } as unknown as Artboard
  return {
    state: {
      showGrid: true,
      viewerMode: false,
      uiHidden: false,
      activeArtboardId: null as string | null,
      selection: { kind: 'none' } as Selection,
    },
    page: { artboards: [] as Artboard[] },
    doc: {
      schemaVersion: 3,
      id: 'project',
      title: 'Project',
      refImages: [image],
      artboards: [artboard('a', 1000, 500), full],
    } as unknown as ProjectDoc,
  }
})

vi.mock('../shell/uiStore', () => {
  const getState = () => ({ ...state, view: { x: 0, y: 0, zoom: 1 } })
  const useUi = (select: (s: ReturnType<typeof getState>) => unknown) => select(getState())
  return { useUi: Object.assign(useUi, { getState }) }
})

// The rulers read only the artboards of the active page: the document store stays out of the test.
vi.mock('../features/pages/activePage', () => ({ usePageArtboards: () => page.artboards }))

// `selectionRulerSpan` takes the document as an argument, so the store is a stub with one doc.
vi.mock('../model/store', () => {
  const getState = () => ({ doc })
  const useDoc = Object.assign((selector: (state: ReturnType<typeof getState>) => unknown) => selector(getState()), {
    getState,
    getInitialState: getState,
    setState: () => {},
    subscribe: () => () => {},
  })
  return { useDoc }
})

const { CanvasRulers, resolveRulerOrigin, rulerLocalRange, rulerTickAt, selectionBandPx, selectionRulerSpan } =
  await import('./CanvasRulers')
const markup = () => renderToStaticMarkup(<CanvasRulers />)

/** Minimal artboard at world (xCm, yCm) with no content: the frame is the 600 x 450 cm minimum. */
const artboard = (id: string, xCm: number, yCm: number): Artboard =>
  ({ id, name: id, xCm, yCm, rooms: [], openings: [], furniture: [] }) as unknown as Artboard

const BOARD_A = artboard('a', 1000, 500)
const BOARD_B = artboard('b', 3000, 2000)

/** Frame of BOARD_A: padded by 40 cm, 600 x 450 cm minimum -> x 960, y 460. */
const FRAME_A = { x: 960, y: 460, width: 600, height: 450 }

describe('CanvasRulers', () => {
  it('draws a unit corner cell and the two strips above the canvas, without taking pointers', () => {
    state.showGrid = true
    state.viewerMode = false
    state.uiHidden = false
    page.artboards = []
    const html = markup()
    expect(html).toContain('pointer-events-none absolute inset-0 z-20 overflow-hidden select-none')
    // 20 px corner cell with the unit of both rulers.
    expect(html).toContain('absolute top-0 left-0 flex h-5 w-5 items-center justify-center')
    expect(html).toContain('bg-ink')
    expect(html).toContain('>cm<')
    // Top strip starts after the corner cell, left strip starts below it.
    // A <canvas> is a replaced element: `left/right` or `top/bottom` alone do not stretch it, so
    // both strips carry an explicit calc() size that subtracts the 20 px corner cell (1.25rem).
    expect(html).toContain('data-testid="canvas-ruler-top"')
    expect(html).toContain('absolute top-0 right-0 left-5 h-5 w-[calc(100%-1.25rem)] border-b border-ink bg-slab')
    expect(html).toContain('data-testid="canvas-ruler-left"')
    expect(html).toContain('absolute bottom-0 left-0 top-5 h-[calc(100%-1.25rem)] w-5 border-r border-ink bg-slab')
    // Editorial rules of the app: light theme only, no radius, no shadow, tokens only.
    expect(html).not.toContain('dark:')
    expect(html).not.toMatch(/\brounded(?!-none)/)
    expect(html).not.toMatch(/\bshadow(-|\b)/)
    expect(html).not.toMatch(/(?:text|bg|border)-(?:slate|zinc|gray|neutral|stone|red|orange|amber|white|black)\b/)
  })

  it('stays away when the grid is off, the UI is hidden, or the phone viewer is active', () => {
    state.showGrid = false
    expect(markup()).toBe('')
    state.showGrid = true
    state.uiHidden = true
    expect(markup()).toBe('')
    state.uiHidden = false
    state.viewerMode = true
    expect(markup()).toBe('')
  })

  it('keeps the strips when an artboard exists, so the origin has something to measure from', () => {
    state.viewerMode = false
    page.artboards = [BOARD_A]
    state.activeArtboardId = 'a'
    expect(markup()).toContain('data-testid="canvas-ruler-top"')
  })

  describe('resolveRulerOrigin', () => {
    it('counts from the artboard in the selection, over the active artboard', () => {
      const selection: Selection = { kind: 'room', artboardId: 'b', roomIds: ['r1'] }
      expect(resolveRulerOrigin([BOARD_A, BOARD_B], selection, 'a')).toMatchObject({ x: 2960, y: 1960 })
    })

    it('counts from the active artboard for no selection or a reference image selection', () => {
      expect(resolveRulerOrigin([BOARD_A, BOARD_B], { kind: 'none' }, 'b')).toMatchObject({ x: 2960, y: 1960 })
      expect(resolveRulerOrigin([BOARD_A, BOARD_B], { kind: 'refImage', imageId: 'i1' }, 'b')).toMatchObject({
        x: 2960,
        y: 1960,
      })
    })

    it('falls back to the first artboard, then to the world origin', () => {
      // The selection points at an artboard of another page: not in this list, so the first wins.
      const other: Selection = { kind: 'artboard', artboardId: 'gone' }
      expect(resolveRulerOrigin([BOARD_A, BOARD_B], other, 'gone')).toEqual(FRAME_A)
      expect(resolveRulerOrigin([], other, null)).toEqual({ x: 0, y: 0, width: 0, height: 0 })
    })

    it('uses the artboard frame, so the 0 of both rulers is its top-left corner', () => {
      expect(resolveRulerOrigin([BOARD_A], { kind: 'none' }, 'a')).toEqual(FRAME_A)
    })
  })

  describe('artboard-local tick math', () => {
    it('ranges the visible strip in artboard-local cm, so 0 sits at the artboard left edge', () => {
      // View at x 0, zoom 1, strip 800 px, origin frame at 960: the whole strip reads -940 .. -140.
      expect(rulerLocalRange(0, 800, 1, FRAME_A.x)).toEqual({ from: -940, to: -140 })
      // Artboard at 100 cm: 0 is on screen, 80 px right of the strip start (20 px of corner cell).
      expect(rulerLocalRange(0, 800, 1, 100)).toEqual({ from: -80, to: 720 })
    })

    it('grows the local range when the view zooms in', () => {
      const { from, to } = rulerLocalRange(0, 800, 2, 100)
      expect(from).toBe(-90)
      expect(to).toBe(310)
    })

    it('places the origin tick on the artboard left edge, crisp', () => {
      // (100 + 0 - 0) * 1 - 20 = 80 -> snapped to 80.5 for a 1 px hairline.
      expect(rulerTickAt(0, 0, 1, 100)).toBe(80.5)
      // Zoom 2: (100 + 0 - 0) * 2 - 20 = 180.
      expect(rulerTickAt(0, 0, 2, 100)).toBe(180.5)
      // A tick 50 cm right of the origin, on a panned view (x = 30, zoom 1).
      expect(rulerTickAt(50, 30, 1, 100)).toBe(100.5)
    })

    it('matches the world-origin rulers of an empty page', () => {
      // No artboard: origin 0, so the range and the ticks are the world ones.
      expect(rulerLocalRange(0, 800, 1, 0)).toEqual({ from: 20, to: 820 })
      expect(rulerTickAt(0, 0, 1, 0)).toBe(-19.5)
    })
  })

  describe('selectionRulerSpan', () => {
    it('has no span for no selection, so the rulers keep the artboard tint', () => {
      expect(selectionRulerSpan(doc, { kind: 'none' })).toBeNull()
    })

    it('measures the frame of a selected artboard', () => {
      // Artboard 'c' at world (100, 200): 40 cm of padding, 600 x 450 cm minimum frame.
      expect(selectionRulerSpan(doc, { kind: 'artboard', artboardId: 'c' })).toEqual({
        minX: 60,
        maxX: 660,
        minY: 160,
        maxY: 610,
      })
    })

    it('measures the whole polygon of a selected room, in world cm', () => {
      expect(selectionRulerSpan(doc, { kind: 'room', artboardId: 'c', roomIds: ['r1'] })).toEqual({
        minX: 100,
        maxX: 500,
        minY: 200,
        maxY: 500,
      })
    })

    it('measures the two vertices of the selected wall only, not the whole room', () => {
      // Edge 0 runs from (0, 0) to (400, 0) in artboard-local cm: a flat 400 cm span on x.
      expect(selectionRulerSpan(doc, { kind: 'wall', artboardId: 'c', roomId: 'r1', edgeIndex: 0 })).toEqual({
        minX: 100,
        maxX: 500,
        minY: 200,
        maxY: 200,
      })
      // Edge 3 is the closing edge (0, 300) -> (0, 0): flat on x, 300 cm tall.
      expect(selectionRulerSpan(doc, { kind: 'wall', artboardId: 'c', roomId: 'r1', edgeIndex: 3 })).toEqual({
        minX: 100,
        maxX: 100,
        minY: 200,
        maxY: 500,
      })
    })

    it('measures the axis box of a selected furniture item', () => {
      // Chair local box 90..150 x 50..110, shifted by the artboard origin (100, 200).
      expect(selectionRulerSpan(doc, { kind: 'furniture', artboardId: 'c', furnitureId: 'f1' })).toEqual({
        minX: 190,
        maxX: 250,
        minY: 250,
        maxY: 310,
      })
    })

    it('measures the placed box of a selected reference image', () => {
      // 400 x 300 px at 0.5 cm per px, at world (500, 600).
      expect(selectionRulerSpan(doc, { kind: 'refImage', imageId: 'i1' })).toEqual({
        minX: 500,
        maxX: 700,
        minY: 600,
        maxY: 750,
      })
    })

    it('gives no span when the object is gone from the document', () => {
      expect(selectionRulerSpan(doc, { kind: 'artboard', artboardId: 'gone' })).toBeNull()
      expect(selectionRulerSpan(doc, { kind: 'wall', artboardId: 'c', roomId: 'gone', edgeIndex: 0 })).toBeNull()
      expect(selectionRulerSpan(doc, { kind: 'refImage', imageId: 'gone' })).toBeNull()
    })
  })

  describe('selectionBandPx', () => {
    it('maps the world span to the strip, past the 20 px corner cell', () => {
      // View at x 0, zoom 1, span 100..500 cm: (100 - 0) - 20 = 80 to 480.
      expect(selectionBandPx(0, 1, { minX: 100, maxX: 500, minY: 0, maxY: 0 }, 800, 'x')).toEqual({
        from: 80,
        to: 480,
      })
      // The y axis reads the same span on the left strip.
      expect(selectionBandPx(0, 1, { minX: 0, maxX: 0, minY: 100, maxY: 500 }, 800, 'y')).toEqual({
        from: 80,
        to: 480,
      })
    })

    it('orders a reversed span and clips it to the strip', () => {
      // A panned view: the span starts left of the strip and ends past its right edge.
      expect(selectionBandPx(300, 1, { minX: 100, maxX: 900, minY: 0, maxY: 0 }, 400, 'x')).toEqual({
        from: 0,
        to: 400,
      })
    })

    it('has no band without a selection or when the span is off screen', () => {
      expect(selectionBandPx(0, 1, null, 800, 'x')).toBeNull()
      // 100 cm left of the strip origin: fully clipped away.
      expect(selectionBandPx(0, 1, { minX: -100, maxX: -50, minY: 0, maxY: 0 }, 800, 'x')).toBeNull()
    })
  })
})
