import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createArtboard } from '../../model/schema'
import { ArtboardContent, ArtboardsLayer } from './ArtboardsLayer'
import { ArtboardInspect } from './ArtboardInspect'

// Render smoke test (react-dom/server, no DOM needed). zustand v5 renders the INITIAL state
// on the server, so these assertions describe the default document: one empty artboard
// named "Plan A". The interactive behaviour (select, drag, duplicate) is not covered here.
describe('smoke', () => {
  it('renders the layer: one frame, one plate header, no in-sheet duplicate button', () => {
    const html = renderToStaticMarkup(<ArtboardsLayer />)
    expect(html).toContain('data-testid="artboards-layer"')
    expect((html.match(/data-artboard-frame=/g) ?? []).length).toBe(1)
    expect(html).toContain('aria-label="Artboard Plan A"')
    // Duplicate lives in the Inspect ActionBar only: the sheet header carries no button.
    expect(html).not.toContain('aria-label="Duplicate artboard')
    // minimum frame, padded around the artboard origin
    expect(html).toContain('x="-40" y="-40" width="600" height="450"')
  })

  it('draws a compass with north up in the top-right corner of the frame', () => {
    const html = renderToStaticMarkup(<ArtboardsLayer />)
    expect(html).toContain('data-testid="artboard-compass-')
    expect(html).toContain('aria-label="North at 0 degrees"')
    expect(html).toContain('>N</text>')
  })

  it('shows the plate header of the first artboard inside the top band of the frame', () => {
    const html = renderToStaticMarkup(<ArtboardsLayer />)
    // Four corner registration squares plus the plate square, all in the accent.
    expect((html.match(/fill="#FF3B00" stroke="none"/g) ?? []).length).toBe(5)
    // The plate title sits in the top band of the frame, in bold uppercase mono.
    expect(html).toContain('>PLAN A</text>')
    // The band is closed by a 1 px rule, and the plate note is right aligned in it.
    expect(html).toContain('<line x1="-40" y1="-14" x2="560" y2="-14"')
    expect(html).toContain('>CM · 1:50</text>')
  })

  it('shows the North and Floor fields in the Inspect card', () => {
    const html = renderToStaticMarkup(<ArtboardInspect />)
    expect(html).toContain('aria-label="North direction (°)"')
    expect(html).toContain('aria-label="Floor level"')
  })

  it('makes only the frame border clickable and shows no handle until selected', () => {
    const html = renderToStaticMarkup(<ArtboardsLayer />)
    // Transparent 10 px stroke around the frame: the border selects the artboard.
    expect(html).toContain('data-testid="artboard-border-')
    expect(html).toContain(
      'fill="none" stroke="transparent" stroke-width="10" pointer-events="stroke" style="cursor:pointer"',
    )
    // The frame itself keeps `pointer-events="none"`, so a click inside the frame still reaches
    // the rooms and the empty background. Nothing is active on load, so the first artboard already
    // shows its accent frame and corner registration squares.
    expect(html).toContain('stroke="#FF3B00" stroke-width="1" pointer-events="none"')
    // Edge and corner hit zones (Plan mode, select tool).
    for (const zone of ['right', 'left', 'bottom', 'top', 'tl', 'tr', 'corner', 'bl']) {
      expect(html).toContain(`data-testid="artboard-resize-${zone}-`)
    }
    // No visible corner handle: nothing is selected in the initial document.
    expect(html).not.toContain('artboard-handle-')
  })

  it('renders the inspect card and follows the active artboard', () => {
    const panel = renderToStaticMarkup(<ArtboardInspect />)
    // PanelSection renders the title as an <h2> heading (no aria-label on the section any more).
    expect(panel).toContain('>Artboard<')
    // The card edits the artboard: the area and the room list moved to the left panel.
    expect(panel).toContain('artboard-frame-form')
    expect(panel).not.toContain('Total area')
    expect(panel).not.toContain('0,00 m²')
    expect(panel).not.toContain('No room yet')
    expect(panel).not.toContain('Rooms of the artboard')
    // Duplicate / Add / Delete are the cells of one action bar.
    expect(panel).toContain('Duplicate')
    expect(panel).toContain('Add')
    // one artboard only: Delete is disabled and the hint under it explains why
    expect(panel).toMatch(/<button[^>]*aria-label="Delete artboard"[^>]*disabled=""/)
    expect(panel).toContain('The document keeps at least one artboard.')
  })

  it('renders children in the artboard offset', () => {
    const html = renderToStaticMarkup(
      <ArtboardContent artboard={{ ...createArtboard('Plan A', 120, -80) }}>
        <rect x={0} y={0} width={10} height={10} />
      </ArtboardContent>,
    )
    expect(html).toContain('transform="translate(120 -80)"')
    expect(html).toContain('<rect')
  })
})
