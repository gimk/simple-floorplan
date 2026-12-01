// Artboard frames on the SVG canvas, drawn in world cm (documentation/agent-guide.md).
//
// Each artboard is a clean Figma-style frame: a subtle 1 px border over the dark canvas,
// highlighted when it is the active artboard or the selection. A crisp, screen-sized header
// sits above the frame's top-left corner: the name selects the artboard and drags it in Plan
// mode (one undo step per drag), and a compact button duplicates it. A double-click on the name
// renames the artboard in place, in Plan AND Design mode (Enter or blur saves, Escape cancels).
//
// In Plan mode with the select tool the border of each frame is a click target (a transparent
// hit stroke around the frame: a click inside the frame still passes through to the rooms and
// the empty background). Four hit zones on the edges and the four corners resize the frame
// (`a.widthCm` / `a.heightCm`). The selected artboard also shows crisp corner handles.
//
// A right/bottom drag moves the frame edge under the pointer. A left/top drag moves the artboard
// origin instead and shifts every room vertex, opening and furniture item the other way, so the
// drawn content stays where it is on screen while the frame grows or shrinks on that side.
//
// Draw the frame and the header OUTSIDE `ArtboardContent`; render the rooms, openings and
// furniture of the artboard INSIDE `ArtboardContent`, which applies the artboard offset.
import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { useViewport } from '../../canvas/Viewport'
import { useDoc } from '../../model/store'
import { usePageArtboards } from '../pages/activePage'
import type { Artboard } from '../../model/types'
import { getModifiers, isFreeSnap, subscribeModifiers, syncModifiersFromEvent } from '../../shell/modifiers'
import { useUi } from '../../shell/uiStore'
import { constrainAxis, roundToPrecision } from '../rooms/ops'
import {
  MIN_ARTBOARD_HEIGHT_CM,
  MIN_ARTBOARD_WIDTH_CM,
  artboardFrame,
  type ArtboardFrame,
} from './frame'
import { selectArtboard } from './selection'
import { angleToPoint, compassGeometry, floorLabel, northDegOf, snapDeg } from './compass'
import {
  CANVAS_HANDLE_FILL, CANVAS_LABEL, CANVAS_PAPER, CANVAS_SELECT, CANVAS_SELECT_STRONG, CANVAS_STROKE,
} from '../../shell/canvasTokens'

const FONT_MONO = "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace"

/**
 * Wraps the children of one artboard in `<g transform="translate(xCm, yCm)">`, so they can be
 * drawn in artboard-local cm (rooms, openings and furniture all use local coordinates).
 */
export function ArtboardContent({ artboard, children }: { artboard: Artboard; children?: ReactNode }) {
  return (
    <g data-artboard-id={artboard.id} transform={`translate(${artboard.xCm} ${artboard.yCm})`}>
      {children}
    </g>
  )
}

/** Two overlapping squares, screen-constant size: the "duplicate this artboard" glyph. */
function DuplicateGlyph({ size }: { size: number }) {
  const u = size / 18
  return (
    <>
      <rect
        x={4 * u} y={2.5 * u} width={9 * u} height={11 * u}
        fill="none" strokeWidth={u} stroke={CANVAS_STROKE}
      />
      <rect
        x={6.5 * u} y={5.5 * u} width={9 * u} height={11 * u}
        strokeWidth={u} fill={CANVAS_PAPER} stroke={CANVAS_STROKE}
      />
    </>
  )
}

/**
 * Replay `fn` whenever a keyboard modifier changes, so a drag in progress follows Shift / Cmd
 * without waiting for the next pointer move. `fn` may change on every render.
 */
function useModifierReplay(fn: () => void) {
  const latest = useRef(fn)
  useEffect(() => {
    latest.current = fn
  })
  useEffect(() => subscribeModifiers(() => latest.current()), [])
}

type DragState = {
  pointerId: number
  /** World point where the drag started. */
  wx: number
  wy: number
  /** Artboard origin when the drag started. */
  ax: number
  ay: number
  /** Latest pointer position in screen px (replayed when a modifier changes mid-drag). */
  clientX: number
  clientY: number
  /** Drawing precision of the artboard, captured at the drag start. */
  precisionCm: number
  moved: boolean
}

