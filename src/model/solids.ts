// Solids: room polygons with kind 'solid' (a column, a duct, a shaft). See `RoomKind` in ./types.ts.
import type { Room } from './types'

/** True when the room polygon is a solid (a filled space), not a room. */
export function isSolid(room: Pick<Room, 'kind'>): boolean {
  return room.kind === 'solid'
}

/** The rooms that are real rooms (not solids). Walls, floors and openings use only these. */
export function realRooms<R extends Pick<Room, 'kind'>>(rooms: R[]): R[] {
  return rooms.filter((r) => !isSolid(r))
}

/** The solids of a room list. */
export function solidsOf<R extends Pick<Room, 'kind'>>(rooms: R[]): R[] {
  return rooms.filter(isSolid)
}
