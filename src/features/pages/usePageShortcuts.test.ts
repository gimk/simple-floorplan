// The page keys, against the real stores (no DOM: the listener itself needs a window, the two
// functions it calls do not): PageDown shows the next page, PageUp the one before, no wrap.
import { beforeEach, describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../model/schema'
import { useDoc } from '../../model/store'
import { useUi } from '../../shell/uiStore'
import { addPageWithArtboard } from './pageActions'
import { getActivePageId } from './activePage'
import { goToNextPage, goToPreviousPage } from './usePageShortcuts'

const pages = () => useDoc.getState().doc.pages ?? []

beforeEach(() => {
  useDoc.getState().hydrate(createDefaultProject())
  useUi.getState().set({ activePageId: null, pageViews: {}, view: { x: -100, y: -100, zoom: 1 }, selection: { kind: 'none' }, tool: 'select' })
  addPageWithArtboard()
  addPageWithArtboard()
  // back to the first page, so the tests start there
  useUi.getState().set({ activePageId: pages()[0].id })
})

describe('goToNextPage', () => {
  it('shows the page after the active one', () => {
    expect(getActivePageId()).toBe(pages()[0].id)
    goToNextPage()
    expect(getActivePageId()).toBe(pages()[1].id)
    goToNextPage()
    expect(getActivePageId()).toBe(pages()[2].id)
  })

  it('does nothing on the last page (the keys do not wrap)', () => {
    useUi.getState().set({ activePageId: pages()[2].id })
    goToNextPage()
    expect(getActivePageId()).toBe(pages()[2].id)
  })
})

describe('goToPreviousPage', () => {
  it('shows the page before the active one', () => {
    useUi.getState().set({ activePageId: pages()[2].id })
    goToPreviousPage()
    expect(getActivePageId()).toBe(pages()[1].id)
    goToPreviousPage()
    expect(getActivePageId()).toBe(pages()[0].id)
  })

  it('does nothing on the first page', () => {
    goToPreviousPage()
    expect(getActivePageId()).toBe(pages()[0].id)
  })
})
