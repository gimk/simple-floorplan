// Which artboard the 3D view shows, given the artboards of the active page.
// Pure: no React, no Three.js, so the unit tests run in Node.
import type { Artboard } from '../../model/types'

/**
 * The artboard the 3D view draws: the active one when it is on the page, else the first artboard of
 * the page (`undefined` when the page has none). `artboards` must already be limited to one page, so
 * an active artboard of another page never shows.
 */
export function pickArtboard(artboards: readonly Artboard[], activeId: string | null | undefined): Artboard | undefined {
  return artboards.find((a) => a.id === activeId) ?? artboards[0]
}
