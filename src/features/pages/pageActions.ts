// The actions of the page list panel: one store `update` each, so each action is one undo step.
// React-free (it reads the stores with getState), and no DOM, so a test can call it directly.
import { addPage, deletePage, duplicatePage, movePage, renamePage } from '../../model/pages'
import { createArtboard } from '../../model/schema'
import { useDoc } from '../../model/store'
import { setActivePage } from './activePage'
import { pageIdAt, pageIndex } from './pageNav'

/** Name of the artboard that a new page gets. */
const NEW_PAGE_ARTBOARD = 'Plan A'

/**
 * Add a page and show it, with one empty artboard on it, as ONE undo step. The store has no
 * "add page + artboard" action, so the artboard is made here the way `addArtboard` makes one for
 * an empty page: `Plan A`, at the origin (an empty page has no right edge). Returns the page id.
 */
export function addPageWithArtboard(): string {
  let pageId = ''
  useDoc.getState().update((doc) => {
    pageId = addPage(doc)
    const artboard = createArtboard(NEW_PAGE_ARTBOARD, 0, 0)
    artboard.pageId = pageId
    doc.artboards.push(artboard)
  })
  setActivePage(pageId)
  return pageId
}

/** Rename a page. False (and nothing changes) for an empty name: the field keeps the old one. */
export function renamePageTo(pageId: string, name: string): boolean {
  if (!name.trim()) return false
  useDoc.getState().update((doc) => {
    renamePage(doc, pageId, name)
  })
  return true
}

/** Copy a page right after its source (artboards and images included), then show the copy. */
export function duplicatePageAndShow(pageId: string): string | null {
  let copyId: string | null = null
  useDoc.getState().update((doc) => {
    copyId = duplicatePage(doc, pageId)
  })
  if (copyId) setActivePage(copyId)
  return copyId
}

/** Move a page one step up (`-1`) or down (`+1`) in the page list. */
export function movePageBy(pageId: string, step: -1 | 1): void {
  const index = pageIndex(useDoc.getState().doc.pages ?? [], pageId)
  if (index < 0) return
  useDoc.getState().update((doc) => {
    movePage(doc, pageId, index + step)
  })
}

/**
 * Where a dragged row lands, as the index to hand to the move: `fromIndex` is the row that the
 * user drags, `targetIndex` the row it hovers, and `edge` the half of that row (its top half means
 * "before", its bottom half "after"). The row leaves its slot before it goes back in, so a move
 * downwards lands one slot higher. Pure, so a test can check every case.
 */
export function reorderTargetIndex(fromIndex: number, targetIndex: number, edge: 'before' | 'after'): number {
  const slot = edge === 'before' ? targetIndex : targetIndex + 1
  return fromIndex < slot ? slot - 1 : slot
}

/**
 * Move a page to an index of the page list (drag and drop), as ONE undo step. `toIndex` is the
 * final index, as `reorderTargetIndex` gives it. A page that does not exist, or that already sits
 * at `toIndex`, changes nothing and adds no undo step.
 */
export function movePageTo(pageId: string, toIndex: number): void {
  const from = pageIndex(useDoc.getState().doc.pages ?? [], pageId)
  if (from < 0 || from === toIndex) return
  useDoc.getState().update((doc) => {
    movePage(doc, pageId, toIndex)
  })
}

/**
 * Delete a page with its artboards and reference images, then show the page that takes its place
 * in the list. False when the document would keep no artboard: the delete is then refused and
 * nothing changes.
 */
export function deletePageAndShow(pageId: string): boolean {
  const index = pageIndex(useDoc.getState().doc.pages ?? [], pageId)
  let done = false
  useDoc.getState().update((doc) => {
    done = deletePage(doc, pageId)
  })
  if (!done) return false
  const remaining = pageIdAt(useDoc.getState().doc.pages ?? [], index)
  if (remaining) setActivePage(remaining)
  return true
}
