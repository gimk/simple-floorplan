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
import { PanelSection, PanelToneProvider } from './PanelSection'
import { Segmented } from './Segmented'
import { ActionBar } from './ActionBar'
import { ChipGroup } from './ChipGroup'
import { Keycap } from './Keycap'
import { RowButton, RowList } from './ListRows'
import { IconButton } from './IconButton'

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
  it('joins square cells and paints the active one international orange', () => {
    const html = renderToStaticMarkup(
      <Segmented options={OPTIONS} value="window" onChange={() => {}} ariaLabel="Opening type" />,
    )
    expect(html).toContain('divide-x divide-rule')
    expect(html).toContain('bg-accent')
    expect(html).toContain('text-ink')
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

  it('separates sections with an ink rule and an inverted black header bar', () => {
    const html = renderToStaticMarkup(
      <PanelSection title="Room">
        <span>row</span>
      </PanelSection>,
    )
    expect(html).toContain('border-t border-rule-ink')
    expect(html).toContain('bg-ink')
    expect(html).toContain('text-paper')
    expect(html).toContain('uppercase')
    expect(html).toContain('tracking-[0.08em]')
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

describe('PanelSection tones', () => {
  it('keeps the inverted ink header bar by default', () => {
    const html = renderToStaticMarkup(
      <PanelSection
        title="Room"
        collapsible
        actions={<IconButton label="Delete room" icon={<span />} onClick={() => {}} />}
      >
        <span>row</span>
      </PanelSection>,
    )
    expect(html).toContain('bg-ink text-paper')
    expect(html).toContain('text-ink-inv-muted')
    // The header actions are printed in paper on the black bar ("&" serialises as "&amp;").
    expect(html).toContain('&amp;_button]:text-paper')
    expect(html).not.toContain('bg-slab text-ink')
  })

  it('draws a light concrete editorial bar with tone="slab"', () => {
    const html = renderToStaticMarkup(
      <PanelSection title="Position" tone="slab" collapsible>
        <span>row</span>
      </PanelSection>,
    )
    expect(html).toContain('bg-slab text-ink border-b border-rule')
    // Same frame and heading type in both tones.
    expect(html).toContain('flex min-h-8 items-center gap-1 px-3 py-1 pointer-coarse:min-h-11')
    expect(html).toContain('text-[11px] font-semibold uppercase tracking-[0.08em] text-ink')
    // No inverted bar, and no forced paper type on the header actions.
    expect(html).not.toContain('bg-ink')
    expect(html).not.toContain('&amp;_button]:text-paper')
    expect(html).toContain('text-ink-3')
  })

  it('keeps a danger header action red on the slab bar', () => {
    const html = renderToStaticMarkup(
      <PanelSection
        title="Position"
        tone="slab"
        actions={<IconButton variant="danger" label="Delete" icon={<span />} onClick={() => {}} />}
      >
        <span>row</span>
      </PanelSection>,
    )
    expect(html).toContain('text-danger')
    expect(html).not.toContain('&amp;_button]:text-paper')
  })

  it('reads the tone from PanelToneProvider', () => {
    const ink = renderToStaticMarkup(
      <PanelToneProvider tone="ink">
        <PanelSection title="Room">
          <span>row</span>
        </PanelSection>
      </PanelToneProvider>,
    )
    expect(ink).toContain('bg-ink text-paper')

    const slab = renderToStaticMarkup(
      <PanelToneProvider tone="slab">
        <PanelSection title="Room">
          <span>row</span>
        </PanelSection>
      </PanelToneProvider>,
    )
    expect(slab).toContain('bg-slab text-ink border-b border-rule')
    expect(slab).not.toContain('bg-ink')

    // A per-section tone wins over the provider.
    const override = renderToStaticMarkup(
      <PanelToneProvider tone="slab">
        <PanelSection title="Room" tone="ink">
          <span>row</span>
        </PanelSection>
      </PanelToneProvider>,
    )
    expect(override).toContain('bg-ink text-paper')
  })
})

describe('ActionBar', () => {
  const items = [
    { label: 'Duplicate', onClick: () => {} },
    { label: 'Delete', onClick: () => {}, tone: 'danger' as const },
  ]

  it('splits its cells with 1 px rules, two by two for two items', () => {
    const html = renderToStaticMarkup(<ActionBar items={items} ariaLabel="Room actions" />)
    expect(html).toContain('grid divide-x divide-rule border border-ink bg-paper')
    expect(html).toContain('grid-cols-2')
    expect(html).toContain('aria-label="Room actions"')
    expect(html.match(/<button/g)).toHaveLength(2)
    expect(html).toMatch(/rounded-none/)
  })

  it('bleeds edge to edge and takes an explicit column count', () => {
    const html = renderToStaticMarkup(
      <ActionBar
        bleed
        columns={3}
        items={[...items, { label: 'Offsets', onClick: () => {}, tone: 'primary' as const }]}
      />,
    )
    expect(html).toContain('-mx-3 grid divide-x divide-rule border-y border-rule bg-slab')
    expect(html).toContain('grid-cols-3')
    expect(html).toContain('bg-ink text-paper')
    expect(html).toContain('text-danger')
  })

  it('keeps a disabled cell at half opacity and a 44 px coarse target', () => {
    const html = renderToStaticMarkup(
      <ActionBar items={[{ label: 'Duplicate', onClick: () => {}, disabled: true }]} />,
    )
    expect(html).toContain('disabled:opacity-50')
    expect(html).toContain('pointer-coarse:h-11')
    expect(html).toContain('disabled=""')
  })
})

describe('RowList and RowButton', () => {
  it('frames a hairline list and arms the active row with an accent left bar', () => {
    const html = renderToStaticMarkup(
      <RowList ariaLabel="Rooms">
        <RowButton active trailing="12,5 m²" onClick={() => {}}>
          Kitchen
        </RowButton>
        <RowButton onClick={() => {}}>Bath</RowButton>
      </RowList>,
    )
    expect(html).toContain('<ul aria-label="Rooms"')
    expect(html).toContain('divide-y divide-rule-hair border border-ink bg-slab')
    expect(html).toContain('border-l-accent bg-accent-tint text-ink')
    expect(html).toContain('border-l-transparent bg-slab text-ink-2')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('min-w-0 flex-1 truncate text-sm')
    expect(html).toContain('font-mono text-xs tabular-nums text-ink-3')
    expect(html).toContain('min-h-8 w-full min-w-0 items-center gap-2 rounded-none border-l-2 px-2 py-1.5 text-left pointer-coarse:min-h-11')
  })

  it('bleeds a list inside a padded body', () => {
    const html = renderToStaticMarkup(
      <RowList bleed>
        <RowButton onClick={() => {}}>Bath</RowButton>
      </RowList>,
    )
    expect(html).toContain('-mx-3 flex flex-col divide-y divide-rule-hair border-x-0 border-y border-rule bg-slab')
  })
})

describe('ChipGroup', () => {
  const options = [
    { value: 'plan', label: 'Plan' },
    { value: 'design', label: 'Design' },
  ]

  it('is a labelled wrapping group with one armed chip', () => {
    const html = renderToStaticMarkup(
      <ChipGroup options={options} value="plan" ariaLabel="Mode" onChange={() => {}} />,
    )
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Mode"')
    expect(html).toContain('flex flex-wrap gap-1')
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toContain('border-ink bg-accent font-semibold text-ink')
    expect(html).toContain('border-rule bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press')
    expect(html).toContain('pointer-coarse:min-h-11')
    expect(html).toMatch(/rounded-none/)
  })
})

describe('Keycap', () => {
  it('is a square mono badge with the idle tone by default', () => {
    const html = renderToStaticMarkup(<Keycap>V</Keycap>)
    expect(html).toContain('<kbd aria-hidden="true"')
    expect(html).toContain('rounded-none border px-1 py-0.5 font-mono text-[10px] leading-none font-normal')
    expect(html).toContain('border-rule bg-paper text-ink-3')
    expect(html).toContain('inline-block')
  })

  it('maps the tone and the breakpoint', () => {
    const active = renderToStaticMarkup(<Keycap tone="active" showFrom="sm">1</Keycap>)
    expect(active).toContain('border-ink bg-transparent text-ink')
    expect(active).toContain('hidden sm:inline-block')

    const inv = renderToStaticMarkup(<Keycap tone="inv" showFrom="md">2</Keycap>)
    expect(inv).toContain('border-rule-inv bg-transparent text-ink-inv-muted')
    expect(inv).toContain('hidden md:inline-block')

    const danger = renderToStaticMarkup(<Keycap tone="danger" showFrom="xl">Del</Keycap>)
    expect(danger).toContain('border-danger bg-transparent text-danger')
    expect(danger).toContain('hidden xl:inline-block')
  })
})
