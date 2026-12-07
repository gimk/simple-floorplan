// One-click artboard export: a pure SVG 1.1 renderer for one artboard (the source of both the SVG and
// the PNG download). No React, no store, no DOM, so the unit tests run in Node/Vitest.
// Units: cm and degrees; y points down (same as the canvas). Screen sizes (strokes, fonts, ticks) are
// given in px and divided by the chosen scale, so the exported picture looks the same at any size.
// A solid (a column, a duct, a shaft) exports like it draws on the canvas: the wall body fill with a
// wall outline, no label, no area, no thick wall and no floor.
import { fmtCm, labelPoint, signedArea } from '../../model/geometry'
import type { Vec } from '../../model/geometry'
import { isSolid, realRooms } from '../../model/solids'
import type { Artboard, FurnitureItem, Opening, Room } from '../../model/types'
import { DEFAULT_PATTERN_FILL, isPatterned, patternId, patternSvg } from '../rooms/floorPatterns'
import { ARTBOARD_PAD_CM, artboardAreaM2, artboardFrame, roomNetAreaM2 } from '../artboards/frame'
import { compassGeometry, floorLabel, northDegOf } from '../artboards/compass'
import { directionArrowGeometry, furnitureCornerRadiiCm, roundedRectPath } from '../furniture/geometry'
import { MIRROR_GRADIENT_ID, mirrorGradientSvg, planSymbolParts } from '../furniture/planSymbol'
import {
  FENCE_COLOR, FENCE_THICKNESS_CM, WALL_COLOR, edgeOutwardNormal, isFenceWall,
  jambSegment, openingSymbolShift, openingWall, roomDoorThresholds, wallMaskModel, wallStrokeMaskModel, wallThicknessOf,
} from '../rooms/walls'
import type { OpeningWall } from '../rooms/walls'
import { doorArcGeometry, openingEndpoints, openingSymbol, openingVariant } from '../openings/geometry'
import {
  CANVAS_FURNITURE_DETAIL, CANVAS_FURNITURE_FILL, CANVAS_FURNITURE_STROKE, CANVAS_HALO,
  CANVAS_LABEL, CANVAS_LABEL_2, CANVAS_PAPER, CANVAS_ROOM_DEFAULT, CANVAS_STROKE,
} from '../../shell/canvasTokens'

export type ExportOptions = {
  /** Draw the furniture of the artboard. Default: true. */
  includeFurniture?: boolean
  /** Draw a length label on every long enough wall, in cm. Default: true. */
  includeWallLabels?: boolean
  /** Project name shown in the header, above the artboard name. */
  projectTitle?: string
  /** Project north, degrees clockwise from the top of the plan. The compass is drawn only when it is set. */
  northDeg?: number
}

// White paper sheet, ink linework, no selection colour (an export never shows a selection).
const BG = CANVAS_PAPER
const LINE = CANVAS_STROKE
const ROOM_OUTLINE = CANVAS_STROKE
const ROOM_OUTLINE_OPACITY = 0.4
const TEXT = CANVAS_LABEL
const TEXT_DIM = CANVAS_LABEL_2
const WALL_LABEL = CANVAS_LABEL_2
const HALO = CANVAS_HALO
const FONT = "'Archivo Variable', Archivo, 'Helvetica Neue', Arial, sans-serif"
const FONT_MONO = "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace"

/** Header band above the drawing, in cm (holds the project title, the artboard name and the area). */
const HEADER_BAND_CM = 44
/** Base scale of the drawing, in px per cm. */
const BASE_PX_PER_CM = 2
/** The longest side is kept in this px range, so small plans are sharp and big plans stay light. */
const MIN_LONG_SIDE_PX = 800
const MAX_LONG_SIDE_PX = 2400
/** A wall shorter than this on screen gets no length label (same rule as the canvas). */
const MIN_WALL_LABEL_PX = 36

const RAD = Math.PI / 180

const round = (v: number, digits: number) => {
  const k = 10 ** digits
  return Math.round(v * k) / k + 0 // "+ 0" turns -0 into 0
}

/** Compact, valid number for an SVG attribute: at most 3 decimals, no trailing zeros. */
const num = (v: number): string => {
  if (!Number.isFinite(v)) return '0'
  return String(round(v, 3) === 0 ? 0 : round(v, 3))
}

/** XML-escape a text string, so names with <, >, &, quotes or apostrophes stay valid. */
const esc = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/**
 * Safe download filename: lowercase kebab-case, accents and punctuation removed, at most 60 chars.
 * Falls back to "floorplan" when the name holds no letter or digit.
 */
export function slugFilename(name: string, ext: 'svg' | 'png'): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents: é -> e, ü -> u
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 60)
    .replace(/-+$/, '')
  return `${slug || 'floorplan'}.${ext}`
}

/** Axis box of the world point set, or null when there is nothing to draw. */
type Bounds = { minX: number; minY: number; maxX: number; maxY: number }

