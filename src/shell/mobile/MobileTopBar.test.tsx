// The phone viewer top bar with pages: a page picker when the plan has more than one page, and an
// artboard picker that lists only the artboards of the chosen page.
// SSR test (no DOM library installed), with the store modules replaced by fakes: react-dom/server
// asks zustand for the SERVER snapshot, so a document seeded inside a test would not be visible.
import { expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ProjectDoc } from '../../model/types'

const fake = vi.hoisted(() => {
  const artboard = (id: string, name: string, pageId: string) => ({
    id,
    name,
    xCm: 0,
    yCm: 0,
    ceilingHeightCm: 250,
    precisionCm: 1,
    wallThicknessCm: 10,
    rooms: [],
    openings: [],
    furniture: [],
    pageId,
  })
  const base = { schemaVersion: 3, id: 'prj', title: 'Test project', refImages: [], northDeg: 0 }
  const twoPages = {
    ...base,
    pages: [{ id: 'p1', name: 'Ground' }, { id: 'p2', name: 'Upstairs' }],
    artboards: [artboard('a1', 'Ground floor', 'p1'), artboard('a2', 'Garage', 'p1'), artboard('b1', 'Loft', 'p2')],
  } as unknown as ProjectDoc
  const onePage = {
    ...base,
    pages: [{ id: 'p1', name: 'Ground' }],
    artboards: [artboard('a1', 'Ground floor', 'p1'), artboard('a2', 'Garage', 'p1')],
  } as unknown as ProjectDoc
  const ui = { doc: twoPages, pageId: 'p2', artboardId: 'b1' }
  return { twoPages, onePage, ui }
})

vi.mock('../../model/store', () => ({
  useDoc: (select: (s: { doc: ProjectDoc }) => unknown) => select({ doc: fake.ui.doc }),
}))
vi.mock('../uiStore', () => ({
  useUi: (select: (s: { activeArtboardId: string | null }) => unknown) => select({ activeArtboardId: fake.ui.artboardId }),
}))
vi.mock('../../features/pages/activePage', () => ({
  useActivePageId: () => fake.ui.pageId,
}))

const { MobileTopBar } = await import('./MobileTopBar')

const noop = () => {}
const render = () => renderToStaticMarkup(<MobileTopBar onOpenPlans={noop} onPage={noop} onArtboard={noop} />)

it('shows no page picker when the plan has one page', () => {
  fake.ui.doc = fake.onePage
  fake.ui.pageId = 'p1'
  fake.ui.artboardId = 'a1'
  const html = render()
  expect(html).not.toContain('data-testid="mobile-page-select"')
  // The artboard picker stays: two artboards on the one page.
  expect(html).toContain('data-testid="mobile-artboard-select"')
  expect(html).toContain('<option value="a2">Garage</option>')
})

it('shows a page picker with every page, in document order', () => {
  fake.ui.doc = fake.twoPages
  fake.ui.pageId = 'p2'
  fake.ui.artboardId = 'b1'
  const html = render()
  expect(html).toContain('data-testid="mobile-page-select"')
  expect(html).toContain('aria-label="Page"')
  expect(html).toContain('<option value="p1">Ground</option>')
  expect(html).toContain('<option value="p2" selected="">Upstairs</option>')
})

it('hides the artboard picker when the chosen page has one artboard', () => {
  fake.ui.doc = fake.twoPages
  fake.ui.pageId = 'p2'
  fake.ui.artboardId = 'b1'
  const html = render()
  expect(html).not.toContain('data-testid="mobile-artboard-select"')
  // The artboards of the other page are not offered here.
  expect(html).not.toContain('Ground floor')
  expect(html).not.toContain('Garage')
})

it('switches the artboard picker with the page', () => {
  fake.ui.doc = fake.twoPages
  fake.ui.pageId = 'p1'
  fake.ui.artboardId = 'a2'
  const html = render()
  expect(html).toContain('<option value="a1">Ground floor</option>')
  expect(html).toContain('<option value="a2" selected="">Garage</option>')
  expect(html).not.toContain('Loft')
})
