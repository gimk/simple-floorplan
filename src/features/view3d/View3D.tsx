// 3D View mode renderer (documentation/agent-guide.md). Draws the SceneData of buildScene with Three.js.
// Loaded lazily from App.tsx so that 'three' stays out of the 2D entry bundle.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { useDoc } from '../../model/store'
import { DEFAULT_CEILING_HEIGHT_CM } from '../../model/defaults'
import type { Selection, ViewProjection } from '../../model/types'
import { useUi } from '../../shell/uiStore'
import type { ViewBackdrop } from '../../shell/uiStore'
import { DEFAULT_WALL_OUTER_COLOR, buildScene, clipSpanToHeight, computeWallTargetHeights, solidTargetHeight, wallPieceFootprint, wallSideOffsets } from './buildScene'
import type { FloorMeshData, Pt, SceneData, WallPieceData, WallSegmentData } from './buildScene'
import { MIRROR_COLOR } from './furnitureSolids'
import type { FurniturePartData } from './furnitureSolids'
import { PRESET_FOV, computePresetPose } from './cameraPresets'
import type { CameraSnapshot, View3DHandle } from './cameraPresets'
import { createBackdropController } from './backdrops'
import { backdropCssColor, resolveBackdrop } from './backdropStudio'
import type { BackdropController } from './backdrops'
import { FLOOR_TILE_CM, floorBaseColor, disposeAll, getFloorTexture } from './floorTextures'
import { selectionKeys } from './selectionTargets'
import { applyLookDelta, clampEyeHeight, clampFov, computeWalkSpawn, forwardDirection, stepWalkPose, touchLookSensitivity } from './walkMode'
import type { WalkPose } from './walkMode'
import { getJoystickVector, resetJoystickVector } from './touchJoystick'
import { COARSE_POINTER_QUERY } from './WalkHud'
import { DEFAULT_SUN_HOUR, daylight, eyeLiftM, sunDirection, sunPosition } from './site'
import { DESKTOP_LAMP_SHADOWS, LAMP_COLOR, SPOT_ANGLE, SPOT_PENUMBRA, TOUCH_LAMP_SHADOWS, lampIntensity } from './lamps'
import { useMediaQuery } from '../../shell/useDesktop'
import { usePageArtboards } from '../pages/activePage'
import { pickArtboard } from './activeArtboard'

const FOV = PRESET_FOV
const FLY_MS = 450
const PNG_WIDTH = 1920
const PNG_HEIGHT = 1080
const INTRO_MS = 650
const END_ELEV = (48 * Math.PI) / 180
const START_ELEV = (88 * Math.PI) / 180
const AZIMUTH = 0.55
const MIN_SCALE = 0.001
/**
 * Render layers. The main camera draws layer 0 only. The full-height shadow copies (ceiling, walls, posts)
 * are on LAYER_CASTER only: never drawn, but the sun (with the Ceiling shadow switch on) and the lamps
 * read them in their shadow pass. The furniture (lamps excepted, or a lamp would shade its own light) is
 * also on LAYER_FURNITURE, which the lamp shadows read; the lamps skip layer 0, so a cutaway wall that
 * moves with the camera never makes their static shadow maps stale.
 */
const LAYER_CASTER = 1
const LAYER_FURNITURE = 2
/** Ceiling glow (emissive) at full day; it goes down with the sky light at night. */
const CEILING_GLOW = 0.12
const THRESHOLD_Y = 0.05
const EDGE_OPACITY = 0.16
// Béton & Verre 3D studio (documentation/agent-guide.md). Ink poche at the cutaway top edge, glass, leaves
// and the one signal accent; nothing glows, so the selection material carries no emissive.
const INK = 0x17191b
const GLASS = 0xbfd3da
const SIGNAL = 0xd93a12
const THUMB_WIDTH = 320
const THUMB_HEIGHT = 180

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const range = (ms: number, from: number, to: number) => easeOut((ms - from) / (to - from))

/** A running camera flight: eased from one pose to another (ortho also eases the visible half-height). */
type Flight = { t0: number; fromPos: THREE.Vector3; toPos: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; fromVis: number; toVis: number }

type Api = {
  setProjection: (p: ViewProjection) => void
  setBackdrop: (b: ViewBackdrop) => void
  setShadows: (on: boolean) => void
  setSelection: (s: Selection) => void
  setWalkMode: (active: boolean) => void
  setWalkEyeHeight: (heightCm: number) => void
  setWalkFov: (fovDeg: number) => void
  /** Project north, artboard floor and sun hour: turns the sun and repaints the panorama horizon (no rebuild). */
  setSite: (northDeg: number | undefined, floor: number | undefined, hour: number) => void
  /** The ceiling casts its shadow or not (it shows only in walk mode). */
  setCeilingShadow: (on: boolean) => void
  /** The lamps light the scene or not (no rebuild; one material recompile). */
  setLamps: (on: boolean) => void
}
type SavedCamera = { artboardId: string; pos: THREE.Vector3; target: THREE.Vector3; orthoHalfH: number; zoom: number }
/**
 * Last camera of each artboard, by artboard id. Module level: View3D unmounts when the user leaves
 * View mode (App renders it only there), so a ref would lose the camera on every mode switch.
 */
const savedCameras = new Map<string, SavedCamera>()

/** Floor-plane outline of a floor or threshold as a Shape in (x, -z), so rotateX(-PI/2) lays it on XZ facing +Y. */
function flatGeometry(
  verts: { x: number; z: number }[],
  pattern: FloorMeshData['floorPattern'],
  angleDeg: number | undefined,
  y: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape(verts.map((p) => new THREE.Vector2(p.x, -p.z)))
  const geo = new THREE.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  const tile = pattern && pattern !== 'solid' ? FLOOR_TILE_CM[pattern] : null
  if (tile) {
    // UV = position in cm, turned by the pattern angle (SVG rotate is clockwise on screen), in tile units.
    const a = ((angleDeg ?? 0) * Math.PI) / 180
    const cos = Math.cos(a), sin = Math.sin(a)
    const pos = geo.getAttribute('position')
    const uv = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      uv[i * 2] = (x * cos + z * sin) / tile.w
      uv[i * 2 + 1] = -(-x * sin + z * cos) / tile.h
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  }
  return geo
}

/** Rounded-corner slab: `w` by `d` footprint (radii order tl, tr, br, bl), `h` tall, centred on the origin. */
function roundedBoxGeometry(w: number, h: number, d: number, radii: [number, number, number, number]): THREE.BufferGeometry {
  const [tl, tr, br, bl] = radii
  if (tl + tr + br + bl <= 0) return new THREE.BoxGeometry(w, h, d)
  const hw = w / 2, hd = d / 2
  // Shape in (x, -z): the top of the 2D plan is -z, so it is +y here.
  const s = new THREE.Shape()
  s.moveTo(-hw + bl, -hd)
  s.lineTo(hw - br, -hd)
  if (br > 0) s.quadraticCurveTo(hw, -hd, hw, -hd + br)
  s.lineTo(hw, hd - tr)
  if (tr > 0) s.quadraticCurveTo(hw, hd, hw - tr, hd)
  s.lineTo(-hw + tl, hd)
  if (tl > 0) s.quadraticCurveTo(-hw, hd, -hw, hd - tl)
  s.lineTo(-hw, -hd + bl)
  if (bl > 0) s.quadraticCurveTo(-hw, -hd, -hw + bl, -hd)
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -h / 2, 0)
  return geo
}

/** Geometry of one furniture part, centred on its own origin (the mesh is moved to the part centre). */
function partGeometry(p: FurniturePartData): THREE.BufferGeometry {
  if (p.kind === 'cylinder') {
    const geo = new THREE.CylinderGeometry(p.sx / 2, p.sx / 2, p.sy, 24)
    if (p.sx !== p.sz && p.sx > 0) geo.scale(1, 1, p.sz / p.sx)
    if (p.rotationX) geo.rotateX(p.rotationX)
    if (p.rotationY) geo.rotateY(p.rotationY)
    return geo
  }
  const geo = p.kind === 'roundedBox' && p.cornerRadiiCm && p.cornerRadiiCm.some((r) => r > 0)
    ? roundedBoxGeometry(p.sx, p.sy, p.sz, p.cornerRadiiCm)
    : new THREE.BoxGeometry(p.sx, p.sy, p.sz)
  if (p.rotationY) geo.rotateY(p.rotationY)
  return geo
}

/**
 * Build a prism BufferGeometry for one wall piece from its 2D joined footprint polygon, centred at
 * y = 0 in the wall's local (x, z) space. Material groups: 0 = outer (caps & ends), 1 = inner, 2 = opposite.
 */
