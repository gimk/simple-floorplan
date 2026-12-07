// Unit tests of the artboard areas (pure functions, node environment).
// A solid (a column, a duct, a shaft) is a `Room` with `kind: 'solid'`: it has no area of its own and
// it cuts the area of every room it overlaps. Units: cm, m².
import { describe, expect, it } from 'vitest'
import type { Artboard, Room, RoomKind } from '../../model/types'
import { artboardAreaM2, roomAreaM2, roomNetAreaM2 } from './frame'

/** Rectangle room (or solid) with the given corners. */
const rect = (id: string, x0: number, y0: number, x1: number, y1: number, kind?: RoomKind): Room => ({
  id,
  name: id,
  vertices: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
  ...(kind ? { kind } : {}),
})

/** One artboard holding the given rooms (the frame is not under test here). */
const artboard = (rooms: Room[]): Artboard => ({
  id: 'ab1',
  name: 'Ground floor',
  xCm: 0,
  yCm: 0,
  ceilingHeightCm: 250,
  precisionCm: 1,
  rooms,
  openings: [],
  furniture: [],
})

/** 400 x 300 cm room = 12 m². */
const living = rect('r1', 0, 0, 400, 300)

describe('roomAreaM2', () => {
  it('is the polygon area in m²', () => {
    expect(roomAreaM2(living)).toBeCloseTo(12, 6)
  })
})

describe('roomNetAreaM2', () => {
  it('is the plain polygon area when the artboard has no solid', () => {
    expect(roomNetAreaM2(living, [living])).toBeCloseTo(12, 6)
  })

  it('subtracts a column inside the room', () => {
    const column = rect('s1', 100, 100, 200, 200, 'solid')
    // 12 m² - (100 x 100 cm = 1 m²)
    expect(roomNetAreaM2(living, [living, column])).toBeCloseTo(11, 6)
  })

  it('subtracts only the part of a solid that crosses the room edge', () => {
    // (350..450, 250..350) overlaps the room over 50 x 50 cm = 0.25 m².
    const column = rect('s1', 350, 250, 450, 350, 'solid')
    expect(roomNetAreaM2(living, [living, column])).toBeCloseTo(11.75, 6)
  })

  it('ignores a solid outside the room', () => {
    const column = rect('s1', 1000, 1000, 1100, 1100, 'solid')
    expect(roomNetAreaM2(living, [living, column])).toBeCloseTo(12, 6)
  })

  it('never goes below 0 when the solid covers the whole room', () => {
    const column = rect('s1', -100, -100, 500, 400, 'solid')
    expect(roomNetAreaM2(living, [living, column])).toBeCloseTo(0, 6)
  })

  it('subtracts two overlapping solids once', () => {
    const a = rect('s1', 100, 100, 200, 200, 'solid')
    const b = rect('s2', 150, 150, 250, 250, 'solid')
    // Union of the two 1 m² squares = 1.75 m² (the 0.25 m² overlap counts once).
    expect(roomNetAreaM2(living, [living, a, b])).toBeCloseTo(12 - 1.75, 6)
  })

  it('is 0 for a solid itself', () => {
    const column = rect('s1', 100, 100, 200, 200, 'solid')
    expect(roomNetAreaM2(column, [living, column])).toBe(0)
  })

  it('is 0 for a degenerate room', () => {
    const flat: Room = { id: 'x', name: 'x', vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }
    expect(roomNetAreaM2(flat, [flat])).toBe(0)
  })
})

describe('artboardAreaM2', () => {
  it('sums the net area of the real rooms only', () => {
    const kitchen = rect('r2', 400, 0, 700, 300)
    const column = rect('s1', 100, 100, 200, 200, 'solid')
    const board = artboard([living, kitchen, column])
    // (12 - 1) + 9: the column is not a room, and it still cuts the room it sits in.
    expect(artboardAreaM2(board)).toBeCloseTo(20, 6)
    // Without the column the two rooms give 12 + 9 = 21.
    expect(artboardAreaM2(artboard([living, kitchen]))).toBeCloseTo(21, 6)
    expect(artboardAreaM2(artboard([living, column]))).toBeCloseTo(11, 6)
  })

  it('is 0 for an artboard with only solids', () => {
    expect(artboardAreaM2(artboard([rect('s1', 0, 0, 100, 100, 'solid')]))).toBe(0)
  })

  it('is 0 for an artboard with no room', () => {
    expect(artboardAreaM2(artboard([]))).toBe(0)
  })
})
