// Furniture name and size labels: shown in Design mode, hidden in Plan mode.
// The mode is mocked through `vi.hoisted` state, flipped per test (SSR sees the initial store only).
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Artboard } from '../../model/types'

const ui = vi.hoisted(() => ({ mode: 'design' as 'plan' | 'design' }))

vi.mock('../../shell/uiStore', () => {
  const state = () => ({
    mode: ui.mode, tool: 'select', selection: { kind: 'none' }, activeArtboardId: null,
  })
  type State = ReturnType<typeof state>
  const useUi = (sel: (s: State) => unknown) => sel(state())
  useUi.getState = () => ({ ...state(), set: () => {} })
  useUi.setState = () => {}
  return { useUi }
})

const { FurnitureLayer } = await import('./FurnitureLayer')

/** One 200 x 100 cm sofa: big enough at zoom 1 to show both its name and its size. */
const board: Artboard = {
  id: 'ab1', name: 'Plan A', xCm: 0, yCm: 0, ceilingHeightCm: 250, precisionCm: 1, wallThicknessCm: 10,
  rooms: [], openings: [],
  furniture: [
    { id: 'f1', name: 'Sofa', model: 'box', shape: 'rect', xCm: 300, yCm: 200, widthCm: 200, depthCm: 100, rotationDeg: 0, color: '#4b5563' },
  ],
}

describe('furniture labels by mode', () => {
  it('draws the name and the size in Design mode', () => {
    ui.mode = 'design'
    const html = renderToStaticMarkup(<FurnitureLayer artboard={board} />)
    expect(html).toContain('<tspan')
    expect(html).toMatch(/>Sofa<\/tspan>/)
    expect(html).toContain('200×100')
  })

  it('draws no name and no size in Plan mode', () => {
    ui.mode = 'plan'
    const html = renderToStaticMarkup(<FurnitureLayer artboard={board} />)
    expect(html).not.toMatch(/>Sofa<\/tspan>/)
    expect(html).not.toContain('200×100</tspan>')
    expect(html).not.toContain('<text')
  })
})
