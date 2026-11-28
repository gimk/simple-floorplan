// Cmd/Ctrl+' toggles the canvas grid. The matcher must work on AZERTY and on synthetic events.
import { describe, expect, it } from 'vitest'
import {
  MODE_FILTERS,
  SHORTCUT_GROUPS,
  chordSpoken,
  chordsFor,
  countShortcuts,
  filterShortcutGroups,
  isActionWord,
  isGridToggleShortcut,
  isMacPlatform,
  keyGlyph,
  keySpoken,
  matchesQuery,
  modeTag,
  modeTagLabel,
  searchTerms,
  shortcutSpoken,
  type Shortcut,
} from './shortcuts'

/** Keyboard event fields, with every modifier off unless the test turns it on. */
const ev = (patch: Partial<Parameters<typeof isGridToggleShortcut>[0]>) => ({
  key: '',
  code: '',
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...patch,
})

describe('isGridToggleShortcut', () => {
  it('matches Cmd+Quote on a US layout', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote', metaKey: true }))).toBe(true)
  })

  it('matches Ctrl+Quote on Windows and Linux', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote', ctrlKey: true }))).toBe(true)
  })

  it('matches a French AZERTY keyboard, where the quote key has no Quote code', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Digit4', metaKey: true }))).toBe(true)
  })

  it('matches an event that only carries the code', () => {
    expect(isGridToggleShortcut(ev({ key: 'Dead', code: 'Quote', metaKey: true }))).toBe(true)
  })

  it('needs Cmd or Ctrl', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote' }))).toBe(false)
  })

  it('ignores Alt, so the Option shortcuts keep their meaning', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote', metaKey: true, altKey: true }))).toBe(false)
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote', ctrlKey: true, altKey: true }))).toBe(false)
  })

  it('stays on for Shift, which some layouts need to type the quote', () => {
    expect(isGridToggleShortcut(ev({ key: "'", code: 'Quote', metaKey: true, shiftKey: true }))).toBe(true)
  })

  it('ignores other keys', () => {
    expect(isGridToggleShortcut(ev({ key: '`', code: 'Backquote', metaKey: true }))).toBe(false)
    expect(isGridToggleShortcut(ev({ key: 'v', code: 'KeyV', ctrlKey: true, altKey: true }))).toBe(false)
  })
})

const all: Shortcut[] = SHORTCUT_GROUPS.flatMap((g) => [...g.shortcuts])
const byId = (id: string) => {
  const sc = all.find((x) => x.id === id)
  if (!sc) throw new Error(`missing shortcut ${id}`)
  return sc
}
const chordText = (id: string, mac: boolean) =>
  chordsFor(byId(id), mac).map((c) => c.map((k) => keyGlyph(k, mac)).join(' '))

