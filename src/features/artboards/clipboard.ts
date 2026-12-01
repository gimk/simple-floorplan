// Artboard clipboard: Cmd/Ctrl+C copies the selected artboard, Cmd/Ctrl+X cuts it (copy + delete in
// one undo step) and Cmd/Ctrl+V pastes it on the active page. The copies live in a module-level
// variable and in localStorage (key 'sfp.artboardClipboard'), so they survive a reload and reach
// another browser tab of the app; every localStorage call is wrapped, because it throws in private
// mode and does not exist in the test environment.
// Paste position: an empty place keeps the source xCm / yCm (a copy on an empty page lands where it
// was); a place where an artboard of the page overlaps that frame puts the copy right of the page
// artboards, ARTBOARD_GAP_CM away.
// A pasted artboard borrows no id from its source: rooms, openings and furniture get new ids, an
// opening stays on its room, furniture stays in its group and the 3D views come along
// (`cloneArtboardWithNewIds`). Units: cm, degrees.
import { artboardsOnPage, cloneArtboardWithNewIds } from '../../model/pages'
import { artboardSchema } from '../../model/schema'
import { ARTBOARD_GAP_CM, artboardBounds, useDoc } from '../../model/store'
import type { Artboard } from '../../model/types'
import { useUi } from '../../shell/uiStore'
import { getActivePageId } from '../pages/activePage'
import { toast } from '../toast'
import { selectArtboard } from './selection'

/** localStorage key of the artboard clipboard (read by another tab of the app). */
export const CLIPBOARD_STORAGE_KEY = 'sfp.artboardClipboard'

/** Mark and version of a stored clipboard: a value that does not match is ignored. */
export const CLIPBOARD_KIND = 'sfp/artboard'
export const CLIPBOARD_VERSION = 1

/** One copy: the artboards themselves (originals, ids and all). */
export type ArtboardClipboard = { kind: typeof CLIPBOARD_KIND; version: typeof CLIPBOARD_VERSION; artboards: Artboard[] }

let memory: ArtboardClipboard | null = null

/** Deep copy of an artboard, so the clipboard never shares an object with the document. */
function copyArtboard(src: Artboard): Artboard {
  return {
    ...src,
    rooms: src.rooms.map((r) => ({ ...r, vertices: r.vertices.map((v) => ({ ...v })) })),
    openings: src.openings.map((o) => ({ ...o })),
    furniture: src.furniture.map((f) => ({ ...f })),
    views: src.views?.map((v) => ({ ...v, position: [...v.position], target: [...v.target] })),
  }
}

/** Read the clipboard back from localStorage (best effort: any problem gives null). */
export function readStoredClipboard(): ArtboardClipboard | null {
  try {
    const raw = globalThis.localStorage?.getItem(CLIPBOARD_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const { kind, version, artboards } = parsed as { kind?: unknown; version?: unknown; artboards?: unknown }
    if (kind !== CLIPBOARD_KIND || version !== CLIPBOARD_VERSION || !Array.isArray(artboards)) return null
    const valid = artboardSchema.array().safeParse(artboards)
    if (!valid.success || valid.data.length === 0) return null
    return { kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, artboards: valid.data as Artboard[] }
  } catch {
    return null
  }
}

function writeStored(copy: ArtboardClipboard | null): void {
  try {
    if (copy === null) globalThis.localStorage?.removeItem(CLIPBOARD_STORAGE_KEY)
    else globalThis.localStorage?.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(copy))
  } catch {
    // No storage (private mode, quota, tests): the module-level copy still works.
  }
}

/** Store a copy (or clear the clipboard with null) in memory and in localStorage. */
export function setClipboard(copy: ArtboardClipboard | null): void {
  memory = copy
  writeStored(copy)
}

/** Current clipboard: the module-level copy, else the one saved in localStorage. */
export function getClipboard(): ArtboardClipboard | null {
  if (!memory) memory = readStoredClipboard()
  return memory
}

/** Put one artboard in the clipboard. False when it is not in the document. */
function storeCopy(artboardId: string): boolean {
  const artboard = useDoc.getState().doc.artboards.find((a) => a.id === artboardId)
  if (!artboard) return false
  setClipboard({ kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, artboards: [copyArtboard(artboard)] })
  return true
}

/**
 * Cmd/Ctrl+C: copy the selected artboard. Returns the number of artboards copied (0 = nothing to do,
 * for example when a room or a wall is selected instead).
 */
export function copyArtboards(): number {
  const selection = useUi.getState().selection
  if (selection.kind !== 'artboard') return 0
  if (!storeCopy(selection.artboardId)) return 0
  toast('Artboard copied')
  return 1
}

/**
 * Cmd/Ctrl+X: copy the selected artboard and delete it. The copy touches no document state, so the
 * delete is the one and only undo step. The last artboard of the document is kept (the schema needs
 * one): a cut of it is refused and changes nothing.
 */
export function cutArtboards(): number {
  const selection = useUi.getState().selection
  if (selection.kind !== 'artboard') return 0
  const store = useDoc.getState()
  const artboard = store.doc.artboards.find((a) => a.id === selection.artboardId)
  if (!artboard) return 0
  if (store.doc.artboards.length <= 1) {
    toast("An artboard can't be cut: the project needs at least one")
    return 0
  }
  if (!storeCopy(artboard.id)) return 0
  store.update((d) => {
    d.artboards = d.artboards.filter((a) => a.id !== artboard.id)
  })
  // The selection pointed at the deleted artboard: make another artboard of the page active.
  const doc = useDoc.getState().doc
  const next = artboardsOnPage(doc, getActivePageId())[0] ?? doc.artboards[0]
  if (next) selectArtboard(next.id, 'none')
  else useUi.getState().set({ selection: { kind: 'none' }, activeArtboardId: null })
  return 1
}

/** True when the frames of `a` and `b` overlap (a shared edge is not an overlap). */
function overlaps(a: Artboard, b: Artboard): boolean {
  const p = artboardBounds(a)
  const q = artboardBounds(b)
  return p.minX < q.maxX && q.minX < p.maxX && p.minY < q.maxY && q.minY < p.maxY
}

/** Shift an artboard so its frame starts ARTBOARD_GAP_CM right of every artboard in `others`. */
function placeRightOf(a: Artboard, others: Artboard[]): void {
  if (others.length === 0) return
  const right = Math.max(...others.map((o) => artboardBounds(o).maxX))
  a.xCm += right + ARTBOARD_GAP_CM - artboardBounds(a).minX
}

/**
 * Cmd/Ctrl+V: paste the clipboard on the active page, in one undo step. Each copy keeps the source
 * position when that place is free, and goes right of the page artboards otherwise. The first paste
 * becomes the selection and the active artboard. Returns the new ids ([] = nothing to paste).
 */
export function pasteArtboards(): string[] {
  const copy = getClipboard()
  if (!copy || copy.artboards.length === 0) return []
  const doc = useDoc.getState().doc
  const pageId = getActivePageId()
  const taken = artboardsOnPage(doc, pageId)
  const pasted: Artboard[] = []
  for (const src of copy.artboards) {
    const a = cloneArtboardWithNewIds(src)
    a.pageId = pageId
    if (taken.some((o) => overlaps(a, o))) placeRightOf(a, taken)
    pasted.push(a)
    taken.push(a)
  }
  useDoc.getState().update((d) => {
    for (const a of pasted) d.artboards.push({ ...a })
  })
  const ids = pasted.map((a) => a.id)
  selectArtboard(ids[0])
  toast('Artboard pasted')
  return ids
}
