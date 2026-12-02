// The page actions against the REAL document store (no DOM needed): one undo step each, the new
// page gets one empty artboard, and the panel shows the right page after a delete or a duplicate.
import { beforeEach, describe, expect, it } from 'vitest'
import { useDoc } from '../../model/store'
import { createDefaultProject } from '../../model/schema'
import { useUi } from '../../shell/uiStore'
import {
  addPageWithArtboard,
  deletePageAndShow,
  duplicatePageAndShow,
  movePageBy,
  movePageTo,
  renamePageTo,
  reorderTargetIndex,
} from './pageActions'

const doc = () => useDoc.getState().doc
const pages = () => doc().pages ?? []
const pageNames = () => pages().map((p) => p.name)
const artboardsOn = (pageId: string) => doc().artboards.filter((a) => a.pageId === pageId)

beforeEach(() => {
  useDoc.getState().hydrate(createDefaultProject())
  useUi.getState().set({ activePageId: null, pageViews: {}, view: { x: -100, y: -100, zoom: 1 }, selection: { kind: 'none' }, tool: 'select' })
})

describe('addPageWithArtboard', () => {
  it('adds one page with one empty artboard on it, and shows it', () => {
    const pageId = addPageWithArtboard()
    expect(pages()).toHaveLength(2)
    expect(pages()[1].id).toBe(pageId)
    const artboards = artboardsOn(pageId)
    expect(artboards).toHaveLength(1)
    expect(artboards[0].rooms).toHaveLength(0)
    expect(artboards[0].name).toBe('Plan A')
    expect(useUi.getState().activePageId).toBe(pageId)
  })

  it('is a single undo step', () => {
    const before = doc()
    addPageWithArtboard()
    expect(doc()).not.toBe(before)
    useDoc.getState().undo()
    expect(doc().pages).toHaveLength(before.pages!.length)
    expect(doc().artboards).toHaveLength(before.artboards.length)
    expect(doc().artboards).toEqual(before.artboards)
  })

  it('names the next page "Page 2"', () => {
    addPageWithArtboard()
    expect(pageNames()).toEqual(['Page 1', 'Page 2'])
  })
})

describe('renamePageTo', () => {
  it('renames a page, trimmed', () => {
    const id = pages()[0].id
    expect(renamePageTo(id, '  Ground floor  ')).toBe(true)
    expect(pages()[0].name).toBe('Ground floor')
  })

  it('refuses an empty name and changes nothing', () => {
    const id = pages()[0].id
    expect(renamePageTo(id, '   ')).toBe(false)
    expect(pages()[0].name).toBe('Page 1')
  })
})

describe('duplicatePageAndShow', () => {
  it('puts the copy right after its source and shows it', () => {
    addPageWithArtboard()
    const source = pages()[0].id
    const copyId = duplicatePageAndShow(source)
    expect(copyId).toBeTruthy()
    expect(pageNames()).toEqual(['Page 1', 'Page 1 (copy)', 'Page 2'])
    expect(useUi.getState().activePageId).toBe(copyId)
    // the copy holds its own artboard, with a new id
    expect(artboardsOn(copyId!).length).toBe(artboardsOn(source).length)
    expect(artboardsOn(copyId!)[0].id).not.toBe(artboardsOn(source)[0].id)
  })

  it('returns null for a page that does not exist', () => {
    expect(duplicatePageAndShow('nope')).toBeNull()
    expect(pages()).toHaveLength(1)
  })
})

describe('movePageBy', () => {
  it('moves a page up and down', () => {
    addPageWithArtboard()
    const second = pages()[1].id
    movePageBy(second, -1)
    expect(pages()[0].id).toBe(second)
    movePageBy(second, 1)
    expect(pages()[1].id).toBe(second)
  })

  it('keeps the order at the ends of the list', () => {
    addPageWithArtboard()
    const names = pageNames()
    movePageBy(pages()[0].id, -1)
    expect(pageNames()).toEqual(names)
    movePageBy(pages()[1].id, 1)
    expect(pageNames()).toEqual(names)
  })
})

