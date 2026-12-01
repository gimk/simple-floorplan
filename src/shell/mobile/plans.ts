// Plan list helpers of the phone viewer. Read-only: nothing here writes a document.
import { artboardsOnPage } from '../../model/pages'
import { parseProjectDoc } from '../../model/schema'
import type { Artboard, ProjectDoc } from '../../model/types'

export type LocalPlan = { id: string; title: string; savedAt: string; floors: number; rooms: number }

/**
 * Suffix for entries that share a name: '' when the name is unique, else ' · n' where n counts the
 * entries of that name from the oldest (1) to the newest. The result has the same order as `entries`.
 * `time` is an ISO date; a date that cannot be read counts as the oldest.
 */
export function duplicateSuffixes(entries: readonly { title: string; time: string }[]): string[] {
  const stamp = (t: string) => { const n = new Date(t).getTime(); return Number.isNaN(n) ? -Infinity : n }
  const groups = new Map<string, number[]>()
  entries.forEach((e, i) => {
    const key = e.title.trim().toLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), i])
  })
  const out = entries.map(() => '')
  for (const idx of groups.values()) {
    if (idx.length < 2) continue
    const byAge = [...idx].sort((a, b) => stamp(entries[a].time) - stamp(entries[b].time) || a - b)
    byAge.forEach((entryIndex, n) => { out[entryIndex] = ` · ${n + 1}` })
  }
  return out
}

/** "2 floors · 5 rooms" (singular when 1). */
export function planCounts(floors: number, rooms: number): string {
  return `${floors} ${floors === 1 ? 'floor' : 'floors'} · ${rooms} ${rooms === 1 ? 'room' : 'rooms'}`
}

/** One entry of the page picker of the top bar. */
export type PageChoice = { id: string; name: string }

/** Pages of the document, in document order, for the page picker. A document without pages gives []. */
export function pageChoices(doc: ProjectDoc): PageChoice[] {
  return (doc.pages ?? []).map((p) => ({ id: p.id, name: p.name.trim() || 'Page' }))
}

/** The viewer shows a page picker only when the plan has more than one page. */
export function showPagePicker(doc: ProjectDoc): boolean {
  return pageChoices(doc).length > 1
}

/**
 * Artboards of one page, in document order. `pageId` that is null or unknown gives the first page,
 * and a document without pages gives every artboard (nothing to filter).
 */
export function artboardsOfPage(doc: ProjectDoc, pageId: string | null): Artboard[] {
  const id = pageId && doc.pages?.some((p) => p.id === pageId) ? pageId : doc.pages?.[0]?.id
  return id ? artboardsOnPage(doc, id) : doc.artboards
}

/** True when the plan has nothing to show: no room, no opening, no furniture, no visible image. */
export function isEmptyPlan(doc: ProjectDoc): boolean {
  if (doc.refImages.some((i) => i.visible)) return false
  return doc.artboards.every((a) => a.rooms.length === 0 && a.openings.length === 0 && a.furniture.length === 0)
}

const DB_NAME = 'simple-floorplan2-docs'
const STORE = 'docs'

/** Plans saved on this device (IndexedDB, newest first). A failure gives an empty list. Read-only. */
export function listLocalPlans(): Promise<LocalPlan[]> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve([])
    let open: IDBOpenDBRequest
    try { open = indexedDB.open(DB_NAME) } catch { return resolve([]) }
    open.onerror = () => resolve([])
    open.onblocked = () => resolve([])
    open.onsuccess = () => {
      const db = open.result
      if (!db.objectStoreNames.contains(STORE)) { db.close(); return resolve([]) }
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
      req.onerror = () => { db.close(); resolve([]) }
      req.onsuccess = () => {
        db.close()
        const rows = (req.result as { id: string; doc: unknown; savedAt: string }[]) ?? []
        const out: LocalPlan[] = []
        for (const r of rows) {
          const p = parseProjectDoc(r.doc)
          if (p.ok) out.push({
            id: r.id,
            title: p.doc.title,
            savedAt: r.savedAt,
            floors: p.doc.artboards.length,
            rooms: p.doc.artboards.reduce((n, a) => n + a.rooms.length, 0),
          })
        }
        out.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
        resolve(out)
      }
    }
  })
}
