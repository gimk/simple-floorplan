// Document store: the ProjectDoc with undo/redo (zundo). One `update` that changes the doc is one
// undo step. An edit copies only the objects it changes (immer), so untouched parts keep their
// reference. Drags: beginDrag(), many updateSilent(), endDrag() = one undo step.
import { produce, setAutoFreeze } from 'immer'
import { create, type StoreApi } from 'zustand'
import { temporal, type TemporalState } from 'zundo'
import { artboardFrame } from '../features/artboards/frame'
import { artboardsOnPage, firstPageId, normalizePages, pageIdOf, refImagesOnPage } from './pages'
import { createArtboard, createDefaultProject, newId } from './schema'
import type { Artboard, ProjectDoc, RefImage } from './types'

// immer freezes every document it produces. Some code writes to a doc object outside of
// `update` (and the store does not copy the doc), so a frozen document would throw.
setAutoFreeze(false)

type DocState = {
  doc: ProjectDoc
  /** Replace the doc and clear history (load / import). */
  hydrate: (doc: ProjectDoc) => void
  /** New empty project and clear history. */
  resetDoc: () => void
  /** Change the doc through a draft (only the changed objects are copied): one undo step. */
  update: (fn: (doc: ProjectDoc) => ProjectDoc | void) => void
  /** Same as update, but not recorded in history (use inside a drag). */
  updateSilent: (fn: (doc: ProjectDoc) => ProjectDoc | void) => void
  beginDrag: () => void
  endDrag: () => void
  setTitle: (title: string) => void
  /** Add a colour to the project palette (lower case, no duplicate, oldest dropped past 24). */
  addCustomColor: (hex: string) => void
  /** Remove a colour from the project palette. Items that use it keep it. */
  removeCustomColor: (hex: string) => void
  /** Add an empty artboard on `pageId` (default: the first page), right of that page's artboards. */
  addArtboard: (pageId?: string) => string
  duplicateArtboard: (artboardId: string) => string | null
  deleteArtboard: (artboardId: string) => void
  addRefImage: (img: RefImage) => void
  updateRefImage: (id: string, patch: Partial<Omit<RefImage, 'id'>>) => void
  deleteRefImage: (id: string) => void
  undo: () => void
  redo: () => void
}

/** A colour of the project palette: `#rrggbb`. */
const HEX_COLOR = /^#[0-9a-f]{6}$/i
/** Most custom colours that the project palette keeps. */
const MAX_CUSTOM_COLORS = 24

/**
 * Fast copy of a doc. Reference images are shallow-copied (their `src` strings are immutable and
 * can be many MB, so they are shared); artboards, rooms, openings and furniture are deep-copied.
 * (An `update` does not use this: it copies only what its function changes, see `apply`.)
 */
export function cloneDoc(doc: ProjectDoc): ProjectDoc {
  // `pages` is optional and may not be in the type yet: read it through a cast.
  const pages = (doc as unknown as { pages?: object[] }).pages
  return {
    ...doc,
    refImages: doc.refImages.map((i) => ({ ...i })),
    artboards: doc.artboards.map(cloneArtboardDeep),
    customColors: doc.customColors ? [...doc.customColors] : undefined,
    ...(pages ? { pages: pages.map((p) => ({ ...p })) } : {}),
  } as unknown as ProjectDoc
}

const cloneArtboardDeep = (a: Artboard): Artboard => ({
  ...a,
  rooms: a.rooms.map((r) => ({ ...r, vertices: r.vertices.map((v) => ({ ...v })) })),
  openings: a.openings.map((o) => ({ ...o })),
  furniture: a.furniture.map((f) => ({ ...f })),
})

/**
 * Apply fn to a draft of `doc` (immer). fn may change the draft or return a replacement document.
 * Only the objects that fn changes are copied: every object fn does not touch keeps its reference
 * (`===`) in the new document, so React `memo` on a part still works after an edit elsewhere.
 */