/** Axis box of a furniture item in artboard-local cm, rotation included. */
function furnitureBounds(f: FurnitureItem): Bounds {
  const cos = Math.cos(f.rotationDeg * RAD), sin = Math.sin(f.rotationDeg * RAD)
  const hw = f.widthCm / 2, hd = f.depthCm / 2
  if (f.shape === 'circle') {
    // Half extents of a rotated ellipse.
    const rx = Math.hypot(hw * cos, hd * sin), ry = Math.hypot(hw * sin, hd * cos)
    return { minX: f.xCm - rx, minY: f.yCm - ry, maxX: f.xCm + rx, maxY: f.yCm + ry }
  }
  const xs: number[] = [], ys: number[] = []
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const lx = sx * hw, ly = sy * hd
      xs.push(f.xCm + lx * cos - ly * sin)
      ys.push(f.yCm + lx * sin + ly * cos)
    }
  }
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

/** Tight extent of the drawing in artboard-local cm (rooms, openings, doors' swing, furniture). */
function contentBounds(a: Artboard, includeFurniture: boolean): Bounds | null {
  const wallT = wallThicknessOf(a)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const grow = (x: number, y: number) => {
    minX = Math.min(minX, x); minY = Math.min(minY, y)
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y)
  }
  // Thick walls stick out of the room polygons by the wall thickness (miter corners: a bit more).
  for (const r of a.rooms) for (const v of r.vertices) { grow(v.x - wallT, v.y - wallT); grow(v.x + wallT, v.y + wallT) }
  for (const o of a.openings) {
    const { start, end } = openingEndpoints(o)
    grow(start.x, start.y); grow(end.x, end.y)
    // A door swinging outwards leaves the wall line: the open tip must stay inside the sheet.
    if (o.kind === 'door') { const g = doorArcGeometry(o); grow(g.openTipPt.x, g.openTipPt.y) }
    // Sliding panels, pocket receivers, window sashes and casement swing arcs also leave the wall line.
    const symbol = openingSymbol(o, (px) => px / BASE_PX_PER_CM)
    for (const p of symbol.paths) for (const q of p.pts) grow(q.x, q.y)
    // A quarter-circle arc stays inside the box of its centre and its two ends.
    for (const arc of symbol.arcs) {
      grow(arc.center.x, arc.center.y); grow(arc.from.x, arc.from.y); grow(arc.to.x, arc.to.y)
    }
  }
  if (includeFurniture) {
    for (const f of a.furniture) {
      const b = furnitureBounds(f)
      grow(b.minX, b.minY); grow(b.maxX, b.maxY)
    }
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null
}

/** Artboard frame (world cm) as artboard-local cm, used when the artboard holds no content. */
function frameBounds(a: Artboard): Bounds {
  const f = artboardFrame(a)
  const x = f.x - a.xCm, y = f.y - a.yCm
  return { minX: x, minY: y, maxX: x + f.width, maxY: y + f.height }
}

type Ctx = {
  /** px -> cm at the chosen scale. */
  u: (px: number) => number
  pxPerCm: number
  includeWallLabels: boolean
  /** Wall thickness in cm (0 = thin walls, the old look). */
  wallThicknessCm: number
  /** Id of the mask that hides room border strokes and wall paint lines inside thick-wall openings. */
  strokeMaskId: string | null
  /** Too-short walls are skipped; two rooms that share a wall print its length only once. */
  wallLabelSeen: Set<string>
}

/** True when at least one wall of `room` is a fence (low railing) instead of a solid wall. */
function roomHasFence(room: Room): boolean {
  return room.vertices.some((_, i) => isFenceWall(room, i))
}

/** Edge indices of `room` that are fences, in vertex order. */
function fenceEdges(room: Room): number[] {
  return room.vertices.map((_, i) => i).filter((i) => isFenceWall(room, i))
}

/** Inclusive cyclic range of edge indices holding one contiguous run of solid ('wall') edges. */
type EdgeRun = { from: number; to: number }

/** Runs of contiguous solid ('wall') edges of `room`; a fence edge breaks a run. Empty when all are fences. */
function solidRuns(room: Room): EdgeRun[] {
  const n = room.vertices.length
  const fence = room.vertices.map((_, i) => isFenceWall(room, i))
  const firstFence = fence.indexOf(true)
  if (firstFence < 0) return []
  const runs: EdgeRun[] = []
  let run: EdgeRun | null = null
  // Start right after a fence edge, so a run never wraps around the end of the vertex list.
  for (let k = 0; k < n; k++) {
    const i = (firstFence + 1 + k) % n
    if (fence[i]) { run = null; continue }
    if (run) run.to = i
    else { run = { from: i, to: i }; runs.push(run) }
  }
  return runs
}

/** Points attribute of the polyline of one edge run: every vertex it walks, end point included. */
function runPoints(room: Room, run: EdgeRun): string {
  const n = room.vertices.length
  const points: string[] = []
  for (let i = run.from; i <= run.to + 1; i++) {
    const v = room.vertices[i % n]
    points.push(`${num(v.x)},${num(v.y)}`)
  }
  return points.join(' ')
}

