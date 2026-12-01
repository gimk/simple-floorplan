// The 3D view draws the artboards of the active page only (Views mode of the desktop app and the
// phone viewer). Pure helpers, so they run in Node.
import { expect, it } from 'vitest'
import { artboardsOnPage } from '../../model/pages'
import { createDefaultProject } from '../../model/schema'
import type { ProjectDoc } from '../../model/types'
import { pickArtboard } from './activeArtboard'

/** A document with two pages: 'Ground' (two artboards) and 'Upstairs' (one artboard). */
function twoPages(): ProjectDoc {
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

it('shows the active artboard when it is on the page', () => {
  const doc = twoPages()
  expect(pickArtboard(artboardsOnPage(doc, 'p1'), 'a2')?.id).toBe('a2')
})

it('falls back to the first artboard of the page', () => {
  const doc = twoPages()
  expect(pickArtboard(artboardsOnPage(doc, 'p2'), null)?.id).toBe('b1')
  expect(pickArtboard(artboardsOnPage(doc, 'p2'), undefined)?.id).toBe('b1')
})

it('never shows an artboard of another page', () => {
  const doc = twoPages()
  // 'a1' is active but it lives on page 1: page 2 shows its own first artboard.
  expect(pickArtboard(artboardsOnPage(doc, 'p2'), 'a1')?.id).toBe('b1')
})

it('gives nothing for a page with no artboard', () => {
  const doc = twoPages()
  doc.pages = [...doc.pages!, { id: 'p3', name: 'Empty' }]
  expect(pickArtboard(artboardsOnPage(doc, 'p3'), 'a1')).toBeUndefined()
})