const apply = (doc: ProjectDoc, fn: (d: ProjectDoc) => ProjectDoc | void): ProjectDoc =>
  // A replacement document is used as is; `undefined` means "use the draft".
  produce(doc, (draft) => fn(draft) as unknown as void) as ProjectDoc

/** World bounds of an artboard: exactly its frame (see `artboardFrame`). */
export function artboardBounds(a: Artboard) {
  const f = artboardFrame(a)
  return { minX: f.minX, minY: f.minY, maxX: f.maxX, maxY: f.maxY }
}

/** Space above a frame for the artboard header (cm, for Fit). */
const HEADER_CM = 40

/** Area a fit uses when there is nothing to show (cm). Same as `EMPTY_BOUNDS` in src/shell/viewMath.ts. */
const EMPTY_DOC_BOUNDS = { minX: 0, minY: 0, maxX: 400, maxY: 300 }

/**
 * Bounds of everything on the canvas: artboards (with rooms) and reference images. With `pageId`,
 * only the items of that page count. An area with no item at all gives the default empty area.
 */
export function docBounds(doc: ProjectDoc, pageId?: string) {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  const grow = (x0: number, y0: number, x1: number, y1: number) => {
    b.minX = Math.min(b.minX, x0); b.minY = Math.min(b.minY, y0); b.maxX = Math.max(b.maxX, x1); b.maxY = Math.max(b.maxY, y1)
  }
  const artboards = pageId ? artboardsOnPage(doc, pageId) : doc.artboards
  const refImages = pageId ? refImagesOnPage(doc, pageId) : doc.refImages
  for (const a of artboards) { const ab = artboardBounds(a); grow(ab.minX, ab.minY - HEADER_CM, ab.maxX, ab.maxY) }
  for (const i of refImages) if (i.visible) grow(i.xCm, i.yCm, i.xCm + i.naturalWidth * i.cmPerPx, i.yCm + i.naturalHeight * i.cmPerPx)
  return b.minX === Infinity ? { ...EMPTY_DOC_BOUNDS } : b
}

export const ARTBOARD_GAP_CM = 150

/** Shift an artboard so its frame starts ARTBOARD_GAP_CM right of every artboard in `others`. */
const placeRightOf = (a: Artboard, others: Artboard[]): void => {
  if (others.length === 0) return
  const right = Math.max(...others.map((o) => artboardBounds(o).maxX))
  const frameX = artboardBounds(a).minX
  a.xCm += right + ARTBOARD_GAP_CM - frameX
}

