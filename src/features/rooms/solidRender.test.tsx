// Render smoke test of a solid (a column, a duct, a shaft) on the canvas (react-dom/server, no DOM).
// A solid is a Room with `kind: 'solid'`: it draws in the wall body fill with a wall outline, above
// the room floors and the walls, and it has no label, no area, no thick wall and no floor pattern.
// The viewport context defaults to px = cm and zoom 1, so the markup is directly readable in cm.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Artboard } from '../../model/types'
import { WALL_COLOR } from './walls'
import { RoomsLayer } from './RoomsLayer'

const AB = 'ab1'

/** One 400 x 300 cm room and a 100 x 100 cm column inside it. */
const board = (): Artboard => ({
  id: AB, name: 'Ground floor', xCm: 0, yCm: 0, ceilingHeightCm: 250, precisionCm: 1, wallThicknessCm: 10,
  rooms: [
    {
      id: 'r1', name: 'Living',
      vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }],
      fill: '#22d3ee',
      floorPattern: 'wood',
    },
    {
      id: 's1', name: 'Solid 1', kind: 'solid',
      vertices: [{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 200 }, { x: 100, y: 200 }],
    },
  ],
  openings: [],
  furniture: [],
})

const count = (haystack: string, needle: string) => haystack.split(needle).length - 1

/** Markup of the solid group alone: its polygon and no room label. */
const solidGroupOf = (html: string) => {
  const start = html.indexOf('data-solid="s1"')
  expect(start).toBeGreaterThan(-1)
  const end = html.indexOf('</g>', start)
  return html.slice(start, end)
}

describe('RoomsLayer with a solid', () => {
  it('draws the solid in the wall body fill with a wall outline', () => {
    const html = renderToStaticMarkup(<RoomsLayer artboard={board()} />)
    const group = solidGroupOf(html)
    expect(group).toContain('fill="' + WALL_COLOR + '"')
    expect(group).toContain('stroke="rgba(13,13,13,0.4)"')
    expect(group).toContain('points="100,100 200,100 200,200 100,200"')
  })

  it('gives the solid no name label, no area and no floor pattern', () => {
    const html = renderToStaticMarkup(<RoomsLayer artboard={board()} />)
    const group = solidGroupOf(html)
    expect(group).not.toContain('<text')
    // The solid name never reaches the canvas as a label.
    expect(html).not.toContain('>Solid 1<')
    // One name label only: the room.
    expect(count(html, '>Living<')).toBe(1)
    // One floor pattern only: the room.
    expect(count(html, 'patternUnits="userSpaceOnUse"')).toBe(1)
    expect(count(html, 'data-door-threshold')).toBe(0)
  })

  it('keeps the solid out of the thick walls and out of the wall layers', () => {
    const html = renderToStaticMarkup(<RoomsLayer artboard={board()} />)
    // The wall mask hides the wall body inside the real room only.
    const mask = html.slice(html.indexOf(`wall-mask-${AB}`), html.indexOf('</mask>'))
    expect(count(mask, '<polygon points="0,0 400,0 400,300 0,300" fill="#000"')).toBe(1)
    // The edges of the solid keep a wall entry (hit line for the edge drag, length label) but no wall body.
    expect(html).toContain('data-wall="s1:0"')
    // The solid is not a room border stroke either: its outline comes with the solid polygon.
    expect(html).not.toContain('data-room-stroke="s1"')
  })

  it('reports the net area of the room in its label', () => {
    const html = renderToStaticMarkup(<RoomsLayer artboard={board()} />)
    // 400 x 300 cm minus the 100 x 100 cm column = 11 m².
    expect(html).toContain('11 m²')
    expect(html).not.toContain('12 m²')
  })

  it('draws the solid after the room floor and the wall bodies, below the edge hit lines', () => {
    const html = renderToStaticMarkup(<RoomsLayer artboard={board()} />)
    const solidAt = html.indexOf('data-solid="s1"')
    expect(solidAt).toBeGreaterThan(html.indexOf('data-room-id="r1"'))
    expect(solidAt).toBeGreaterThan(html.indexOf(`data-testid="wall-layer-${AB}"`))
    // The edge hit lines of the solid come after its polygon, so a pointer on an edge drags the edge.
    expect(solidAt).toBeLessThan(html.indexOf('data-wall="s1:0"'))
    expect(solidAt).toBeLessThan(html.indexOf('data-wall="r1:'))
  })

  it('renders a board with only solids without any wall layer', () => {
    const onlySolids: Artboard = { ...board(), rooms: [board().rooms[1]] }
    const html = renderToStaticMarkup(<RoomsLayer artboard={onlySolids} />)
    expect(html).toContain('data-solid="s1"')
    expect(html).not.toContain(`wall-layer-${AB}`)
    // Only the edge length labels: no name label and no area label.
    expect(html).not.toContain('>Solid 1</tspan>')
    expect(html).not.toContain('m²')
  })
})
