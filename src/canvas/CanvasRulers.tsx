// Live centimetre rulers along the top and the left edge of the canvas (Beton Brut Zine).
//
// Two <canvas> strips in a pointer-events-none overlay above the SVG viewport. They are painted
// imperatively: the component subscribes to `useViewport().subscribeLive` and to a ResizeObserver,
// then redraws the ticks in the same frame as the pan/zoom gesture. No React state, no re-render:
// the ruler follows the canvas at 60 fps.
//
// Origin: like Figma, the `0` of both rulers is the top-left corner of one artboard, not the world
// origin. The target is the artboard of the current selection, else the active artboard, else the
// first artboard of the active page; with no artboard at all the rulers fall back to the world
// origin. The span of that artboard gets a subtle accent tint, and its `0` tick is accent coloured,
// so the reader immediately sees which artboard the rulers measure from.
//
// Selection: with something selected, the rulers switch to the Figma reading. The X span of the
// selection lights up on the top strip and its Y span on the left strip (accent band, crisp accent
// edge lines), plus a solid accent badge pill with the exact length in cm when the band is wide
// enough to hold it. `selectionRulerSpan` computes that span in world cm; it is pure, so the tests
// check it without a DOM.
//
// Scale: the major step is the smallest step of MAJOR_STEPS whose on-screen width is at least
// MIN_MAJOR_PX, with MINOR_DIVISIONS minor ticks per major step. Colours come from the CSS custom
// properties of the light theme (no duplicated hex values here), and every line is snapped to a
// half pixel and scaled by `devicePixelRatio`, so it stays a 1 px hairline on a Retina screen.
import { useEffect, useMemo, useRef } from 'react'
import type { Artboard, ProjectDoc, Selection } from '../model/types'
import { artboardFrame } from '../features/artboards/frame'
import { selectionWorldBounds } from '../features/furniture/selectionBounds'
import type { ItemBounds } from '../features/furniture/geometry'
import { usePageArtboards } from '../features/pages/activePage'
import { useDoc } from '../model/store'
import { useUi } from '../shell/uiStore'
import type { View } from '../shell/viewMath'
import { useViewport } from './Viewport'

/** Width and height of both strips, in CSS px. Keep in sync with the classes below (h-5 / w-5). */
const RULER_PX = 20
/** A major tick must be at least this wide on screen, so the labels never collide. */
const MIN_MAJOR_PX = 64
/** Nice metric major steps, in cm. */
const MAJOR_STEPS = [5, 10, 20, 50, 100, 200, 500, 1000]
/** Minor ticks between two major ticks. */
const MINOR_DIVISIONS = 5
/** Tick lengths in CSS px, measured from the inner edge of the strip. */
const MAJOR_TICK_PX = 8
const MINOR_TICK_PX = 4
/** A selection band must be this long on screen before the length badge is drawn inside it. */
const MIN_BADGE_PX = 34
/** Band length from which the badge spells the unit out: "400 cm" instead of "400". */
const BADGE_UNIT_PX = 58
/** Badge pill geometry, in CSS px. */
const BADGE_H_PX = 12
const BADGE_PAD_PX = 4
const BADGE_MIN_W_PX = 18
/** Opacity of the accent wash under a selection band. The edge lines stay fully opaque. */
const SELECTION_TINT_ALPHA = 0.18
/** Font of the tick labels: same mono stack as the canvas labels. */
const FONT = '9px "IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace'
/** Fallback colours, used when a CSS custom property is missing (they match src/index.css). */
const FALLBACK = {
  slab: '#CFCFC8',
  ink: '#0D0D0D',
  ink3: '#52534F',
  accent: '#FF3B00',
  accentTint: 'rgba(255, 59, 0, 0.12)',
}

/** Rectangle, in world cm, that both rulers count from: `0` sits on its top-left corner. */
export type RulerOrigin = {
  x: number
  y: number
  width: number
  height: number
}

/** No artboard on the page: the rulers count from the world origin, and draw no span band. */
const WORLD_ORIGIN: RulerOrigin = { x: 0, y: 0, width: 0, height: 0 }

/** Smallest nice major step (cm) whose on-screen width reaches MIN_MAJOR_PX. */
function rulerStep(zoom: number): number {
  for (const step of MAJOR_STEPS) if (step * zoom >= MIN_MAJOR_PX) return step
  return MAJOR_STEPS[MAJOR_STEPS.length - 1]
}