/**
 * Railing of every fence edge of `room`: a dashed inner line on the room border, a solid outer line
 * FENCE_THICKNESS_CM away from it, and perpendicular posts (start, end, every ~60 cm).
 */
function fenceSvg(room: Room, ctx: Ctx, indent: string): string[] {
  const out: string[] = []
  const n = room.vertices.length
  for (const i of fenceEdges(room)) {
    const a = room.vertices[i], b = room.vertices[(i + 1) % n]
    const normal = edgeOutwardNormal(room, i)
    out.push(`${indent}<g data-wall-kind="fence" data-fence="${esc(room.id)}:${i}">`)
    out.push(
      `${indent}  <line x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}" ` +
        `stroke="${FENCE_COLOR}" stroke-width="${num(ctx.u(1))}" stroke-dasharray="${num(ctx.u(6))} ${num(ctx.u(4))}" />`,
    )
    if (normal) {
      const ox = normal.x * FENCE_THICKNESS_CM, oy = normal.y * FENCE_THICKNESS_CM
      out.push(
        `${indent}  <line x1="${num(a.x + ox)}" y1="${num(a.y + oy)}" x2="${num(b.x + ox)}" y2="${num(b.y + oy)}" ` +
          `stroke="${FENCE_COLOR}" stroke-width="${num(ctx.u(1))}" />`,
      )
      const posts = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 60))
      for (let k = 0; k <= posts; k++) {
        const t = k / posts
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t
        out.push(
          `${indent}  <line x1="${num(x)}" y1="${num(y)}" x2="${num(x + ox)}" y2="${num(y + oy)}" ` +
            `stroke="${FENCE_COLOR}" stroke-width="${num(ctx.u(1))}" />`,
        )
      }
    }
    out.push(`${indent}</g>`)
  }
  return out
}

