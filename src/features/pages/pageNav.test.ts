// Unit tests of the page-list helpers the panel and the page keys use (no DOM needed).
import { describe, expect, it } from 'vitest'
import type { Page } from '../../model/types'
import { nextPageId, pageIdAt, pageIndex, previousPageId } from './pageNav'

const pages: Page[] = [
  { id: 'p1', name: 'Page 1' },
  { id: 'p2', name: 'Page 2' },
  { id: 'p3', name: 'Page 3' },
]

describe('pageIndex', () => {
  it('finds the position of a page', () => {
    expect(pageIndex(pages, 'p1')).toBe(0)
    expect(pageIndex(pages, 'p3')).toBe(2)
  })

  it('returns -1 for an unknown page or no page at all', () => {
    expect(pageIndex(pages, 'nope')).toBe(-1)
    expect(pageIndex(pages, null)).toBe(-1)
    expect(pageIndex([], 'p1')).toBe(-1)
  })
})

describe('nextPageId', () => {
  it('goes one page forward', () => {
    expect(nextPageId(pages, 'p1')).toBe('p2')
    expect(nextPageId(pages, 'p2')).toBe('p3')
  })

  it('does not wrap at the end of the list', () => {
    expect(nextPageId(pages, 'p3')).toBeNull()
  })

  it('starts at the first page when the active one is unknown', () => {
    expect(nextPageId(pages, null)).toBe('p1')
    expect(nextPageId(pages, 'gone')).toBe('p1')
    expect(nextPageId([], null)).toBeNull()
  })
})

describe('previousPageId', () => {
  it('goes one page back', () => {
    expect(previousPageId(pages, 'p3')).toBe('p2')
    expect(previousPageId(pages, 'p2')).toBe('p1')
  })

  it('does not wrap at the start of the list', () => {
    expect(previousPageId(pages, 'p1')).toBeNull()
    expect(previousPageId(pages, null)).toBeNull()
    expect(previousPageId(pages, 'gone')).toBeNull()
  })

  it('has no page in an empty list', () => {
    expect(previousPageId([], 'p1')).toBeNull()
  })
})

describe('pageIdAt', () => {
  it('clamps the index into the list', () => {
    expect(pageIdAt(pages, 0)).toBe('p1')
    expect(pageIdAt(pages, 2)).toBe('p3')
    expect(pageIdAt(pages, 9)).toBe('p3')
    expect(pageIdAt(pages, -3)).toBe('p1')
    expect(pageIdAt(pages, 1.7)).toBe('p2')
  })

  it('returns null for an empty list or a junk index', () => {
    expect(pageIdAt([], 0)).toBeNull()
    expect(pageIdAt(pages, Number.NaN)).toBe('p1')
  })
})
