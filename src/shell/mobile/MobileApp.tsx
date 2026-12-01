// Phone shell: a strict read-only viewer. Top bar (plan name + Plans sheet), the canvas or the 3D view,
// and a bottom tab bar (Plan / Design / Views). There is no tool, no inspector, no library and no edit
// path: the canvas ignores edit input (see Viewport, uiStore.viewerMode) and nothing here writes a document.
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { Viewport } from '../../canvas/Viewport'
import { ArtboardContent, ArtboardsLayer } from '../../features/artboards'
import { RefImagesLayer } from '../../features/background/RefImagesLayer'
import { FurnitureLayer } from '../../features/furniture/FurnitureLayer'
import { OpeningsLayer } from '../../features/openings/OpeningsLayer'
import { RoomsLayer } from '../../features/rooms/RoomsLayer'
import { setActivePage, useActivePageId, usePageArtboards } from '../../features/pages/activePage'
import { ToastHost } from '../../features/toast/ToastHost'
import type { View3DHandle } from '../../features/view3d/cameraPresets'
import { MobileViewsBar } from '../../features/view3d/MobileViewsBar'
import { artboardBounds, docBounds, useDoc } from '../../model/store'
import type { Artboard, ProjectDoc } from '../../model/types'
import { CanvasGrid } from '../CanvasGrid'
import { useUi } from '../uiStore'
import { fitView } from '../viewMath'
import { MobileTabBar } from './MobileTabBar'
import { MobileTopBar } from './MobileTopBar'
import { PlansList } from './PlansList'
import { PlansSheet } from './PlansSheet'
import { artboardsOfPage, isEmptyPlan } from './plans'

// 'three' lives in its own chunk: it loads only when the Views tab opens.
const View3D = lazy(() => import('../../features/view3d/View3D'))

const noop = () => {}
/** Margin around the plan when it is fitted, in px. Small: a phone canvas has no spare width. */
const FIT_PAD_PX = 16

type FitBox = { minX: number; minY: number; maxX: number; maxY: number }
/** Fit the phone canvas to a world box (cm) with a thin margin. Does nothing if the canvas is not mounted. */
function fitCanvas(b: FitBox) {
  const r = document.querySelector<SVGSVGElement>('svg[data-testid="floorplan-canvas"]')?.getBoundingClientRect()
  if (!r) return
  useUi.getState().set({ view: fitView(b, r.width, r.height, FIT_PAD_PX) })
}
/** Height of the artboard name row above a frame, in cm (same value as model/store docBounds). */
const HEADER_CM = 40

/** World box (cm) of a set of artboards, header rows included. Null when there is no artboard. */
function artboardsBox(artboards: readonly Artboard[]) {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const a of artboards) {
    const f = artboardBounds(a)
    b.minX = Math.min(b.minX, f.minX)
    b.minY = Math.min(b.minY, f.minY - HEADER_CM)
    b.maxX = Math.max(b.maxX, f.maxX)
    b.maxY = Math.max(b.maxY, f.maxY)
  }
  return Number.isFinite(b.minX) ? b : null
}

/**
 * Fit the canvas to the page the viewer shows: its artboards, else its reference images (a page can
 * hold only images), else the whole document. Fitting every page would shrink the chosen one.
 */
function fitPage(doc: ProjectDoc, pageId: string | null) {
  const box = artboardsBox(artboardsOfPage(doc, pageId))
  if (box) return fitCanvas(box)
  fitCanvas(docBounds(doc))
}