/** Read the theme colours from the document root, with safe fallbacks. */
function readColors() {
  if (typeof document === 'undefined') return FALLBACK
  const style = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    slab: read('--color-slab', FALLBACK.slab),
    ink: read('--color-ink', FALLBACK.ink),
    ink3: read('--color-ink-3', FALLBACK.ink3),
    accent: read('--color-accent', FALLBACK.accent),
    accentTint: read('--color-accent-tint', FALLBACK.accentTint),
  }
}

/** "0", "100", "-250": the label of one major tick, in cm from the artboard origin. */
const label = (cm: number): string => String(Math.round(cm) || 0)

type Colors = ReturnType<typeof readColors>

/**
 * Frame the rulers measure from: the artboard of the selection (any kind but `none` and
 * `refImage`), else the active artboard, else the first artboard of the page. A selection that
 * points at an artboard of another page is ignored, so the active artboard takes over.
 */
export function resolveRulerOrigin(
  artboards: Artboard[],
  selection: Selection,
  activeArtboardId: string | null,
): RulerOrigin {
  const selected =
    selection.kind !== 'none' && selection.kind !== 'refImage'
      ? artboards.find((a) => a.id === selection.artboardId)
      : undefined
  const board = selected ?? artboards.find((a) => a.id === activeArtboardId) ?? artboards[0]
  if (!board) return WORLD_ORIGIN
  const f = artboardFrame(board)
  return { x: f.x, y: f.y, width: f.width, height: f.height }
}

/**
 * Visible range of one strip, in artboard-local cm (`0` = the artboard origin). `startCm` is the
 * world x (top ruler) or y (left ruler) of the screen origin, `px` the strip length in screen px.
 */
export function rulerLocalRange(startCm: number, px: number, zoom: number, originCm: number) {
  return {
    from: startCm + RULER_PX / zoom - originCm,
    to: startCm + (px + RULER_PX) / zoom - originCm,
  }
}

/** Screen position, before the half-pixel snap, of the tick at `rel` artboard-local cm. */
export function rulerTickAt(rel: number, startCm: number, zoom: number, originCm: number): number {
  return crisp((originCm + rel - startCm) * zoom - RULER_PX)
}

/** Screen extent of the artboard span `[0, extent]`, before it is clipped to the strip. */
function spanPx(startCm: number, zoom: number, originCm: number, extent: number) {
  const a = (originCm - startCm) * zoom - RULER_PX
  const b = (originCm + extent - startCm) * zoom - RULER_PX
  return { from: Math.min(a, b), to: Math.max(a, b) }
}

/**
 * World box (cm) of the span that the rulers highlight for one selection, or null when the
 * selection has no geometry to measure.
 *
 * A wall is one edge of a room: its box is the tight box of the two vertices of `edgeIndex`, so the
 * highlight covers that wall only, not the whole room. A reference image is measured by its placed
 * axis box. Every other kind reuses `selectionWorldBounds`, so the rulers, "zoom to fit" and the
 * selection overlays always agree.
 */
export function selectionRulerSpan(doc: ProjectDoc, selection: Selection): ItemBounds | null {
  if (selection.kind === 'none') return null
  if (selection.kind === 'wall') {
    const artboard = doc.artboards.find((a) => a.id === selection.artboardId)
    const room = artboard?.rooms.find((r) => r.id === selection.roomId)
    const v = room?.vertices ?? []
    if (!artboard || v.length < 2) return null
    const a = v[selection.edgeIndex]
    const b = v[(selection.edgeIndex + 1) % v.length]
    if (!a || !b) return null
    // Room vertices are artboard-local cm: shift them into world cm.
    return {
      minX: Math.min(a.x, b.x) + artboard.xCm,
      maxX: Math.max(a.x, b.x) + artboard.xCm,
      minY: Math.min(a.y, b.y) + artboard.yCm,
      maxY: Math.max(a.y, b.y) + artboard.yCm,
    }
  }
  if (selection.kind === 'refImage') {
    const img = doc.refImages.find((i) => i.id === selection.imageId)
    if (!img) return null
    const width = img.naturalWidth * img.cmPerPx
    const height = img.naturalHeight * img.cmPerPx
    return { minX: img.xCm, maxX: img.xCm + width, minY: img.yCm, maxY: img.yCm + height }
  }
  return selectionWorldBounds(doc, selection)
}

/**
 * Figma-style highlight band of the selection on one strip, in screen px, already clipped to the
 * strip length `px`. Null when the band is empty (selection off screen or flat on that axis).
 */
