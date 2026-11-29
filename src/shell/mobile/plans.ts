// Plan list helpers of the phone viewer. Read-only: nothing here writes a document.
import { parseProjectDoc } from '../../model/schema'
import type { ProjectDoc } from '../../model/types'

export type LocalPlan = { id: string; title: string; savedAt: string }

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
          if (p.ok) out.push({ id: r.id, title: p.doc.title, savedAt: r.savedAt })
        }
        out.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
        resolve(out)
      }
    }
  })
}