/** Screen-sized header of one artboard: name (select + drag, double-click renames) and a duplicate button. */
const ArtboardHeader = memo(function ArtboardHeader({ artboard, frame, highlighted }: { artboard: Artboard; frame: ArtboardFrame; highlighted: boolean }) {
  const { px, toWorld } = useViewport()
  const mode = useUi((s) => s.mode)
  const drag = useRef<DragState | null>(null)
  const [editing, setEditing] = useState(false)
  /** True once Enter, Escape or blur ended the current edit: the blur of the unmounting field is ignored. */
  const editDone = useRef(false)
  const startEdit = () => {
    editDone.current = false
    setEditing(true)
  }

  const fontSize = px(12)
  const rowH = px(22)
  const top = frame.y - px(28)
  const label = artboard.name.trim() === '' ? 'Untitled artboard' : artboard.name
  // Hit area of the name: an estimate of the text width, in screen pixels.
  const nameW = px(Math.min(260, Math.max(48, label.length * 8 + 12)))
  const btn = px(20)
  const btnX = frame.x + nameW + px(6)
  const btnY = top + (rowH - btn) / 2

  const moveTo = (xCm: number, yCm: number) => {
    useDoc.getState().updateSilent((doc) => {
      const a = doc.artboards.find((x) => x.id === artboard.id)
      if (a) { a.xCm = xCm; a.yCm = yCm }
    })
  }

  /**
   * Move the artboard to the position under the last pointer event. Shift locks the drag to its
   * dominant axis (`constrainAxis`), Cmd skips the rounding to `a.precisionCm`.
   */
  const apply = () => {
    const d = drag.current
    if (!d) return
    const w = toWorld(d.clientX, d.clientY)
    let dx = w.x - d.wx
    let dy = w.y - d.wy
    const mods = getModifiers()
    if (mods.shift) {
      const c = constrainAxis(dx, dy)
      dx = c.x
      dy = c.y
    }
    if (!d.moved && Math.hypot(dx, dy) < px(2)) return
    d.moved = true
    const snap = (v: number) => (mods.cmd ? v : roundToPrecision(v, d.precisionCm))
    moveTo(snap(d.ax + dx), snap(d.ay + dy))
  }
  useModifierReplay(apply)

  const onPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    selectArtboard(artboard.id)
    if (mode !== 'plan') return
    syncModifiersFromEvent(e)
    const w = toWorld(e.clientX, e.clientY)
    drag.current = {
      pointerId: e.pointerId,
      wx: w.x,
      wy: w.y,
      ax: artboard.xCm,
      ay: artboard.yCm,
      clientX: e.clientX,
      clientY: e.clientY,
      precisionCm: artboard.precisionCm,
      moved: false,
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    useDoc.getState().beginDrag()
  }

  const onPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    syncModifiersFromEvent(e)
    d.clientX = e.clientX
    d.clientY = e.clientY
    apply()
    if (d.moved) e.stopPropagation()
  }

  const onPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    // One undo step for the whole drag (nothing is pushed when the artboard did not move).
    useDoc.getState().endDrag()
  }

  /** Save the typed name (one undo step). An empty or unchanged name changes nothing. */
  const commitName = (value: string) => {
    if (editDone.current) return
    editDone.current = true
    setEditing(false)
    const name = value.trim()
    if (name === '' || name === artboard.name) return
    useDoc.getState().update((doc) => {
      const a = doc.artboards.find((x) => x.id === artboard.id)
      if (a) a.name = name
    })
  }

  const duplicate = () => {
    const id = useDoc.getState().duplicateArtboard(artboard.id)
    if (id) selectArtboard(id)
  }

  return (
    <g data-testid={`artboard-header-${artboard.id}`}>
      <g
        role="button"
        tabIndex={0}
        aria-label={`Artboard ${label}`}
        style={{ cursor: mode === 'plan' ? 'grab' : 'pointer' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          e.stopPropagation()
          selectArtboard(artboard.id)
          startEdit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'F2') {
            e.preventDefault()
            startEdit()
            return
          }
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          selectArtboard(artboard.id)
        }}
      >
        <rect x={frame.x} y={top} width={nameW} height={rowH} className="fill-transparent" />
        <text
          x={frame.x + px(4)}
          y={top + rowH / 2}
          dominantBaseline="central"
          fontSize={fontSize}
          fontWeight={highlighted ? 600 : 500}
          fill={highlighted ? CANVAS_SELECT : CANVAS_LABEL}
          fontFamily={FONT_MONO}
          letterSpacing={px(0.6)}
          style={{ textTransform: 'uppercase' }}
        >
          {label}
        </text>
      </g>
      {editing && (
        // In-place name field, sized in world units so it scales with the screen-constant header.
        <foreignObject x={frame.x} y={top} width={px(260)} height={rowH}>
          <input
            aria-label="Artboard name"
            data-testid={`artboard-name-input-${artboard.id}`}
            defaultValue={artboard.name}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') commitName(e.currentTarget.value)
              else if (e.key === 'Escape') {
                editDone.current = true
                setEditing(false)
              }
            }}
            onBlur={(e) => commitName(e.currentTarget.value)}
            className="w-full rounded-none border border-solid outline-none"
            style={{
              fontSize, height: rowH, padding: `0 ${px(4)}px`, borderWidth: px(1), fontWeight: 600, boxSizing: 'border-box',
              background: CANVAS_PAPER, color: CANVAS_LABEL, borderColor: CANVAS_SELECT, borderRadius: 0,
              fontFamily: FONT_MONO, textTransform: 'uppercase',
            }}
          />
        </foreignObject>
      )}
      <g
        role="button"
        tabIndex={0}
        aria-label={`Duplicate artboard ${label}`}
        style={{ cursor: 'pointer' }}
        onClick={duplicate}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          duplicate()
        }}
      >
        <rect
          x={btnX} y={btnY} width={btn} height={btn}
          strokeWidth={px(1)} fill={CANVAS_PAPER} stroke={CANVAS_STROKE}
        />
        <g transform={`translate(${btnX} ${btnY})`}>
          <DuplicateGlyph size={btn} />
        </g>
      </g>
    </g>
  )
})