describe('catalog', () => {
  it('has unique ids and non-empty labels, keys and modes', () => {
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length)
    for (const sc of all) {
      expect(sc.label.trim()).not.toBe('')
      expect(sc.modes.length).toBeGreaterThan(0)
      expect(sc.keys.length).toBeGreaterThan(0)
      for (const c of sc.keys) expect(c.length).toBeGreaterThan(0)
    }
  })

  it('has unique group ids and sentence-case titles', () => {
    expect(new Set(SHORTCUT_GROUPS.map((g) => g.id)).size).toBe(SHORTCUT_GROUPS.length)
    for (const g of SHORTCUT_GROUPS) expect(g.title).toBe(g.title[0].toUpperCase() + g.title.slice(1).toLowerCase())
  })

  it('tags every mode filter value', () => {
    expect(MODE_FILTERS.map((f) => f.value)).toEqual(['all', 'plan', 'design', 'views'])
  })

  it('tags modes accurately', () => {
    expect(modeTag(byId('undo'))).toBe('all')
    expect(modeTag(byId('tool-rect'))).toEqual(['plan'])
    expect(modeTag(byId('group'))).toEqual(['design'])
    expect(modeTag(byId('walls'))).toEqual(['views'])
    expect(modeTagLabel(byId('undo'))).toBe('All')
    expect(modeTagLabel(byId('tool-tape'))).toBe('Plan, Design')
  })

  it('lists redo as Ctrl+Y and Ctrl+Shift+Z off Mac, and Cmd+Shift+Z on Mac', () => {
    expect(chordText('redo', false)).toEqual(['Ctrl Y', 'Ctrl Shift Z'])
    expect(chordText('redo', true)).toEqual(['⌘ ⇧ Z'])
  })

  it('lists Delete as Del and Backspace', () => {
    expect(chordText('delete', false)).toEqual(['Del', 'Backspace'])
  })

  it('lists Hide or show panels, Tape and Exit group', () => {
    expect(byId('toggle-panels').label).toBe('Hide or show all panels')
    expect(byId('tool-tape').label).toBe('Tape')
    expect(chordText('exit-group', false)).toEqual(['Shift Enter'])
    expect(byId('exit-group').label).toMatch(/select the whole group/)
  })

  it('separates the two Copy as PNG chords by mode', () => {
    expect(byId('copy-3d-png').modes).toEqual(['views'])
    expect(byId('copy-artboard-png').modes).toEqual(['plan', 'design'])
    expect(all.filter((x) => /png/i.test(x.label))).toHaveLength(2)
  })

  it('has a single Esc back-out row for all modes, plus one tool Esc row and one Walk Esc row', () => {
    const esc = all.filter((x) => x.keys.some((c) => c.join() === 'Esc'))
    expect(esc.map((x) => x.id).sort()).toEqual(['back-out', 'tool-cancel', 'walk-exit'])
    expect(modeTag(byId('back-out'))).toBe('all')
    expect(modeTag(byId('walk-exit'))).toEqual(['views'])
  })

  it('has the real shortcuts the old sheet missed', () => {
    expect(chordText('pen-undo-point', false)).toEqual(['Backspace'])
    expect(chordText('pen-close', false)).toEqual(['Enter'])
    expect(chordText('rename-artboard', false)).toEqual(['F2'])
    expect(chordText('multi-select', false)).toEqual(['Shift click'])
    expect(chordText('drag-duplicate', false)).toEqual(['Alt drag'])
    expect(chordText('no-snap', false)).toEqual(['hold Ctrl'])
    expect(chordText('rotate-1', true)).toEqual(['⌥ drag'])
    expect(chordText('rotate-45', false)).toEqual(['Shift drag'])
    expect(chordText('zoom-wheel', false)).toEqual(['Ctrl scroll', 'pinch'])
    expect(chordText('field-up', false)).toEqual(['↑'])
    expect(chordText('field-down', false)).toEqual(['↓'])
  })

  it('uses the Mac distribute chord Ctrl+Option and the other Shift+Alt', () => {
    expect(chordText('distribute-h', true)).toEqual(['⌃ ⌥ H'])
    expect(chordText('distribute-h', false)).toEqual(['Shift Alt H'])
  })

  it('lists the Walk shortcuts in the Views group only', () => {
    expect(chordText('walk-move', false)).toEqual(['W A S D'])
    expect(chordText('walk-run', false)).toEqual(['Shift'])
    expect(chordText('walk-exit', false)).toEqual(['Esc'])
    expect(byId('walk-move').note).toBe('or Arrow keys, while in walk mode')
    expect(byId('walk-run').note).toBe('hold while moving in walk mode')
    expect(byId('walk-exit').note).toBe('while in walk mode')
    for (const id of ['walk-move', 'walk-run', 'walk-exit']) expect(modeTag(byId(id))).toEqual(['views'])
    const views = filterShortcutGroups(SHORTCUT_GROUPS, 'views', '', false).flatMap((g) => g.shortcuts.map((x) => x.id))
    expect(views).toContain('walk-move')
    expect(filterShortcutGroups(SHORTCUT_GROUPS, 'all', 'walk', false).flatMap((g) => g.shortcuts).map((x) => x.id)).toEqual([
      'walk-move',
      'walk-run',
      'walk-exit',
    ])
  })
})

