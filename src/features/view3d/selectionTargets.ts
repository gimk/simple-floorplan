// Which 3D objects the current 2D selection highlights. Pure, no Three.js and no React, so the
// mapping from the editor Selection to scene ids is unit tested (selectionTargets.test.ts).
import type { MultiTarget, Selection } from '../../model/types'

/** Ids of the 3D objects to paint with the vermilion selection material. */
export type SelectionKeys = {
  /** Wall ids, `roomId:edgeIndex` (the same key as WallSegmentData.id). */
  walls: Set<string>
  /** Room ids: every wall and floor of the room is highlighted. */
  rooms: Set<string>
  /** Furniture item ids. */
  furniture: Set<string>
}

const empty = (): SelectionKeys => ({ walls: new Set(), rooms: new Set(), furniture: new Set() })

const wallKey = (roomId: string, edgeIndex: number) => `${roomId}:${edgeIndex}`

function addTarget(keys: SelectionKeys, t: MultiTarget): void {
  if (t.kind === 'room') keys.rooms.add(t.roomId)
  else if (t.kind === 'wall') keys.walls.add(wallKey(t.roomId, t.edgeIndex))
  else if (t.kind === 'furniture') keys.furniture.add(t.furnitureId)
}

/**
 * Map a Selection to the scene ids it covers. A selection of another artboard covers nothing, because
 * the 3D scene draws one artboard only. Openings and vertices have no 3D body of their own (they live
 * in a wall), so they highlight nothing.
 */
export function selectionKeys(selection: Selection, artboardId: string | undefined): SelectionKeys {
  const keys = empty()
  const s = selection as Selection & { artboardId?: string }
  if (s.kind === 'none' || s.kind === 'refImage') return keys
  if (s.artboardId && artboardId && s.artboardId !== artboardId) return keys
  switch (s.kind) {
    case 'room':
      for (const id of s.roomIds) keys.rooms.add(id)
      return keys
    case 'wall':
      keys.walls.add(wallKey(s.roomId, s.edgeIndex))
      return keys
    case 'furniture':
      keys.furniture.add(s.furnitureId)
      return keys
    case 'furnitureMulti':
      for (const id of s.furnitureIds) keys.furniture.add(id)
      return keys
    case 'multi':
      for (const t of s.items) addTarget(keys, t)
      return keys
    case 'vertex':
      // A vertex has no body of its own: the editor draws its own handle for it.
      return keys
    default:
      // 'artboard', 'opening': nothing of their own in the 3D scene.
      return keys
  }
}

/** True when nothing of the 3D scene is highlighted. */
export function isEmptySelection(keys: SelectionKeys): boolean {
  return keys.walls.size === 0 && keys.rooms.size === 0 && keys.furniture.size === 0
}