/** Which frame edges a resize drag moves: -1 = the left / top edge, 0 = fixed, 1 = the right / bottom edge. */
type HandleSide = -1 | 0 | 1

type ResizeState = {
  pointerId: number
  /** Edge the drag moves on each axis. */
  sx: HandleSide
  sy: HandleSide
  /** World point where the drag started. */
  wx: number
  wy: number
  /** Artboard origin (cm) when the drag started. */
  x0: number
  y0: number
  /** Frame width and height (cm) when the drag started. */
  w0: number
  h0: number
  /** Origin shift already written to the content, so each move only shifts it by the difference. */
  shiftedX: number
  shiftedY: number
  /** Latest pointer position in screen px (replayed when a modifier changes mid-drag). */
  clientX: number
  clientY: number
  /** Drawing precision of the artboard, captured at the drag start. */
  precisionCm: number
  moved: boolean
}

/** One resize grip of a frame: which edges it moves, its cursor and where it sits on the frame. */
type Grip = {
  key: string
  testId: string
  sx: HandleSide
  sy: HandleSide
  cursor: string
  /** Frame corner the grip is centered on (0 = left / top edge, 1 = right / bottom edge). */
  fx: 0 | 1
  fy: 0 | 1
}

/** Orange accent of the resize handles, the same one the room and image handles use. */
const ORANGE = CANVAS_SELECT_STRONG
/** Fill of a resize handle: white, with a 1px vermilion stroke. */
const HANDLE_FILL = CANVAS_HANDLE_FILL

/**
 * Move the local content of an artboard by `(dx, dy)` cm: every room vertex, every opening and
 * every furniture item. Used when a left / top resize drag moves the artboard origin, so the
 * content keeps its world position while the frame edge moves.
 */
function shiftContent(a: Artboard, dx: number, dy: number): void {
  if (dx === 0 && dy === 0) return
  for (const r of a.rooms) for (const v of r.vertices) { v.x += dx; v.y += dy }
  for (const o of a.openings) { o.xCm += dx; o.yCm += dy }
  for (const f of a.furniture) { f.xCm += dx; f.yCm += dy }
}

const GRIPS: Grip[] = [
  { key: 'tl', testId: 'tl', sx: -1, sy: -1, cursor: 'nwse-resize', fx: 0, fy: 0 },
  { key: 'tr', testId: 'tr', sx: 1, sy: -1, cursor: 'nesw-resize', fx: 1, fy: 0 },
  { key: 'br', testId: 'corner', sx: 1, sy: 1, cursor: 'nwse-resize', fx: 1, fy: 1 },
  { key: 'bl', testId: 'bl', sx: -1, sy: 1, cursor: 'nesw-resize', fx: 0, fy: 1 },
]