/** Rooms: filled polygon, 1.5px outline, name + area in the middle, wall lengths on the outside. */
function roomSvg(room: Room, ctx: Ctx, rooms: Room[], thresholds: Vec[][] = []): string[] {
  const v = room.vertices
  if (v.length < 3) return []
  const out: string[] = []
  const pts = v.map((p) => `${num(p.x)},${num(p.y)}`).join(' ')
  // A solid is a filled space, not a room: the wall body fill, a wall outline, and nothing else.
  if (isSolid(room)) {
    return [
      `    <polygon data-solid="${esc(room.id)}" data-room="${esc(room.id)}" points="${pts}" ` +
        `fill="${WALL_COLOR}" stroke="${ROOM_OUTLINE}" stroke-opacity="${ROOM_OUTLINE_OPACITY}" ` +
        `stroke-width="${num(ctx.u(1))}" stroke-linejoin="round" />`,
    ]
  }
  const pattern = isPatterned(room.floorPattern) ? room.floorPattern : null
  const pid = patternId(room.id, 'floor')
  if (pattern) {
    out.push(`    <defs>${patternSvg(pid, pattern, esc(room.fill ?? DEFAULT_PATTERN_FILL), ctx.u(1), room.floorPatternAngleDeg)}</defs>`)
  }
  const fillOpacity = room.fill && !pattern ? ' fill-opacity="0.22"' : ''
  const fillValue = pattern ? `url(#${pid})` : esc(room.fill ?? CANVAS_ROOM_DEFAULT)
  const paintLines: string[] = []
  for (let i = 0; i < v.length; i++) {
    const paint = room.wallColors?.[String(i)]
    if (!paint) continue
    const a = v[i], b = v[(i + 1) % v.length]
    paintLines.push(
      `      <line data-wall-paint="${esc(room.id)}:${i}" x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}" ` +
        `stroke="${esc(paint)}" stroke-width="${num(ctx.u(2.5))}" />`,
    )
  }
  const strokeAttrs = `fill="none" stroke="${ROOM_OUTLINE}" stroke-opacity="${ROOM_OUTLINE_OPACITY}" stroke-width="${num(ctx.u(1))}" stroke-linejoin="round"`
  const strokePolygon = `      <polygon points="${pts}" ${strokeAttrs} />`
  const fences = fenceEdges(room)
  // A room with fences strokes one polyline per solid run (no line along a fence) and adds a railing.
  const borders = fences.length === 0
    ? [strokePolygon]
    : solidRuns(room).map((run) => `      <polyline points="${runPoints(room, run)}" ${strokeAttrs} />`)
  if (ctx.strokeMaskId) {
    // Thick walls: the fill keeps no stroke, and the border stroke and the wall paint lines go into
    // one masked group so an opening cuts them away (no 1px line crosses the gap).
    out.push(
      `    <polygon data-room="${esc(room.id)}" points="${pts}" fill="${fillValue}"${fillOpacity} stroke="none" />`,
      `    <g data-room-strokes="${esc(room.id)}" mask="url(#${ctx.strokeMaskId})">`,
      ...borders,
      ...paintLines,
      ...fenceSvg(room, ctx, '      '),
      `    </g>`,
    )
  } else if (fences.length > 0) {
    // Thin walls: no stroke mask, so a fence room draws its borders and railings in its own group.
    out.push(
      `    <polygon data-room="${esc(room.id)}" points="${pts}" fill="${fillValue}"${fillOpacity} stroke="none" />`,
      `    <g data-room-strokes="${esc(room.id)}">`,
      ...borders,
      ...paintLines,
      ...fenceSvg(room, ctx, '      '),
      `    </g>`,
    )
  } else {
    out.push(
      `    <polygon data-room="${esc(room.id)}" points="${pts}" fill="${fillValue}"${fillOpacity} ` +
        `stroke="${ROOM_OUTLINE}" stroke-opacity="${ROOM_OUTLINE_OPACITY}" stroke-width="${num(ctx.u(1))}" stroke-linejoin="round" />`,
      ...paintLines.map((l) => l.slice(2)),
    )
  }
  // Door and passage thresholds across a thick wall: same floor as the room, no stroke.
  for (const q of thresholds) {
    out.push(
      `    <polygon data-door-threshold="${esc(room.id)}" points="${q.map((p) => `${num(p.x)},${num(p.y)}`).join(' ')}" ` +
        `fill="${fillValue}"${fillOpacity} stroke="none" />`,
    )
  }
  const c = labelPoint([v])
  out.push(
    `    <text x="${num(c.x)}" y="${num(c.y - ctx.u(2))}" text-anchor="middle" font-family="${FONT}" ` +
      `font-size="${num(ctx.u(13))}" font-weight="600" fill="${TEXT}" stroke="${HALO}" ` +
      `stroke-width="${num(ctx.u(2.5))}" paint-order="stroke" stroke-linejoin="round">${esc(room.name)}</text>`,
    `    <text x="${num(c.x)}" y="${num(c.y + ctx.u(13))}" text-anchor="middle" font-family="${FONT_MONO}" ` +
      `font-size="${num(ctx.u(11))}" fill="${TEXT_DIM}" stroke="${HALO}" ` +
      `stroke-width="${num(ctx.u(2.5))}" paint-order="stroke" stroke-linejoin="round">${esc(fmtCm(round(roomNetAreaM2(room, rooms), 2)))} m²</text>`,
  )
  if (!ctx.includeWallLabels) return out
  const s = signedArea(v) >= 0 ? 1 : -1
  for (let i = 0; i < v.length; i++) {
    const a: Vec = v[i], b: Vec = v[(i + 1) % v.length]
    const lengthCm = Math.hypot(b.x - a.x, b.y - a.y)
    if (lengthCm < 1e-6 || lengthCm * ctx.pxPerCm < MIN_WALL_LABEL_PX) continue
    // A wall shared by two rooms (same two corners, either way round) gets one label only.
    const key = [a, b].map((p) => `${num(p.x)},${num(p.y)}`).sort().join('|')
    if (ctx.wallLabelSeen.has(key)) continue
    ctx.wallLabelSeen.add(key)
    const dx = (b.x - a.x) / lengthCm, dy = (b.y - a.y) / lengthCm
    const off = ctx.u(10) + ctx.wallThicknessCm
    const lx = (a.x + b.x) / 2 - dy * s * off, ly = (a.y + b.y) / 2 + dx * s * off
    const angleDeg = Math.atan2(b.y - a.y, b.x - a.x) / RAD
    // Keep the label readable (never upside down) and the angle small.
    const flipped = angleDeg > 90 || angleDeg <= -90 ? angleDeg + 180 : angleDeg
    const rot = ((flipped % 360) + 540) % 360 - 180
    const text = `${fmtCm(round(lengthCm, 1))} cm`
    out.push(
      `    <text transform="translate(${num(lx)} ${num(ly)}) rotate(${num(rot)})" text-anchor="middle" ` +
        `dominant-baseline="central" font-family="${FONT_MONO}" font-size="${num(ctx.u(11))}" fill="${WALL_LABEL}" ` +
        `stroke="${HALO}" stroke-width="${num(ctx.u(3))}" paint-order="stroke" stroke-linejoin="round">${esc(text)}</text>`,
    )
  }
  return out
}

/**
 * Thick outward walls, drawn first (behind the room fills). A mask keeps the stroke out of every room
 * interior and cuts a gap at each opening, exactly like the canvas. Empty when walls are thin.
 */
