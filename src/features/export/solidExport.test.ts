// Unit tests of a solid in the artboard SVG export (pure function, node environment).
// A solid exports like it draws on the canvas: the wall body fill with a wall outline, no label, no
// area, no thick wall, and the room it sits in keeps only its net area.
import { describe, expect, it } from 'vitest'
import type { Artboard, Room } from '../../model/types'
import { WALL_COLOR } from '../rooms/walls'
import { renderArtboardSvg } from './artboardSvg'

const rect = (id: string, name: string, x0: number, y0: number, x1: number, y1: number, extra: Partial<Room> = {}): Room => ({
  id,
  name,
  vertices: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
  ...extra,
})

const artboard = (p: Partial<Artboard> = {}): Artboard => ({
  id: 'ab1', name: 'Ground floor', xCm: 0, yCm: 0, ceilingHeightCm: 250, precisionCm: 1, wallThicknessCm: 0,
  rooms: [], openings: [], furniture: [], ...p,
})

/** One 400 x 300 cm room and a 100 x 100 cm column inside it. */
const withColumn = (wallThicknessCm = 0) => artboard({
  wallThicknessCm,
  rooms: [rect('r1', 'Living', 0, 0, 400, 300), rect('s1', 'Solid 1', 100, 100, 200, 200, { kind: 'solid' })],
})

const count = (haystack: string, needle: string) => haystack.split(needle).length - 1

describe('export of a solid', () => {
  it('draws the solid in the wall body fill with a wall outline', () => {
    const { svg } = renderArtboardSvg(withColumn())
    expect(svg).toContain('data-solid="s1"')
    const tag = svg.slice(svg.indexOf('data-solid="s1"'), svg.indexOf('/>', svg.indexOf('data-solid="s1"')))
    expect(tag).toContain(`fill="${WALL_COLOR}"`)
    expect(tag).toContain('stroke-width="')
  })

  it('gives the solid no name label and no area label', () => {
    const { svg } = renderArtboardSvg(withColumn())
    expect(svg).not.toContain('>Solid 1<')
    // One room name, one room area line.
    expect(count(svg, '>Living<')).toBe(1)
    expect(count(svg, ' m²</text>')).toBe(2) // the room area and the header total
  })

  it('keeps the solid out of the thick wall layer', () => {
    const { svg } = renderArtboardSvg(withColumn(10))
    const layer = svg.slice(svg.indexOf('data-walls="'), svg.indexOf('</g>', svg.indexOf('data-walls="')))
    // One wall body polygon: the room only.
    expect(count(layer, '<polygon points="0,0')).toBe(1)
    expect(layer).not.toContain('100,100')
    // The wall mask hides the wall inside the real room only.
    const mask = svg.slice(svg.indexOf('<mask id="wall-mask-'), svg.indexOf('</mask>'))
    expect(count(mask, 'fill="#000" />')).toBe(1)
  })

  it('prints the net area of the room and the net total in the header', () => {
    const { svg } = renderArtboardSvg(withColumn())
    // 400 x 300 cm minus the 100 x 100 cm column = 11 m².
    expect(svg).toContain('>11 m²</text>')
    expect(svg).not.toContain('>12 m²</text>')
  })

  it('draws no thick wall around a board of solids only', () => {
    const { svg } = renderArtboardSvg(artboard({ rooms: [rect('s1', 'Solid 1', 0, 0, 100, 100, { kind: 'solid' })], wallThicknessCm: 10 }))
    expect(svg).toContain('data-solid="s1"')
    expect(svg).not.toContain('data-walls=')
    expect(svg).not.toContain('<mask id="wall-mask-')
  })
})
