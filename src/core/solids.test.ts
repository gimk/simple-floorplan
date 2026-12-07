// Unit tests of the solids in the command and query layers (pure functions, node environment).
// A solid is a Room with `kind: 'solid'`: `add_room_rect` / `add_room_polygon` take `kind`,
// `set_room_kind` changes an existing polygon, and the room query reports `kind` and the net area.
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../model/schema'
import type { ProjectDoc } from '../model/types'
import { applyCommand, summarizeProject } from './index'
import type { AgentCommand } from './index'

/** Apply a command and expect success. */
function ok(doc: ProjectDoc, cmd: AgentCommand) {
  const r = applyCommand(doc, cmd)
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`)
  return r
}

/** Doc with a 400 x 300 cm room "r1" at (0, 0) and one door on its first wall, at (200, 0). */
function withRoom() {
  const doc = createDefaultProject()
  const r = ok(doc, { type: 'add_room_rect', xCm: 0, yCm: 0, widthCm: 400, heightCm: 300 })
  const roomId = r.result.roomId as string
  const withDoor = ok(r.doc, { type: 'add_opening_on_wall', roomId, edgeIndex: 0, offsetCm: 200, kind: 'door' })
  return { doc: withDoor.doc, roomId, doorId: withDoor.result.openingId as string }
}

describe('add_room_rect / add_room_polygon: kind', () => {
  it("creates a room with no kind field when kind is omitted or 'room'", () => {
    const a = ok(createDefaultProject(), { type: 'add_room_rect', xCm: 0, yCm: 0, widthCm: 100, heightCm: 100 })
    expect('kind' in a.doc.artboards[0].rooms[0]).toBe(false)
    const b = ok(createDefaultProject(), { type: 'add_room_rect', xCm: 0, yCm: 0, widthCm: 100, heightCm: 100, kind: 'room' })
    expect('kind' in b.doc.artboards[0].rooms[0]).toBe(false)
  })

  it("creates a solid with kind 'solid'", () => {
    const r = ok(createDefaultProject(), { type: 'add_room_rect', name: 'Column', xCm: 0, yCm: 0, widthCm: 40, heightCm: 40, kind: 'solid' })
    expect(r.doc.artboards[0].rooms[0]).toMatchObject({ name: 'Column', kind: 'solid' })
  })

  it('takes kind on a polygon too', () => {
    const r = ok(createDefaultProject(), {
      type: 'add_room_polygon',
      vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 0, y: 60 }],
      kind: 'solid',
    })
    expect(r.doc.artboards[0].rooms[0].kind).toBe('solid')
  })

  it('rejects an unknown kind', () => {
    const out = applyCommand(createDefaultProject(), {
      type: 'add_room_rect', xCm: 0, yCm: 0, widthCm: 100, heightCm: 100, kind: 'column' as unknown as 'solid',
    })
    expect(out.ok).toBe(false)
    if (!out.ok) expect(out.error).toContain('kind')
  })
})

describe('set_room_kind', () => {
  it('turns a room into a solid and back, without ever writing kind for a room', () => {
    const { doc, roomId } = withRoom()
    const d1 = ok(doc, { type: 'set_room_kind', roomId, kind: 'solid' }).doc
    expect(d1.artboards[0].rooms[0].kind).toBe('solid')
    const d2 = ok(d1, { type: 'set_room_kind', roomId, kind: 'room' }).doc
    expect(d2.artboards[0].rooms[0].kind).toBeUndefined()
    expect('kind' in d2.artboards[0].rooms[0]).toBe(false)
    // The input doc is never mutated.
    expect(doc.artboards[0].rooms[0].kind).toBeUndefined()
  })

  it('removes the openings of the room when it becomes a solid', () => {
    const { doc, roomId, doorId } = withRoom()
    expect(doc.artboards[0].openings.map((o) => o.id)).toEqual([doorId])
    const r = ok(doc, { type: 'set_room_kind', roomId, kind: 'solid' })
    expect(r.result.removedOpeningIds).toEqual([doorId])
    expect(r.doc.artboards[0].openings).toEqual([])
  })

  it('keeps the openings of another room', () => {
    const { doc, roomId, doorId } = withRoom()
    // A second room, with its own door, far from the first one.
    const other = ok(doc, { type: 'add_room_rect', xCm: 0, yCm: 1000, widthCm: 400, heightCm: 300 })
    const otherRoomId = other.result.roomId as string
    const both = ok(other.doc, { type: 'add_opening_on_wall', roomId: otherRoomId, edgeIndex: 0, offsetCm: 200, kind: 'window' })
    const r = ok(both.doc, { type: 'set_room_kind', roomId, kind: 'solid' })
    expect(r.doc.artboards[0].openings.map((o) => o.id)).toEqual([both.result.openingId])
    expect(r.result.removedOpeningIds).toEqual([doorId])
  })

  it('keeps an opening that is off every wall', () => {
    const { doc, roomId } = withRoom()
    const loose = { id: 'loose', kind: 'window' as const, xCm: 2000, yCm: 2000, angleDeg: 0, widthCm: 100 }
    const withLoose: ProjectDoc = { ...doc, artboards: [{ ...doc.artboards[0], openings: [...doc.artboards[0].openings, loose] }] }
    const r = ok(withLoose, { type: 'set_room_kind', roomId, kind: 'solid' })
    // The door of the room goes, the opening that belongs to no wall stays.
    expect(r.doc.artboards[0].openings.map((o) => o.id)).toEqual(['loose'])
  })

  it('is a no-op (no removed opening) when the kind is already the same', () => {
    const { doc, roomId, doorId } = withRoom()
    const r = ok(doc, { type: 'set_room_kind', roomId, kind: 'room' })
    expect(r.result.removedOpeningIds).toEqual([])
    expect(r.doc.artboards[0].openings.map((o) => o.id)).toEqual([doorId])
  })

  it('rejects an unknown room and an unknown kind', () => {
    const { doc } = withRoom()
    expect(applyCommand(doc, { type: 'set_room_kind', roomId: 'missing', kind: 'solid' }).ok).toBe(false)
    expect(applyCommand(doc, { type: 'set_room_kind', roomId: doc.artboards[0].rooms[0].id, kind: 'shaft' as unknown as 'solid' }).ok).toBe(false)
  })
})

describe('the room query reports kind and the net area', () => {
  it("reports 'room' and the plain area for a room", () => {
    const { doc } = withRoom()
    const room = summarizeProject(doc).artboards[0].rooms[0]
    expect(room.kind).toBe('room')
    expect(room.areaM2).toBeCloseTo(12, 6)
  })

  it("reports 'solid' with a 0 m² area, and cuts the room it sits in", () => {
    const { doc } = withRoom()
    const solid = ok(doc, { type: 'add_room_rect', xCm: 100, yCm: 100, widthCm: 100, heightCm: 100, kind: 'solid' })
    const summary = summarizeProject(solid.doc).artboards[0]
    const [room, column] = summary.rooms
    expect(room).toMatchObject({ kind: 'room' })
    expect(room.areaM2).toBeCloseTo(11, 6)
    expect(column).toMatchObject({ kind: 'solid', areaM2: 0 })
    expect(column.vertices).toHaveLength(4)
    // The artboard total is the net area of the real rooms only.
    expect(summary.totalAreaM2).toBeCloseTo(11, 6)
  })
})