/**
 * Resize hit zones and corner handles of one artboard frame, Plan mode with the select tool only.
 * A right / bottom drag raises `a.widthCm` / `a.heightCm`; a left / top drag moves `a.xCm` /
 * `a.yCm` and mirrors the move on the local content, so the rooms stay where they are on screen.
 * Each drag is one undo step, clamped to the minimum frame size and rounded to `a.precisionCm`
 * unless Cmd is held. The frame never gets smaller than its content, so a shrink stops there.
 */
const ArtboardResizeHandles = memo(function ArtboardResizeHandles({ artboard, frame, selected }: { artboard: Artboard; frame: ArtboardFrame; selected: boolean }) {
  const { px, toWorld } = useViewport()
  const drag = useRef<ResizeState | null>(null)

  /** Write the frame under the last pointer event. Cmd skips the precision rounding. */
  const apply = () => {
    const d = drag.current
    if (!d) return
    const w = toWorld(d.clientX, d.clientY)
    const dxp = w.x - d.wx
    const dyp = w.y - d.wy
    if (!d.moved && Math.hypot(dxp, dyp) < px(2)) return
    d.moved = true
    const { cmd } = getModifiers()
    const round = (v: number) => (cmd ? v : roundToPrecision(v, d.precisionCm))
    // Origin shift of a left / top drag, measured from the drag start.
    const x = d.sx === -1 ? round(d.x0 + dxp) : d.x0
    const y = d.sy === -1 ? round(d.y0 + dyp) : d.y0
    const ox = x - d.x0
    const oy = y - d.y0
    const width = d.sx === 0
      ? null
      : Math.max(MIN_ARTBOARD_WIDTH_CM, round(d.sx === 1 ? d.w0 + dxp : d.w0 - ox))
    const height = d.sy === 0
      ? null
      : Math.max(MIN_ARTBOARD_HEIGHT_CM, round(d.sy === 1 ? d.h0 + dyp : d.h0 - oy))
    useDoc.getState().updateSilent((doc) => {
      const a = doc.artboards.find((it) => it.id === artboard.id)
      if (!a) return
      // The content already moved with the previous write: shift it by the difference only.
      shiftContent(a, -(ox - d.shiftedX), -(oy - d.shiftedY))
      d.shiftedX = ox
      d.shiftedY = oy
      if (d.sx === -1) a.xCm = x
      if (d.sy === -1) a.yCm = y
      if (width !== null) a.widthCm = width
      if (height !== null) a.heightCm = height
    })
  }
  useModifierReplay(apply)

  const start = (sx: HandleSide, sy: HandleSide) => (e: React.PointerEvent<SVGRectElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    selectArtboard(artboard.id)
    syncModifiersFromEvent(e)
    const w = toWorld(e.clientX, e.clientY)
    drag.current = {
      pointerId: e.pointerId,
      sx,
      sy,
      wx: w.x,
      wy: w.y,
      x0: artboard.xCm,
      y0: artboard.yCm,
      w0: frame.width,
      h0: frame.height,
      shiftedX: 0,
      shiftedY: 0,
      clientX: e.clientX,
      clientY: e.clientY,
      precisionCm: artboard.precisionCm,
      moved: false,
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    useDoc.getState().beginDrag()
  }

  const move = (e: React.PointerEvent<SVGRectElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    syncModifiersFromEvent(e)
    d.clientX = e.clientX
    d.clientY = e.clientY
    apply()
    if (d.moved) e.stopPropagation()
  }

  const end = (e: React.PointerEvent<SVGRectElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    // One undo step for the whole drag (nothing is pushed when the frame did not change).
    useDoc.getState().endDrag()
  }

  /** Pointer handlers of one grip, shared by the hit zones and the visible corner handles. */
  const gripProps = (sx: HandleSide, sy: HandleSide) => ({
    onPointerDown: start(sx, sy),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
  })

  const t = px(7) // hit thickness along the frame edge
  const c = px(14) // size of a corner hit zone
  const corner = Math.min(c, frame.width, frame.height)
  const edges: { sx: HandleSide; sy: HandleSide; cursor: string; x: number; y: number; width: number; height: number; test: string }[] = [
    {
      sx: 1, sy: 0, cursor: 'ew-resize', test: 'right',
      x: frame.x + frame.width - t,
      y: frame.y + corner,
      width: t,
      height: Math.max(0, frame.height - 2 * corner),
    },
    {
      sx: -1, sy: 0, cursor: 'ew-resize', test: 'left',
      x: frame.x,
      y: frame.y + corner,
      width: t,
      height: Math.max(0, frame.height - 2 * corner),
    },
    {
      sx: 0, sy: 1, cursor: 'ns-resize', test: 'bottom',
      x: frame.x + corner,
      y: frame.y + frame.height - t,
      width: Math.max(0, frame.width - 2 * corner),
      height: t,
    },
    {
      sx: 0, sy: -1, cursor: 'ns-resize', test: 'top',
      x: frame.x + corner,
      y: frame.y,
      width: Math.max(0, frame.width - 2 * corner),
      height: t,
    },
  ]
  const gripSize = px(7)

  return (
    <g data-testid={`artboard-resize-${artboard.id}`}>
      {edges.map((e) => (
        <rect
          key={e.test}
          data-testid={`artboard-resize-${e.test}-${artboard.id}`}
          x={e.x}
          y={e.y}
          width={e.width}
          height={e.height}
          style={{ cursor: e.cursor }}
          className="fill-transparent hover:fill-[rgba(217,58,18,0.16)]"
          {...gripProps(e.sx, e.sy)}
        />
      ))}
      {GRIPS.map((g) => {
        const x = g.fx === 0 ? frame.x : frame.x + frame.width
        const y = g.fy === 0 ? frame.y : frame.y + frame.height
        return (
          <rect
            key={`hit-${g.key}`}
            data-testid={`artboard-resize-${g.testId}-${artboard.id}`}
            x={x - corner / 2}
            y={y - corner / 2}
            width={corner}
            height={corner}
            style={{ cursor: g.cursor }}
            className="fill-transparent"
            {...gripProps(g.sx, g.sy)}
          />
        )
      })}
      {selected && GRIPS.map((g) => {
        const x = g.fx === 0 ? frame.x : frame.x + frame.width
        const y = g.fy === 0 ? frame.y : frame.y + frame.height
        return (
          <rect
            key={`handle-${g.key}`}
            data-testid={`artboard-handle-${g.key}-${artboard.id}`}
            x={x - gripSize / 2}
            y={y - gripSize / 2}
            width={gripSize}
            height={gripSize}
            fill={HANDLE_FILL}
            stroke={ORANGE}
            strokeWidth={px(1)}
            style={{ cursor: g.cursor }}
            {...gripProps(g.sx, g.sy)}
          />
        )
      })}
    </g>
  )
})

/** Compass drag step, in degrees. The no-snap key (Cmd/Ctrl) turns the step off. */
const COMPASS_STEP_DEG = 5

/**
 * Compass in the top-right corner inside the frame, screen-constant size: the needle points to
 * north (the project `northDeg`, the same on every frame), with the artboard floor level under it when it is set. In Plan mode (not on the
 * phone viewer) a drag turns the needle to the pointer, in 5 degree steps: one undo step per drag.
 * It draws under the rooms, so at a far zoom a room near the corner covers it.
 */
const ArtboardCompass = memo(function ArtboardCompass({ artboard, frame }: { artboard: Artboard; frame: ArtboardFrame }) {
  const { px, toWorld } = useViewport()
  const mode = useUi((s) => s.mode)
  const viewerMode = useUi((s) => s.viewerMode)
  const dragId = useRef<number | null>(null)
  const editable = mode === 'plan' && !viewerMode
  const r = px(14)
  const cx = frame.maxX - px(30)
  const cy = frame.y + px(32)
  const northDeg = useDoc((s) => northDegOf(s.doc))
  const g = compassGeometry(cx, cy, r, northDeg)

  const turnTo = (clientX: number, clientY: number) => {
    const w = toWorld(clientX, clientY)
    const raw = angleToPoint(cx, cy, w.x, w.y)
    const deg = isFreeSnap(getModifiers()) ? raw : snapDeg(raw, COMPASS_STEP_DEG)
    useDoc.getState().updateSilent((doc) => {
      if (northDegOf(doc) !== deg) doc.northDeg = deg
    })
  }

  const onPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    selectArtboard(artboard.id)
    if (!editable) return
    syncModifiersFromEvent(e)
    dragId.current = e.pointerId
    e.currentTarget.setPointerCapture?.(e.pointerId)
    useDoc.getState().beginDrag()
  }
  const onPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (dragId.current !== e.pointerId) return
    e.stopPropagation()
    syncModifiersFromEvent(e)
    turnTo(e.clientX, e.clientY)
  }
  const onPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (dragId.current !== e.pointerId) return
    dragId.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    useDoc.getState().endDrag()
  }

  return (
    <g
      data-testid={`artboard-compass-${artboard.id}`}
      role="img"
      aria-label={`North at ${northDeg} degrees${artboard.floor === undefined ? '' : `, ${floorLabel(artboard.floor)}`}`}
      style={{ cursor: editable ? 'grab' : 'pointer' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <title>{editable ? 'Drag to set north' : `North at ${northDeg}°`}</title>
      <circle cx={cx} cy={cy} r={r + px(10)} fill="transparent" />
      <circle cx={cx} cy={cy} r={r} fill={CANVAS_PAPER} stroke={CANVAS_STROKE} strokeWidth={px(1)} />
      <polygon points={g.south} fill={CANVAS_PAPER} stroke={CANVAS_STROKE} strokeWidth={px(1)} strokeLinejoin="miter" />
      <polygon points={g.north} fill={CANVAS_STROKE} stroke={CANVAS_STROKE} strokeWidth={px(1)} strokeLinejoin="miter" />
      <text
        x={g.label.x}
        y={g.label.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={FONT_MONO}
        fontSize={px(10)}
        fontWeight={600}
        fill={CANVAS_LABEL}
        pointerEvents="none"
      >
        N
      </text>
      {artboard.floor !== undefined && (
        <text
          x={cx}
          y={cy + r + px(28)}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily={FONT_MONO}
          fontSize={px(10)}
          fill={CANVAS_LABEL}
          pointerEvents="none"
        >
          {floorLabel(artboard.floor)}
        </text>
      )}
    </g>
  )
})

/**
 * Every artboard of the ACTIVE PAGE as a frame, with its header, duplicate button, a border click
 * target and (Plan mode, select tool) its resize hit zones and corner handles. Artboards of the
 * other pages are not drawn, so they cannot be hit or edited from the canvas.
 * Render it inside the world `<g>` of the Viewport, under the rooms of the artboards.
 */
function ArtboardsLayerImpl() {
  const artboards = usePageArtboards()
  const activeArtboardId = useUi((s) => s.activeArtboardId)
  const selection = useUi((s) => s.selection)
  const mode = useUi((s) => s.mode)
  const tool = useUi((s) => s.tool)
  const { px } = useViewport()
  const resizable = mode === 'plan' && tool === 'select'

  return (
    <g data-testid="artboards-layer">
      {artboards.map((a) => {
        const frame = artboardFrame(a)
        const isSelection = selection.kind === 'artboard' && selection.artboardId === a.id
        const highlighted = activeArtboardId === a.id || isSelection
        return (
          <g key={a.id} data-artboard-frame={a.id}>
            <rect
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              fill={CANVAS_PAPER}
              stroke={highlighted ? CANVAS_SELECT_STRONG : CANVAS_STROKE}
              strokeWidth={px(1)}
              pointerEvents="none"
            />
            {/* Border click target: only the 10 px stroke band takes the pointer, so a click
                inside the frame still reaches the rooms and the empty background. */}
            {resizable && (
              <rect
                data-testid={`artboard-border-${a.id}`}
                x={frame.x}
                y={frame.y}
                width={frame.width}
                height={frame.height}
                fill="none"
                stroke="transparent"
                strokeWidth={px(10)}
                pointerEvents="stroke"
                style={{ cursor: 'pointer' }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  e.stopPropagation()
                  selectArtboard(a.id)
                }}
              />
            )}
            <ArtboardHeader artboard={a} frame={frame} highlighted={highlighted} />
            <ArtboardCompass artboard={a} frame={frame} />
            {resizable && <ArtboardResizeHandles artboard={a} frame={frame} selected={isSelection} />}
          </g>
        )
      })}
    </g>
  )
}

export const ArtboardsLayer = memo(ArtboardsLayerImpl)