describe('key text', () => {
  it('maps Mod to Cmd on Mac and Ctrl elsewhere', () => {
    expect(keyGlyph('Mod', true)).toBe('⌘')
    expect(keyGlyph('Mod', false)).toBe('Ctrl')
    expect(keySpoken('Mod', true)).toBe('Command')
    expect(keySpoken('Mod', false)).toBe('Control')
    expect(keySpoken('Alt', true)).toBe('Option')
    expect(keySpoken('Alt', false)).toBe('Alt')
  })

  it('speaks symbols and chords in words', () => {
    expect(keySpoken('Esc', false)).toBe('Escape')
    expect(keySpoken('\\', false)).toBe('backslash')
    expect(keySpoken('?', false)).toBe('question mark')
    expect(chordSpoken(['Mod', 'Shift', 'Z'], true)).toBe('Command Shift Z')
    expect(shortcutSpoken(byId('redo'), false)).toBe('Control Y, or Control Shift Z')
  })

  it('tells mouse words from keys', () => {
    expect(isActionWord('drag')).toBe(true)
    expect(isActionWord('Esc')).toBe(false)
    expect(isActionWord('+')).toBe(false)
  })

  it('detects the platform', () => {
    expect(isMacPlatform({ platform: 'MacIntel' })).toBe(true)
    expect(isMacPlatform({ platform: 'Win32' })).toBe(false)
    expect(isMacPlatform({ userAgent: 'iPhone' })).toBe(true)
  })
})

describe('filterShortcutGroups', () => {
  it('returns everything for the All filter and an empty query', () => {
    const out = filterShortcutGroups(SHORTCUT_GROUPS, 'all', '', false)
    expect(countShortcuts(out)).toBe(all.length)
    expect(out).toHaveLength(SHORTCUT_GROUPS.length)
  })

  it('keeps only the shortcuts of a mode', () => {
    for (const mode of ['plan', 'design', 'views'] as const) {
      const out = filterShortcutGroups(SHORTCUT_GROUPS, mode, '', false)
      for (const g of out) for (const sc of g.shortcuts) expect(sc.modes).toContain(mode)
    }
    const views = filterShortcutGroups(SHORTCUT_GROUPS, 'views', '', false).flatMap((g) => g.shortcuts.map((x) => x.id))
    expect(views).toContain('walls')
    expect(views).not.toContain('group')
  })

  it('drops groups with no match', () => {
    const out = filterShortcutGroups(SHORTCUT_GROUPS, 'views', '', false)
    expect(out.find((g) => g.id === 'arrange')).toBeUndefined()
  })

  it('searches the label, the note and the group title', () => {
    expect(countShortcuts(filterShortcutGroups(SHORTCUT_GROUPS, 'all', 'undo', false))).toBeGreaterThanOrEqual(2)
    expect(filterShortcutGroups(SHORTCUT_GROUPS, 'all', 'apostrophe', false).flatMap((g) => g.shortcuts).map((x) => x.id)).toEqual(['grid'])
    expect(filterShortcutGroups(SHORTCUT_GROUPS, 'all', 'arrange', false).map((g) => g.id)).toEqual(['arrange'])
  })

  it('searches the key text, including Cmd and Option names on Mac', () => {
    const ids = (q: string, mac: boolean) =>
      filterShortcutGroups(SHORTCUT_GROUPS, 'all', q, mac).flatMap((g) => g.shortcuts.map((x) => x.id))
    expect(ids('⌘ shift z', true)).toContain('redo')
    expect(ids('command', true)).toContain('undo')
    expect(ids('ctrl y', false)).toContain('redo')
    expect(ids('option', true)).toContain('align-left')
    expect(ids('alt', true)).toContain('align-left')
  })

  it('needs every word, ignores case and extra spaces', () => {
    expect(searchTerms('  Align   LEFT ')).toEqual(['align', 'left'])
    const ids = filterShortcutGroups(SHORTCUT_GROUPS, 'all', '  Align   LEFT ', false).flatMap((g) => g.shortcuts.map((x) => x.id))
    expect(ids).toEqual(['align-left'])
  })

  it('combines the mode filter and the query', () => {
    expect(countShortcuts(filterShortcutGroups(SHORTCUT_GROUPS, 'views', 'align', false))).toBe(0)
  })

  it('returns nothing for a nonsense query', () => {
    expect(filterShortcutGroups(SHORTCUT_GROUPS, 'all', 'zzzzqqq', false)).toEqual([])
  })

  it('matchesQuery is true for a blank query', () => {
    expect(matchesQuery(byId('undo'), 'General', '   ', false)).toBe(true)
  })

  it('does not change the input catalog', () => {
    const before = countShortcuts(SHORTCUT_GROUPS)
    filterShortcutGroups(SHORTCUT_GROUPS, 'views', 'walls', false)
    expect(countShortcuts(SHORTCUT_GROUPS)).toBe(before)
  })
})
