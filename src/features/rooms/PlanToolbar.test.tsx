// SSR smoke test of the Plan tool bar: the Solid tool sits right after Cutout, with the free key K.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SHORTCUT_GROUPS } from '../../shell/shortcuts'
import { PlanToolbar } from './PlanToolbar'

/** The tool buttons of the bar, in order: their accessible name and their key (the lock aside). */
const tools = (html: string) =>
  [...html.matchAll(/aria-label="([^"]+)" aria-keyshortcuts="([^"]+)"/g)]
    .map((m) => ({ label: m[1], key: m[2] }))
    .filter((t) => t.label !== '90° angle lock')

describe('PlanToolbar Solid tool', () => {
  it('shows Solid right after Cutout, with the key K and the short word SOLID', () => {
    const html = renderToStaticMarkup(<PlanToolbar />)
    const list = tools(html)
    const labels = list.map((t) => t.label)
    expect(labels).toEqual(['Select', 'Room', 'Pen', 'Cutout', 'Solid', 'Artboard', 'Tape'])
    expect(list.find((t) => t.label === 'Solid')?.key).toBe('K')
    expect(html).toContain('>SOLID<')
  })

  it('gives the key K to the Solid tool only', () => {
    const list = tools(renderToStaticMarkup(<PlanToolbar />))
    expect(list.filter((t) => t.key.toLowerCase() === 'k')).toHaveLength(1)
  })

  it('lists the Solid shortcut in the keyboard cheat-sheet', () => {
    const rows = SHORTCUT_GROUPS.flatMap((g) => g.shortcuts).filter((s) => s.id === 'tool-solid')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ label: 'Solid', modes: ['plan'] })
    expect(rows[0].keys).toEqual([['K']])
  })
})
