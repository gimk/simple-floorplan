import { describe, expect, it } from 'vitest'
import { createDefaultProject } from './schema'
import {
  addPage,
  artboardsOnPage,
  cloneArtboardWithNewIds,
  deletePage,
  duplicatePage,
  firstPageId,
  moveArtboardToPage,
  movePage,
  normalizePages,
  pageIdOf,
  refImagesOnPage,
  renamePage,
} from './pages'
import type { Artboard, ProjectDoc, RefImage } from './types'

const refImage = (id: string, extra: Partial<RefImage> = {}): RefImage => ({
  id,
  name: `${id}.png`,
  src: 'data:image/png;base64,AA==',
  naturalWidth: 100,
  naturalHeight: 50,
  xCm: 0,
  yCm: 0,
  cmPerPx: 1,
  rotationDeg: 0,
  opacity: 1,
  visible: true,
  locked: false,
  ...extra,
})

const square = (id: string, xCm = 0) => ({
  id,
  name: `Room ${id}`,
  vertices: [{ x: xCm, y: 0 }, { x: xCm + 100, y: 0 }, { x: xCm + 100, y: 100 }, { x: xCm, y: 100 }],
})

/** An artboard with two rooms, one door and one window, and two furniture items in one group. */
const artboardWithContent = (id: string): Artboard => ({
  id,
  name: `Plan ${id}`,
  xCm: 0,
  yCm: 0,
  ceilingHeightCm: 250,
  precisionCm: 1,
  rooms: [square('r1'), square('r2', 100)],
  openings: [
    { id: 'o1', kind: 'door', roomId: 'r1', xCm: 50, yCm: 0, angleDeg: 0, widthCm: 90 },
    { id: 'o2', kind: 'window', roomId: 'r2', xCm: 150, yCm: 0, angleDeg: 0, widthCm: 120 },
  ],
  furniture: [
    { id: 'f1', name: 'Table', shape: 'rect', xCm: 50, yCm: 50, widthCm: 80, depthCm: 60, rotationDeg: 0, color: '#111111', groupId: 'g1' },
    { id: 'f2', name: 'Chair', shape: 'rect', xCm: 120, yCm: 50, widthCm: 45, depthCm: 45, rotationDeg: 0, color: '#222222', groupId: 'g1' },
  ],
})

/** Two pages: p1 holds the default artboard and one image, p2 holds a second artboard. */
const twoPages = (): ProjectDoc => {
  const doc = createDefaultProject()
  doc.pages = [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }]
  doc.artboards[0].pageId = 'p1'
  doc.artboards.push({ ...artboardWithContent('ab2'), pageId: 'p2', xCm: 1000 })
  doc.refImages.push(refImage('img1', { pageId: 'p1' }))
  return doc
}

describe('normalizePages', () => {
  it('gives a document without pages one page that holds every artboard and image', () => {
    const doc = createDefaultProject()
    delete doc.pages
    delete doc.artboards[0].pageId
    doc.refImages.push(refImage('img1'))
    normalizePages(doc)
    expect(doc.pages).toHaveLength(1)
    expect(doc.pages![0].name).toBe('Page 1')
    expect(doc.pages![0].id).toBeTruthy()
    expect(doc.artboards[0].pageId).toBe(doc.pages![0].id)
    expect(doc.refImages[0].pageId).toBe(doc.pages![0].id)
  })

  it('replaces an empty page list and puts every item on the first page', () => {
    const doc = twoPages()
    doc.pages = []
    normalizePages(doc)
    expect(doc.pages).toHaveLength(1)
    expect(doc.pages![0].name).toBe('Page 1')
    expect(doc.artboards.map((a) => a.pageId)).toEqual([doc.pages![0].id, doc.pages![0].id])
    expect(doc.refImages[0].pageId).toBe(doc.pages![0].id)
  })

  it('moves an item whose pageId is unknown to the first page, and keeps a known one', () => {
    const doc = twoPages()
    doc.artboards[1].pageId = 'gone'
    normalizePages(doc)
    expect(doc.artboards[1].pageId).toBe('p1')
    expect(doc.artboards[0].pageId).toBe('p1')
    expect(doc.pages!.map((p) => p.id)).toEqual(['p1', 'p2'])
  })

  it('removes duplicate page ids and keeps the first', () => {
    const doc = twoPages()
    doc.pages = [{ id: 'p1', name: 'First' }, { id: 'p2', name: 'Second' }, { id: 'p1', name: 'Again' }]
    normalizePages(doc)
    expect(doc.pages).toEqual([{ id: 'p1', name: 'First' }, { id: 'p2', name: 'Second' }])
    expect(doc.artboards[1].pageId).toBe('p2')
  })

  it('leaves a normalized document alone', () => {
    const doc = twoPages()
    normalizePages(doc)
    normalizePages(doc)
    expect(doc.pages!.map((p) => p.name)).toEqual(['Page 1', 'Page 2'])
    expect(doc.artboards.map((a) => a.pageId)).toEqual(['p1', 'p2'])
  })
})

