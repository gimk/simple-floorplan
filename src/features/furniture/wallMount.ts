// Pure wall-mount helpers for furniture items that hang on walls (no React, no store).
// Units: cm, degrees, y points down.
import { furnitureHeightCm } from '../../model/defaults'
import type { Artboard, FurnitureItem } from '../../model/types'
import { FENCE_THICKNESS_CM, edgeOutwardNormal, effectiveWallThickness, isFenceWall, wallThicknessOf } from '../rooms/walls'
import { furnitureArchetype } from '../view3d/furnitureSolids'

/** Archetypes that snap their back edge (+Y in 2D, +z in 3D) to room walls. */
export const WALL_MOUNTED_MODELS: readonly string[] = [
  'wallCabinet',
  'rangeHood',
  'radiator',
  'wallLight',
  'towelRail',
  'boiler',
  'pegboard',
  'wallShelf',
  'wallMirror',
  'roundMirror',
]

/** Default snap distance from the item's back edge to a wall face, in cm. */
export const WALL_SNAP_THRESHOLD_CM = 30

/** True when `f` resolves to a wall-mounted 3D archetype. */
export function isWallMounted(f: FurnitureItem): boolean {
  return (WALL_MOUNTED_MODELS as readonly string[]).includes(furnitureArchetype(f, furnitureHeightCm(f)))
}

export type WallSnapGuide = { x1: number; y1: number; x2: number; y2: number }

export type WallSnapResult =
  | { snapped: true; xCm: number; yCm: number; rotationDeg: number; guide: WallSnapGuide }
  | { snapped: false; xCm: number; yCm: number; rotationDeg: number }

const cleanDeg = (deg: number): number => {
  const n = ((deg % 360) + 360) % 360
  return Math.round(n * 1e6) / 1e6 + 0
}

/**
 * Snap a single wall-mounted item to the nearest wall face within `thresholdCm`.
 * Accounts for wall thickness so the item's back edge (local +Y) touches the wall face on the
 * item's side, and rotates the item so its back faces the wall. The item can still slide along
 * the wall.
 */
export function snapToWall(
  item: Pick<FurnitureItem, 'xCm' | 'yCm' | 'widthCm' | 'depthCm' | 'rotationDeg'>,
  artboard: Pick<Artboard, 'rooms' | 'wallThicknessCm'>,
  thresholdCm = WALL_SNAP_THRESHOLD_CM,
): WallSnapResult {
  const maxThickness = wallThicknessOf(artboard)
  let bestDist = Infinity
  let best: WallSnapResult | null = null

  for (const room of artboard.rooms) {
    const v = room.vertices
    if (v.length < 3) continue
    for (let i = 0; i < v.length; i++) {
      const a = v[i]
      const b = v[(i + 1) % v.length]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy)
      if (len < 1e-6) continue
      const outNormal = edgeOutwardNormal(room, i)
      if (!outNormal) continue

      const ux = dx / len
      const uy = dy / len
      const t = (item.xCm - a.x) * ux + (item.yCm - a.y) * uy
      if (t < 0 || t > len) continue

      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const thickness = isFenceWall(room, i)
        ? Math.min(maxThickness, FENCE_THICKNESS_CM)
        : effectiveWallThickness(artboard.rooms, room.id, mid, outNormal, maxThickness)

      const signedOut = (item.xCm - a.x) * outNormal.x + (item.yCm - a.y) * outNormal.y
      const isOuter = thickness > 0 && signedOut > thickness / 2
      const offset = isOuter ? thickness : 0
      const faceNormal = isOuter ? outNormal : { x: -outNormal.x, y: -outNormal.y }
      const distFromFace = isOuter ? signedOut - thickness : -signedOut
      const backDist = Math.abs(distFromFace - item.depthCm / 2)

      if (backDist <= thresholdCm && backDist < bestDist) {
        bestDist = backDist
        const faceA = { x: a.x + outNormal.x * offset, y: a.y + outNormal.y * offset }
        const faceB = { x: b.x + outNormal.x * offset, y: b.y + outNormal.y * offset }
        const projX = faceA.x + ux * t
        const projY = faceA.y + uy * t
        const rotationDeg = cleanDeg((Math.atan2(faceNormal.x, -faceNormal.y) * 180) / Math.PI)
        best = {
          snapped: true,
          xCm: projX + faceNormal.x * (item.depthCm / 2),
          yCm: projY + faceNormal.y * (item.depthCm / 2),
          rotationDeg,
          guide: { x1: faceA.x, y1: faceA.y, x2: faceB.x, y2: faceB.y },
        }
      }
    }
  }

  return best ?? { snapped: false, xCm: item.xCm, yCm: item.yCm, rotationDeg: item.rotationDeg }
}
