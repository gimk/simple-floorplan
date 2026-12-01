// Pages: a named group of artboards and reference images, like a page of a drawing set.
// Pure module: no React, no store, no DOM. It is compiled into the Worker by tsconfig.worker.json.
//
// A function that changes the document changes its `doc` argument in place (it runs inside a store
// `update` draft or on a copy) and returns the value listed in its comment. Units: cm, degrees.
import { newId } from './schema'
import type { Artboard, ProjectDoc, RefImage } from './types'

/** Name of the page that an old document (no `pages`) gets. */
export const FIRST_PAGE_NAME = 'Page 1'

/** True when `pageId` is a page of the document. */
const hasPage = (doc: ProjectDoc, pageId: string): boolean =>
  (doc.pages ?? []).some((p) => p.id === pageId)

/**
 * Give the document at least one page, then put every artboard and reference image on a page that
 * exists. A document saved before pages existed loads with one page that holds everything. Duplicate
 * page ids are removed (the first keeps the id), because an id addresses one page only.
 */
export function normalizePages(doc: ProjectDoc): void {
  if (!doc.pages || doc.pages.length === 0) doc.pages = [{ id: newId(), name: FIRST_PAGE_NAME }]
  const seen = new Set<string>()
  doc.pages = doc.pages.filter((p) => {
    if (seen.has(p.id)) return false
    seen.add(p.id)
    return true
  })
  const first = doc.pages[0].id
  for (const a of doc.artboards) if (!a.pageId || !seen.has(a.pageId)) a.pageId = first
  for (const i of doc.refImages) if (!i.pageId || !seen.has(i.pageId)) i.pageId = first
}

/** Id of the first page. A document with no page gets one first (see `normalizePages`). */
export function firstPageId(doc: ProjectDoc): string {
  if (!doc.pages || doc.pages.length === 0) normalizePages(doc)
  return doc.pages![0].id
}

/**
 * Page of one artboard or reference image: its own `pageId` when that page exists, else the first
 * page. Never changes the item.
 */
export function pageIdOf(doc: ProjectDoc, item: { pageId?: string }): string {
  if (item.pageId && hasPage(doc, item.pageId)) return item.pageId
  return firstPageId(doc)
}

/** Artboards of one page, in document order. */
export function artboardsOnPage(doc: ProjectDoc, pageId: string): Artboard[] {
  return doc.artboards.filter((a) => pageIdOf(doc, a) === pageId)
}

/** Reference images of one page, in document order. */
export function refImagesOnPage(doc: ProjectDoc, pageId: string): RefImage[] {
  return doc.refImages.filter((i) => pageIdOf(doc, i) === pageId)
}

/**
 * Append a page and return its id. The default name is `Page N`, the first free one after the page
 * count, so a deleted page does not give a duplicate name. The new page is empty: the caller adds an
 * artboard if it needs one.
 */
export function addPage(doc: ProjectDoc, name?: string): string {
  normalizePages(doc)
  const pages = doc.pages!
  const id = newId()
  const given = name?.trim()
  let pageName = given ?? ''
  if (!pageName) {
    const taken = new Set(pages.map((p) => p.name))
    let n = pages.length + 1
    while (taken.has(`Page ${n}`)) n += 1
    pageName = `Page ${n}`
  }
  pages.push({ id, name: pageName })
  return id
}

/** Rename a page. The name is trimmed, and an empty name is refused. */
export function renamePage(doc: ProjectDoc, pageId: string, name: string): boolean {
  const page = doc.pages?.find((p) => p.id === pageId)
  const trimmed = name.trim()
  if (!page || !trimmed) return false
  page.name = trimmed
  return true
}

/**
 * Delete a page with its artboards and reference images. The last page is kept, and so is the last
 * artboard of the document (the schema needs one): a delete that would empty `artboards` is refused
 * and changes nothing.
 */
