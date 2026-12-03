import { beforeEach, describe, expect, it } from 'vitest'
import { modeViewKey, useUi } from './uiStore'
import type { View } from './uiStore'

const PLAN_VIEW: View = { x: -100, y: -100, zoom: 1 }
const DESIGN_VIEW: View = { x: 40, y: 25, zoom: 2.5 }
const PLAN_VIEW_2: View = { x: 300, y: -50, zoom: 0.5 }

const reset = () => {
  // The mode change of the first call may save a view: wipe it with a second call (a mode change
  // is the only thing the subscriber acts on, so the second one is a no-op).
  useUi.setState({ mode: 'plan', view: { ...PLAN_VIEW }, activePageId: null, pageViews: {} })
  useUi.setState({ modeViews: {}, view: { ...PLAN_VIEW } })
}

beforeEach(reset)

describe('modeViews', () => {
  it('builds a key per page and mode', () => {
    expect(modeViewKey('p1', 'plan')).toBe('p1|plan')
    expect(modeViewKey('', 'design')).toBe('|design')
  })

  it('keeps the current view on the first visit of a mode', () => {
    useUi.setState({ view: { ...PLAN_VIEW_2 } })
    useUi.setState({ mode: 'design' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW_2)
    expect(useUi.getState().modeViews[modeViewKey('', 'plan')]).toEqual(PLAN_VIEW_2)
  })

  it('saves and restores the view of each 2D mode', () => {
    useUi.setState({ view: { ...PLAN_VIEW } })
    useUi.setState({ mode: 'design' })
    // First visit of Design: same camera, now saved as Design's own.
    expect(useUi.getState().view).toEqual(PLAN_VIEW)

    // Design's own camera is saved when Design is left, not before.
    useUi.setState({ view: { ...DESIGN_VIEW } })
    expect(useUi.getState().modeViews[modeViewKey('', 'design')]).toBeUndefined()

    // Back to Plan: Plan's view comes back, Design's stays saved.
    useUi.setState({ mode: 'plan' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW)
    expect(useUi.getState().modeViews[modeViewKey('', 'design')]).toEqual(DESIGN_VIEW)

    useUi.setState({ mode: 'design' })
    expect(useUi.getState().view).toEqual(DESIGN_VIEW)
  })

  it('does not save a view for View mode and keeps the 2D cameras across it', () => {
    useUi.setState({ view: { ...PLAN_VIEW } })
    useUi.setState({ mode: 'design' })
    useUi.setState({ view: { ...DESIGN_VIEW } })

    useUi.setState({ mode: 'views' })
    // View mode has no 2D camera: the view is left as it was and nothing is saved under it.
    expect(useUi.getState().modeViews[modeViewKey('', 'views')]).toBeUndefined()

    // Plan -> View -> Design restores Design's own view.
    useUi.setState({ mode: 'design' })
    expect(useUi.getState().view).toEqual(DESIGN_VIEW)

    useUi.setState({ mode: 'views' })
    useUi.setState({ mode: 'plan' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW)
  })

  it('keeps the cameras of each page apart', () => {
    // Page 1 gets its own camera in each mode.
    useUi.setState({ activePageId: 'p1', view: { ...PLAN_VIEW } })
    useUi.setState({ mode: 'design' })
    useUi.setState({ view: { ...DESIGN_VIEW } })
    useUi.setState({ mode: 'plan' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW)
    expect(useUi.getState().modeViews[modeViewKey('p1', 'design')]).toEqual(DESIGN_VIEW)

    // Page 2 has its own cameras, on its own keys.
    useUi.setState({ activePageId: 'p2', view: { ...PLAN_VIEW_2 } })
    useUi.setState({ mode: 'design' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW_2)
    expect(useUi.getState().modeViews[modeViewKey('p2', 'plan')]).toEqual(PLAN_VIEW_2)
    useUi.setState({ mode: 'plan' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW_2)
    expect(useUi.getState().modeViews[modeViewKey('p1', 'plan')]).toEqual(PLAN_VIEW)

    // Back on page 1, each mode restores page 1's camera, not page 2's.
    useUi.setState({ activePageId: 'p1' })
    useUi.setState({ view: { ...PLAN_VIEW } })
    useUi.setState({ mode: 'design' })
    expect(useUi.getState().view).toEqual(DESIGN_VIEW)
    useUi.setState({ mode: 'plan' })
    expect(useUi.getState().view).toEqual(PLAN_VIEW)
  })

  it('does nothing when the mode does not change', () => {
    useUi.setState({ view: { ...DESIGN_VIEW } })
    useUi.setState({ view: { ...PLAN_VIEW } })
    expect(useUi.getState().modeViews).toEqual({})
  })
})
