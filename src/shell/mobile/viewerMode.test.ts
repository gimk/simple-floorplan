import { afterEach, expect, it, vi } from 'vitest'
import { MOBILE_VIEWER_QUERY, isMobileViewerNow, subscribeMobileViewer } from '../useDesktop'
import { isViewerMode, useUi } from '../uiStore'

afterEach(() => {
  vi.unstubAllGlobals()
  useUi.setState({ viewerMode: false })
})

it('uses the agreed media query', () => {
  expect(MOBILE_VIEWER_QUERY).toBe('(max-width: 767px), (pointer: coarse) and (max-height: 500px)')
})

it('is not a viewer without matchMedia', () => {
  expect(isMobileViewerNow()).toBe(false)
  expect(isViewerMode()).toBe(false)
})

it('follows the media query', () => {
  let handler: () => void = () => {}
  const mq = { matches: true, addEventListener: (_: string, h: () => void) => { handler = h }, removeEventListener: () => {} }
  vi.stubGlobal('window', { matchMedia: () => mq })
  expect(isMobileViewerNow()).toBe(true)
  const seen: boolean[] = []
  subscribeMobileViewer((v) => seen.push(v))
  mq.matches = false
  handler()
  expect(seen).toEqual([false])
})

it('viewerMode flag guards edit paths', () => {
  useUi.setState({ viewerMode: true })
  expect(isViewerMode()).toBe(true)
})