describe('deletePageAndShow', () => {
  it('deletes the page with its artboard and shows the page that takes its place', () => {
    addPageWithArtboard()
    const second = pages()[1].id
    useUi.getState().set({ activePageId: second })
    expect(deletePageAndShow(second)).toBe(true)
    expect(pages()).toHaveLength(1)
    expect(doc().artboards.some((a) => a.pageId === second)).toBe(false)
    expect(useUi.getState().activePageId).toBe(pages()[0].id)
  })

  it('refuses to leave the document with no page', () => {
    const only = pages()[0].id
    expect(deletePageAndShow(only)).toBe(false)
    expect(pages()).toHaveLength(1)
  })

  it('refuses a delete that would leave no artboard', () => {
    // Two pages, but the second holds the only... no: every page of a fresh project holds one
    // artboard, so the case is built by moving the single artboard of page 2 away.
    const second = addPageWithArtboard()
    const artboardId = artboardsOn(second)[0].id
    useDoc.getState().update((d) => {
      d.artboards = d.artboards.filter((a) => a.id !== artboardId)
    })
    expect(deletePageAndShow(pages()[0].id)).toBe(false)
    expect(pages()).toHaveLength(2)
  })
})

describe('reorderTargetIndex', () => {
  it('drops before the hovered row on its top half, after it on its bottom half', () => {
    // The row leaves its own slot first, so a target below it loses one index.
    expect(reorderTargetIndex(0, 2, 'before')).toBe(1)
    expect(reorderTargetIndex(0, 2, 'after')).toBe(2)
  })

  it('keeps the hovered index when the row comes from below it', () => {
    expect(reorderTargetIndex(2, 0, 'before')).toBe(0)
    expect(reorderTargetIndex(2, 0, 'after')).toBe(1)
    expect(reorderTargetIndex(3, 1, 'before')).toBe(1)
  })

  it('gives the index the row already has when it is dropped on itself', () => {
    // A move to the index it already has is a move of nothing (no undo step).
    expect(reorderTargetIndex(1, 1, 'before')).toBe(1)
    expect(reorderTargetIndex(1, 1, 'after')).toBe(1)
  })

  it('gives one slot for the two halves of a neighbour gap', () => {
    // "after row 0" and "before row 1" are the same place in the list.
    expect(reorderTargetIndex(2, 0, 'after')).toBe(reorderTargetIndex(2, 1, 'before'))
    expect(reorderTargetIndex(0, 1, 'after')).toBe(reorderTargetIndex(0, 2, 'before'))
  })
})

describe('movePageTo', () => {
  it('moves a page to an index in one undo step', () => {
    addPageWithArtboard()
    addPageWithArtboard()
    expect(pageNames()).toEqual(['Page 1', 'Page 2', 'Page 3'])
    const before = doc()
    movePageTo(pages()[2].id, 0)
    expect(pageNames()).toEqual(['Page 3', 'Page 1', 'Page 2'])
    expect(doc()).not.toBe(before)
    useDoc.getState().undo()
    expect(pageNames()).toEqual(['Page 1', 'Page 2', 'Page 3'])
  })

  it('moves a page down the list', () => {
    addPageWithArtboard()
    addPageWithArtboard()
    const first = pages()[0].id
    movePageTo(first, 2)
    expect(pages()[2].id).toBe(first)
    expect(pageNames()).toEqual(['Page 2', 'Page 3', 'Page 1'])
  })

  it('does nothing, and adds no undo step, for a page already in that place', () => {
    addPageWithArtboard()
    const before = doc()
    movePageTo(pages()[1].id, 1)
    expect(doc()).toBe(before)
    useDoc.getState().undo()
    // the undo step of the add is the one that comes back, not a move of nothing
    expect(pageNames()).toEqual(['Page 1'])
  })

  it('does nothing for a page that does not exist', () => {
    const before = doc()
    movePageTo('nope', 0)
    expect(doc()).toBe(before)
  })
})