export function selectionBandPx(
  startCm: number,
  zoom: number,
  selection: ItemBounds | null,
  px: number,
  axis: 'x' | 'y',
): { from: number; to: number } | null {
  if (!selection) return null
  const lo = axis === 'x' ? selection.minX : selection.minY
  const hi = axis === 'x' ? selection.maxX : selection.maxY
  const a = (lo - startCm) * zoom - RULER_PX
  const b = (hi - startCm) * zoom - RULER_PX
  const from = Math.max(0, Math.min(a, b))
  const to = Math.min(px, Math.max(a, b))
  return to > from ? { from, to } : null
}

/** Size one canvas for the current CSS size and devicePixelRatio; return a ready 2D context. */
function prepare(canvas: HTMLCanvasElement, colors: Colors): { c: CanvasRenderingContext2D; w: number; h: number } | null {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  if (!w || !h) return null
  const dpr = window.devicePixelRatio || 1
  const bw = Math.max(1, Math.round(w * dpr))
  const bh = Math.max(1, Math.round(h * dpr))
  if (canvas.width !== bw) canvas.width = bw
  if (canvas.height !== bh) canvas.height = bh
  const c = canvas.getContext('2d')
  if (!c) return null
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  c.fillStyle = colors.slab
  c.fillRect(0, 0, w, h)
  return { c, w, h }
}

/** Half-pixel snap: a 1 px hairline lands on one physical row or column. */
function crisp(v: number) {
  return Math.round(v) + 0.5
}

/** True when `cm` sits on a major tick. Tolerant, because `first + k * minor` drifts a little. */
const isMajorTick = (cm: number, step: number) => Math.abs(cm - Math.round(cm / step) * step) < step * 1e-6

/** True when `cm` is the artboard origin, within the float drift of one minor step. */
const isZeroTick = (cm: number, minor: number) => Math.abs(cm) < minor * 1e-6

/**
 * Accent wash plus crisp 1 px edge lines over one band of a strip. `cross` is the strip thickness
 * (20 px), so the band covers the whole width of the ruler like Figma does.
 */
function drawBandHighlight(
  c: CanvasRenderingContext2D,
  colors: Colors,
  band: { from: number; to: number },
  cross: number,
  axis: 'x' | 'y',
) {
  // Snapped to whole pixels: the wash and its edges then read as solid hairlines on any screen.
  const a = Math.round(band.from)
  const b = Math.round(band.to)
  c.save()
  c.globalAlpha = SELECTION_TINT_ALPHA
  c.fillStyle = colors.accent
  if (axis === 'x') c.fillRect(a, 0, b - a, cross)
  else c.fillRect(0, a, cross, b - a)
  c.globalAlpha = 1
  if (axis === 'x') {
    c.fillRect(a, 0, 1, cross)
    c.fillRect(b - 1, 0, 1, cross)
  } else {
    c.fillRect(0, a, cross, 1)
    c.fillRect(0, b - 1, cross, 1)
  }
  c.restore()
}

/** Rounded pill path, with a square fallback for a context without `roundRect`. */
function pillPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const round = (c as CanvasRenderingContext2D & { roundRect?: (...a: number[]) => void }).roundRect
  c.beginPath()
  if (typeof round === 'function') round.call(c, x, y, w, h, h / 2)
  else c.rect(x, y, w, h)
}

/**
 * Solid accent badge pill with the length of the selection band, in ink mono. Drawn only when the
 * band on screen is at least MIN_BADGE_PX long, and with the unit spelled out from BADGE_UNIT_PX.
 * `axis` is the strip the badge sits on: 'x' reads horizontally on the top ruler, 'y' is rotated
 * -90 degrees on the left ruler, like its tick labels.
 */
function drawLengthBadge(
  c: CanvasRenderingContext2D,
  colors: Colors,
  band: { from: number; to: number },
  len: number,
  axis: 'x' | 'y',
) {
  const along = band.to - band.from
  if (along < MIN_BADGE_PX || len <= 0) return
  const text = along >= BADGE_UNIT_PX ? `${len} cm` : String(len)
  c.save()
  c.font = FONT
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const textW = c.measureText(text).width
  const pillW = Math.max(BADGE_MIN_W_PX, Math.min(textW + 2 * BADGE_PAD_PX, along - 2))
  const center = (band.from + band.to) / 2
  c.translate(axis === 'x' ? center : RULER_PX / 2, axis === 'x' ? RULER_PX / 2 : center)
  if (axis === 'y') c.rotate(-Math.PI / 2)
  c.fillStyle = colors.accent
  pillPath(c, -pillW / 2, -BADGE_H_PX / 2, pillW, BADGE_H_PX)
  c.fill()
  c.fillStyle = colors.ink
  c.fillText(text, 0, 0)
  c.restore()
}