describe('firstPageId and pageIdOf', () => {
  it('returns the first page of the list', () => {
    const doc = twoPages()
    expect(firstPageId(doc)).toBe('p1')
    expect(firstPageId(createDefaultProject())).toBeTypeOf('string')
  })

  it('creates the page of a document that has none', () => {
    const doc = createDefaultProject()
    delete doc.pages
    const id = firstPageId(doc)
    expect(doc.pages).toEqual([{ id, name: 'Page 1' }])
  })

  it("gives the item's own page, or the first page when it is missing or unknown", () => {
    const doc = twoPages()
    expect(pageIdOf(doc, doc.artboards[1])).toBe('p2')
    expect(pageIdOf(doc, {})).toBe('p1')
    expect(pageIdOf(doc, { pageId: 'gone' })).toBe('p1')
  })
})

describe('artboardsOnPage and refImagesOnPage', () => {
  it('keeps the document order and the items of one page only', () => {
    const doc = twoPages()
    const extra = { ...artboardWithContent('ab3'), pageId: 'p1', xCm: 2000 }
    doc.artboards.splice(1, 0, extra)
    expect(artboardsOnPage(doc, 'p1').map((a) => a.id)).toEqual([doc.artboards[0].id, 'ab3'])
    expect(artboardsOnPage(doc, 'p2').map((a) => a.id)).toEqual(['ab2'])
    expect(refImagesOnPage(doc, 'p1').map((i) => i.id)).toEqual(['img1'])
    expect(refImagesOnPage(doc, 'p2')).toEqual([])
  })

  it('counts an item without pageId on the first page', () => {
    const doc = twoPages()
    delete doc.artboards[0].pageId
    expect(artboardsOnPage(doc, 'p1').map((a) => a.id)).toEqual([doc.artboards[0].id])
  })
})

describe('addPage', () => {
  it('appends an empty page and returns its id', () => {
    const doc = twoPages()
    const before = doc.artboards.length
    const id = addPage(doc)
    expect(doc.pages!.at(-1)!.id).toBe(id)
    expect(doc.pages!.at(-1)!.name).toBe('Page 3')
    expect(doc.artboards).toHaveLength(before)
    expect(artboardsOnPage(doc, id)).toEqual([])
  })

  it('uses a given name, and skips a default name that is taken', () => {
    const doc = twoPages()
    expect(doc.pages!.at(-1)!.name).toBe('Page 2')
    const named = addPage(doc, 'Basement')
    expect(doc.pages!.find((p) => p.id === named)!.name).toBe('Basement')
    // 1 + 3 pages = 4 is free; make it taken to check the count goes up.
    doc.pages!.push({ id: 'p4', name: 'Page 4' })
    const id = addPage(doc)
    expect(doc.pages!.find((p) => p.id === id)!.name).toBe('Page 5')
  })

  it('gives a page to a document that had none before it appends', () => {
    const doc = createDefaultProject()
    delete doc.pages
    const id = addPage(doc)
    expect(doc.pages!.map((p) => p.name)).toEqual(['Page 1', 'Page 2'])
    expect(doc.pages![1].id).toBe(id)
  })
})

