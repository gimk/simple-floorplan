// Beton & Verre audit of the panel primitives (light mode, modern brutalism):
//   - source rules: no dark: classes, no rounded-* other than rounded-none, no shadows,
//     no slate/zinc/white-alpha/raw palette classes, only ink/slab/rule tokens.
// SSR smoke tests of the panel primitives touched by the design audit:
//   - Segmented is a radio group (role="radiogroup" + role="radio" + aria-checked), with exactly
//     one tab stop (the checked choice), instead of a row of aria-pressed buttons (L1).
//   - FieldRow prints a 12 px medium ink-2 label and a 12 px regular ink-3 hint.
// The interactive part (arrow keys moving the selection) needs a DOM and is not covered here.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FieldRow } from './FieldRow'
import { SwitchRow } from './CheckboxRow'
import { ColorRow } from './ColorRow'
import { StatGrid } from './StatGrid'
import { NumberField } from './NumberField'
import { PanelSection } from './PanelSection'
import { Segmented } from './Segmented'

const OPTIONS = [
  { value: 'door', label: 'Door' },
  { value: 'window', label: 'Window' },
  { value: 'opening', label: 'Opening' },
] as const

describe('Segmented', () => {
  it('renders a labelled radio group with the checked choice marked', () => {
    const html = renderToStaticMarkup(
      <Segmented options={OPTIONS} value="window" onChange={() => {}} ariaLabel="Opening type" />,
    )
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-label="Opening type"')
    // one radio per choice, and only the current value is checked
    expect(html.match(/role="radio"/g)).toHaveLength(3)
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(html).toContain('aria-checked="true"')
    // no aria-pressed buttons any more
    expect(html).not.toContain('aria-pressed')
  })

  it('keeps a single tab stop: the checked radio, or the first one when nothing matches', () => {
    const checked = renderToStaticMarkup(
      <Segmented options={OPTIONS} value="opening" onChange={() => {}} ariaLabel="Opening type" />,
    )
    expect(checked.match(/tabindex="0"/g)).toHaveLength(1)
    expect(checked.match(/tabindex="-1"/g)).toHaveLength(2)

    const none = renderToStaticMarkup(
      <Segmented options={OPTIONS} value="nope" onChange={() => {}} ariaLabel="Opening type" />,
    )
    expect(none.match(/tabindex="0"/g)).toHaveLength(1)
    expect(none).not.toContain('aria-checked="true"')
  })

  it('marks a disabled choice and never gives it the tab stop', () => {
    const html = renderToStaticMarkup(
      <Segmented
        options={[...OPTIONS.slice(0, 1), { value: 'window', label: 'Window', disabled: true }]}
        value="door"
        onChange={() => {}}
        ariaLabel="Opening type"
      />,
    )
    expect(html).toContain('disabled=""')
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  })
})

describe('FieldRow', () => {
  it('uses a 12 px medium ink-2 label and a 12 px ink-3 hint', () => {
    const html = renderToStaticMarkup(
      <FieldRow label="Ceiling" hint="for the 3D view">
        <span>field</span>
      </FieldRow>,
    )
    expect(html).toContain('>Ceiling<')
    expect(html).toContain('for the 3D view')
    expect(html).toContain('text-xs font-medium text-ink-2')
    expect(html).toContain('text-xs font-normal text-ink-3')
    expect(html).not.toContain('text-[10px]')
    expect(html).not.toContain('dark:')
  })
})

describe('Segmented look', () => {
  it('joins square cells and inverts the active one with an accent bar', () => {
    const html = renderToStaticMarkup(
      <Segmented options={OPTIONS} value="window" onChange={() => {}} ariaLabel="Opening type" />,
    )
    expect(html).toContain('divide-x divide-rule')
    expect(html).toContain('bg-ink')
    expect(html).toContain('text-paper')
    expect(html).toContain('border-t-accent')
    expect(html).not.toContain('transition')
  })
})

describe('Beton & Verre rendering', () => {
  it('draws the switch as sharp rectangles', () => {
    const html = renderToStaticMarkup(<SwitchRow label="Grid" checked onChange={() => {}} />)
    expect(html).toContain('h-3.5 w-7')
    expect(html).toContain('rounded-none')
    expect(html).not.toContain('rounded-full')
  })

  it('draws square colour swatches with 1 px rules and a 44 px touch size', () => {
    const html = renderToStaticMarkup(<ColorRow label="Room color" colors={['#ffffff', '#000000']} onChange={() => {}} />)
    expect(html).toContain('h-8 w-8')
    expect(html).toContain('pointer-coarse:h-11 pointer-coarse:w-11')
    expect(html).toContain('border border-rule')
    expect(html).not.toContain('rounded-full')
  })

  it('prints stat values in mono tabular digits and micro labels in ink-3', () => {
    const html = renderToStaticMarkup(<StatGrid items={[{ label: 'Area', value: 12.5 }]} />)
    expect(html).toContain('font-mono')
    expect(html).toContain('tabular-nums')
    expect(html).toContain('text-ink')
    expect(html).toContain('uppercase')
    expect(html).toContain('text-ink-3')
    expect(html).toContain('bg-rule-hair')
  })

  it('draws numeric inputs square with mono digits and 32/44 px heights', () => {
    const html = renderToStaticMarkup(<NumberField value={412} onCommit={() => {}} unit="cm" ariaLabel="Width" />)
    expect(html).toContain('font-mono')
    expect(html).toContain('tabular-nums')
    expect(html).toContain('h-8')
    expect(html).toContain('pointer-coarse:h-11')
    expect(html).toContain('border-rule')
    expect(html).toContain('bg-paper')
  })

  it('separates sections with an ink rule and an uppercase micro header', () => {
    const html = renderToStaticMarkup(
      <PanelSection title="Room">
        <span>row</span>
      </PanelSection>,
    )
    expect(html).toContain('border-t border-rule-ink')
    expect(html).toContain('uppercase')
    expect(html).toContain('tracking-[0.08em]')
    expect(html).toContain('text-ink-3')
    expect(html).toContain('gap-2')
    expect(html).not.toContain('border-white')
  })
})

describe('Beton & Verre source rules', () => {
  // Raw source of every non-test module of the folder (Vite resolves this at transform time).
  const modules = import.meta.glob<string>(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const files = Object.keys(modules)
  // Strip comments so the rules apply to real class strings only.
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

  for (const f of files) {
    it(`${f} has no dark, radius, shadow or legacy colour classes`, () => {
      const src = strip(modules[f])
      expect(src).not.toMatch(/\bdark:/)
      expect(src).not.toMatch(/\brounded(?!-none)(-[a-z0-9]+)?\b/)
      expect(src).not.toMatch(/\bshadow(-|\b)/)
      expect(src).not.toMatch(/\b(?:text|bg|border|ring|fill|stroke|divide|outline|accent)-(?:slate|zinc|gray|neutral|stone|red|orange|amber|emerald|violet|purple|white|black)\b/)
      expect(src).not.toMatch(/\b(?:bg|border|text|ring|divide)-(?:white|black)\/\d+/)
      expect(src).not.toMatch(/\bsurface-[012]\b/)
    })
  }

  it('uses the light ink / slab / rule tokens in the shared styles', () => {
    const src = modules['./styles.ts']
    for (const token of ['text-ink', 'bg-paper', 'border-rule', 'bg-slab-hover', 'bg-slab-press', 'text-ink-3', 'border-danger']) {
      expect(src).toContain(token)
    }
  })
})
