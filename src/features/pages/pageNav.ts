// Where the page keys (PageUp / PageDown) go, and which page a row shows.
// Pure module: no React, no store, no DOM, so a test can call it with plain objects.
import type { Page } from '../../model/types'

/** Index of `pageId` in `pages`; -1 when the list has no such page (or `pageId` is null). */
export function pageIndex(pages: readonly Page[], pageId: string | null): number {
  if (!pageId) return -1
  return pages.findIndex((p) => p.id === pageId)
}

/**
 * Id of the page after `activeId`, or null at the end of the list: the keys do not wrap.
 * An unknown `activeId` (null, or a page that an undo just removed) starts at the first page.
 */
export function nextPageId(pages: readonly Page[], activeId: string | null): string | null {
  const index = pageIndex(pages, activeId)
  if (index < 0) return pages[0]?.id ?? null
  return pages[index + 1]?.id ?? null
}

/** Id of the page before `activeId`, or null at the start of the list: the keys do not wrap. */
export function previousPageId(pages: readonly Page[], activeId: string | null): string | null {
  const index = pageIndex(pages, activeId)
  if (index <= 0) return null
  return pages[index - 1].id
}

/** Id of the page at `index`, clamped into the list; null when the list is empty. */
export function pageIdAt(pages: readonly Page[], index: number): string | null {
  if (pages.length === 0) return null
  const clamped = Math.min(Math.max(Math.trunc(index) || 0, 0), pages.length - 1)
  return pages[clamped].id
}
