// Flat top-down plan symbol of a furniture item: the parts of its 3D model
// (src/features/view3d/furnitureSolids.ts) seen from above. Pure: no React, no DOM.
// Item-local cm: x along widthCm, y along depthCm (local -Y is the front, the 3D -z).
// The 'box' model (plain shape) gives no parts: the canvas draws only the item outline.
import { furnitureHeightCm } from '../../model/defaults'
import type { FurnitureItem } from '../../model/types'
import { deriveShades, furnitureArchetype, furnitureParts } from '../view3d/furnitureSolids'
import { furnitureCornerRadiiCm } from './geometry'

export type PlanPart = {
  kind: 'rect' | 'ellipse'
  /** Centre, item-local cm. */
  x: number
  y: number
  /** Footprint along x and y, cm. */
  w: number
  h: number
  /** rect only: [top-left, top-right, bottom-right, bottom-left] radii, cm. */
  radii?: [number, number, number, number]
  /** Turn of the part in the plan, degrees clockwise (SVG rotate). */
  rotationDeg?: number
  color: string
  /** Glass (shower screen): drawn faint. */
  translucent?: boolean
  /** Mirror glass: drawn with a fixed silver gradient, no reflection. */
  mirror?: boolean
}

/** Id of the mirror gradient in every SVG drawing of a plan symbol (canvas, phone view, export). */
export const MIRROR_GRADIENT_ID = 'sfp-mirror-gradient'
/** Stops of that gradient: top-left to bottom-right, a fixed silver-blue, no reflection. */
export const MIRROR_GRADIENT_STOPS: readonly (readonly [number, string])[] = [
  [0, '#eef3f6'],
  [0.55, '#b7c6cf'],
  [1, '#8fa3ae'],
]
/** The mirror gradient as SVG markup, for a <defs> (the export renders strings, not JSX). */
export function mirrorGradientSvg(indent = '      '): string {
  const stops = MIRROR_GRADIENT_STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}" />`).join('')
  return `${indent}<linearGradient id="${MIRROR_GRADIENT_ID}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>`
}

/** Parts smaller than this on both axes are dropped (no visible detail). */
const MIN_PART_CM = 1

/** Top-down symbol for person figures: shoulders + head, plus feet when walking or legs when sitting. */
function personPlanParts(
  kind: 'personStand' | 'personWalk' | 'personSit' | 'personSitFloor',
  item: FurnitureItem,
  mirror: boolean,
): PlanPart[] {
  const W = item.widthCm, D = item.depthCm
  const fx = mirror && item.flipX ? -1 : 1
  const fy = mirror && item.flipY ? -1 : 1
  const s = deriveShades(item.color)
  const sitting = kind === 'personSit' || kind === 'personSitFloor'
  const shoulderW = W * 0.88
  const shoulderD = Math.min(D * 0.45, W * 0.42)
  const shoulderY = sitting ? D / 2 - shoulderD / 2 - 2 : 0
  const headD = Math.min(W * 0.44, shoulderD * 1.05)
  const parts: PlanPart[] = []

  if (kind === 'personWalk') {
    const footW = Math.max(MIN_PART_CM, W * 0.2), footH = Math.min(D * 0.32, W * 0.45)
    parts.push({ kind: 'ellipse', x: -W * 0.16 * fx, y: (-D / 2 + footH / 2 + 1) * fy, w: footW, h: footH, color: s.dark })
    parts.push({ kind: 'ellipse', x: W * 0.16 * fx, y: (D / 2 - footH / 2 - 1) * fy, w: footW, h: footH, color: s.dark })
  } else if (sitting) {
    const legW = Math.max(MIN_PART_CM, W * 0.24)
    const legLen = Math.max(MIN_PART_CM, D - shoulderD - 3)
    const legY = (shoulderY - shoulderD * 0.3 - legLen / 2) * fy
    const r = Math.min(legW, legLen) * 0.35
    for (const sx of [-1, 1]) {
      parts.push({ kind: 'rect', x: sx * W * 0.18 * fx, y: legY, w: legW, h: legLen, radii: [r, r, r, r], color: s.dark })
    }
  }

  parts.push({ kind: 'ellipse', x: 0, y: shoulderY * fy, w: shoulderW, h: shoulderD, color: s.base })
  parts.push({ kind: 'ellipse', x: 0, y: shoulderY * fy, w: headD, h: headD, color: s.light })
  return parts.filter((part) => part.w >= MIN_PART_CM || part.h >= MIN_PART_CM)
}

/**
 * The plan parts of one item, lowest top first (so higher parts cover lower ones).
 * `mirror` false gives the unflipped parts (the caller mirrors the whole group); true applies
 * flipX / flipY of the item to the parts.
 */
export function planSymbolParts(item: FurnitureItem, opts: { mirror?: boolean } = {}): PlanPart[] {
  const H = furnitureHeightCm(item)
  const kind = furnitureArchetype(item, H)
  if (kind === 'box') return []
  if (kind === 'personStand' || kind === 'personWalk' || kind === 'personSit' || kind === 'personSitFloor') {
    return personPlanParts(kind, item, !!opts.mirror)
  }
  const src = opts.mirror ? item : { ...item, flipX: false, flipY: false }
  const parts = furnitureParts(src, H, furnitureCornerRadiiCm(item))
  const out = parts
    .map((p) => {
      // A lying cylinder (washing machine door) shows its length (sy) along y from above.
      const lying = !!p.rotationX && Math.abs(Math.sin(p.rotationX)) > 0.5
      const h = lying ? p.sy : p.sz
      const top = p.cy + (lying ? p.sz : p.sy) / 2
      const part: PlanPart = {
        kind: p.kind === 'cylinder' && !lying ? 'ellipse' : 'rect',
        x: p.cx,
        y: p.cz,
        w: p.sx,
        h,
        color: p.color,
      }
      if (p.kind === 'roundedBox' && p.cornerRadiiCm) part.radii = p.cornerRadiiCm
      if (p.translucent) part.translucent = true
      if (p.mirror) part.mirror = true
      // three.js rotateY(a) turns +x towards -z; in the plan (z down the screen) that is rotate(-a).
      if (p.rotationY) part.rotationDeg = (-p.rotationY * 180) / Math.PI
      return { part, top }
    })
    .filter(({ part }) => part.w >= MIN_PART_CM || part.h >= MIN_PART_CM)
    .sort((a, b) => a.top - b.top)
    .map(({ part }) => part)
  // Drum appliance (washing machine, dryer): the round door is turned on x, so the top view loses it.
  // Draw it last, on top, at the door diameter of the model (0.6 x the short side), centred.
  if (kind === 'drumAppliance') {
    const doorD = 0.6 * Math.min(item.widthCm, item.depthCm)
    if (doorD >= MIN_PART_CM) {
      out.push({ kind: 'ellipse', x: 0, y: 0, w: doorD, h: doorD, color: deriveShades(item.color).dark })
    }
  }
  return out
}

/** Cache of the unflipped parts, per item object (the store replaces an item when it changes). */
const cache = new WeakMap<FurnitureItem, PlanPart[]>()

/** planSymbolParts(item) with a cache, for the canvas (re-renders on every drag frame). */
export function cachedPlanSymbolParts(item: FurnitureItem): PlanPart[] {
  let parts = cache.get(item)
  if (!parts) {
    parts = planSymbolParts(item)
    cache.set(item, parts)
  }
  return parts
}