/**
 * Top ruler: ticks hang from the bottom edge, labels sit above them. `sel` is the X span of the
 * selection in world cm: it replaces the subtle artboard tint with the accent band and its badge.
 */
function drawTop(canvas: HTMLCanvasElement, v: View, colors: Colors, o: RulerOrigin, sel: ItemBounds | null) {
  const g = prepare(canvas, colors)
  if (!g) return
  const { c, w, h } = g
  // The band under the ticks: the selection span when there is one, else the artboard span.
  const band = selectionBandPx(v.x, v.zoom, sel, w, 'x')
  if (band) {
    drawBandHighlight(c, colors, band, h, 'x')
  } else if (!sel && o.width > 0) {
    const span = spanPx(v.x, v.zoom, o.x, o.width)
    const from = Math.max(0, span.from)
    const to = Math.min(w, span.to)
    if (to > from) {
      c.fillStyle = colors.accentTint
      c.fillRect(from, 0, to - from, h)
    }
  }
  const step = rulerStep(v.zoom)
  const minor = step / MINOR_DIVISIONS
  const range = rulerLocalRange(v.x, w, v.zoom, o.x)
  const first = Math.floor(range.from / minor) * minor
  c.lineWidth = 1
  c.font = FONT
  c.textBaseline = 'bottom'
  c.textAlign = 'center'
  const count = Math.ceil((range.to - first) / minor) + 1
  for (let k = 0; k < count; k++) {
    const rel = first + k * minor
    const x = rulerTickAt(rel, v.x, v.zoom, o.x)
    if (x < -1 || x > w + 1) continue
    // The artboard origin is the reading reference: full accent, always crisp.
    const zero = isZeroTick(rel, minor)
    // Every MINOR_DIVISIONS-th tick is a major one: a longer line, plus a label.
    const isMajor = isMajorTick(rel, step)
    const len = isMajor ? MAJOR_TICK_PX : MINOR_TICK_PX
    c.strokeStyle = zero ? colors.accent : colors.ink3
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x, h - len)
    c.stroke()
    if (isMajor || zero) {
      c.fillStyle = zero ? colors.accent : colors.ink
      c.fillText(label(rel), x, h - MAJOR_TICK_PX - 1)
    }
  }
  // The length badge sits above the ticks and their labels, like the Figma measurement pill.
  if (sel && band) drawLengthBadge(c, colors, band, Math.round(sel.maxX - sel.minX), 'x')
}

/**
 * Left ruler: ticks hang from the right edge, labels rotated -90 degrees. `sel` is the Y span of
 * the selection in world cm.
 */
function drawLeft(canvas: HTMLCanvasElement, v: View, colors: Colors, o: RulerOrigin, sel: ItemBounds | null) {
  const g = prepare(canvas, colors)
  if (!g) return
  const { c, w, h } = g
  // The band under the ticks: the selection span when there is one, else the artboard span.
  const band = selectionBandPx(v.y, v.zoom, sel, h, 'y')
  if (band) {
    drawBandHighlight(c, colors, band, w, 'y')
  } else if (!sel && o.height > 0) {
    const span = spanPx(v.y, v.zoom, o.y, o.height)
    const from = Math.max(0, span.from)
    const to = Math.min(h, span.to)
    if (to > from) {
      c.fillStyle = colors.accentTint
      c.fillRect(0, from, w, to - from)
    }
  }
  const step = rulerStep(v.zoom)
  const minor = step / MINOR_DIVISIONS
  const range = rulerLocalRange(v.y, h, v.zoom, o.y)
  const first = Math.floor(range.from / minor) * minor
  c.lineWidth = 1
  c.font = FONT
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const count = Math.ceil((range.to - first) / minor) + 1
  for (let k = 0; k < count; k++) {
    const rel = first + k * minor
    const y = rulerTickAt(rel, v.y, v.zoom, o.y)
    if (y < -1 || y > h + 1) continue
    const zero = isZeroTick(rel, minor)
    const isMajor = isMajorTick(rel, step)
    const len = isMajor ? MAJOR_TICK_PX : MINOR_TICK_PX
    c.strokeStyle = zero ? colors.accent : colors.ink3
    c.beginPath()
    c.moveTo(w, y)
    c.lineTo(w - len, y)
    c.stroke()
    if (isMajor || zero) {
      c.save()
      // The ticks run from `w` (20) to `w - MAJOR_TICK_PX` (12): centre the rotated label in the
      // remaining left strip, at x = 6, so it never touches the tick tip.
      c.translate((RULER_PX - MAJOR_TICK_PX) / 2, y)
      c.rotate(-Math.PI / 2)
      c.fillStyle = zero ? colors.accent : colors.ink
      c.fillText(label(rel), 0, 0)
      c.restore()
    }
  }
  if (sel && band) drawLengthBadge(c, colors, band, Math.round(sel.maxY - sel.minY), 'y')
}

