import { describe, expect, it } from 'vitest'
import * as t from './canvasTokens'

describe('canvasTokens', () => {
  it('keeps the exact hex values that exports and styles depend on', () => {
    expect(t.CANVAS_SELECT).toBe('#D93A12')
    expect(t.CANVAS_SELECT_STRONG).toBe('#D93A12')
    expect(t.CANVAS_SELECT_DEEP).toBe('#B82E0A')
    expect(t.CANVAS_BG).toBe('#E9EAEB')
    expect(t.CANVAS_PAPER).toBe('#FFFFFF')
    expect(t.CANVAS_HALO).toBe(t.CANVAS_PAPER)
  })
  it('exports only colour strings', () => {
    for (const v of Object.values(t)) expect(v).toMatch(/^(#[0-9a-f]{3,6}|rgba\()/i)
  })
})