const cloneArtboard = (src: Artboard, xCm: number, yCm: number): Artboard => {
  const c = cloneArtboardDeep(src)
  c.id = newId()
  c.name = `${src.name} (copy)`
  c.xCm = xCm
  c.yCm = yCm
  // Rooms get new ids: the openings that live on their walls must follow (see `Opening.roomId`).
  const roomIds = new Map<string, string>()
  c.rooms.forEach((r) => { const id = newId(); roomIds.set(r.id, id); r.id = id })
  c.openings.forEach((o) => { o.id = newId(); const roomId = o.roomId && roomIds.get(o.roomId); if (roomId) o.roomId = roomId })
  const groupIds = new Map<string, string>()
  c.furniture.forEach((f) => {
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
  return c
}

let dragSnapshot: ProjectDoc | null = null
// Set right after the store is created (avoids a circular type inside the initializer).
let hist: StoreApi<TemporalState<{ doc: ProjectDoc }>>

export const useDoc = create<DocState>()(
  temporal(
    (set, get) => ({
      doc: createDefaultProject(),
      hydrate: (doc) => {
        // Every doc in the store has pages, so a doc made in memory and the same doc after a
        // load (which normalizes) compare and hash equal.
        set({ doc: produce(doc, (d) => { normalizePages(d) }) })
        hist.getState().clear()
        dragSnapshot = null
      },
      resetDoc: () => get().hydrate(createDefaultProject()),
      update: (fn) => set((s) => ({ doc: apply(s.doc, fn) })),
      updateSilent: (fn) => {
        const t = hist.getState()
        const was = t.isTracking
        t.pause()
        set((s) => ({ doc: apply(s.doc, fn) }))
        if (was) t.resume()
      },
      beginDrag: () => {
        if (dragSnapshot) return
        dragSnapshot = get().doc
      },
      endDrag: () => {
        const before = dragSnapshot
        dragSnapshot = null
        if (!before || before === get().doc) return
        // Push the pre-drag state as one undo step (history is capped at 100).
        const t = hist
        t.setState((s) => ({ pastStates: [...s.pastStates, { doc: before }].slice(-100), futureStates: [] }))
      },
      setTitle: (title) => get().update((d) => { d.title = title }),
      addCustomColor: (hex) => {
        const color = hex.toLowerCase()
        if (!HEX_COLOR.test(color)) return
        if ((get().doc.customColors ?? []).includes(color)) return
        get().update((d) => {
          // Keep the newest 24 colours: the oldest one drops out.
          d.customColors = [...(d.customColors ?? []), color].slice(-MAX_CUSTOM_COLORS)
        })
      },
      removeCustomColor: (hex) => {
        const color = hex.toLowerCase()
        if (!(get().doc.customColors ?? []).includes(color)) return
        // Items that use the colour keep it: only the palette changes.
        get().update((d) => { d.customColors = (d.customColors ?? []).filter((c) => c !== color) })
      },
      addArtboard: (pageId) => {
        const id = newId()
        get().update((d) => {
          const page = pageId && d.pages?.some((p) => p.id === pageId) ? pageId : firstPageId(d)
          const onPage = artboardsOnPage(d, page)
          // An empty page has no right edge: its first artboard sits at the origin.
          const a = createArtboard(`Plan ${String.fromCharCode(65 + (onPage.length % 26))}`, 0, 0)
          a.id = id
          a.pageId = page
          placeRightOf(a, onPage)
          d.artboards.push(a)
        })
        return id
      },
      duplicateArtboard: (artboardId) => {
        const src = get().doc.artboards.find((a) => a.id === artboardId)
        if (!src) return null
        let newArtboardId = ''
        // The copy is made from the stored artboard, not from the draft: a deep copy of a draft
        // would keep proxies of the draft inside the new artboard.
        const c = cloneArtboard(src, src.xCm, src.yCm)
        get().update((d) => {
          c.pageId = pageIdOf(d, src)
          placeRightOf(c, artboardsOnPage(d, c.pageId))
          newArtboardId = c.id
          d.artboards.push(c)
        })
        return newArtboardId
      },
      deleteArtboard: (artboardId) => {
        const d = get().doc
        if (d.artboards.length <= 1 || !d.artboards.some((a) => a.id === artboardId)) return
        get().update((doc) => { doc.artboards = doc.artboards.filter((a) => a.id !== artboardId) })
      },
      addRefImage: (img) => get().update((d) => { d.refImages.push({ ...img, pageId: img.pageId ?? firstPageId(d) }) }),
      updateRefImage: (id, patch) => get().update((d) => {
        const i = d.refImages.find((r) => r.id === id)
        if (i) Object.assign(i, patch)
      }),
      deleteRefImage: (id) => get().update((d) => { d.refImages = d.refImages.filter((r) => r.id !== id) }),
      undo: () => { if (dragSnapshot === null) hist.getState().undo() },
      redo: () => { if (dragSnapshot === null) hist.getState().redo() },
    }),
    {
      limit: 100,
      // Only the doc is history; actions are not.
      partialize: (s) => ({ doc: s.doc }),
      equality: (a, b) => a.doc === b.doc,
    },
  ),
)

hist = useDoc.temporal