function wallLayerSvg(artboard: Artboard, ctx: Ctx): string[] {
  const m = wallMaskModel(artboard, ctx.wallThicknessCm)
  if (!m) return []
  const id = `wall-mask-${esc(artboard.id)}`
  const area = `x="${num(m.x)}" y="${num(m.y)}" width="${num(m.width)}" height="${num(m.height)}"`
  const out = [
    `    <defs>`,
    `      <mask id="${id}" maskUnits="userSpaceOnUse" ${area}>`,
    `        <rect ${area} fill="#fff" />`,
    ...m.roomPoints.map((p) => `        <polygon points="${p}" fill="#000" />`),
    ...m.cutouts.map((c) =>
      `        <line x1="${num(c.x1)}" y1="${num(c.y1)}" x2="${num(c.x2)}" y2="${num(c.y2)}" stroke="#000" ` +
        `stroke-width="${num(c.width)}" stroke-linecap="butt" />`),
    `      </mask>`,
    `    </defs>`,
    `    <g data-walls="${id}" mask="url(#${id})">`,
  ]
  // Only real rooms: a solid is drawn in its own pass, not as a thick wall.
  for (const room of realRooms(artboard.rooms)) {
    if (room.vertices.length < 3) continue
    const points = room.vertices.map((p) => `${num(p.x)},${num(p.y)}`).join(' ')
    const body =
      `fill="none" stroke="${WALL_COLOR}" stroke-width="${num(ctx.wallThicknessCm * 2)}" ` +
      `stroke-linejoin="miter" stroke-miterlimit="4"`
    // No fence: the plain closed wall body, unchanged.
    if (!roomHasFence(room)) {
      out.push(`      <polygon points="${points}" ${body} />`)
      continue
    }
    // A fence is no thick wall: only the solid runs get a wall body, as open polylines.
    for (const run of solidRuns(room)) {
      out.push(`      <polyline points="${runPoints(room, run)}" ${body} stroke-linecap="butt" />`)
    }
  }
  out.push('    </g>')
  return out
}

/**
 * The mask that hides the room border strokes and the wall paint lines inside every opening that
 * crosses a thick wall: one butt-capped cutout of the exact opening width per hosted opening, from
 * `pad` inside the room to `pad` past the outer wall face. Empty when walls are thin.
 */
function strokeMaskSvg(artboard: Artboard, ctx: Ctx): string[] {
  const m = wallStrokeMaskModel(artboard, ctx.wallThicknessCm, Math.max(ctx.u(3), 1.5))
  if (!m) return []
  const id = `wall-stroke-mask-${esc(artboard.id)}`
  const area = `x="${num(m.x)}" y="${num(m.y)}" width="${num(m.width)}" height="${num(m.height)}"`
  return [
    `    <defs>`,
    `      <mask id="${id}" maskUnits="userSpaceOnUse" ${area}>`,
    `        <rect ${area} fill="#fff" />`,
    ...m.cutouts.map((c) =>
      `        <line x1="${num(c.x1)}" y1="${num(c.y1)}" x2="${num(c.x2)}" y2="${num(c.y2)}" stroke="#000" ` +
        `stroke-width="${num(c.width)}" stroke-linecap="butt" />`),
    `      </mask>`,
    `    </defs>`,
  ]
}

/** Furniture: rounded shape with a front-edge tick (local -Y) or ellipse, fill at 0.78, name in the middle. */
function furnitureSvg(f: FurnitureItem, ctx: Ctx): string[] {
  const w = f.widthCm, d = f.depthCm
  const common = `fill="${CANVAS_FURNITURE_FILL}" stroke="${CANVAS_FURNITURE_STROKE}" stroke-width="${num(ctx.u(1))}"`
  const wash = `fill="${esc(f.color)}" fill-opacity="0.16" stroke="none"`
  const out: string[] = [
    `    <g data-furniture="${esc(f.id)}" transform="translate(${num(f.xCm)} ${num(f.yCm)}) rotate(${num(f.rotationDeg)})">`,
  ]
  // An item with a plan symbol is drawn by its parts only (no shape fill or outline).
  const parts = planSymbolParts(f, { mirror: true })
  if (parts.length === 0 && f.shape === 'circle') {
    out.push(`      <ellipse cx="0" cy="0" rx="${num(w / 2)}" ry="${num(d / 2)}" ${common} />`)
    out.push(`      <ellipse cx="0" cy="0" rx="${num(w / 2)}" ry="${num(d / 2)}" ${wash} />`)
  } else if (parts.length === 0) {
    // One radius per corner (a path, because SVG rect only carries a single rx/ry pair).
    out.push(`      <path d="${roundedRectPath(w, d, furnitureCornerRadiiCm(f))}" ${common} />`)
    out.push(`      <path d="${roundedRectPath(w, d, furnitureCornerRadiiCm(f))}" ${wash} />`)
  }
  // Top-down plan symbol of the 3D model, as on the canvas (the export draws no flip transform, so the parts carry the mirror).
  if (parts.length > 0) {
    out.push(`      <g opacity="0.78">`)
    for (const p of parts) {
      // A mirror part has no real reflection: the fixed gradient stands in for it.
      const fill = p.mirror ? `url(#${MIRROR_GRADIENT_ID})` : esc(p.color)
      const style = `fill="${fill}" fill-opacity="${p.translucent ? 0.25 : 1}" stroke="${CANVAS_FURNITURE_STROKE}" stroke-opacity="0.5" stroke-width="${num(ctx.u(1))}"`
      if (p.kind === 'ellipse') out.push(`        <ellipse cx="${num(p.x)}" cy="${num(p.y)}" rx="${num(p.w / 2)}" ry="${num(p.h / 2)}" ${style} />`)
      else {
        const t = `translate(${num(p.x)} ${num(p.y)})${p.rotationDeg ? ` rotate(${num(p.rotationDeg)})` : ''}`
        if (p.radii) out.push(`        <path transform="${t}" d="${roundedRectPath(p.w, p.h, p.radii)}" ${style} />`)
        else out.push(`        <rect transform="${t}" x="${num(-p.w / 2)}" y="${num(-p.h / 2)}" width="${num(p.w)}" height="${num(p.h)}" ${style} />`)
      }
    }
    out.push(`      </g>`)
  }
  // Optional subtle front-direction chevron on local -Y, as on the canvas.
  const arrow = f.showDirection ? directionArrowGeometry(w, d, ctx.u) : null
  if (arrow) {
    out.push(
      `      <path d="M ${num(arrow.left.x)} ${num(arrow.left.y)} L ${num(arrow.tip.x)} ${num(arrow.tip.y)} ` +
        `L ${num(arrow.right.x)} ${num(arrow.right.y)}" fill="none" stroke="${CANVAS_FURNITURE_DETAIL}" ` +
        `stroke-width="${num(ctx.u(1))}" stroke-linecap="butt" stroke-linejoin="miter" />`,
    )
  }
  const fontSize = Math.min(ctx.u(11), d * 0.55, w * 0.35)
  if (fontSize > 0) {
    out.push(
      `      <text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${FONT}" ` +
        `font-size="${num(fontSize)}" font-weight="600" fill="${TEXT}" stroke="${HALO}" ` +
        `stroke-width="${num(ctx.u(2.5))}" paint-order="stroke" stroke-linejoin="round">${esc(f.name)}</text>`,
    )
  }
  out.push('    </g>')
  return out
}