function wallPieceGeometry(
  w: WallSegmentData,
  p: WallPieceData,
  theta: number,
  s: 1 | -1,
  o0: number,
  o1: number,
): THREE.BufferGeometry | null {
  const worldPoly = wallPieceFootprint(w, p)
  if (worldPoly.length < 3) return null
  const cos = Math.cos(theta), sin = Math.sin(theta)
  const local: { x: number; z: number }[] = worldPoly.map((pt: Pt) => {
    const rx = pt.x - w.start.x, rz = pt.z - w.start.z
    return { x: rx * cos - rz * sin, z: rx * sin + rz * cos }
  })
  // Ensure CCW winding around +Y (signedAreaXZ < 0) so outward normals face out and top cap faces +Y.
  let area2 = 0
  for (let i = 0; i < local.length; i++) {
    const a = local[i], b = local[(i + 1) % local.length]
    area2 += a.x * b.z - b.x * a.z
  }
  if (area2 > 0) local.reverse()

  const hy = (p.y1 - p.y0) / 2
  const n = local.length
  const zInner = s * o0, zOpposite = s * o1
  const buckets: [number[], number[], number[]] = [[], [], []] // positions per material group
  const normBuckets: [number[], number[], number[]] = [[], [], []]
  const pushTri = (
    groupIdx: 0 | 1 | 2,
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    nx: number, ny: number, nz: number,
  ) => {
    buckets[groupIdx].push(ax, ay, az, bx, by, bz, cx, cy, cz)
    normBuckets[groupIdx].push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
  }

  // Top (+Y) and bottom (-Y) caps -> outer (0).
  for (let i = 1; i + 1 < n; i++) {
    const a = local[0], b = local[i], c = local[i + 1]
    pushTri(0, a.x, hy, a.z, b.x, hy, b.z, c.x, hy, c.z, 0, 1, 0)
    pushTri(0, a.x, -hy, a.z, c.x, -hy, c.z, b.x, -hy, b.z, 0, -1, 0)
  }
  // Side quads.
  for (let i = 0; i < n; i++) {
    const a = local[i], b = local[(i + 1) % n]
    const ex = b.x - a.x, ez = b.z - a.z
    const len = Math.hypot(ex, ez)
    if (len < 1e-6) continue
    const nx = -ez / len, nz = ex / len
    let gIdx: 0 | 1 | 2 = 0
    if (Math.abs(a.z - zInner) < 1e-2 && Math.abs(b.z - zInner) < 1e-2) gIdx = 1
    else if (Math.abs(a.z - zOpposite) < 1e-2 && Math.abs(b.z - zOpposite) < 1e-2) gIdx = 2
    pushTri(gIdx, a.x, hy, a.z, a.x, -hy, a.z, b.x, -hy, b.z, nx, 0, nz)
    pushTri(gIdx, a.x, hy, a.z, b.x, -hy, b.z, b.x, hy, b.z, nx, 0, nz)
  }

  const pos: number[] = []
  const norm: number[] = []
  const geo = new THREE.BufferGeometry()
  let offset = 0
  for (let gIdx = 0; gIdx < 3; gIdx++) {
    const count = buckets[gIdx].length / 3
    if (count > 0) {
      pos.push(...buckets[gIdx])
      norm.push(...normBuckets[gIdx])
      geo.addGroup(offset, count, gIdx)
      offset += count
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3))
  return geo
}

/**
 * The horizontal segments at the top of an edge outline: the cut edge of a cutaway wall.
 * Drawn as a solid ink line over the wall, so the 3D cut echoes the ink poche of the 2D plan.
 * Null when the geometry has no horizontal top segment.
 */
function topEdgeGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const edges = new THREE.EdgesGeometry(g, 1)
  const src = edges.getAttribute('position')
  const top: number[] = []
  let maxY = -Infinity
  for (let i = 0; i < src.count; i++) maxY = Math.max(maxY, src.getY(i))
  for (let i = 0; i + 1 < src.count; i += 2) {
    if (src.getY(i) >= maxY - 1e-3 && src.getY(i + 1) >= maxY - 1e-3) {
      top.push(src.getX(i), src.getY(i), src.getZ(i), src.getX(i + 1), src.getY(i + 1), src.getZ(i + 1))
    }
  }
  edges.dispose()
  if (top.length === 0) return null
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(top, 3))
  return out
}

/** A wall solid or glass pane that is clipped (not squashed) to the current wall height. */
type ClipPart = { meshes: THREE.Object3D[]; y0: number; y1: number }
/** One painted wall solid plus the three materials it had before a selection repaint. */
type PaintedMesh = { mesh: THREE.Mesh; mats: THREE.Material[] }
type WallEntry = {
  group: THREE.Group
  data: WallSegmentData
  parts: ClipPart[]
  ratio: number
  /** The wall solids that the selection can repaint (never the frames, glass or ink top lines). */
  painted: PaintedMesh[]
}

// Fence (balcony railing) sizes in cm: a top handrail, a bottom rail, end posts and thin balusters.
const FENCE_TOP_RAIL_H = 4
const FENCE_BOTTOM_RAIL_H = 3
const FENCE_BOTTOM_RAIL_Y = 6
const FENCE_POST_W = 3.5
const FENCE_BALUSTER_W = 2
const FENCE_BALUSTER_STEP = 18
/** A fence piece shorter than this gets one centred post instead of two end posts. */
const FENCE_MIN_POST_SPAN = 2 * FENCE_POST_W

/** Show only the part of `part` below `height` cm: scale and move it, or hide it when nothing remains. */
function applyWallHeight(part: ClipPart, height: number) {
  const span = clipSpanToHeight(part.y0, part.y1, height)
  for (const m of part.meshes) {
    m.visible = !!span
    if (!span) continue
    const full = part.y1 - part.y0
    m.scale.y = (span.y1 - span.y0) / full
    m.position.y = (span.y0 + span.y1) / 2
  }
}
type PostEntry = { group: THREE.Group; wallIds: [string, string] }
type SolidEntry = { group: THREE.Group; heightCm: number; ratio: number }

/** Depth rank of a furniture part: its index in the part list, clamped, used for the polygon offset. */
function furniturePartRank(index: number): number {
  return Math.min(Math.max(0, index), 40)
}

/**
 * Polygon offset of a part rank: overlapping parts of one model can have coplanar faces, so push every later
 * part (usually a detail on a bigger part) in front, and it wins the depth test instead of flickering.
 */
function furniturePartPolygonOffset(rank: number): THREE.MeshStandardMaterialParameters {
  return rank > 0
    ? { polygonOffset: true, polygonOffsetFactor: -rank * 0.1, polygonOffsetUnits: -rank * 2 }
    : {}
}

/**
 * Painted mirror glass: a diagonal silver-blue gradient with 2 thin, soft white streaks that suggest a
 * reflection. Real reflections are too heavy, so every mirror part shares this one texture.
 * Null without a canvas (the unit tests run in Node): such a part falls back to a plain MIRROR_COLOR.
 */
function mirrorGlassTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) return null
  const base = g.createLinearGradient(0, 0, size, size)
  base.addColorStop(0, '#eef3f6')
  base.addColorStop(0.55, '#b7c6cf')
  base.addColorStop(1, '#8fa3ae')
  g.fillStyle = base
  g.fillRect(0, 0, size, size)
  // 2 thin, soft, semi-transparent white streaks, parallel to the diagonal, to suggest a reflection.
  for (const [x0, w, a] of [[0.12, 0.07, 0.34], [0.28, 0.035, 0.22]] as [number, number, number][]) {
    const band = g.createLinearGradient(x0 * size, 0, (x0 + w) * size, 0)
    band.addColorStop(0, 'rgba(255, 255, 255, 0)')
    band.addColorStop(0.5, `rgba(255, 255, 255, ${a})`)
    band.addColorStop(1, 'rgba(255, 255, 255, 0)')
    g.fillStyle = band
    g.beginPath()
    g.moveTo(x0 * size, 0)
    g.lineTo((x0 + w) * size, 0)
    g.lineTo((x0 + w) * size + size * 0.25, size)
    g.lineTo(x0 * size + size * 0.25, size)
    g.closePath()
    g.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Material options for a solid or glowing furniture part (translucent glass uses `glassMat`, a mirror part
 * uses the shared mirror material of its depth rank).
 * `index` is the part position in the part list: coplanar faces of overlapping parts are pushed apart so that
 * a later part is drawn in front of an earlier one.
 */
export function furniturePartMaterialOptions(
  p: Pick<FurniturePartData, 'color' | 'emissive'>,
  index: number,
): THREE.MeshStandardMaterialParameters {
  const offset = furniturePartPolygonOffset(furniturePartRank(index))
  return p.emissive
    ? { emissive: p.color, emissiveIntensity: 0.9, roughness: 0.4, ...offset }
    : { roughness: 0.7, ...offset }
}

/** One furniture item: its pivot group, its id and the solid parts the selection can repaint. */
type FurnitureEntry = {
  id: string
  group: THREE.Group
  /** The repaintable parts, each with its own material and its depth rank (the clamped part index). */
  painted: { mesh: THREE.Mesh; mat: THREE.Material; rank: number }[]
}

type Built = {
  scene: THREE.Scene
  sun: THREE.DirectionalLight
  hemi: THREE.HemisphereLight
  fill: THREE.DirectionalLight
  /** Ceiling slabs over rooms and thresholds; shown only in walk mode. */
  ceilingGroup: THREE.Group
  /**
   * Shadow-only copies (no colour, no depth) of the ceiling and of the walls and corner posts at full
   * height, on LAYER_CASTER: the sun reads them while the Ceiling shadow switch is on, the lamps always.
   */
  shadowCaster: THREE.Group
  walls: WallEntry[]
  posts: PostEntry[]
  solids: SolidEntry[]
  furniture: THREE.Group[]
  /** Same items as `furniture`, with the data the selection needs. */
  furnitureEntries: FurnitureEntry[]
  /** Vermilion materials of the selection (disposed with the scene). */
  selWallMats: THREE.Material[]
  selFurnMat: THREE.Material
  /** Selection material of a part of depth rank `r`, with the same polygon offset as the part. */
  selFurnMatFor: (rank: number) => THREE.Material
  /** Put the sun in the direction of `sunDirection(northDeg, hour)`, at the same distance from the model. */
  aimSun: (northDeg: number | undefined, hour: number) => void
  /** Ceiling material: its glow follows the sky light. */
  ceilingMat: THREE.MeshStandardMaterial
  /** Lamp lights (lamps.ts), strongest first; the first `maxShadows` may cast a static shadow. */
  lamps: (THREE.PointLight | THREE.SpotLight)[]
  /** Summed flux of the lamps, lumen. */
  lampLumens: number
  dispose: () => void
}

function buildThreeScene(data: SceneData, shadows: boolean, ceilingHeightCm: number, northDeg: number | undefined, sunHour: number, maxShadows: number): Built {
  const scene = new THREE.Scene()
  const b = data.bounds
  const R = Math.max(Math.hypot(b.sizeX, b.sizeZ) / 2, 100)

  // Lights.
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9ced2, 1.15)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.4)
  // The sun follows the project north. Its distance (about 2 R) keeps the shadow frustum below valid.
  const SUN_DIST = R * Math.hypot(0.8, 1.8, 0.5)
  const aimSun = (n: number | undefined, hour: number) => {
    const d = sunDirection(n, hour)
    sun.position.set(b.centerX + d.x * SUN_DIST, d.y * SUN_DIST, b.centerZ + d.z * SUN_DIST)
  }
  aimSun(northDeg, sunHour)
  sun.target.position.set(b.centerX, 0, b.centerZ)
  sun.castShadow = shadows
  const sc = sun.shadow.camera
  const ext = R * 1.3
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext
  // A negative near plane keeps casters between the sun and the model in the shadow map, even when a
  // low sun sits under the ceiling height (walk mode: the ceiling must still cast its shadow).
  sc.near = -SUN_DIST; sc.far = SUN_DIST + R * 3
  sc.updateProjectionMatrix() // not automatic: without it the shadow frustum stays at its +-5 default
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.6
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.35)
  fill.position.set(b.centerX - R, R * 0.8, b.centerZ - R * 0.6)
  fill.target.position.set(b.centerX, 0, b.centerZ)
  scene.add(fill, fill.target)

  // Lamps: real lights at the glowing parts of the lamp models. Their shadows are static (lamps and
  // furniture do not move), so a shadow map renders once, then only when `needsUpdate` is set again.
  const lamps: Built['lamps'] = []
  data.lamps.forEach((l, i) => {
    const intensity = lampIntensity(l.lumens, l.kind)
    let light: THREE.PointLight | THREE.SpotLight
    if (l.kind === 'spot') {
      const spot = new THREE.SpotLight(LAMP_COLOR, intensity, l.rangeCm, SPOT_ANGLE, SPOT_PENUMBRA, 2)
      spot.target.position.set(l.x, 0, l.z)
      scene.add(spot.target)
      light = spot
    } else light = new THREE.PointLight(LAMP_COLOR, intensity, l.rangeCm, 2)
    light.position.set(l.x, l.y, l.z)
    light.castShadow = shadows && i < maxShadows
    light.shadow.autoUpdate = false
    light.shadow.needsUpdate = true
    light.shadow.mapSize.set(512, 512)
    light.shadow.bias = -0.002
    light.shadow.normalBias = 0.5
    light.shadow.radius = 2
    light.shadow.camera.near = 5
    light.shadow.camera.far = l.rangeCm
    light.shadow.camera.layers.set(LAYER_CASTER)
    light.shadow.camera.layers.enable(LAYER_FURNITURE)
    lamps.push(light)
    scene.add(light)
  })
  const lampItems = new Set(data.lamps.flatMap((l) => l.itemIds))
  const lampLumens = data.lamps.reduce((t, l) => t + l.lumens, 0)

  const materials = new Map<string, THREE.Material>()
  /** Textures owned by those materials (a material does not dispose its map). */
  const mirrorTexs: THREE.Texture[] = []
  const mat = (key: string, make: () => THREE.Material) => {
    let m = materials.get(key)
    if (!m) { m = make(); materials.set(key, m) }
    return m
  }
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    mat(`std|${color}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra }))
  const edgeMat = mat('edge', () => new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: EDGE_OPACITY }))
  // Ink poche of the 2D plan: the cut top of a cutaway wall is a solid ink line.
  const inkMat = mat('edge-ink', () => new THREE.LineBasicMaterial({ color: INK }))
  const glassMat = mat('glass', () => new THREE.MeshStandardMaterial({
    color: GLASS, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0, depthWrite: false,
  }))
  // Mirror glass: one shared gradient texture (created once, disposed with the scene) and one material
  // per depth rank, so a mirror face in front of its frame keeps the polygon offset of the part.
  const mirrorMat = mat('mirror', () => {
    const tex = mirrorGlassTexture() // one texture for every mirror of the scene
    if (tex) mirrorTexs.push(tex)
    // No canvas (Node): a plain silver-blue part, so a scene build never throws.
    return tex
      ? new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.15, metalness: 0.1 })
      : new THREE.MeshStandardMaterial({ color: MIRROR_COLOR, roughness: 0.15, metalness: 0.1 })
  })
  const mirrorMatFor = (rank: number): THREE.Material => rank === 0
    ? mirrorMat
    : mat(`mirror|${rank}`, () => {
      const m = mirrorMat.clone() // the texture stays shared
      m.polygonOffset = true
      m.polygonOffsetFactor = -rank * 0.1
      m.polygonOffsetUnits = -rank * 2
      return m
    })
  // Vermilion marks the selection, matte: no emissive, no glow, no outline halo.
  const selWallMat = mat('sel-wall', () => new THREE.MeshStandardMaterial({ color: SIGNAL, roughness: 0.95, metalness: 0 }))
  const selFurnMat = mat('sel-furn', () => new THREE.MeshStandardMaterial({ color: SIGNAL, roughness: 0.7, metalness: 0 }))
  // A selected part keeps the polygon offset of the part it repaints, or it would z-fight again.
  const selFurnMatFor = (rank: number): THREE.Material => rank === 0
    ? selFurnMat
    : mat(`sel-furn|${rank}`, () => {
      const m = selFurnMat.clone()
      m.polygonOffset = true
      m.polygonOffsetFactor = -rank * 0.1
      m.polygonOffsetUnits = -rank * 2
      return m
    })
  const selWallMats = [selWallMat, selWallMat, selWallMat]
  const geometries: THREE.BufferGeometry[] = []
  const geo = <T extends THREE.BufferGeometry>(g: T): T => { geometries.push(g); return g }

  // Floors and door thresholds.
  // Thresholds sit 0.5 mm above the floor: pull them towards the camera so they never z-fight at far zoom.
  const THRESHOLD_OFFSET = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }
  const floorMaterial = (pattern: FloorMeshData['floorPattern'], fill: string | undefined, threshold = false) => {
    const extra: THREE.MeshStandardMaterialParameters = threshold ? THRESHOLD_OFFSET : {}
    const suffix = threshold ? '|threshold' : ''
    const tex = getFloorTexture(pattern, fill)
    if (tex) return mat(`floor|${pattern}|${fill ?? ''}${suffix}`, () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0, ...extra }))
    return mat(`floor|solid|${fill ?? ''}${suffix}`, () => new THREE.MeshStandardMaterial({ color: floorBaseColor(fill), roughness: 0.9, metalness: 0, ...extra }))
  }
  for (const f of data.floors) {
    const m = new THREE.Mesh(geo(flatGeometry(f.vertices, f.floorPattern, f.floorPatternAngleDeg, 0)), floorMaterial(f.floorPattern, f.fill))
    m.receiveShadow = true
    scene.add(m)
  }
  for (const t of data.thresholds) {
    const m = new THREE.Mesh(geo(flatGeometry(t.vertices, t.floorPattern, t.floorPatternAngleDeg, THRESHOLD_Y)), floorMaterial(t.floorPattern, t.fill, true))
    m.receiveShadow = true
    scene.add(m)
  }

  // Ceiling: hidden until walk mode. Double-sided so it shows from below. Lit from below by the hemisphere
  // ground colour; a small emissive keeps it bright under every backdrop. It casts no shadow itself.
  // The shadow comes from `shadowCaster`: the same slabs, always visible but drawn with no colour and no
  // depth, so they only cast a shadow. three.js skips invisible meshes in the shadow pass, so this keeps
  // the ceiling shadow in the orbit view too: the sun reaches the rooms only through the windows and
  // openings. The walls add their own full-height copies below, so a cutaway (lowered) wall does not
  // let the sun in under the ceiling. The casters sit on LAYER_CASTER: the Ceiling shadow switch
  // (`setCeilingShadow`) adds that layer to the sun's shadow camera or takes it away. The lamps always read it.
  const ceilingGroup = new THREE.Group()
  ceilingGroup.visible = false
  const ceilingMat = mat('ceiling', () => new THREE.MeshStandardMaterial({
    color: 0xf4f3ef, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, emissive: 0xf4f3ef, emissiveIntensity: CEILING_GLOW,
  })) as THREE.MeshStandardMaterial
  const shadowCaster = new THREE.Group()
  const casterMat = mat('ceiling-caster', () => new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide,
  }))
  for (const poly of [...data.floors, ...data.thresholds]) {
    const g = geo(flatGeometry(poly.vertices, undefined, undefined, ceilingHeightCm))
    const m = new THREE.Mesh(g, ceilingMat)
    m.castShadow = false
    m.receiveShadow = false
    ceilingGroup.add(m)
    const c = new THREE.Mesh(g, casterMat)
    c.castShadow = true
    c.receiveShadow = false
    c.layers.set(LAYER_CASTER)
    shadowCaster.add(c)
  }
  scene.add(ceilingGroup, shadowCaster)

  // Push wall faces back a little so the edge lines never z-fight with them.
  const pushBack = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }
  // Matte concrete (roughness 0.95): the studio has no reflection, only a soft diffuse falloff.
  const concrete = { ...pushBack, roughness: 0.95 }

  // Walls: a pivot group at the wall start, on the floor. Scaling its y animates the height.
  const walls: WallEntry[] = []
  for (const w of data.walls) {
    const group = new THREE.Group()
    const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z
    const theta = Math.atan2(-dz, dx)
    group.position.set(w.start.x, 0, w.start.z)
    group.rotation.y = theta
    // Same pivot as the wall, but in the shadow caster: its scale never changes.
    const wallCaster = new THREE.Group()
    wallCaster.position.copy(group.position)
    wallCaster.rotation.y = theta
    shadowCaster.add(wallCaster)
    const s = w.outwardNormal.x * Math.sin(theta) + w.outwardNormal.z * Math.cos(theta) >= 0 ? 1 : -1
    const [o0, o1] = wallSideOffsets(w)
    const zc = (s * (o0 + o1)) / 2
    // Push wall faces back a little so the edge lines never z-fight with them.
    const inner = std(w.innerColor, concrete), outer = std(w.outerColor, concrete)
    // Face away from the room: the paint of the room on the other side of a shared wall, else the outer paint.
    const opposite = w.oppositeColor ? std(w.oppositeColor, concrete) : outer
    const parts: ClipPart[] = []
    const painted: PaintedMesh[] = []
    const mats = [outer, inner, opposite]
    // A fence bar (rail, post or baluster): a small box centred at (x, y) that clips on its own span.
    const bar = (bw: number, bh: number, bd: number, x: number, y: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(geo(new THREE.BoxGeometry(bw, bh, bd)), m)
      mesh.position.set(x, y, zc)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
      parts.push({ meshes: [mesh], y0: y - bh / 2, y1: y + bh / 2 })
    }
    if (w.kind === 'fence') {
      // Balcony railing: a handrail, a bottom rail, end posts and thin balusters, no solid slab.
      const railMat = std(w.innerColor, concrete)
      const railDepth = Math.min(12, Math.max(3, w.thicknessCm * 1.5))
      const dirX = w.lengthCm > 1e-6 ? dx / w.lengthCm : 1
      const dirZ = w.lengthCm > 1e-6 ? dz / w.lengthCm : 0
      for (const p of w.pieces) {
        const poly = wallPieceFootprint(w, p)
        if (poly.length < 3) continue
        let u0 = Infinity, u1 = -Infinity
        for (const pt of poly) {
          const u = (pt.x - w.start.x) * dirX + (pt.z - w.start.z) * dirZ
          if (u < u0) u0 = u
          if (u > u1) u1 = u
        }
        const span = u1 - u0, full = p.y1 - p.y0
        if (span <= 0.1 || full <= 0) continue
        const midU = (u0 + u1) / 2
        // Top handrail, kept inside the piece when the piece is short.
        const topH = Math.min(FENCE_TOP_RAIL_H, full)
        const topRailBottom = p.y1 - topH
        bar(span, topH, railDepth, midU, p.y1 - topH / 2, railMat)
        // Bottom rail, only when the piece is tall enough to show the open gap above it.
        const hasBottom = full > 12
        if (hasBottom) bar(span, FENCE_BOTTOM_RAIL_H, railDepth * 0.85, midU, p.y0 + FENCE_BOTTOM_RAIL_Y, railMat)
        const barBottom = hasBottom ? p.y0 + FENCE_BOTTOM_RAIL_Y + FENCE_BOTTOM_RAIL_H / 2 : p.y0
        // End posts over the full height of the piece, or one centred post on a very short piece.
        const postY = (p.y0 + p.y1) / 2
        if (span > FENCE_MIN_POST_SPAN) {
          bar(FENCE_POST_W, full, railDepth, u0 + FENCE_POST_W / 2, postY, railMat)
          bar(FENCE_POST_W, full, railDepth, u1 - FENCE_POST_W / 2, postY, railMat)
        } else bar(FENCE_POST_W, full, railDepth, midU, postY, railMat)
        // Thin balusters between the bottom rail and the handrail, about FENCE_BALUSTER_STEP apart.
        const from = u0 + FENCE_POST_W * 1.5, to = u1 - FENCE_POST_W * 1.5
        const n = to - from > FENCE_BALUSTER_W ? Math.floor((to - from) / FENCE_BALUSTER_STEP) : 0
        if (n > 0 && topRailBottom - barBottom > 1) {
          const h = topRailBottom - barBottom
          for (let i = 1; i <= n; i++) {
            bar(FENCE_BALUSTER_W, h, FENCE_BALUSTER_W, from + ((to - from) * i) / (n + 1), (barBottom + topRailBottom) / 2, railMat)
          }
        }
      }
    } else {
      for (const p of w.pieces) {
        const pg = wallPieceGeometry(w, p, theta, s, o0, o1)
        if (!pg) continue
        const g = geo(pg)
        const mesh = new THREE.Mesh(g, mats)
        mesh.position.set(0, (p.y0 + p.y1) / 2, 0)
        mesh.castShadow = true
        mesh.receiveShadow = true
        group.add(mesh)
        // Full-height shadow copy: never lowered by the cutaway, so the ceiling shadow stays closed.
        const caster = new THREE.Mesh(g, casterMat)
        caster.castShadow = true
        caster.layers.set(LAYER_CASTER)
        caster.position.copy(mesh.position)
        wallCaster.add(caster)
        const lines = new THREE.LineSegments(geo(new THREE.EdgesGeometry(g)), edgeMat)
        lines.position.copy(mesh.position)
        group.add(lines)
        const meshes: THREE.Object3D[] = [mesh, lines]
        // Ink poche on the cutaway top edge: a solid ink line over the soft outline.
        const topGeo = topEdgeGeometry(g)
        if (topGeo) {
          const ink = new THREE.LineSegments(geo(topGeo), inkMat)
          ink.position.copy(mesh.position)
          group.add(ink)
          meshes.push(ink)
        }
        painted.push({ mesh, mats })
        parts.push({ meshes, y0: p.y0, y1: p.y1 })
      }
    }
    // Window and door models (frames, glass, leaves, handles, sliding panels). Each part clips to the wall height
    // like a wall piece, so a lowered wall never leaves a frame or a leaf floating above it. The window panes
    // of the wall data are drawn by the models (their glass), not a second time.
    for (const model of w.openingModels) {
      for (const p of model.parts) {
        const g = geo(new THREE.BoxGeometry(p.su, p.sy, p.sd))
        // An arch spandrel slice is part of the wall: the same matte concrete as the wall faces, and no
        // edge outline (the slices would show as vertical stripes on the wall).
        const spandrel = p.kind === 'spandrel'
        const material = p.kind === 'glass' ? glassMat : spandrel ? std(p.color, concrete) : std(p.color, { roughness: 0.6 })
        const mesh = new THREE.Mesh(g, material)
        mesh.position.set(p.u, p.y, s * p.d)
        mesh.rotation.y = -s * p.rotation
        const meshes: THREE.Object3D[] = [mesh]
        if (spandrel) {
          mesh.castShadow = true
          mesh.receiveShadow = true
        } else if (p.solid) {
          mesh.castShadow = true
          mesh.receiveShadow = true
          const lines = new THREE.LineSegments(geo(new THREE.EdgesGeometry(g)), edgeMat)
          lines.position.copy(mesh.position)
          lines.rotation.copy(mesh.rotation)
          meshes.push(lines)
        } else mesh.renderOrder = 2
        group.add(...meshes)
        parts.push({ meshes, y0: p.y0, y1: p.y1 })
      }
    }
    const entry: WallEntry = { group, data: w, parts, ratio: MIN_SCALE, painted }
    for (const part of parts) applyWallHeight(part, MIN_SCALE * w.heightCm)
    scene.add(group)
    walls.push(entry)
  }

  // Corner posts.
  const posts: PostEntry[] = []
  for (const p of data.cornerPosts) {
    const shape = new THREE.Shape(p.vertices.map((v) => new THREE.Vector2(v.x, -v.z)))
    const g = geo(new THREE.ExtrudeGeometry(shape, { depth: p.heightCm, bevelEnabled: false }))
    g.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(g, std(DEFAULT_WALL_OUTER_COLOR))
    mesh.castShadow = true
    mesh.receiveShadow = true
    const caster = new THREE.Mesh(g, casterMat)
    caster.castShadow = true
    caster.layers.set(LAYER_CASTER)
    shadowCaster.add(caster)
    const group = new THREE.Group()
    group.add(mesh)
    group.scale.y = MIN_SCALE
    scene.add(group)
    posts.push({ group, wallIds: p.wallIds })
  }

  // Solids (columns, ducts, shafts): extruded prisms from the floor to the ceiling, in the wall material.
  const solids: SolidEntry[] = []
  for (const s of data.solids) {
    const shape = new THREE.Shape(s.vertices.map((v) => new THREE.Vector2(v.x, -v.z)))
    const g = geo(new THREE.ExtrudeGeometry(shape, { depth: s.heightCm, bevelEnabled: false }))
    g.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(g, std(DEFAULT_WALL_OUTER_COLOR, concrete))
    mesh.castShadow = true
    mesh.receiveShadow = true
    const caster = new THREE.Mesh(g, casterMat)
    caster.castShadow = true
    caster.layers.set(LAYER_CASTER)
    shadowCaster.add(caster)
    const group = new THREE.Group()
    group.add(mesh)
    const lines = new THREE.LineSegments(geo(new THREE.EdgesGeometry(g)), edgeMat)
    group.add(lines)
    const topGeo = topEdgeGeometry(g)
    if (topGeo) group.add(new THREE.LineSegments(geo(topGeo), inkMat))
    group.scale.y = MIN_SCALE
    scene.add(group)
    solids.push({ group, heightCm: s.heightCm, ratio: MIN_SCALE })
  }

  // Furniture: a pivot group on the floor; each part mesh sits at its item-local position.
  const furniture: THREE.Group[] = []
  const furnitureEntries: FurnitureEntry[] = []
  for (const f of data.furniture) {
    const group = new THREE.Group()
    group.position.set(f.x, 0, f.z)
    group.rotation.y = f.rotationY
    const painted: FurnitureEntry['painted'] = []
    f.parts.forEach((p, i) => {
      const g = geo(partGeometry(p))
      const partMat = p.translucent
        ? glassMat
        : p.mirror
          ? mirrorMatFor(furniturePartRank(i))
          : std(p.color, furniturePartMaterialOptions(p, i))
      const mesh = new THREE.Mesh(g, partMat)
      mesh.position.set(p.cx, p.cy, p.cz)
      mesh.castShadow = !p.translucent && !p.emissive
      mesh.receiveShadow = !p.emissive
      if (!lampItems.has(f.id)) mesh.layers.enable(LAYER_FURNITURE)
      group.add(mesh)
      // Glass and mirror parts stay out of `painted`: the selection repaint never replaces their material,
      // so a mirror never takes the vermilion of a selected item (and never the item colour either).
      if (!p.translucent && !p.mirror) painted.push({ mesh, mat: partMat, rank: furniturePartRank(i) })
      // Blueprint look: an edge outline on every part.
      const lines = new THREE.LineSegments(geo(new THREE.EdgesGeometry(g, 30)), edgeMat)
      lines.position.copy(mesh.position)
      group.add(lines)
    })
    group.scale.y = MIN_SCALE
    scene.add(group)
    furniture.push(group)
    furnitureEntries.push({ id: f.id, group, painted })
  }

  return {
    scene, sun, hemi, fill, aimSun, ceilingMat, lamps, lampLumens, ceilingGroup, shadowCaster, walls, posts, solids, furniture, furnitureEntries, selWallMats, selFurnMat, selFurnMatFor,
    dispose: () => {
      scene.traverse((o) => { if ((o as THREE.Light).isLight) (o as THREE.DirectionalLight).shadow?.dispose() })
      for (const g of geometries) g.dispose()
      for (const m of materials.values()) m.dispose()
      for (const t of mirrorTexs) t.dispose()
      disposeAll()
    },
  }
}

export default function View3D({ handleRef }: { handleRef?: RefObject<View3DHandle | null> } = {}) {
  const activeId = useUi((s) => s.activeArtboardId)
  // Only the artboards of the active page: a page switch in the left panel switches the scene.
  const artboards = usePageArtboards()
  const artboard = pickArtboard(artboards, activeId)
  const wallViewMode = useUi((s) => s.wallViewMode)
  const viewProjection = useUi((s) => s.viewProjection)
  const viewBackdrop = useUi((s) => s.viewBackdrop)
  const viewShadows = useUi((s) => s.viewShadows)
  const viewSimpleFurniture = useUi((s) => s.viewSimpleFurniture)
  const selection = useUi((s) => s.selection)
  const walkMode = useUi((s) => s.walkMode)
  const walkEyeHeightCm = useUi((s) => s.walkEyeHeightCm)
  const walkFovDeg = useUi((s) => s.walkFovDeg)
  const ceilingHeightCm = artboard?.ceilingHeightCm ?? DEFAULT_CEILING_HEIGHT_CM
  const northDeg = useDoc((s) => s.doc.northDeg)
  const sunHour = useUi((s) => s.viewSunHour) ?? DEFAULT_SUN_HOUR
  const ceilingShadow = useUi((s) => s.viewCeilingShadow) ?? false
  const lampsOn = useUi((s) => s.viewLamps) ?? false
  const floor = artboard?.floor
  // Touch screen: the walk mode then reads the virtual joystick and a one finger drag turns the eye.
  const coarsePointer = useMediaQuery(COARSE_POINTER_QUERY)

  const [webglFailed, setWebglFailed] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const artboardId = artboard?.id
  // Touch screens (phones, tablets): no lamp shadow.
  const lampShadows = coarsePointer ? TOUCH_LAMP_SHADOWS : DESKTOP_LAMP_SHADOWS
  const scene = useMemo(
    () => (artboard ? buildScene(artboard, { simplifiedFurniture: viewSimpleFurniture }) : null),
    [artboard, viewSimpleFurniture],
  )

  const containerRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<Api | null>(null)
  const wallModeRef = useRef(wallViewMode)
  const projectionRef = useRef(viewProjection)
  // Legacy 'dark' resolves to the light concrete studio: the studio is the only studio the UI offers.
  const backdrop = resolveBackdrop(viewBackdrop)
  const backdropRef = useRef(backdrop)
  const shadowsRef = useRef(viewShadows)
  const selectionRef = useRef(selection)
  const walkEyeHeightRef = useRef(walkEyeHeightCm)
  const walkFovRef = useRef(walkFovDeg)
  const ceilingHeightRef = useRef(ceilingHeightCm)
  const siteRef = useRef({ northDeg, floor, sunHour })
  const ceilingShadowRef = useRef(ceilingShadow)
  const lampsOnRef = useRef(lampsOn)
  const lampShadowsRef = useRef(lampShadows)
  // Read inside the renderer effect, which must not rebuild when the pointer type changes.
  const coarsePointerRef = useRef(coarsePointer)

  useEffect(() => { wallModeRef.current = wallViewMode }, [wallViewMode])
  useEffect(() => {
    projectionRef.current = viewProjection
    apiRef.current?.setProjection(viewProjection)
  }, [viewProjection])
  useEffect(() => {
    backdropRef.current = backdrop
    apiRef.current?.setBackdrop(backdrop)
  }, [backdrop])

  // The 2D selection paints the matching 3D bodies in vermilion (no renderer rebuild).
  useEffect(() => {
    selectionRef.current = selection
    apiRef.current?.setSelection(selection)
  }, [selection])

  useEffect(() => { ceilingHeightRef.current = ceilingHeightCm }, [ceilingHeightCm])
  useEffect(() => {
    siteRef.current = { northDeg, floor, sunHour }
    apiRef.current?.setSite(northDeg, floor, sunHour)
  }, [northDeg, floor, sunHour])
  useEffect(() => {
    ceilingShadowRef.current = ceilingShadow
    apiRef.current?.setCeilingShadow(ceilingShadow)
  }, [ceilingShadow])
  // Read by the renderer effect and by setShadows.
  useEffect(() => { lampShadowsRef.current = lampShadows }, [lampShadows])
  useEffect(() => {
    lampsOnRef.current = lampsOn
    apiRef.current?.setLamps(lampsOn)
  }, [lampsOn])
  useEffect(() => { coarsePointerRef.current = coarsePointer }, [coarsePointer])
  useEffect(() => {
    apiRef.current?.setWalkMode(walkMode)
  }, [walkMode])
  useEffect(() => {
    walkEyeHeightRef.current = walkEyeHeightCm
    apiRef.current?.setWalkEyeHeight(walkEyeHeightCm)
  }, [walkEyeHeightCm])
  useEffect(() => {
    walkFovRef.current = walkFovDeg
    apiRef.current?.setWalkFov(walkFovDeg)
  }, [walkFovDeg])

  // Shadows toggle live: no renderer rebuild, only the shadow flags and a material recompile.
  useEffect(() => {
    shadowsRef.current = viewShadows
    apiRef.current?.setShadows(viewShadows)
  }, [viewShadows])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !scene) return
    setContextLost(false)
    const built = buildThreeScene(scene, shadowsRef.current, ceilingHeightRef.current, siteRef.current.northDeg, siteRef.current.sunHour, lampShadowsRef.current)
    const b = scene.bounds
    const R = Math.max(Math.hypot(b.sizeX, b.sizeZ) / 2, 100)
    const dist = (R / Math.sin((FOV * Math.PI) / 360)) * 0.9

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch {
      // No WebGL (blocked, old GPU, headless): free the scene and show a message instead of crashing the app.
      built.dispose()
      setWebglFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = shadowsRef.current
    renderer.shadowMap.type = THREE.PCFShadowMap // r187 removed PCFSoftShadowMap; the soft edge comes from shadow.radius
    // Neutral tone mapping: no change to the mid tones of the day look, but the bright spots near a lamp
    // roll off softly instead of burning to flat white.
    renderer.toneMapping = THREE.NeutralToneMapping
    const canvas = renderer.domElement
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)

    let width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight)
    const persp = new THREE.PerspectiveCamera(FOV, width / height, 5, R * 60)
    // Camera saved for this artboard (see the cleanup): it restores the view across a scene rebuild.
    const savedCam = artboardId !== undefined ? savedCameras.get(artboardId) ?? null : null
    let orthoHalfH = savedCam ? savedCam.orthoHalfH : dist * Math.tan((FOV * Math.PI) / 360)
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -R * 40, R * 40)
    const updateOrtho = () => {
      ortho.left = -orthoHalfH * (width / height); ortho.right = orthoHalfH * (width / height)
      ortho.top = orthoHalfH; ortho.bottom = -orthoHalfH
      ortho.updateProjectionMatrix()
    }
    if (savedCam) ortho.zoom = savedCam.zoom
    updateOrtho()
    let camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = projectionRef.current === 'ortho' ? ortho : persp

    const half0 = Math.tan((FOV * Math.PI) / 360)
    const target = new THREE.Vector3(b.centerX, 0, b.centerZ)
    const endTarget = target.clone()
    const place = (elev: number, d = dist, t = target) => {
      persp.position.set(
        t.x + d * Math.cos(elev) * Math.sin(AZIMUTH),
        t.y + d * Math.sin(elev),
        t.z + d * Math.cos(elev) * Math.cos(AZIMUTH),
      )
      ortho.position.copy(persp.position)
    }

    const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = !reducedMotion
    controls.enableZoom = true
    controls.enablePan = true
    controls.enableRotate = true
    controls.maxPolarAngle = Math.PI / 2 - 0.04
    controls.minPolarAngle = 0.02
    controls.minDistance = 30
    controls.maxDistance = dist * 4
    controls.minZoom = 0.2
    controls.maxZoom = 8

    const saved = savedCam
    let intro = !saved && !reducedMotion
    let snap = !intro
    // The intro starts on the 2D pan/zoom: same centre, same visible height (2D screen = (world - view.xy) * zoom).
    // Falls back to the artboard bounds when the 2D view is unusable or far from the artboard.
    const endZoom = ortho.zoom
    const introStart = { target: endTarget.clone(), dist, zoom: ortho.zoom }
    if (intro) {
      const v = useUi.getState().view
      const cx = v.x + width / (2 * v.zoom), cz = v.y + height / (2 * v.zoom)
      const visH = height / v.zoom
      const mx = Math.max(b.sizeX * 0.5, 100), mz = Math.max(b.sizeZ * 0.5, 100)
      const usable = Number.isFinite(cx) && Number.isFinite(cz) && Number.isFinite(visH) && v.zoom > 0 && visH > 1
        && cx >= b.minX - mx && cx <= b.maxX + mx && cz >= b.minZ - mz && cz <= b.maxZ + mz
      if (usable) {
        introStart.target.set(cx, 0, cz)
        introStart.dist = Math.min(controls.maxDistance, Math.max(controls.minDistance, visH / 2 / half0))
        introStart.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, orthoHalfH / (visH / 2)))
      }
    }
    if (saved) {
      persp.position.copy(saved.pos); ortho.position.copy(saved.pos)
      target.copy(saved.target)
    } else if (intro) {
      target.copy(introStart.target)
      place(START_ELEV, introStart.dist, target)
      ortho.zoom = introStart.zoom
    } else place(END_ELEV)
    controls.target.copy(target)
    persp.lookAt(target); ortho.lookAt(target)
    controls.update()

    let flight: Flight | null = null
    const stopIntro = () => { intro = false }
    // Any user drag, pinch or wheel takes the camera back at once.
    const stopFlight = () => { flight = null }
    controls.addEventListener('start', stopIntro)
    controls.addEventListener('start', stopFlight)

    // ----- Walk mode state (first person) -----
    let walkActive = false
    let walkPose: WalkPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }
    let savedOrbit: { pos: THREE.Vector3; target: THREE.Vector3; projection: 'perspective' | 'ortho'; orthoHalfH: number; zoom: number } | null = null
    const pressedCodes = new Set<string>()
    let isDraggingLook = false
    let lastPointerX = 0
    let lastPointerY = 0
    let dragDistance = 0
    let suppressNextClick = false
    // Touch look: the last position of each finger that turns the eye, by pointerId. The joystick
    // finger stops its own events, so the two never mix and can move at the same time.
    const touchLook = new Map<number, { x: number; y: number }>()
    const walkTarget = new THREE.Vector3()
    /** Point 100 cm ahead of the walk eye, used as the look-at target. */
    const updateWalkTarget = () => {
      const d = forwardDirection(walkPose.yaw, walkPose.pitch)
      walkTarget.set(walkPose.x + d.x * 100, walkPose.y + d.y * 100, walkPose.z + d.z * 100)
      return walkTarget
    }
    const applyWalkPose = () => {
      persp.position.set(walkPose.x, walkPose.y, walkPose.z)
      persp.rotation.set(walkPose.pitch, walkPose.yaw, 0)
    }

    const setProjection = (p: ViewProjection) => {
      if (walkActive) return // walk mode stays perspective
      const next = p === 'ortho' ? ortho : persp
      if (next === camera) return
      const half = Math.tan((FOV * Math.PI) / 360)
      const d = Math.max(1, camera.position.distanceTo(controls.target))
      next.position.copy(camera.position)
      next.quaternion.copy(camera.quaternion)
      if (next === ortho) {
        // Same visible height at the target as the perspective view.
        orthoHalfH = d * half
        ortho.zoom = 1
        updateOrtho()
      } else {
        // Back to perspective: pick the distance whose view matches what the zoomed ortho view shows.
        const nd = Math.min(controls.maxDistance, Math.max(controls.minDistance, orthoHalfH / ortho.zoom / half))
        persp.position.copy(controls.target).addScaledVector(camera.position.clone().sub(controls.target).normalize(), nd)
      }
      camera = next
      controls.object = camera
      controls.update()
    }
    const backdrops: BackdropController = createBackdropController(renderer, built.scene, { hemi: built.hemi, sun: built.sun, fill: built.fill })
    const setBackdrop = (bd: ViewBackdrop) => backdrops.apply(bd)
    const setSite = (n: number | undefined, f: number | undefined, hour: number) => {
      built.aimSun(n, hour)
      const day = daylight(hour)
      backdrops.setSite(eyeLiftM(f), sunPosition(hour).elevationDeg, day)
      built.ceilingMat.emissiveIntensity = CEILING_GLOW * day.sky
    }
    setSite(siteRef.current.northDeg, siteRef.current.floor, siteRef.current.sunHour)
    setBackdrop(backdropRef.current)
    const setCeilingShadow = (on: boolean) => {
      if (on) built.sun.shadow.camera.layers.enable(LAYER_CASTER)
      else built.sun.shadow.camera.layers.disable(LAYER_CASTER)
    }
    setCeilingShadow(ceilingShadowRef.current)
    /**
     * Lamps on or off. Off hides the lights, so they cost nothing; three.js then recompiles the materials
     * once for the new light count. The bounce light of the lamps goes with them.
     */
    const setLamps = (on: boolean) => {
      for (const l of built.lamps) l.visible = on
      backdrops.setLampBounce(on ? Math.min(0.5, built.lampLumens / 10000) : 0)
    }
    setLamps(lampsOnRef.current)
    /** Render the static lamp shadows again at the next frame. */
    const refreshLampShadows = () => { for (const l of built.lamps) l.shadow.needsUpdate = true }
    const setShadows = (on: boolean) => {
      renderer.shadowMap.enabled = on
      built.sun.castShadow = on
      built.lamps.forEach((l, i) => { l.castShadow = on && i < lampShadowsRef.current })
      refreshLampShadows()
      // Materials compile with or without the shadow code: ask for a recompile.
      built.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(m)) m.forEach((x) => { x.needsUpdate = true })
        else if (m) m.needsUpdate = true
      })
    }
    /**
     * Paint the selected walls and furniture in vermilion, everything else in its own material.
     * Matte, no emissive and no outline: Beton & Verre never glows.
     */
    const setSelection = (sel: Selection) => {
      const keys = selectionKeys(sel, artboardId)
      for (const w of built.walls) {
        const hit = keys.walls.has(w.data.id) || keys.rooms.has(w.data.roomId)
        for (const p of w.painted) p.mesh.material = hit ? built.selWallMats : p.mats
      }
      for (const f of built.furnitureEntries) {
        const hit = keys.furniture.has(f.id)
        for (const p of f.painted) p.mesh.material = hit ? built.selFurnMatFor(p.rank) : p.mat
      }
    }
    const half = Math.tan((FOV * Math.PI) / 360)

    const setWalkMode = (active: boolean) => {
      if (active) {
        if (walkActive) return
        intro = false
        flight = null
        savedOrbit = {
          pos: camera.position.clone(),
          target: controls.target.clone(),
          projection: camera === ortho ? 'ortho' : 'perspective',
          orthoHalfH,
          zoom: ortho.zoom,
        }
        walkActive = true
        built.ceilingGroup.visible = true
        camera = persp
        controls.object = persp
        controls.enabled = false
        const eye = clampEyeHeight(walkEyeHeightRef.current, ceilingHeightRef.current)
        const fov = clampFov(walkFovRef.current)
        persp.fov = fov
        persp.updateProjectionMatrix()
        walkPose = computeWalkSpawn(scene, eye)
        persp.rotation.order = 'YXZ'
        persp.position.set(walkPose.x, walkPose.y, walkPose.z)
        persp.rotation.set(walkPose.pitch, walkPose.yaw, 0)
        return
      }
      if (!walkActive) return
      walkActive = false
      built.ceilingGroup.visible = false
      pressedCodes.clear()
      isDraggingLook = false
      touchLook.clear()
      resetJoystickVector()
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      useUi.getState().set({ walkPointerLocked: false })
      persp.fov = FOV
      persp.updateProjectionMatrix()
      persp.rotation.order = 'XYZ'
      controls.enabled = true
      const so = savedOrbit
      savedOrbit = null
      if (so) {
        persp.position.copy(so.pos)
        controls.target.copy(so.target)
        persp.lookAt(so.target)
        setProjection(so.projection)
        orthoHalfH = so.orthoHalfH
        ortho.zoom = so.zoom
        if (camera === ortho) {
          ortho.position.copy(so.pos)
          ortho.lookAt(so.target)
        }
        updateOrtho()
        controls.update()
      }
    }
    const setWalkEyeHeight = (heightCm: number) => {
      if (!walkActive) return
      walkPose = { ...walkPose, y: clampEyeHeight(heightCm, ceilingHeightRef.current) }
      persp.position.y = walkPose.y
    }
    const setWalkFov = (fovDeg: number) => {
      if (!walkActive) return
      persp.fov = clampFov(fovDeg)
      persp.updateProjectionMatrix()
    }
    apiRef.current = { setProjection, setBackdrop, setShadows, setSelection, setWalkMode, setWalkEyeHeight, setWalkFov, setSite, setCeilingShadow, setLamps }
    setSelection(selectionRef.current)

    // ----- Walk mode input: pointer lock look, drag fallback, touch drag, keyboard -----
    const lookBy = (dx: number, dy: number, sensitivity?: number) => {
      const next = sensitivity === undefined
        ? applyLookDelta(walkPose.yaw, walkPose.pitch, dx, dy)
        : applyLookDelta(walkPose.yaw, walkPose.pitch, dx, dy, sensitivity)
      walkPose = { ...walkPose, yaw: next.yaw, pitch: next.pitch }
      persp.rotation.set(walkPose.pitch, walkPose.yaw, 0)
    }
    const onCanvasClick = () => {
      if (!walkActive) return
      if (suppressNextClick) { suppressNextClick = false; return }
      // A finger cannot lock the pointer, and a tap must never start an edit: touch does not lock.
      if (coarsePointerRef.current) return
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()
    }
    const onPointerLockChange = () => {
      useUi.getState().set({ walkPointerLocked: document.pointerLockElement === canvas })
    }
    const onDocMouseMove = (e: MouseEvent) => {
      if (walkActive && document.pointerLockElement === canvas) lookBy(e.movementX, e.movementY)
    }
    const onCanvasPointerDown = (e: PointerEvent) => {
      if (!walkActive || document.pointerLockElement === canvas) return
      if (e.pointerType === 'touch') {
        // One finger turns the eye; a second finger is ignored, so the joystick keeps working.
        if (touchLook.size > 0) return
        touchLook.set(e.pointerId, { x: e.clientX, y: e.clientY })
        return
      }
      if (e.button !== 0) return
      isDraggingLook = true
      lastPointerX = e.clientX
      lastPointerY = e.clientY
      dragDistance = 0
    }
    const onWinPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        const last = touchLook.get(e.pointerId)
        if (!last || !walkActive) return
        const dx = e.clientX - last.x, dy = e.clientY - last.y
        last.x = e.clientX
        last.y = e.clientY
        // Sensitivity follows the view width, so a full width swipe turns about 100 degrees (times the user scale).
        lookBy(dx, dy, touchLookSensitivity(canvas.clientWidth, useUi.getState().walkTouchLookScale))
        return
      }
      if (!isDraggingLook) return
      const dx = e.clientX - lastPointerX, dy = e.clientY - lastPointerY
      lastPointerX = e.clientX
      lastPointerY = e.clientY
      dragDistance += Math.hypot(dx, dy)
      lookBy(dx, dy)
    }
    const onWinPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touchLook.delete(e.pointerId)
        return
      }
      if (!isDraggingLook) return
      suppressNextClick = dragDistance > 4
      isDraggingLook = false
    }
    const WALK_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])
    const onKeyDown = (e: KeyboardEvent) => {
      if (!walkActive) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable ||
          // The trigger of a custom dropdown (SelectField) owns its keys, open or closed.
          !!t.closest?.('[data-select-field]'))
      )
        return
      if (document.querySelector('[role="dialog"]')) return
      if (!WALK_CODES.has(e.code)) return
      pressedCodes.add(e.code)
      if (e.code.startsWith('Arrow')) e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => { pressedCodes.delete(e.code) }
    const clearInput = () => { pressedCodes.clear(); isDraggingLook = false; touchLook.clear() }
    canvas.addEventListener('click', onCanvasClick)
    canvas.addEventListener('pointerdown', onCanvasPointerDown)
    document.addEventListener('pointerlockchange', onPointerLockChange)
    document.addEventListener('mousemove', onDocMouseMove)
    document.addEventListener('visibilitychange', clearInput)
    window.addEventListener('pointermove', onWinPointerMove)
    window.addEventListener('pointerup', onWinPointerUp)
    window.addEventListener('pointercancel', onWinPointerUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearInput)

    /** Set the height of every wall (and the corner posts that follow them) from a ratio per wall. */
    const setWalls = (ratioOf: (w: WallEntry) => number) => {
      const wallScale = new Map<string, number>()
      for (const w of built.walls) {
        w.ratio = ratioOf(w)
        for (const part of w.parts) applyWallHeight(part, w.ratio * w.data.heightCm)
        wallScale.set(w.data.id, w.ratio)
      }
      for (const p of built.posts) {
        const a = wallScale.get(p.wallIds[0]) ?? 1, c = wallScale.get(p.wallIds[1]) ?? 1
        p.group.scale.y = Math.max(MIN_SCALE, Math.min(a, c))
      }
    }
    /** Set the height of every solid from a ratio per solid. */
    const setSolids = (ratioOf: (s: SolidEntry) => number) => {
      for (const s of built.solids) {
        s.ratio = ratioOf(s)
        s.group.scale.y = s.ratio
      }
    }

    // ----- Handle: snapshot, fly-to, presets, PNG capture -----
    const getSnapshot = (): CameraSnapshot => {
      if (walkActive) {
        const p = persp.position
        const t = updateWalkTarget()
        const rr = (n: number) => Math.round(n * 100) / 100
        return {
          position: [rr(p.x), rr(p.y), rr(p.z)],
          target: [rr(t.x), rr(t.y), rr(t.z)],
          fov: persp.fov,
          projection: 'perspective',
          wallMode: 'on',
        }
      }
      const pos = camera.position.clone()
      const t = controls.target
      if (camera === ortho) {
        // An ortho view is framed by its zoom, not by its distance: store the distance that frames the same height.
        const dir = pos.clone().sub(t)
        if (dir.lengthSq() > 0) pos.copy(t).addScaledVector(dir.normalize(), orthoHalfH / ortho.zoom / half)
      }
      const r = (n: number) => Math.round(n * 100) / 100
      return {
        position: [r(pos.x), r(pos.y), r(pos.z)],
        target: [r(t.x), r(t.y), r(t.z)],
        fov: FOV,
        projection: camera === ortho ? 'ortho' : 'perspective',
        wallMode: wallModeRef.current,
      }
    }

    const applyFlight = (f: Flight, k: number) => {
      camera.position.lerpVectors(f.fromPos, f.toPos, k)
      controls.target.lerpVectors(f.fromTarget, f.toTarget, k)
      if (camera === ortho) {
        const vis = Math.max(1e-3, f.fromVis + (f.toVis - f.fromVis) * k)
        ortho.zoom = Math.max(1e-3, orthoHalfH / vis)
        ortho.updateProjectionMatrix()
      }
    }

    const flyTo: View3DHandle['flyTo'] = (view) => {
      if (walkActive) {
        setWalkMode(false)
        useUi.getState().set({ walkMode: false, walkPointerLocked: false })
      }
      const ui = useUi.getState()
      if (ui.wallViewMode !== view.wallMode) ui.set({ wallViewMode: view.wallMode })
      wallModeRef.current = view.wallMode
      const proj: ViewProjection = view.projection ?? 'perspective'
      if (ui.viewProjection !== proj) ui.set({ viewProjection: proj })
      projectionRef.current = proj
      setProjection(proj)
      intro = false
      const toPos = new THREE.Vector3(...view.position)
      const toTarget = new THREE.Vector3(...view.target)
      const f: Flight = {
        t0: performance.now(),
        fromPos: camera.position.clone(), toPos,
        fromTarget: controls.target.clone(), toTarget,
        fromVis: camera === ortho ? orthoHalfH / ortho.zoom : 0,
        toVis: Math.max(1, toPos.distanceTo(toTarget)) * half,
      }
      if (reducedMotion) {
        flight = null
        applyFlight(f, 1)
        controls.update()
      } else flight = f
    }

    const applyPreset: View3DHandle['applyPreset'] = (preset) => {
      if (walkActive) {
        setWalkMode(false)
        useUi.getState().set({ walkMode: false, walkPointerLocked: false })
      }
      const pose = computePresetPose(scene.bounds, preset)
      flyTo({ position: pose.position, target: pose.target, wallMode: wallModeRef.current, projection: camera === ortho ? 'ortho' : 'perspective' })
    }

    let lost = false
    const capturePngBlob: View3DHandle['capturePngBlob'] = async (opts) => {
      if (lost) return null
      const W = Math.max(1, Math.round(opts?.width ?? PNG_WIDTH))
      const H = Math.max(1, Math.round(opts?.height ?? PNG_HEIGHT))
      const view = opts?.view
      const cam = view ? (view.projection === 'ortho' ? ortho : persp) : camera
      const savedPos = cam.position.clone()
      const savedQuat = cam.quaternion.clone()
      const savedZoom = ortho.zoom
      const savedRatios = new Map(built.walls.map((w) => [w, w.ratio] as const))
      const savedSolidRatios = new Map(built.solids.map((s) => [s, s.ratio] as const))
      const savedFurn = built.furniture.map((g) => g.scale.y)
      const prevPixelRatio = renderer.getPixelRatio()
      const setOrthoExtents = (halfH: number) => {
        ortho.left = -halfH * (W / H); ortho.right = halfH * (W / H)
        ortho.top = halfH; ortho.bottom = -halfH
        ortho.updateProjectionMatrix()
      }
      let blob: Promise<Blob | null>
      try {
        renderer.setPixelRatio(1)
        renderer.setSize(W, H, false)
        if (cam === persp) { persp.aspect = W / H; persp.updateProjectionMatrix() } else setOrthoExtents(orthoHalfH)
        if (view) {
          const pos = new THREE.Vector3(...view.position)
          const tgt = new THREE.Vector3(...view.target)
          cam.position.copy(pos)
          cam.lookAt(tgt)
          if (cam === ortho) { ortho.zoom = 1; setOrthoExtents(Math.max(1, pos.distanceTo(tgt)) * half) }
          // Snap walls to the heights of that view (no partial lerp) and show every furniture item in full.
          const targets = computeWallTargetHeights(scene.walls, pos, tgt, view.wallMode)
          setWalls((w) => Math.max(MIN_SCALE, (targets.get(w.data.id) ?? w.data.heightCm) / w.data.heightCm))
          setSolids((s) => Math.max(MIN_SCALE, solidTargetHeight(s.heightCm, view.wallMode) / s.heightCm))
          for (const g of built.furniture) g.scale.y = 1
        }
        built.scene.updateMatrixWorld()
        renderer.render(built.scene, cam)
        // toBlob copies the drawing buffer when it is called, so the live size can come back right after.
        blob = new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      } finally {
        cam.position.copy(savedPos)
        cam.quaternion.copy(savedQuat)
        ortho.zoom = savedZoom
        setWalls((w) => savedRatios.get(w) ?? w.ratio)
        setSolids((s) => savedSolidRatios.get(s) ?? s.ratio)
        built.furniture.forEach((g, i) => { g.scale.y = savedFurn[i] })
        renderer.setPixelRatio(prevPixelRatio)
        renderer.setSize(width, height, false)
        persp.aspect = width / height
        persp.updateProjectionMatrix()
        updateOrtho()
        renderer.render(built.scene, camera)
      }
      return blob
    }

    // Thumbnails reuse the PNG path: one synchronous render at thumbnail size, then everything is put back
    // before the browser paints, so the live canvas never shows the small frame.
    const captureThumbnail: View3DHandle['captureThumbnail'] = async (snapshot, w = THUMB_WIDTH, h = THUMB_HEIGHT) => {
      const blob = await capturePngBlob({ width: w, height: h, view: snapshot })
      return blob ? URL.createObjectURL(blob) : null
    }

    const handle: View3DHandle = { getSnapshot, flyTo, applyPreset, capturePngBlob, captureThumbnail }
    if (handleRef) handleRef.current = handle

    const resize = () => {
      width = Math.max(1, container.clientWidth); height = Math.max(1, container.clientHeight)
      renderer.setSize(width, height, false)
      persp.aspect = width / height
      persp.updateProjectionMatrix()
      updateOrtho()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    if (useUi.getState().walkMode) setWalkMode(true)

    const start = performance.now()
    let last = start
    let raf = 0
    let furnS = intro ? MIN_SCALE : 1
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      const ms = now - start
      let wallK = 1, furnK = 1
      if (intro) {
        if (ms >= INTRO_MS) {
          intro = false
          target.copy(endTarget)
          controls.target.copy(endTarget)
          ortho.zoom = endZoom
          ortho.updateProjectionMatrix()
          place(END_ELEV)
        } else {
          const e = easeOut(ms / INTRO_MS)
          target.lerpVectors(introStart.target, endTarget, e)
          controls.target.copy(target)
          ortho.zoom = introStart.zoom + (endZoom - introStart.zoom) * e
          ortho.updateProjectionMatrix()
          place(START_ELEV + (END_ELEV - START_ELEV) * e, introStart.dist + (dist - introStart.dist) * e, target)
          wallK = range(ms, 100, 550)
          furnK = range(ms, 200, 650)
          persp.lookAt(target); ortho.lookAt(target)
        }
      }
      if (flight) {
        const k = easeOut((now - flight.t0) / FLY_MS)
        applyFlight(flight, k)
        if (k >= 1) flight = null
      }
      let wallMode = wallModeRef.current
      let lookAt: THREE.Vector3 = controls.target
      if (walkActive) {
        walkPose = stepWalkPose(walkPose, {
          forward: pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp'),
          back: pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown'),
          left: pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft'),
          right: pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight'),
          sprint: pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight'),
          // Touch joystick: analog, so a half pushed stick walks at half speed. Always a read of
          // the shared vector (at rest on a desktop, where no joystick is mounted).
          analog: coarsePointerRef.current ? getJoystickVector() : null,
        }, dt)
        applyWalkPose()
        lookAt = updateWalkTarget()
        wallMode = 'on'
      } else controls.update()

      const targets = computeWallTargetHeights(scene.walls, camera.position, lookAt, wallMode)
      const k = snap || intro || reducedMotion ? 1 : 1 - Math.exp(-dt * 10)
      setWalls((w) => {
        const want = Math.max(MIN_SCALE, ((targets.get(w.data.id) ?? w.data.heightCm) / w.data.heightCm) * wallK)
        const cur = w.ratio
        return k >= 1 ? want : Math.abs(want - cur) < 1e-4 ? want : cur + (want - cur) * k
      })
      setSolids((s) => {
        const want = Math.max(MIN_SCALE, (solidTargetHeight(s.heightCm, wallMode) / s.heightCm) * wallK)
        const cur = s.ratio
        return k >= 1 ? want : Math.abs(want - cur) < 1e-4 ? want : cur + (want - cur) * k
      })
      // Furniture grows with the intro, then eases to full height (no pop when the user cancels the intro).
      const prevFurnS = furnS
      furnS = intro || snap ? furnK : furnS + (1 - furnS) * k
      if (Math.abs(1 - furnS) < 1e-4) furnS = 1 // the ease ends, so the lamp shadows stop updating
      for (const f of built.furniture) f.scale.y = Math.max(MIN_SCALE, furnS)
      // The furniture grows (intro): its shadows in the static lamp shadow maps must follow.
      if (furnS !== prevFurnS) refreshLampShadows()
      snap = false

      renderer.render(built.scene, camera)
    }
    raf = requestAnimationFrame(frame)

    // WebGL context loss (GPU reset, too many contexts): stop drawing and show a message, then resume on restore.
    const onContextLost = (e: Event) => {
      e.preventDefault()
      lost = true
      cancelAnimationFrame(raf)
      setContextLost(true)
    }
    const onContextRestored = () => {
      lost = false
      backdrops.restore()
      last = performance.now()
      snap = true
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(frame)
      setContextLost(false)
    }
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)

    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('click', onCanvasClick)
      canvas.removeEventListener('pointerdown', onCanvasPointerDown)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      document.removeEventListener('mousemove', onDocMouseMove)
      document.removeEventListener('visibilitychange', clearInput)
      window.removeEventListener('pointermove', onWinPointerMove)
      window.removeEventListener('pointerup', onWinPointerUp)
      window.removeEventListener('pointercancel', onWinPointerUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearInput)
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      useUi.getState().set({ walkPointerLocked: false })
      touchLook.clear()
      resetJoystickVector()
      savedCameras.set(
        artboardId ?? '',
        savedOrbit
          ? { artboardId: artboardId ?? '', pos: savedOrbit.pos.clone(), target: savedOrbit.target.clone(), orthoHalfH: savedOrbit.orthoHalfH, zoom: savedOrbit.zoom }
          : { artboardId: artboardId ?? '', pos: camera.position.clone(), target: controls.target.clone(), orthoHalfH, zoom: ortho.zoom },
      )
      apiRef.current = null
      if (handleRef && handleRef.current === handle) handleRef.current = null
      controls.removeEventListener('start', stopIntro)
      controls.removeEventListener('start', stopFlight)
      controls.dispose()
      backdrops.dispose()
      built.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [scene, artboardId, handleRef])

  return (
    <div
      ref={containerRef}
      data-testid="views-3d-canvas"
      className="absolute inset-0 overflow-hidden"
      style={{ background: backdropCssColor(backdrop), touchAction: 'none' }}
    >
      {contextLost && !webglFailed && (
        <div data-testid="views-3d-contextlost" role="status" className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-ink-3">
          The 3D view paused because the graphics context was lost. It resumes on its own.
        </div>
      )}
      {webglFailed && (
        <div data-testid="views-3d-nowebgl" className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-ink-3">
          The 3D view needs WebGL, which is not available in this browser.
        </div>
      )}
      {/* Empty page: there is no scene to build, so the canvas stays empty and this text explains it. */}
      {!artboard && (
        <div data-testid="views-3d-no-artboard" role="status" className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-ink-3">
          This page has no artboard.
        </div>
      )}
    </div>
  )
}
