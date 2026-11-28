// Tests of the colour row with the project palette: presets, then the saved custom colours, then the
// "+" picker last.
//
// No DOM library (jsdom, happy-dom, @testing-library) is installed in this repo, so the markup comes
// from react-dom/server and the store is a fake (same approach as FurnitureLayer.test.tsx). The
// colour row only reads the palette and calls the two store actions, so the fake records the calls.
// The native `change` handler is a plain function (`watchColorCommit`) that takes the input element:
// a fake element records its listeners, and the real store module checks the save.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const { palRef, addSpy, removeSpy } = vi.hoisted(() => ({
  palRef: { current: undefined as string[] | undefined },
  addSpy: vi.fn(),
  removeSpy: vi.fn(),
}))

type FakeState = {
  doc: { customColors?: string[] }
  addCustomColor: (hex: string) => void
  removeCustomColor: (hex: string) => void
}

vi.mock('../../model/store', () => ({
  useDoc: (pick: (s: FakeState) => unknown) =>
    pick({ doc: { customColors: palRef.current }, addCustomColor: addSpy, removeCustomColor: removeSpy }),
}))

import { ColorRow, colorRowSwatches, watchColorCommit } from './ColorRow'

const PRESETS = ['#ffffff', '#000000'] as const

/** Every aria-label of the markup, in DOM order. */
const labels = (html: string) => [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1])

/** The swatch labels of the row, in DOM order: the group label and the remove buttons are dropped. */
const swatchOrder = (html: string) =>
  labels(html).filter((l) => l !== 'Room color' && !l.startsWith('Remove color '))

/** A fake colour input: it records its listeners, so a test can fire a native event. */
function fakeInput() {
  const listeners = new Map<string, Set<(e: Event) => void>>()
  const el = {
    value: '#abcdef',
    addEventListener: (type: string, fn: (e: Event) => void) => {
      const set = listeners.get(type) ?? new Set()
      set.add(fn)
      listeners.set(type, set)
    },
    removeEventListener: (type: string, fn: (e: Event) => void) => {
      listeners.get(type)?.delete(fn)
    },
  }
  /** Fire a native event of `type`; returns how many listeners ran. */
  const fire = (type: string) => {
    const set = listeners.get(type)
    if (!set) return 0
    for (const fn of set) fn({ target: el } as unknown as Event)
    return set.size
  }
  return { el: el as unknown as Pick<HTMLInputElement, 'addEventListener' | 'removeEventListener'>, fire, listeners }
}

beforeEach(() => {
  palRef.current = undefined
  addSpy.mockClear()
  removeSpy.mockClear()
})

describe('order of the swatches', () => {
  it('shows the presets, then the saved colours, then the "+" picker last', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} onChange={() => {}} />)
    expect(swatchOrder(html)).toEqual(['#ffffff', '#000000', '#123456', 'Custom color'])
  })

  it('shows a preset that is also saved only once', () => {
    palRef.current = ['#000000', '#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} onChange={() => {}} />)
    expect(swatchOrder(html)).toEqual(['#ffffff', '#000000', '#123456', 'Custom color'])
  })

  it('shows a current colour that is in no list as an extra swatch before the "+"', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} value="#8b5cf6" onChange={() => {}} />)
    expect(swatchOrder(html)).toEqual(['#ffffff', '#000000', '#123456', '#8b5cf6', 'Custom color'])
    // The extra swatch is active, but it is not saved, so it has no remove button.
    expect(html).toContain('aria-label="#8b5cf6" aria-pressed="true"')
    expect(labels(html)).not.toContain('Remove color #8b5cf6')
  })
})

describe('a saved colour', () => {
  it('looks and works like a preset: same size, aria-pressed, outline when active', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} value="#123456" onChange={() => {}} />)
    expect(html).toContain('aria-label="#123456" aria-pressed="true"')
    expect(html).toMatch(/h-8 w-8 shrink-0 rounded-none border border-rule[^"]*outline outline-2 outline-offset-1 outline-ink/)
    expect(html).toContain('pointer-coarse:h-11 pointer-coarse:w-11')
    expect(html).toContain('background-color:#123456')
    // The palette entry to pick, as the swatch button hands it to onChange.
    expect(colorRowSwatches(PRESETS, ['#123456'], undefined)).toContainEqual({ hex: '#123456', saved: true })
  })

  it('has a small remove button with a clear name', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} onChange={() => {}} />)
    expect(html).toContain('aria-label="Remove color #123456"')
    // Shown on hover and on keyboard focus.
    expect(html).toContain('opacity-0 hover:border-ink hover:text-ink focus-visible:opacity-100 group-hover:opacity-100')
  })

  it('is removed by removeCustomColor, and only the palette changes', async () => {
    const real = await vi.importActual<typeof import('../../model/store')>('../../model/store')
    const s = () => real.useDoc.getState()
    s().resetDoc()
    s().addCustomColor('#123456')
    expect(s().doc.customColors).toEqual(['#123456'])
    s().removeCustomColor('#123456')
    expect(s().doc.customColors).toEqual([])
  })
})

describe('saving a picked colour', () => {
  it('saves once, on the native change event, not on input events', async () => {
    const real = await vi.importActual<typeof import('../../model/store')>('../../model/store')
    const s = () => real.useDoc.getState()
    s().resetDoc()
    const input = fakeInput()
    const off = watchColorCommit(input.el, s().addCustomColor)

    // `input` events are React's onChange (live, while the user drags): nothing is saved.
    expect(input.fire('input')).toBe(0)
    expect(s().doc.customColors).toBeUndefined()

    // The native `change` event fires when the picker closes: the colour is saved, once.
    expect(input.fire('change')).toBe(1)
    expect(s().doc.customColors).toEqual(['#abcdef'])
    input.fire('change')
    expect(s().doc.customColors).toEqual(['#abcdef'])

    off()
    expect(input.fire('change')).toBe(0)
    expect(s().doc.customColors).toEqual(['#abcdef'])
  })
})

describe('the "+" picker', () => {
  it('keeps the dashed border and the Plus icon after a custom colour is selected', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={PRESETS} value="#123456" onChange={() => {}} />)
    const start = html.indexOf('<label')
    const picker = html.slice(start, html.indexOf('</label>') + '</label>'.length)
    expect(picker).toContain('border border-dashed border-rule')
    expect(picker).toContain('bg-paper')
    expect(picker).toContain('lucide-plus')
    expect(picker).not.toContain('background-color:')
  })
})

describe('noCustom', () => {
  it('hides the saved colours and the "+" picker', () => {
    palRef.current = ['#123456']
    const html = renderToStaticMarkup(
      <ColorRow label="Room color" colors={PRESETS} value="#123456" onChange={() => {}} noCustom />,
    )
    expect(swatchOrder(html)).toEqual(['#ffffff', '#000000'])
    expect(html).not.toContain('border-dashed')
    expect(html).not.toContain('type="color"')
    expect(html).not.toContain('Remove color')
  })
})
