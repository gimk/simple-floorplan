// The active page: the page whose artboards and reference images the canvas shows.
// UI state only (useUi.activePageId): a page switch is not an undo step and is not saved.
import { useShallow } from 'zustand/react/shallow'
import { artboardsOnPage, firstPageId, refImagesOnPage } from '../../model/pages'
import { useDoc } from '../../model/store'
import type { Artboard, ProjectDoc, RefImage } from '../../model/types'
import { useUi } from '../../shell/uiStore'

/** `id` if the doc has that page, else the first page (after an undo, a delete or a load). */
export function resolvePageId(doc: ProjectDoc, id: string | null): string {
  return id && doc.pages?.some((p) => p.id === id) ? id : firstPageId(doc)
}

/** Active page id, outside React. */
export const getActivePageId = (): string => resolvePageId(useDoc.getState().doc, useUi.getState().activePageId)

/** Active page id, as a hook. */
export function useActivePageId(): string {
  const id = useUi((s) => s.activePageId)
  return useDoc((s) => resolvePageId(s.doc, id))
}

/** Artboards of the active page, in document order. Stable while its items do not change. */
export function usePageArtboards(): Artboard[] {
  const pageId = useActivePageId()
  return useDoc(useShallow((s) => artboardsOnPage(s.doc, pageId)))
}

/** Reference images of the active page, in document order. Stable while its items do not change. */
export function usePageRefImages(): RefImage[] {
  const pageId = useActivePageId()
  return useDoc(useShallow((s) => refImagesOnPage(s.doc, pageId)))
}

/** Artboards of the active page, outside React. */
export const getPageArtboards = (): Artboard[] => artboardsOnPage(useDoc.getState().doc, getActivePageId())

/** Reference images of the active page, outside React. */
export const getPageRefImages = (): RefImage[] => refImagesOnPage(useDoc.getState().doc, getActivePageId())

/**
 * Show another page: save the camera of the current page, restore the camera of the new one
 * (kept as is if it has none), clear the selection and the tool, make its first artboard active.
 */
export function setActivePage(pageId: string): void {
  const doc = useDoc.getState().doc
  if (!doc.pages?.some((p) => p.id === pageId)) return
  const ui = useUi.getState()
  const current = getActivePageId()
  if (current === pageId && ui.activePageId === pageId) return
  const pageViews = { ...ui.pageViews, [current]: ui.view }
  ui.set({
    activePageId: pageId,
    pageViews,
    view: pageViews[pageId] ?? ui.view,
    selection: { kind: 'none' },
    tool: 'select',
    placingOpeningKind: null,
    calibratingImageId: null,
    activeArtboardId: artboardsOnPage(doc, pageId)[0]?.id ?? null,
  })
}
