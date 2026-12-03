import { describe, expect, it } from 'vitest'
import * as t from './canvasTokens'

describe('canvasTokens', () => {
  it('keeps the exact hex values that exports and styles depend on', () => {
    expect(t.CANVAS_SELECT).toBe('#FF3B00')
    expect(t.CANVAS_SELECT_STRONG).toBe('#FF3B00')
    expect(t.CANVAS_SELECT_DEEP).toBe('#B82B00')
    expect(t.CANVAS_BG).toBe('#CFCFC8')
    expect(t.CANVAS_PAPER).toBe('#F7F6F2')
    expect(t.CANVAS_HALO).toBe(t.CANVAS_PAPER)
  })
  it('exports only colour strings', () => {
    for (const v of Object.values(t)) expect(v).toMatch(/^(#[0-9a-f]{3,6}|rgba\()/i)
  })
})