/** Draw both rulers for one live view, counting from one artboard origin. */
function draw(
  top: HTMLCanvasElement | null,
  left: HTMLCanvasElement | null,
  v: View,
  o: RulerOrigin,
  sel: ItemBounds | null,
) {
  const colors = readColors()
  if (top) drawTop(top, v, colors, o, sel)
  if (left) drawLeft(left, v, colors, o, sel)
}

/**
 * Top and left cm rulers of the canvas, counting from the selected (else active) artboard origin.
 * Render it inside the `ViewportCtx.Provider`, after the `<svg>`, in a `relative` positioned parent
 * (the canvas container).
 */
export function CanvasRulers() {
  const showGrid = useUi((s) => s.showGrid)
  const viewerMode = useUi((s) => s.viewerMode)
  const uiHidden = useUi((s) => s.uiHidden)
  const activeArtboardId = useUi((s) => s.activeArtboardId)
  const selection = useUi((s) => s.selection)
  // The document, for the world span of the selection (walls, reference images, furniture).
  const doc = useDoc((s) => s.doc)
  // Only the active page: a selection on another page never moves the origin of these rulers.
  const artboards = usePageArtboards()
  const { subscribeLive } = useViewport()
  const topRef = useRef<HTMLCanvasElement>(null)
  const leftRef = useRef<HTMLCanvasElement>(null)
  const last = useRef<View>(useUi.getState().view)
  const visible = showGrid && !viewerMode && !uiHidden

  // Recomputed when the selection, the active artboard or its geometry changes (drag, resize).
  const origin = useMemo(
    () => resolveRulerOrigin(artboards, selection, activeArtboardId),
    [artboards, selection, activeArtboardId],
  )
  /** Origin read by every live paint, so a pan frame uses the same one as the committed view. */
  const originRef = useRef<RulerOrigin>(origin)

  // The Figma measurement: the X and Y span of the selection in world cm. Nothing selected means
  // no span, and the rulers keep the subtle artboard tint only.
  const span = useMemo(
    () => (selection.kind === 'none' ? null : selectionRulerSpan(doc, selection)),
    [doc, selection],
  )
  /** Span read by every live paint, like the origin. */
  const spanRef = useRef<ItemBounds | null>(span)

  useEffect(() => {
    if (!visible) return
    const top = topRef.current
    const left = leftRef.current
    if (!top || !left) return
    // A new artboard origin: the next paint must use it, even before the next React commit lands.
    originRef.current = origin
    spanRef.current = span
    const paint = (v: View) => {
      last.current = v
      draw(top, left, v, originRef.current, spanRef.current)
    }
    // First paint from the committed view, then one paint per imperative pan/zoom frame.
    paint(useUi.getState().view)
    const unsubscribe = subscribeLive(paint)
    // A resized canvas is blank: repaint it with the last live view.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => paint(last.current))
    ro?.observe(top)
    ro?.observe(left)
    return () => {
      unsubscribe()
      ro?.disconnect()
    }
  }, [visible, subscribeLive, origin, span])

  if (!visible) return null

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* Corner cell: the unit of both rulers. */}
      <div className="absolute top-0 left-0 flex h-5 w-5 items-center justify-center border-r border-b border-ink bg-ink font-mono text-[9px] uppercase text-paper">
        cm
      </div>
      <canvas
        ref={topRef}
        data-testid="canvas-ruler-top"
        aria-hidden="true"
        className="absolute top-0 right-0 left-5 h-5 w-[calc(100%-1.25rem)] border-b border-ink bg-slab"
      />
      <canvas
        ref={leftRef}
        data-testid="canvas-ruler-left"
        aria-hidden="true"
        className="absolute bottom-0 left-0 top-5 h-[calc(100%-1.25rem)] w-5 border-r border-ink bg-slab"
      />
    </div>
  )
}
