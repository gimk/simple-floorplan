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
import { ToastHost } from '../../features/toast/ToastHost'
import type { View3DHandle } from '../../features/view3d/cameraPresets'
import { MobileViewsBar } from '../../features/view3d/MobileViewsBar'
import { artboardBounds, docBounds, useDoc } from '../../model/store'
import { CanvasGrid } from '../CanvasGrid'
import { useUi } from '../uiStore'
import { fitView } from '../viewMath'
import { MobileTabBar } from './MobileTabBar'
import { MobileTopBar } from './MobileTopBar'
import { PlansList } from './PlansList'
import { PlansSheet } from './PlansSheet'
import { isEmptyPlan } from './plans'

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
const fitAll = () => fitCanvas(docBounds(useDoc.getState().doc))
/** Height of the artboard name row above a frame, in cm (same value as model/store docBounds). */
const HEADER_CM = 40

export function MobileApp() {
  const mode = useUi((s) => s.mode)
  const doc = useDoc((s) => s.doc)
  const [plansOpen, setPlansOpen] = useState(false)
  const view3dRef = useRef<View3DHandle | null>(null)
  const empty = isEmptyPlan(doc)
  const canvasShown = mode !== 'views' && !empty

  // Entering the viewer drops every edit state (tool, selection, hidden UI, drawers).
  useEffect(() => {
    useUi.getState().set({
      tool: 'select', selection: { kind: 'none' }, placingOpeningKind: null, calibratingImageId: null,
      pinnedTape: null, drawer: null, shortcutsOpen: false, uiHidden: false,
    })
  }, [])

  // Fit the plan when the canvas appears and when another plan opens.
  useEffect(() => {
    if (!canvasShown) return
    const id = requestAnimationFrame(() => fitAll())
    return () => cancelAnimationFrame(id)
  }, [canvasShown, doc.id])

  // Browser page zoom and scroll bounce must not fight the canvas gestures.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault()
    document.addEventListener('gesturestart', stop, { passive: false })
    return () => document.removeEventListener('gesturestart', stop)
  }, [])

  const onArtboard = (id: string) => {
    useUi.getState().set({ activeArtboardId: id })
    const a = useDoc.getState().doc.artboards.find((x) => x.id === id)
    if (!a || useUi.getState().mode === 'views') return
    const b = artboardBounds(a)
    fitCanvas({ minX: b.minX, minY: b.minY - HEADER_CM, maxX: b.maxX, maxY: b.maxY })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ground text-ink" data-testid="mobile-app">
      <MobileTopBar onOpenPlans={() => setPlansOpen(true)} onArtboard={onArtboard} />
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
              {doc.artboards.map((a) => (
                <ArtboardContent key={a.id} artboard={a}>
                  <RoomsLayer artboard={a} onEditWall={noop} />
                  <FurnitureLayer artboard={a} />
                  <OpeningsLayer artboard={a} />
                </ArtboardContent>
              ))}
            </Viewport>
            <button
              type="button"
              aria-label="Fit plan"
              data-testid="mobile-fit"
              onClick={fitAll}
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