describe('renamePage', () => {
  it('trims the name', () => {
    const doc = twoPages()
    expect(renamePage(doc, 'p2', '  Loft  ')).toBe(true)
    expect(doc.pages![1].name).toBe('Loft')
  })

  it('refuses an empty name, a blank name and an unknown page', () => {
    const doc = twoPages()
    expect(renamePage(doc, 'p1', '')).toBe(false)
    expect(renamePage(doc, 'p1', '   ')).toBe(false)
    expect(renamePage(doc, 'gone', 'Loft')).toBe(false)
    expect(doc.pages![0].name).toBe('Page 1')
  })
})

describe('deletePage', () => {
  it('deletes the page with its artboards and reference images', () => {
    const doc = twoPages()
    expect(deletePage(doc, 'p2')).toBe(true)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p1'])
    expect(doc.artboards).toHaveLength(1)
    expect(doc.artboards.some((a) => a.pageId === 'p2')).toBe(false)
    expect(deletePage(doc, 'p1')).toBe(false)
    expect(doc.refImages.map((i) => i.id)).toEqual(['img1'])
  })

  it('refuses the last page', () => {
    const doc = createDefaultProject()
    const only = doc.pages![0].id
    expect(deletePage(doc, only)).toBe(false)
    expect(doc.pages).toHaveLength(1)
    expect(doc.artboards).toHaveLength(1)
  })

  it('refuses a delete that would leave no artboard, and changes nothing', () => {
    const doc = createDefaultProject()
    doc.pages = [{ id: 'p1', name: 'Empty' }, { id: 'p2', name: 'Full' }]
    doc.artboards[0].pageId = 'p2'
    doc.refImages.push(refImage('img1', { pageId: 'p2' }))
    const snapshot = JSON.parse(JSON.stringify(doc))
    expect(deletePage(doc, 'p2')).toBe(false)
    expect(doc).toEqual(snapshot)
  })

  it('refuses an unknown page', () => {
    const doc = twoPages()
    expect(deletePage(doc, 'gone')).toBe(false)
    expect(doc.pages).toHaveLength(2)
    expect(doc.artboards).toHaveLength(2)
  })
})

describe('movePage', () => {
  it('reorders the page list', () => {
    const doc = twoPages()
    expect(movePage(doc, 'p2', 0)).toBe(true)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p2', 'p1'])
    expect(movePage(doc, 'p2', 1)).toBe(true)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p1', 'p2'])
  })

  it('clamps the index to the valid range', () => {
    const doc = twoPages()
    movePage(doc, 'p1', -5)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p1', 'p2'])
    movePage(doc, 'p1', 99)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p2', 'p1'])
  })

  it('refuses an unknown page', () => {
    const doc = twoPages()
    expect(movePage(doc, 'gone', 0)).toBe(false)
    expect(doc.pages!.map((p) => p.id)).toEqual(['p1', 'p2'])
  })
})

describe('moveArtboardToPage', () => {
  it('puts the artboard on another page', () => {
    const doc = twoPages()
    const id = doc.artboards[0].id
    expect(moveArtboardToPage(doc, id, 'p2')).toBe(true)
    expect(doc.artboards.find((a) => a.id === id)!.pageId).toBe('p2')
    expect(artboardsOnPage(doc, 'p2').map((a) => a.id)).toEqual([id, 'ab2'])
  })

  it('refuses an unknown artboard or an unknown page', () => {
    const doc = twoPages()
    expect(moveArtboardToPage(doc, 'gone', 'p2')).toBe(false)
    expect(moveArtboardToPage(doc, doc.artboards[0].id, 'gone')).toBe(false)
    expect(doc.artboards[0].pageId).toBe('p1')
  })
})