export function deletePage(doc: ProjectDoc, pageId: string): boolean {
  normalizePages(doc)
  const pages = doc.pages!
  const index = pages.findIndex((p) => p.id === pageId)
  if (index < 0 || pages.length <= 1) return false
  // Filter before the page goes away: after that, its items point at an unknown page.
  const artboards = doc.artboards.filter((a) => pageIdOf(doc, a) !== pageId)
  const refImages = doc.refImages.filter((i) => pageIdOf(doc, i) !== pageId)
  if (artboards.length === 0) return false
  pages.splice(index, 1)
  doc.artboards = artboards
  doc.refImages = refImages
  return true
}

/** Move a page to `toIndex` in the page list. The index is clamped to the valid range. */
export function movePage(doc: ProjectDoc, pageId: string, toIndex: number): boolean {
  const pages = doc.pages
  if (!pages) return false
  const from = pages.findIndex((p) => p.id === pageId)
  if (from < 0) return false
  const last = pages.length - 1
  const to = Number.isFinite(toIndex) ? Math.min(Math.max(Math.trunc(toIndex), 0), last) : 0
  if (to === from) return true
  const [page] = pages.splice(from, 1)
  pages.splice(to, 0, page)
  return true
}

/** Put an artboard on another page. False when the artboard or the page does not exist. */
export function moveArtboardToPage(doc: ProjectDoc, artboardId: string, pageId: string): boolean {
  const artboard = doc.artboards.find((a) => a.id === artboardId)
  if (!artboard || !hasPage(doc, pageId)) return false
  artboard.pageId = pageId
  return true
}

/**
 * Copy of an artboard with new ids for itself, its rooms, openings and furniture. The 3D views are
 * copied too. Openings stay on their room (a new `Opening.roomId`) and furniture in a group stay
 * together (one new `groupId` per old group). Name, position and content stay the same.
 */
export function cloneArtboardWithNewIds(src: Artboard): Artboard {
  const copy: Artboard = {
    ...src,
    rooms: src.rooms.map((r) => ({ ...r, vertices: r.vertices.map((v) => ({ ...v })) })),
    openings: src.openings.map((o) => ({ ...o })),
    furniture: src.furniture.map((f) => ({ ...f })),
    views: src.views?.map((v) => ({ ...v, position: [...v.position], target: [...v.target] })),
  }
  copy.id = newId()
  // Rooms get new ids first: the openings that live on their walls must follow (`Opening.roomId`).
  const roomIds = new Map<string, string>()
  copy.rooms.forEach((r) => {
    const id = newId()
    roomIds.set(r.id, id)
    r.id = id
  })
  copy.openings.forEach((o) => {
    o.id = newId()
    const roomId = o.roomId && roomIds.get(o.roomId)
    if (roomId) o.roomId = roomId
  })
  const groupIds = new Map<string, string>()
  copy.furniture.forEach((f) => {
    f.id = newId()
    if (f.groupId) {
      let gid = groupIds.get(f.groupId)
      if (!gid) {
        gid = newId()
        groupIds.set(f.groupId, gid)
      }
      f.groupId = gid
    }
  })
  return copy
}

/**
 * Duplicate a page right after its source, with a copy of each of its artboards and reference images.
 * The copy is named `<name> (copy)` and borrows no id from the source. Returns the new page id, or
 * null when the page does not exist.
 */
export function duplicatePage(doc: ProjectDoc, pageId: string): string | null {
  normalizePages(doc)
  const pages = doc.pages!
  const index = pages.findIndex((p) => p.id === pageId)
  if (index < 0) return null
  // Collect the content before the new page joins the list, so the source is the only candidate.
  const artboards = artboardsOnPage(doc, pageId)
  const refImages = refImagesOnPage(doc, pageId)
  const id = newId()
  pages.splice(index + 1, 0, { id, name: `${pages[index].name} (copy)` })
  for (const a of artboards) {
    const copy = cloneArtboardWithNewIds(a)
    copy.pageId = id
    doc.artboards.push(copy)
  }
  for (const i of refImages) doc.refImages.push({ ...i, id: newId(), pageId: id })
  return id
}
