// Bottom-left zoom strip + live metric scale bar (plan 7.2 #3).
// Fit resets the view to the origin. Rendered as HTML over the canvas, in screen space.
// The zoom actions themselves live in ./zoom.
import { Maximize2, Minus, Plus } from 'lucide-react'
import { useMediaQuery } from './useDesktop'
import { useUi } from './uiStore'
import { fitAll, zoomIn, zoomOut, zoomReset } from './zoom'
import { fmtScale, MAX_ZOOM, MIN_ZOOM, scaleBarStep } from './viewMath'

export function ZoomControls() {
  const zoom = useUi((s) => s.view.zoom)
  const narrow = useMediaQuery('(max-width: 639px)')
  const stepCm = narrow ? scaleBarStep(zoom, 50, 30, 75) : scaleBarStep(zoom)
  const barPx = Math.max(8, stepCm * zoom)
  const pct = `${Math.round(zoom * 100)}%`

  // 36 px targets on a fine pointer, 44 px on a coarse one (phone, tablet).
  const btn =
    'flex h-9 min-w-9 items-center justify-center text-ink-2 hover:bg-paper hover:text-ink active:bg-slab-press pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:min-w-11 disabled:opacity-40 disabled:hover:bg-transparent'
  // Architectural scale bar: 4 alternating ink / paper segments in a 1 px ink frame.
  const seg = Math.max(2, barPx / 4)
  return (
    <div className="pointer-events-auto flex shrink-0 items-stretch gap-2 max-md:gap-1">
      <div className="glass-hud flex items-stretch divide-x divide-rule-hair text-ink">
        <button type="button" className={btn} aria-label="Zoom out" title="Zoom out (-)" disabled={zoom <= MIN_ZOOM} onClick={zoomOut}>
          <Minus size={16} strokeWidth={1.25} />
        </button>
        <button
          type="button"
          className="flex h-9 min-w-10 items-center justify-center px-1 text-center font-mono leading-none text-xs tabular-nums text-ink-2 hover:bg-paper hover:text-ink pointer-coarse:h-11 pointer-coarse:min-w-12 sm:min-w-12"
          aria-label="Reset zoom to 100%"
          title="Reset zoom to 100% (0)"
          onClick={zoomReset}
        >
          {pct}
        </button>
        <button type="button" className={btn} aria-label="Zoom in" title="Zoom in (+)" disabled={zoom >= MAX_ZOOM} onClick={zoomIn}>
          <Plus size={16} strokeWidth={1.25} />
        </button>
        <button type="button" className={`${btn} gap-1 px-2 font-mono text-xs max-sm:px-0`} aria-label="Fit all" title="Fit all (F or Shift+1)" onClick={fitAll}>
          <Maximize2 size={16} strokeWidth={1.25} /> <span className="hidden sm:inline">Fit</span>
        </button>
      </div>
      {/* The scale bar is a wide secondary read-out: it only shows on 2xl and up, so the zoom
          strip and the tool bar always share one crisp horizontal baseline on 1024 and 1440. */}
      <div
        className="glass-hud hidden 2xl:flex flex-col items-start justify-center gap-0.5 px-2 py-1 text-ink"
        role="img"
        title="Scale bar"
        aria-label={`Scale bar: ${fmtScale(stepCm)}`}
      >
        <div className="flex w-full justify-between font-mono text-xs leading-3 tabular-nums" style={{ minWidth: barPx }}>
          <span>0</span>
          <span>{fmtScale(stepCm)}</span>
        </div>
        <div className="flex h-1.5 border border-ink" style={{ width: barPx + 2 }}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={i % 2 === 0 ? 'bg-ink' : 'bg-paper'} style={{ width: seg }} />
          ))}
        </div>
      </div>
    </div>
  )
}