describe('cloneArtboardWithNewIds', () => {
  it('keeps the name, the position and the content, with new ids', () => {
    const src = artboardWithContent('ab1')
    const copy = cloneArtboardWithNewIds(src)
    expect(copy.name).toBe('Plan ab1')
    expect(copy.xCm).toBe(src.xCm)
    expect(copy.yCm).toBe(src.yCm)
    expect(copy.id).not.toBe(src.id)
    expect(copy.rooms.map((r) => r.id)).not.toEqual(['r1', 'r2'])
    expect(copy.openings.map((o) => o.id)).not.toEqual(['o1', 'o2'])
    expect(copy.furniture.map((f) => f.id)).not.toEqual(['f1', 'f2'])
    expect(copy.rooms.map((r) => r.name)).toEqual(['Room r1', 'Room r2'])
  })

  it('re-points the openings at their room and keeps furniture in its group', () => {
    const src = artboardWithContent('ab1')
    const copy = cloneArtboardWithNewIds(src)
    const [r1, r2] = copy.rooms
    expect(copy.openings[0].roomId).toBe(r1.id)
    expect(copy.openings[1].roomId).toBe(r2.id)
    expect(copy.furniture[0].groupId).toBe(copy.furniture[1].groupId)
    expect(copy.furniture[0].groupId).not.toBe('g1')
  })

  it('does not change the source and shares no object with it', () => {
    const src = artboardWithContent('ab1')
    const copy = cloneArtboardWithNewIds(src)
    expect(src.id).toBe('ab1')
    expect(src.rooms[0].id).toBe('r1')
    copy.rooms[0].vertices[0].x = 500
    copy.openings[0].widthCm = 60
    copy.furniture[0].xCm = 999
    expect(src.rooms[0].vertices[0].x).toBe(0)
    expect(src.openings[0].widthCm).toBe(90)
    expect(src.furniture[0].xCm).toBe(50)
  })
})

describe('duplicatePage', () => {
  it('puts the copy right after its source, with a copy of its content', () => {
    const doc = twoPages()
    const id = duplicatePage(doc, 'p1')
    expect(id).toBeTypeOf('string')
    expect(doc.pages!.map((p) => p.name)).toEqual(['Page 1', 'Page 1 (copy)', 'Page 2'])
    expect(doc.pages![1].id).toBe(id)
    const copied = artboardsOnPage(doc, id!)
    expect(copied).toHaveLength(1)
    expect(copied[0].id).not.toBe(doc.artboards[0].id)
    expect(refImagesOnPage(doc, id!)).toHaveLength(1)
    // The source keeps its own content.
    expect(artboardsOnPage(doc, 'p1')).toHaveLength(1)
    expect(refImagesOnPage(doc, 'p1')).toHaveLength(1)
  })

  it('gives new ids and remaps the roomId and groupId links', () => {
    const doc = twoPages()
    const id = duplicatePage(doc, 'p2')!
    const copy = doc.artboards.find((a) => a.pageId === id)!
    const src = doc.artboards.find((a) => a.id === 'ab2')!
    expect(copy.id).not.toBe(src.id)
    expect(copy.rooms.map((r) => r.id)).not.toEqual(['r1', 'r2'])
    expect(copy.openings[0].roomId).toBe(copy.rooms[0].id)
    expect(copy.openings[1].roomId).toBe(copy.rooms[1].id)
    expect(copy.furniture[0].groupId).toBe(copy.furniture[1].groupId)
    expect(copy.furniture[0].groupId).not.toBe('g1')
    expect(copy.name).toBe(src.name)
  })

  it('copies the reference images with new ids and keeps the source untouched', () => {
    const doc = twoPages()
    const id = duplicatePage(doc, 'p1')!
    const source = doc.refImages.find((i) => i.pageId === 'p1')!
    const copy = doc.refImages.find((i) => i.pageId === id)!
    expect(copy.id).not.toBe(source.id)
    expect(copy.src).toBe(source.src)
    expect(source.pageId).toBe('p1')
  })

  it('returns null for an unknown page', () => {
    const doc = twoPages()
    expect(duplicatePage(doc, 'gone')).toBeNull()
    expect(doc.pages).toHaveLength(2)
  })

  it('copies an empty page as an empty page', () => {
    const doc = twoPages()
    const empty = addPage(doc)
    const id = duplicatePage(doc, empty)!
    expect(doc.pages!.find((p) => p.id === id)!.name).toBe('Page 3 (copy)')
    expect(artboardsOnPage(doc, id)).toEqual([])
  })
})