export function MobileApp() {
  const mode = useUi((s) => s.mode)
  const doc = useDoc((s) => s.doc)
  const [plansOpen, setPlansOpen] = useState(false)
  const view3dRef = useRef<View3DHandle | null>(null)
  const empty = isEmptyPlan(doc)
  const canvasShown = mode !== 'views' && !empty
  // The viewer shows one page: its artboards, and the page picker of the top bar switches it.
  const pageId = useActivePageId()
  const artboards = usePageArtboards()

  // Entering the viewer drops every edit state (tool, selection, hidden UI, drawers).
  useEffect(() => {
    useUi.getState().set({
      tool: 'select', selection: { kind: 'none' }, placingOpeningKind: null, calibratingImageId: null,
      pinnedTape: null, drawer: null, shortcutsOpen: false, uiHidden: false,
    })
  }, [])

  // Fit the plan when the canvas appears, when another plan opens and when the page changes.
  useEffect(() => {
    if (!canvasShown) return
    const id = requestAnimationFrame(() => fitPage(useDoc.getState().doc, useUi.getState().activePageId))
    return () => cancelAnimationFrame(id)
  }, [canvasShown, doc.id, pageId])

  // Browser page zoom and scroll bounce must not fight the canvas gestures.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault()
    document.addEventListener('gesturestart', stop, { passive: false })
    return () => document.removeEventListener('gesturestart', stop)
  }, [])

  const onPage = (id: string) => {
    setActivePage(id)
    // setActivePage makes the first artboard of the page active: show it framed.
    const next = useUi.getState().activeArtboardId
    if (next) onArtboard(next)
    else fitPage(useDoc.getState().doc, id)
  }

  const onArtboard = (id: string) => {
    useUi.getState().set({ activeArtboardId: id })
    const a = useDoc.getState().doc.artboards.find((x) => x.id === id)
    if (!a || useUi.getState().mode === 'views') return
    const b = artboardBounds(a)
    fitCanvas({ minX: b.minX, minY: b.minY - HEADER_CM, maxX: b.maxX, maxY: b.maxY })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ground text-ink" data-testid="mobile-app">
      <MobileTopBar onOpenPlans={() => setPlansOpen(true)} onPage={onPage} onArtboard={onArtboard} />
      <main
        data-testid="canvas-container"
        data-mode={mode}
        data-viewer="true"
        className="relative min-h-0 min-w-0 flex-1"
      >
        {empty ? (
          <div data-testid="mobile-empty-state" className="absolute inset-0 overflow-y-auto bg-slab">
            <div className="border-b border-rule-hair px-3 py-4">
              <h2 className="text-base font-semibold tracking-tight text-ink">No plan to show</h2>
              <p className="mt-1 text-sm text-ink-3">This plan is empty. Open a saved plan below. Plans are drawn on a computer.</p>
            </div>
            <PlansList />
          </div>
        ) : mode === 'views' ? (
          <>
            <Suspense
              fallback={
                <div data-testid="views-3d-loading" className="absolute inset-0 flex items-center justify-center bg-ground text-xs text-ink-3">
                  Loading 3D view...
                </div>
              }
            >
              <View3D handleRef={view3dRef} />
            </Suspense>
            <MobileViewsBar handleRef={view3dRef} />
          </>
        ) : (
          <>
            <Viewport>
              <CanvasGrid />
              <ArtboardsLayer />
              <RefImagesLayer />
              {artboards.map((a) => (
                <ArtboardContent key={a.id} artboard={a}>
                  <RoomsLayer artboard={a} onEditWall={noop} />
                  <FurnitureLayer artboard={a} />
                  <OpeningsLayer artboard={a} />
                </ArtboardContent>
              ))}
            </Viewport>
            {/* An empty page has nothing to draw: say it, instead of a blank canvas. */}
            {artboards.length === 0 && (
              <div
                data-testid="mobile-page-empty"
                role="status"
                className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-ink-3"
              >
                This page has no artboard.
              </div>
            )}
            <button
              type="button"
              aria-label="Fit plan"
              data-testid="mobile-fit"
              onClick={() => fitPage(doc, pageId)}
              className="glass-hud absolute bottom-3 right-3 z-30 flex h-12 w-12 items-center justify-center border border-rule! text-ink active:bg-slab-press"
            >
              <Maximize2 size={20} strokeWidth={1.25} />
            </button>
          </>
        )}
      </main>
      <MobileTabBar />
      {plansOpen && <PlansSheet onClose={() => setPlansOpen(false)} />}
      <ToastHost />
    </div>
  )
}
