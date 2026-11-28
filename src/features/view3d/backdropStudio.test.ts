// The studio backdrop contract: the light concrete cyclorama is the default, 'dark' stays valid
// but resolves to it (the UI no longer offers 'dark').
import { describe, expect, it } from 'vitest'
import { DARK_ROOM, STUDIO_FLOOR, STUDIO_HORIZON, STUDIO_TOP, backdropCssColor, resolveBackdrop } from './backdropStudio'

describe('backdropCssColor', () => {
  it('paints the light studio as the three concrete steps', () => {
    const css = backdropCssColor('light')
    expect(css).toContain(STUDIO_TOP)
    expect(css).toContain(STUDIO_HORIZON)
    expect(css).toContain(STUDIO_FLOOR)
    expect(css).toContain('linear-gradient')
  })

  it('keeps the dark backdrop dark, for older saves', () => {
    expect(backdropCssColor('dark')).toBe(DARK_ROOM)
  })
})

describe('resolveBackdrop', () => {
  it('turns the legacy dark backdrop into the light studio', () => {
    expect(resolveBackdrop('dark')).toBe('light')
  })

  it('leaves the other backdrops alone', () => {
    expect(resolveBackdrop('light')).toBe('light')
    expect(resolveBackdrop('daylight')).toBe('daylight')
    expect(resolveBackdrop('city')).toBe('city')
  })
})

describe('studio palette', () => {
  it('matches the design system values', () => {
    expect(STUDIO_TOP).toBe('#F3F4F4')
    expect(STUDIO_HORIZON).toBe('#E2E4E5')
    expect(STUDIO_FLOOR).toBe('#ECEDEE')
  })
})
