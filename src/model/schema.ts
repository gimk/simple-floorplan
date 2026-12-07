// Zod 4 validation for the v2 ProjectDoc, plus the default (empty) project.
import { z } from 'zod'
import { DEFAULT_WALL_THICKNESS_CM, FURNITURE_MODELS } from './types'
import type { Artboard, ProjectDoc } from './types'
import { normalizePages } from './pages'

const num = z.number().finite()
const vec = z.object({ x: num, y: num })
/** A 3D point of the 3D view: exactly 3 finite numbers (artboard-local cm). */
const vec3 = z.tuple([num, num, num])

export const wallKindSchema = z.enum(['wall', 'fence'])

/** One page of the project (see `Page` in ./types). */
export const pageSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
})

export const roomSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  vertices: z.array(vec),
  kind: z.enum(['room', 'solid']).optional(),
  fill: z.string().optional(),
  floorPattern: z.enum(['solid', 'wood', 'parquet', 'tile', 'stone', 'carpet', 'grass']).optional(),
  floorPatternAngleDeg: num.optional(),
  wallColors: z.record(z.string(), z.string()).optional(),
  wallKinds: z.record(z.string(), wallKindSchema).optional(),
})

export const openingSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['door', 'window', 'opening']),
  roomId: z.string().min(1).optional(),
  xCm: num,
  yCm: num,
  angleDeg: num,
  widthCm: num.positive(),
  hinge: z.enum(['left', 'right']).optional(),
  swing: z.enum(['in', 'out']).optional(),
  heightCm: num.positive().optional(),
  sillCm: num.min(0).optional(),
  variant: z.enum(['standard', 'pocket', 'bypass', 'bypass-glass', 'french', 'french-glass', 'sliding', 'casement', 'double-casement', 'arch']).optional(),
  color: z.string().optional(),
})

export const furnitureSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  shape: z.enum(['rect', 'circle']),
  xCm: num,
  yCm: num,
  widthCm: num.positive(),
  depthCm: num.positive(),
  rotationDeg: num,
  color: z.string(),
  heightCm: num.positive().optional(),
  elevationCm: num.min(0).max(1000).optional(),
  showDirection: z.boolean().optional(),
  cornerRadiusCm: z.number().min(0).optional(),
  cornerRadiiCm: z.tuple([z.number().min(0), z.number().min(0), z.number().min(0), z.number().min(0)]).optional(),
  groupId: z.string().min(1).optional(),
  flipX: z.boolean().optional(),
  flipY: z.boolean().optional(),
  presetId: z.string().min(1).optional(),
  model: z.enum(FURNITURE_MODELS).optional(),
})

/** Saved 3D camera view of an artboard (documentation/agent-guide.md). */
export const savedViewSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  position: vec3,
  target: vec3,
  fov: num.positive().optional(),
  projection: z.enum(['perspective', 'ortho']).optional(),
  wallMode: z.enum(['off', 'cutaway', 'on']),
})

export const artboardSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  // The field must be listed here: a Zod object strips unknown keys.
  pageId: z.string().optional(),
  xCm: num,
  yCm: num,
  ceilingHeightCm: num.positive().default(250),
  precisionCm: z.union([z.literal(0.1), z.literal(0.5), z.literal(1)]).default(1),
  wallThicknessCm: num.min(0).max(50).optional(),
  widthCm: num.positive().optional(),
  heightCm: num.positive().optional(),
  floor: z.number().int().min(-10).max(200).optional(),
  rooms: z.array(roomSchema),
  openings: z.array(openingSchema),
  furniture: z.array(furnitureSchema),
  views: z.array(savedViewSchema).optional(),
})

export const refImageSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  pageId: z.string().optional(),
  src: z.string(),
  naturalWidth: num.positive(),
  naturalHeight: num.positive(),
  xCm: num,
  yCm: num,
  cmPerPx: num.positive(),
  rotationDeg: num,
  opacity: num.min(0).max(1),
  visible: z.boolean(),
  locked: z.boolean(),
})

export const projectDocSchema = z.object({
  schemaVersion: z.literal(3),
  id: z.string().min(1),
  title: z.string(),
  refImages: z.array(refImageSchema),
  artboards: z.array(artboardSchema).min(1),
  // Pages of the project, in the order of the page list. Missing or empty = one page holding
  // everything (parseProjectDoc normalizes it).
  pages: z.array(pageSchema).optional(),
  // The project palette. The field must be listed here: a Zod object strips unknown keys.
  customColors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(24).optional(),
  northDeg: num.min(0).lt(360).optional(),
})

/**
 * For one deploy, north was stored on each artboard (`artboard.northDeg`). Move the first such
 * value to the project, before Zod strips the artboard key. Returns the input when there is
 * nothing to move; never changes the input.
 */
export function liftArtboardNorth(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data
  const d = data as { northDeg?: unknown; artboards?: unknown }
  if (d.northDeg !== undefined || !Array.isArray(d.artboards)) return data
  const found = d.artboards.find((a) => a && typeof a === 'object' && typeof (a as { northDeg?: unknown }).northDeg === 'number')
  return found ? { ...d, northDeg: (found as { northDeg: number }).northDeg } : data
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export function createArtboard(name: string, xCm = 0, yCm = 0): Artboard {
  return { id: newId(), name, xCm, yCm, ceilingHeightCm: 250, precisionCm: 1, wallThicknessCm: DEFAULT_WALL_THICKNESS_CM, rooms: [], openings: [], furniture: [] }
}

export function createDefaultProject(): ProjectDoc {
  const pageId = newId()
  const artboard = createArtboard('Plan A')
  artboard.pageId = pageId
  return {
    schemaVersion: 3,
    id: newId(),
    title: 'Untitled project',
    refImages: [],
    pages: [{ id: pageId, name: 'Page 1' }],
    artboards: [artboard],
  }
}

export type ParseResult = { ok: true; doc: ProjectDoc } | { ok: false; error: string }

/** Validate unknown data as a ProjectDoc. Never throws. */
export function parseProjectDoc(data: unknown): ParseResult {
  const r = projectDocSchema.safeParse(liftArtboardNorth(data))
  if (r.success) {
    const doc = r.data as ProjectDoc
    // Every document has at least one page, and every artboard and image has a known page.
    normalizePages(doc)
    return { ok: true, doc }
  }
  const i = r.error.issues[0]
  return { ok: false, error: i ? `${i.path.join('.') || 'document'}: ${i.message}` : 'Invalid project file' }
}
