import { expect, it } from 'vitest'
import { createDefaultProject } from '../../model/schema'
import { artboardsOfPage, duplicateSuffixes, isEmptyPlan, listLocalPlans, pageChoices, planCounts, showPagePicker } from './plans'

it('a new default plan is empty', () => {
  expect(isEmptyPlan(createDefaultProject())).toBe(true)
})

it('a plan with a room is not empty', () => {
  const doc = createDefaultProject()
  doc.artboards[0].rooms.push({ id: 'r', name: 'R', vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] } as never)
  expect(isEmptyPlan(doc)).toBe(false)
})

it('the local list is empty without IndexedDB', async () => {
  expect(await listLocalPlans()).toEqual([])
})

it('adds no suffix to unique names', () => {
  expect(duplicateSuffixes([{ title: 'A', time: '2026-01-01T00:00:00Z' }, { title: 'B', time: '2026-01-02T00:00:00Z' }])).toEqual(['', ''])
})

it('numbers equal names from the oldest, keeping the list order', () => {
  const list = [
    { title: 'Untitled project', time: '2026-03-01T00:00:00Z' },
    { title: 'Joinville', time: '2026-02-01T00:00:00Z' },
    { title: 'untitled project ', time: '2026-01-01T00:00:00Z' },
    { title: 'Untitled project', time: '2026-02-01T00:00:00Z' },
  ]
  expect(duplicateSuffixes(list)).toEqual([' · 3', '', ' · 1', ' · 2'])
})

it('counts floors and rooms', () => {
  expect(planCounts(1, 1)).toBe('1 floor · 1 room')
  expect(planCounts(2, 0)).toBe('2 floors · 0 rooms')
})

/** Two pages: 'Ground' (two artboards) and 'Upstairs' (one). */
function twoPages() {
  const doc = createDefaultProject()
  const [only] = doc.artboards
  doc.pages = [{ id: 'p1', name: 'Ground' }, { id: 'p2', name: 'Upstairs' }]
  doc.artboards = [
    { ...only, id: 'a1', name: 'Ground floor', pageId: 'p1' },
    { ...only, id: 'a2', name: 'Garage', pageId: 'p1' },
    { ...only, id: 'b1', name: 'Loft', pageId: 'p2' },
  ]
  return doc
}

it('lists the pages in document order, with a name for each', () => {
  const doc = twoPages()
  expect(pageChoices(doc)).toEqual([{ id: 'p1', name: 'Ground' }, { id: 'p2', name: 'Upstairs' }])
  doc.pages![1].name = '  '
  expect(pageChoices(doc)[1]).toEqual({ id: 'p2', name: 'Page' })
})

it('shows the page picker only with more than one page', () => {
  const doc = createDefaultProject()
  expect(showPagePicker(doc)).toBe(false)
  doc.pages = [...doc.pages!, { id: 'p2', name: 'Upstairs' }]
  expect(showPagePicker(doc)).toBe(true)
})

it('lists only the artboards of the chosen page', () => {
  const doc = twoPages()
  expect(artboardsOfPage(doc, 'p1').map((a) => a.id)).toEqual(['a1', 'a2'])
  expect(artboardsOfPage(doc, 'p2').map((a) => a.id)).toEqual(['b1'])
})

it('gives the first page to a null or unknown page id', () => {
  const doc = twoPages()
  expect(artboardsOfPage(doc, null).map((a) => a.id)).toEqual(['a1', 'a2'])
  expect(artboardsOfPage(doc, 'gone').map((a) => a.id)).toEqual(['a1', 'a2'])
})