/** Openings on top of the walls: background gap line, then the 1px symbol of the kind and its style. */
function openingSvg(op: Opening, ctx: Ctx, wall: OpeningWall | null): string[] {
  const { start, end } = openingEndpoints(op)
  const nx = -Math.sin(op.angleDeg * RAD), ny = Math.cos(op.angleDeg * RAD)
  const tick = ctx.u(4)
  const symbol = openingSymbol(op, ctx.u)
  const out: string[] = []
  out.push(
    `    <g data-opening="${esc(op.id)}" data-kind="${esc(op.kind)}" data-variant="${esc(openingVariant(op))}">`,
  )
  // Thin walls need the dark gap line that hides the wall under the opening. With a thick wall the
  // two masks already remove the wall body and both room borders, so the line would only be a dark
  // bar across the page. The masks come from the artboard, so this holds for a flush opening too
  // (effective wall thickness 0: `wall` is null there but the stroke mask still cuts both borders).
  if (!ctx.strokeMaskId) {
    out.push(
      `      <line x1="${num(start.x)}" y1="${num(start.y)}" x2="${num(end.x)}" y2="${num(end.y)}" ` +
        `stroke="${BG}" stroke-width="${num(ctx.u(3))}" />`,
    )
  }
  // Thick wall: the jambs span the wall thickness (outward from the room edge); else short ticks.
  const jambs = wall
    ? [jambSegment(start, wall), jambSegment(end, wall)]
    : [
        { a: { x: start.x - nx * tick, y: start.y - ny * tick }, b: { x: start.x + nx * tick, y: start.y + ny * tick } },
        { a: { x: end.x - nx * tick, y: end.y - ny * tick }, b: { x: end.x + nx * tick, y: end.y + ny * tick } },
      ]
  const ticks = (color: string) => jambs.map((j) =>
    `      <line x1="${num(j.a.x)}" y1="${num(j.a.y)}" x2="${num(j.b.x)}" y2="${num(j.b.y)}" ` +
      `stroke="${color}" stroke-width="${num(ctx.u(1))}" />`)
  // The symbol (frame, panes, leaf) sits across the wall thickness.
  const shift = wall ? openingSymbolShift(op, wall) : null
  if (shift) out.push(`      <g data-wall-shift="1" transform="translate(${num(shift.x)} ${num(shift.y)})">`)
  // Sliding and pocket styles keep a 1px line through the wall, with the panels offset from it.
  if (symbol.wallLine) {
    out.push(
      `      <line x1="${num(start.x)}" y1="${num(start.y)}" x2="${num(end.x)}" y2="${num(end.y)}" ` +
        `stroke="${LINE}" stroke-width="${num(ctx.u(1))}" />`,
    )
  }
  for (const p of symbol.paths) {
    const attrs =
      `stroke="${LINE}" stroke-width="${num(ctx.u(p.weight ?? 1))}"` +
      (p.opacity === undefined ? '' : ` stroke-opacity="${num(p.opacity)}"`) +
      (p.dashed ? ` stroke-dasharray="${num(ctx.u(p.dash?.[0] ?? 3))} ${num(ctx.u(p.dash?.[1] ?? 3))}"` : '')
    if (p.closed) {
      out.push(
        `      <polygon points="${p.pts.map((q) => `${num(q.x)},${num(q.y)}`).join(' ')}" ` +
          `fill="none" ${attrs} stroke-linejoin="round" />`,
      )
    } else {
      const a = p.pts[0], b = p.pts[p.pts.length - 1]
      out.push(
        `      <line x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}" ` +
          `${attrs} stroke-linecap="round" />`,
      )
    }
  }
  for (const a of symbol.arcs) {
    out.push(
      `      <path d="M ${num(a.from.x)} ${num(a.from.y)} A ${num(a.radius)} ${num(a.radius)} 0 0 ` +
        `${a.sweepFlag} ${num(a.to.x)} ${num(a.to.y)}" fill="none" stroke="${LINE}" ` +
        `stroke-width="${num(ctx.u(1))}" stroke-opacity="0.7" />`,
    )
  }
  if (shift) out.push('      </g>')
  // Openings keep their jamb ticks on every style, as on the canvas.
  out.push(...ticks(LINE))
  out.push('    </g>')
  return out
}

