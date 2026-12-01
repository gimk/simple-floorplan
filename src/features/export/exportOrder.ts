// Order and file names of a multi-artboard export: every artboard of the current page (the default),
// or of every page. Pages come in document order, then the artboards of each page in document order,
// so a file set follows the same order as the page list and the canvas.
// Pure: no React, no store, no DOM, so the unit tests run in Node and the Worker can compile it.
import { artboardsOnPage } from '../../model/pages'
import type { Artboard, ProjectDoc } from '../../model/types'
import { slugFilename } from './artboardSvg'

/** What a multi-artboard export takes: the active page only, or every page of the document. */
export type ExportScope = 'page' | 'all-pages'

/** One file of a multi-artboard export. */
export type PlannedExport = {
  /** Artboard to draw. */
  artboard: Artboard
  /** Page that holds it. */
  pageId: string
  /** Name of that page (`Page N` when it has no name). */
  pageName: string
  /** Safe file name, page name included when every page is exported. */
  filename: string
}

/** Page ids of an export, in document order. `null` or unknown active page gives the first page. */
export function scopePageIds(doc: ProjectDoc, scope: ExportScope, activePageId?: string | null): string[] {
  const pages = doc.pages ?? []
  if (scope === 'all-pages') return pages.map((p) => p.id)
  const id = activePageId && pages.some((p) => p.id === activePageId) ? activePageId : pages[0]?.id
  return id ? [id] : []
}

/**
 * Files of a multi-artboard export, in order: page by page, then artboard by artboard.
 * The file name carries the page name when every page is exported, so two artboards that share a name
 * on two pages stay apart. A name used twice gets `-2`, `-3`, ... in the order of the list.
 */
export function planExports(
  doc: ProjectDoc,
  scope: ExportScope,
  ext: 'svg' | 'png',
  activePageId?: string | null,
): PlannedExport[] {
  const out: PlannedExport[] = []
  const used = new Map<string, number>()
  for (const pageId of scopePageIds(doc, scope, activePageId)) {
    const page = doc.pages?.find((p) => p.id === pageId)
    const pageName = page?.name.trim() || 'Page'
    for (const artboard of artboardsOnPage(doc, pageId)) {
      const artboardName = artboard.name.trim() || 'artboard'
      const base = scope === 'all-pages' ? `${pageName} ${artboardName}` : artboardName
      const key = base.toLowerCase()
      const seen = (used.get(key) ?? 0) + 1
      used.set(key, seen)
      out.push({
        artboard,
        pageId,
        pageName,
        filename: slugFilename(seen === 1 ? base : `${base} ${seen}`, ext),
      })
    }
  }
  return out
}
