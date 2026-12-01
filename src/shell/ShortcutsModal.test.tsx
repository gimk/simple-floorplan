// SSR test of the keyboard shortcuts modal (same technique as MeasurementCheatsheet.test.tsx:
// no DOM library is installed, so the markup comes from react-dom/server).
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ShortcutsModal } from './ShortcutsModal'
import { SHORTCUT_GROUPS, countShortcuts, filterShortcutGroups } from './shortcuts'

const render = (props: Partial<React.ComponentProps<typeof ShortcutsModal>> = {}) =>
  renderToStaticMarkup(<ShortcutsModal mode="plan" onClose={() => {}} mac={false} initialFilter="all" {...props} />)

describe('ShortcutsModal markup', () => {
  const html = render()

  it('is a labelled modal dialog', () => {
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    const labelledby = /role="dialog"[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1]
    expect(labelledby).toBeTruthy()
    expect(html).toContain(`<h2 id="${labelledby}"`)
    expect(html).not.toMatch(/role="dialog"[^>]*aria-label="/)
  })

  it('hides the backdrop from screen readers', () => {
    expect(html).toMatch(/<button type="button" aria-hidden="true" tabindex="-1"/)
    expect(html).not.toContain('Close keyboard shortcuts')
    expect((html.match(/aria-label="Close"/g) ?? []).length).toBe(1)
  })

  it('puts the search before Close in focus order, with a mode filter', () => {
    expect(html.indexOf('aria-label="Search shortcuts"')).toBeGreaterThan(-1)
    expect(html.indexOf('aria-label="Search shortcuts"')).toBeLessThan(html.indexOf('aria-label="Close"'))
    expect(html).toContain('role="radiogroup"')
    for (const label of ['All', 'Plan', 'Design', 'Views']) expect(html).toContain(`<span class="min-w-0 truncate">${label}</span>`)
  })

  it('follows the layout rules: wide card, bounded height, fixed header and footer, two columns', () => {
    expect(html).toContain('max-w-3xl')
    expect(html).toContain('max-h-[min(85dvh,760px)]')
    expect(html).toContain('flex-col')
    expect(html).toContain('overflow-y-auto')
    expect(html).toContain('md:columns-2')
    expect(html).toContain('break-inside-avoid')
    expect(html).toContain('<header')
    expect(html).toContain('<footer')
  })

  it('follows Beton & Verre: no radius, no shadow, no positive tracking, no dark pairs', () => {
    expect(html).not.toMatch(/rounded-(?!none)/)
    expect(html).not.toMatch(/shadow/)
    expect(html).not.toMatch(/tracking-\[0?\.\d|tracking-wide|tracking-wider|tracking-widest/)
    expect(html).not.toContain('uppercase')
    expect(html).not.toContain('dark:')
    expect(html).not.toContain('text-[11px]')
  })

  it('has one labelled section per group with a sentence-case heading', () => {
    for (const g of SHORTCUT_GROUPS) {
      const m = new RegExp(`<section aria-labelledby="([^"]+-group-${g.id})"`).exec(html)
      expect(m, g.id).toBeTruthy()
      expect(html).toContain(`<h3 id="${m![1]}"`)
      expect(html).toContain(`>${g.title}</h3>`)
    }
  })

  it('renders mono keycaps that never wrap, hidden from screen readers, with a spoken name', () => {
    expect(html).toContain('<kbd class="inline-flex')
    expect(html).toMatch(/<kbd class="[^"]*whitespace-nowrap[^"]*font-mono[^"]*" aria-hidden="true">/)
    expect(html).toContain('<span class="sr-only">Control Y, or Control Shift Z</span>')
    expect(html).toContain('<span class="sr-only">Escape</span>')
  })

  it('renders every shortcut of the catalog once', () => {
    expect((html.match(/<li /g) ?? []).length).toBe(countShortcuts(SHORTCUT_GROUPS))
  })

  it('shows the footer count and the close hints', () => {
    expect(html).toContain(`${countShortcuts(SHORTCUT_GROUPS)} shortcuts`)
    expect(html).toContain('to close')
    expect(html).toContain('to toggle')
    expect(html).toContain('>Esc</kbd>')
    expect(html).toContain('>?</kbd>')
  })

  it('shows mode tags and notes only where they apply', () => {
    expect(html).toContain('Works in </span>Plan')
    expect(html).toContain('data-modes="all"')
    expect(html).toContain('In order: this sheet')
  })

  it('lists the page keys in every mode', () => {
    expect(html).toContain('data-shortcut="page-next"')
    expect(html).toContain('data-shortcut="page-prev"')
    expect(html).toContain('>Next page<')
    expect(html).toContain('>Previous page<')
    expect(html).toContain('>PgDn</kbd>')
    expect(html).toContain('>PgUp</kbd>')
    expect(html).toContain('<span class="sr-only">Page Down</span>')
    expect(html).toContain('<span class="sr-only">Page Up</span>')
  })
})

describe('ShortcutsModal platform and mode', () => {
  it('shows Mac glyphs on Mac and Ctrl text elsewhere', () => {
    const mac = render({ mac: true })
    expect(mac).toContain('>⌘</kbd>')
    expect(mac).toContain('<span class="sr-only">Command Z</span>')
    expect(mac).toContain('<span class="sr-only">Command Shift Z</span>')
    const other = render({ mac: false })
    expect(other).toContain('>Ctrl</kbd>')
    expect(other).not.toContain('>⌘</kbd>')
  })

  it('starts on the current mode when no filter is forced', () => {
    const html = render({ mode: 'views', initialFilter: undefined })
    const expected = countShortcuts(filterShortcutGroups(SHORTCUT_GROUPS, 'views', '', false))
    expect(html).toContain(`${expected} shortcuts`)
    expect(html).toContain('data-shortcut="walls"')
    expect(html).not.toContain('data-shortcut="group"')
    expect(html).toMatch(/aria-checked="true"[^>]*><span class="min-w-0 truncate">Views</)
  })
})

describe('ShortcutsModal search', () => {
  it('filters the rows with the initial query and updates the count', () => {
    const html = render({ initialQuery: 'redo' })
    expect(html).toContain('data-shortcut="redo"')
    expect(html).not.toContain('data-shortcut="undo"')
    expect(html).toContain('1 shortcut<')
    expect(html).toContain('value="redo"')
  })

  it('shows an empty state with a Reset button when nothing matches', () => {
    const html = render({ initialQuery: 'zzzzqqq' })
    expect(html).toContain('data-testid="shortcuts-empty"')
    expect(html).toContain('role="status"')
    expect(html).toContain('No shortcuts match “zzzzqqq”.')
    expect(html).toContain('>Reset</button>')
    expect(html).toContain('0 shortcuts')
    expect(html).not.toContain('<section')
  })

  it('combines the mode filter and the query', () => {
    const html = render({ initialFilter: 'views', initialQuery: 'align' })
    expect(html).toContain('data-testid="shortcuts-empty"')
  })
})