/** Header: project title (optional), artboard name, total area and a hairline under the band. */
function headerSvg(a: Artboard, sheetX: number, sheetW: number, sheetY: number, projectTitle: string | undefined, u: (px: number) => number): string[] {
  const left = sheetX + ARTBOARD_PAD_CM
  const nameSize = Math.min(u(17), HEADER_BAND_CM * 0.42)
  const smallSize = Math.min(u(11), HEADER_BAND_CM * 0.26)
  const out: string[] = []
  if (projectTitle) {
    out.push(
      `    <text x="${num(left)}" y="${num(sheetY + HEADER_BAND_CM * 0.34)}" ` +
        `font-family="${FONT_MONO}" font-size="${num(smallSize)}" fill="${TEXT_DIM}" letter-spacing="${num(u(0.8))}">${esc(projectTitle)}</text>`,
    )
  }
  out.push(
    `    <text x="${num(left)}" y="${num(sheetY + HEADER_BAND_CM * (projectTitle ? 0.78 : 0.68))}" font-family="${FONT}" ` +
      `font-size="${num(nameSize)}" font-weight="700" fill="${TEXT}">${esc(a.name)}</text>`,
    `    <text x="${num(sheetX + sheetW - ARTBOARD_PAD_CM)}" y="${num(sheetY + HEADER_BAND_CM * 0.68)}" ` +
      `text-anchor="end" font-family="${FONT_MONO}" font-size="${num(smallSize)}" fill="${TEXT_DIM}">` +
      `${a.floor === undefined ? '' : `${esc(floorLabel(a.floor))} · `}` +
      `${esc(fmtCm(round(artboardAreaM2(a), 2)))} m²</text>`,
    `    <line x1="${num(left)}" y1="${num(sheetY + HEADER_BAND_CM)}" x2="${num(sheetX + sheetW - ARTBOARD_PAD_CM)}" ` +
      `y2="${num(sheetY + HEADER_BAND_CM)}" stroke="${LINE}" stroke-width="${num(u(1))}" />`,
  )
  return out
}

/** Compass in the top-right corner under the header, only when the project has a north direction. */
function compassSvg(northDeg: number | undefined, sheetX: number, sheetW: number, sheetY: number, u: (px: number) => number): string[] {
  if (northDeg === undefined) return []
  const r = u(14)
  const cx = sheetX + sheetW - u(30)
  const cy = sheetY + HEADER_BAND_CM + u(34)
  const g = compassGeometry(cx, cy, r, northDegOf({ northDeg }))
  return [
    `    <g>`,
    `      <circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${BG}" stroke="${LINE}" stroke-width="${num(u(1))}" />`,
    `      <polygon points="${g.south}" fill="${BG}" stroke="${LINE}" stroke-width="${num(u(1))}" />`,
    `      <polygon points="${g.north}" fill="${LINE}" stroke="${LINE}" stroke-width="${num(u(1))}" />`,
    `      <text x="${num(g.label.x)}" y="${num(g.label.y)}" text-anchor="middle" dominant-baseline="central" ` +
      `font-family="${FONT_MONO}" font-size="${num(u(10))}" font-weight="600" fill="${TEXT}">N</text>`,
    `    </g>`,
  ]
}

/**
 * Printer's registration crop marks: one crisp crosshair near each corner of the sheet. Each mark
 * sits `u(8)` inside the corner so both of its `u(6)` arms stay fully inside the viewBox (an arm
 * that hangs outside the sheet would be clipped by the SVG canvas).
 */
