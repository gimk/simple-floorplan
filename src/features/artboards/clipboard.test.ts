// Artboard clipboard: copy, cut (copy + delete in one undo step, refused for the last artboard) and
// paste on the active page (new ids everywhere, same place when it is free, right of the page
// artboards otherwise), plus the localStorage copy. Units: cm.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { artboardsOnPage, addPage } from '../../model/pages'
import { createArtboard, createDefaultProject } from '../../model/schema'
import { ARTBOARD_GAP_CM, artboardBounds, useDoc } from '../../model/store'
import type { Artboard, ProjectDoc } from '../../model/types'
import { useUi } from '../../shell/uiStore'
import {
  CLIPBOARD_KIND,
  CLIPBOARD_STORAGE_KEY,
  CLIPBOARD_VERSION,
  copyArtboards,
  cutArtboards,
  getClipboard,
  pasteArtboards,
  readStoredClipboard,
  setClipboard,
} from './clipboard'

const s = () => useDoc.getState()
const ui = () => useUi.getState()
const past = () => useDoc.temporal.getState().pastStates.length

/** An artboard with a room, an opening on it, furniture (two items in one group) and a 3D view. */
const rich = (p: Partial<Artboard> = {}): Artboard => ({
  ...createArtboard('Plan A', 100, 200),
  id: 'ab1',
  precisionCm: 1,
  widthCm: 800,
  heightCm: 600,
  rooms: [{ id: 'r1', name: 'Living', vertices: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }] }],
  openings: [{ id: 'o1', kind: 'door', roomId: 'r1', xCm: 100, yCm: 0, angleDeg: 0, widthCm: 83 }],
  furniture: [
    { id: 'f1', name: 'Sofa', shape: 'rect', xCm: 50, yCm: 50, widthCm: 200, depthCm: 90, rotationDeg: 0, color: '#4b5563', groupId: 'g1' },
    { id: 'f2', name: 'Table', shape: 'rect', xCm: 60, yCm: 160, widthCm: 80, depthCm: 60, rotationDeg: 0, color: '#4b5563', groupId: 'g1' },
  ],
  views: [{ id: 'v1', name: 'Sejour', position: [0, 200, 400], target: [0, 0, 0], wallMode: 'on' }],
  ...p,
})

/** A document with the artboard of `first` on page 1 and a second, empty page. */
function hydrateTwoPages(first: Artboard): { pageA: string; pageB: string } {
  const doc: ProjectDoc = { ...createDefaultProject(), artboards: [] }
  const pageA = doc.pages![0].id
  first.pageId = pageA
  doc.artboards = [first]
  const pageB = addPage(doc, 'Etage')
  s().hydrate(doc)
  return { pageA, pageB }
}

const artboard = (id: string) => s().doc.artboards.find((a) => a.id === id)
const pageArtboards = (pageId: string) => artboardsOnPage(s().doc, pageId)

/** Minimal in-memory localStorage stand-in (the test environment has none). */
const store = new Map<string, string>()
const fakeStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v) },
  removeItem: (k: string) => { store.delete(k) },
}

const globals = globalThis as { localStorage?: unknown }
const savedStorage = globals.localStorage

beforeEach(() => {
  s().resetDoc()
  ui().set({ selection: { kind: 'none' }, activeArtboardId: null, activePageId: null, mode: 'plan' })
  store.clear()
  setClipboard(null)
})

afterEach(() => {
  globals.localStorage = savedStorage
  setClipboard(null)
})

describe('copy', () => {
  it('copies the selected artboard into the clipboard without touching the document', () => {
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    const before = past()
    expect(copyArtboards()).toBe(1)
    expect(getClipboard()).toMatchObject({ kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, artboards: [{ id: 'ab1' }] })
    expect(getClipboard()?.artboards[0]).toMatchObject({ name: 'Plan A', xCm: 100, yCm: 200 })
    expect(past()).toBe(before)
    expect(s().doc.artboards).toHaveLength(1)
  })

  it('copies nothing when the selection is not an artboard', () => {
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'room', artboardId: 'ab1', roomIds: ['r1'] } })
    expect(copyArtboards()).toBe(0)
    expect(getClipboard()).toBeNull()
    ui().set({ selection: { kind: 'none' } })
    expect(copyArtboards()).toBe(0)
  })
})

describe('cut', () => {
  it('copies, deletes and moves the selection in one undo step', () => {
    const { pageA, pageB } = hydrateTwoPages(rich())
    const second = { ...createArtboard('Plan B', 0, 0), id: 'ab2', pageId: pageA, rooms: [], furniture: [] }
    s().update((d) => { d.artboards.push(second) })
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab2' }, activePageId: pageA })
    const before = past()
    expect(cutArtboards()).toBe(1)
    expect(s().doc.artboards.map((a) => a.id)).toEqual(['ab1'])
    expect(past()).toBe(before + 1)
    expect(getClipboard()?.artboards.map((a) => a.id)).toEqual(['ab2'])
    expect(ui().selection).toEqual({ kind: 'none' })
    expect(ui().activeArtboardId).toBe('ab1')
    // The cut copy still carries a page id (its source page): the paste sets the target page.
    expect(getClipboard()?.artboards[0].pageId).toBe(pageA)
    s().undo()
    expect(s().doc.artboards.map((a) => a.id)).toEqual(['ab1', 'ab2'])
    expect(pageArtboards(pageB)).toEqual([])
  })

  it('refuses to cut the only artboard of the document', () => {
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    const before = past()
    expect(cutArtboards()).toBe(0)
    expect(s().doc.artboards.map((a) => a.id)).toEqual(['ab1'])
    expect(getClipboard()).toBeNull()
    expect(past()).toBe(before)
  })
})

