// Multi-artboard export: the order of the files and their names, page by page.
import { expect, it } from 'vitest'
import { createDefaultProject } from '../../model/schema'
import type { ProjectDoc } from '../../model/types'
import { serializeProject } from '../../sync/jsonFile'
import { planExports, scopePageIds } from './exportOrder'

/** Two pages: 'Ground' (2 artboards) and 'Upstairs' (1 artboard, same name as one on page 1). */
function twoPages(): ProjectDoc {
  const doc = createDefaultProject()
  const [only] = doc.artboards
  doc.pages = [{ id: 'p1', name: 'Ground' }, { id: 'p2', name: 'Upstairs' }]
  doc.artboards = [
    { ...only, id: 'a1', name: 'Plan A', pageId: 'p1' },
    { ...only, id: 'a2', name: 'Plan B', pageId: 'p1' },
    { ...only, id: 'b1', name: 'Plan A', pageId: 'p2' },
  ]
  return doc
}

it('exports the current page by default, in document order', () => {
  const doc = twoPages()
  expect(scopePageIds(doc, 'page', 'p1')).toEqual(['p1'])
  expect(planExports(doc, 'page', 'svg', 'p1').map((e) => e.artboard.id)).toEqual(['a1', 'a2'])
  // One page only: the file name keeps the artboard name, with no page prefix.
  expect(planExports(doc, 'page', 'svg', 'p1').map((e) => e.filename)).toEqual(['plan-a.svg', 'plan-b.svg'])
})

it('gives the first page to a null or unknown active page', () => {
  const doc = twoPages()
  expect(scopePageIds(doc, 'page', null)).toEqual(['p1'])
  expect(scopePageIds(doc, 'page', 'gone')).toEqual(['p1'])
  expect(planExports(doc, 'page', 'png').map((e) => e.artboard.id)).toEqual(['a1', 'a2'])
})

it('orders every page export by page, then by artboard', () => {
  const doc = twoPages()
  expect(scopePageIds(doc, 'all-pages', 'p2')).toEqual(['p1', 'p2'])
  const plan = planExports(doc, 'all-pages', 'png', 'p2')
  expect(plan.map((e) => e.artboard.id)).toEqual(['a1', 'a2', 'b1'])
  expect(plan.map((e) => e.pageName)).toEqual(['Ground', 'Ground', 'Upstairs'])
})

it('puts the page name in the file name when every page is exported', () => {
  const doc = twoPages()
  expect(planExports(doc, 'all-pages', 'svg').map((e) => e.filename)).toEqual([
    'ground-plan-a.svg',
    'ground-plan-b.svg',
    'upstairs-plan-a.svg',
  ])
})

it('numbers a file name used twice on one page', () => {
  const doc = twoPages()
  doc.artboards = [
    { ...doc.artboards[0], id: 'a1', name: 'Plan', pageId: 'p1' },
    { ...doc.artboards[1], id: 'a2', name: 'Plan', pageId: 'p1' },
  ]
  expect(planExports(doc, 'page', 'svg', 'p1').map((e) => e.filename)).toEqual(['plan.svg', 'plan-2.svg'])
})

it('names a page with no name instead of leaving a hole in the file name', () => {
  const doc = twoPages()
  doc.pages = [{ id: 'p1', name: '   ' }, { id: 'p2', name: 'Upstairs' }]
  expect(planExports(doc, 'all-pages', 'svg').map((e) => e.filename)[0]).toBe('page-plan-a.svg')
})

it('gives no file for a page with no artboard', () => {
  const doc = twoPages()
  doc.pages = [...doc.pages!, { id: 'p3', name: 'Empty' }]
  expect(planExports(doc, 'all-pages', 'svg').map((e) => e.pageId)).toEqual(['p1', 'p1', 'p2'])
  expect(planExports(doc, 'page', 'svg', 'p3')).toEqual([])
})

it('keeps every page in the JSON project export', () => {
  const doc = twoPages()
  const json = JSON.parse(serializeProject(doc)) as ProjectDoc
  expect(json.pages).toEqual([{ id: 'p1', name: 'Ground' }, { id: 'p2', name: 'Upstairs' }])
  expect(json.artboards.map((a) => a.pageId)).toEqual(['p1', 'p1', 'p2'])
})