function cropMarksSvg(sheetX: number, sheetY: number, sheetW: number, sheetH: number, u: (px: number) => number): string[] {
  const arm = u(6)
  const gap = u(8)
  const stroke = `stroke="${LINE}" stroke-width="${num(u(1))}"`
  const corners = [
    { x: sheetX + gap, y: sheetY + gap },
    { x: sheetX + sheetW - gap, y: sheetY + gap },
    { x: sheetX + gap, y: sheetY + sheetH - gap },
    { x: sheetX + sheetW - gap, y: sheetY + sheetH - gap },
  ]
  const out: string[] = []
  for (const c of corners) {
    out.push(
      `      <line x1="${num(c.x - arm)}" y1="${num(c.y)}" x2="${num(c.x + arm)}" y2="${num(c.y)}" ${stroke} />`,
      `      <line x1="${num(c.x)}" y1="${num(c.y - arm)}" x2="${num(c.x)}" y2="${num(c.y + arm)}" ${stroke} />`,
    )
  }
  return out
}

/**
 * Standalone SVG 1.1 picture of one artboard: white paper sheet with a 1px ink frame, header with the name and the total area,
 * rooms with their fill and labels, furniture, then the openings on top of the walls.
 * Returns the markup and the pixel size of the picture.
 */
export function renderArtboardSvg(artboard: Artboard, opts: ExportOptions = {}): { svg: string; widthPx: number; heightPx: number } {
  const includeFurniture = opts.includeFurniture !== false
  const content = contentBounds(artboard, includeFurniture) ?? frameBounds(artboard)
  // 40 cm of empty space around the content, and a 44 cm band at the top for the header.
  const sheetX = content.minX - ARTBOARD_PAD_CM
  const sheetY = content.minY - ARTBOARD_PAD_CM - HEADER_BAND_CM
  const sheetW = content.maxX - content.minX + 2 * ARTBOARD_PAD_CM
  const sheetH = content.maxY - content.minY + 2 * ARTBOARD_PAD_CM + HEADER_BAND_CM
  const longSideCm = Math.max(sheetW, sheetH)
  let pxPerCm = BASE_PX_PER_CM
  if (longSideCm > 0) {
    if (longSideCm * pxPerCm < MIN_LONG_SIDE_PX) pxPerCm = MIN_LONG_SIDE_PX / longSideCm
    else if (longSideCm * pxPerCm > MAX_LONG_SIDE_PX) pxPerCm = MAX_LONG_SIDE_PX / longSideCm
  }
  const widthPx = Math.max(1, Math.round(sheetW * pxPerCm))
  const heightPx = Math.max(1, Math.round(sheetH * pxPerCm))
  const wallThicknessCm = wallThicknessOf(artboard)
  const ctx: Ctx = {
    u: (px: number) => px / pxPerCm,
    pxPerCm,
    includeWallLabels: opts.includeWallLabels !== false,
    wallThicknessCm,
    strokeMaskId: wallThicknessCm > 0 ? `wall-stroke-mask-${artboard.id}` : null,
    wallLabelSeen: new Set<string>(),
  }

  const frameInset = ctx.u(0.5)
  const body: string[] = []
  body.push(
    `    <rect x="${num(sheetX)}" y="${num(sheetY)}" width="${num(sheetW)}" height="${num(sheetH)}" fill="${BG}" />`,
    `    <rect x="${num(sheetX + frameInset)}" y="${num(sheetY + frameInset)}" width="${num(sheetW - 2 * frameInset)}" height="${num(sheetH - 2 * frameInset)}" ` +
      `fill="none" stroke="${LINE}" stroke-width="${num(ctx.u(1))}" />`,
    ...cropMarksSvg(sheetX, sheetY, sheetW, sheetH, ctx.u),
    ...headerSvg(artboard, sheetX, sheetW, sheetY, opts.projectTitle, ctx.u),
  )
  body.push(...wallLayerSvg(artboard, ctx))
  // Declared here so both masks come before the shapes that reference them, and the one mirror
  // gradient of the plan before the furniture that fills with it.
  body.push(...strokeMaskSvg(artboard, ctx))
  body.push('    <defs>', mirrorGradientSvg('      '), '    </defs>')
  const doorThresholds = roomDoorThresholds(artboard.rooms, artboard.openings, ctx.wallThicknessCm)
  for (const room of artboard.rooms) body.push(...roomSvg(room, ctx, artboard.rooms, doorThresholds.get(room.id)))
  if (includeFurniture) for (const f of artboard.furniture) body.push(...furnitureSvg(f, ctx))
  for (const op of artboard.openings) body.push(...openingSvg(op, ctx, openingWall(artboard.rooms, op, ctx.wallThicknessCm)))
  body.push(...compassSvg(opts.northDeg, sheetX, sheetW, sheetY, ctx.u))

  const svg = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${widthPx}" height="${heightPx}" ` +
      `viewBox="${num(sheetX)} ${num(sheetY)} ${num(sheetW)} ${num(sheetH)}">`,
    `  <title>${esc(opts.projectTitle ? `${opts.projectTitle} — ${artboard.name}` : artboard.name)}</title>`,
    '  <g>',
    ...body,
    '  </g>',
    '</svg>',
    '',
  ].join('\n')

  return { svg, widthPx, heightPx }
}