describe('paste', () => {
  it('gives the copy new ids for the artboard, rooms, openings, furniture and views', () => {
    const { pageB } = hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    copyArtboards()
    ui().set({ activePageId: pageB })
    const past0 = past()
    const ids = pasteArtboards()
    expect(ids).toHaveLength(1)
    expect(ids[0]).not.toBe('ab1')
    expect(past()).toBe(past0 + 1)

    const copy = artboard(ids[0])!
    expect(copy.pageId).toBe(pageB)
    expect(copy.name).toBe('Plan A')
    expect(copy.rooms.map((r) => r.id)).not.toEqual(['r1'])
    expect(copy.openings.map((o) => o.id)).not.toEqual(['o1'])
    expect(copy.furniture.map((f) => f.id)).not.toEqual(['f1', 'f2'])
    // Room link of the opening and group link of the furniture point at the copies.
    expect(copy.openings[0].roomId).toBe(copy.rooms[0].id)
    expect(copy.furniture[0].groupId).toBe(copy.furniture[1].groupId)
    expect(copy.furniture[0].groupId).toBeTruthy()
    expect(copy.furniture[0].groupId).not.toBe('g1')
    expect(copy.views?.[0].id).toBe('v1')
    expect(copy.views?.[0]).not.toBe(artboard('ab1')?.views?.[0])
    // The source artboard keeps its own ids.
    expect(artboard('ab1')?.rooms[0].id).toBe('r1')
    // The pasted artboard is the selection and the active artboard.
    expect(ui().selection).toEqual({ kind: 'artboard', artboardId: ids[0] })
    expect(ui().activeArtboardId).toBe(ids[0])
  })

  it('keeps the source position when the page has no artboard there', () => {
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    copyArtboards()
    ui().set({ activePageId: s().doc.pages![1].id })
    const ids = pasteArtboards()
    expect(artboard(ids[0])).toMatchObject({ xCm: 100, yCm: 200 })
    expect(artboardBounds(artboard(ids[0])!)).toEqual(artboardBounds(rich()))
  })

  it('goes right of the page artboards with the gap when the place is taken', () => {
    const { pageA } = hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' }, activePageId: pageA })
    copyArtboards()
    const ids = pasteArtboards()
    const target = artboard(ids[0])!
    const source = artboard('ab1')!
    expect(target.yCm).toBe(source.yCm)
    expect(artboardBounds(target).minX).toBeCloseTo(artboardBounds(source).maxX + ARTBOARD_GAP_CM, 9)
    expect(pageArtboards(pageA)).toHaveLength(2)
  })

  it('does nothing when the clipboard is empty', () => {
    hydrateTwoPages(rich())
    const before = past()
    expect(pasteArtboards()).toEqual([])
    expect(past()).toBe(before)
    expect(s().doc.artboards).toHaveLength(1)
  })
})

describe('localStorage copy', () => {
  it('writes the copy under the documented key and reads it back', () => {
    globals.localStorage = fakeStorage
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    copyArtboards()
    const raw = store.get(CLIPBOARD_STORAGE_KEY)
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw as string)).toMatchObject({ kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, artboards: [{ id: 'ab1' }] })
    expect(readStoredClipboard()).toMatchObject({ artboards: [{ id: 'ab1' }] })
  })

  it('ignores a broken or foreign stored copy', () => {
    globals.localStorage = fakeStorage
    store.set(CLIPBOARD_STORAGE_KEY, 'not json')
    expect(readStoredClipboard()).toBeNull()
    store.set(CLIPBOARD_STORAGE_KEY, JSON.stringify({ kind: 'sfp/artboard', artboards: [{ id: 'ab1' }] }))
    expect(readStoredClipboard()).toBeNull()
    store.set(CLIPBOARD_STORAGE_KEY, JSON.stringify({ kind: 'sfp/furniture', version: 1, artboards: [rich()] }))
    expect(readStoredClipboard()).toBeNull()
    store.set(CLIPBOARD_STORAGE_KEY, JSON.stringify({ kind: CLIPBOARD_KIND, version: 99, artboards: [rich()] }))
    expect(readStoredClipboard()).toBeNull()
    store.set(CLIPBOARD_STORAGE_KEY, JSON.stringify({ kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, artboards: [{ id: 'ab1' }] }))
    expect(readStoredClipboard()).toBeNull()
  })

  it('works without any storage (private mode, tests)', () => {
    globals.localStorage = undefined
    hydrateTwoPages(rich())
    ui().set({ selection: { kind: 'artboard', artboardId: 'ab1' } })
    expect(copyArtboards()).toBe(1)
    expect(readStoredClipboard()).toBeNull()
    expect(pasteArtboards()).toHaveLength(1)
  })
})
