// Pure keyboard-shortcut matchers that must not depend on the keyboard layout.
// Kept React-free and DOM-free so a test can call them with a plain object.

/** The parts of a KeyboardEvent a shortcut matcher needs. */
export type KeyLike = {
  key: string
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/**
 * Cmd/Ctrl+' shows or hides the canvas grid (drawn in Plan mode only).
 *
 * The physical key of `'` moves with the layout: on a US layout it is `Quote`, on a French AZERTY
 * keyboard the `'` sits on `Digit4`. So the key character and the physical code are both accepted,
 * which also covers a synthetic event that carries only one of them. Shift is allowed, because some
 * layouts need it to type `'`. Alt is refused, so the Option shortcuts keep their own meaning.
 */
export function isGridToggleShortcut(e: KeyLike): boolean {
  const isQuoteKey = e.code === 'Quote' || e.key === "'"
  return (e.metaKey || e.ctrlKey) && !e.altKey && isQuoteKey
}

// ---------------------------------------------------------------------------------------------
// Shortcut catalog for the keyboard shortcuts modal.
//
// A chord is a list of key tokens. `Mod` is Cmd on macOS and Ctrl elsewhere. Lower-case words
// (`drag`, `click`, `scroll`, `pinch`, `hold`) are mouse actions, not keys.
// ---------------------------------------------------------------------------------------------

export type ShortcutMode = 'plan' | 'design' | 'views'
export type ShortcutFilter = 'all' | ShortcutMode
export type Chord = readonly string[]

export type Shortcut = {
  id: string
  label: string
  /** The modes where the shortcut works. All three modes = tag "all". */
  modes: readonly ShortcutMode[]
  /** Alternative chords for the same action (any one works). */
  keys: readonly Chord[]
  /** Replaces `keys` on macOS. */
  macKeys?: readonly Chord[]
  /** One short line of detail under the label. */
  note?: string
}

export type ShortcutGroup = { id: string; title: string; shortcuts: readonly Shortcut[] }

const ALL: readonly ShortcutMode[] = ['plan', 'design', 'views']
const PLAN: readonly ShortcutMode[] = ['plan']
const DESIGN: readonly ShortcutMode[] = ['design']
const VIEWS: readonly ShortcutMode[] = ['views']
const TWO_D: readonly ShortcutMode[] = ['plan', 'design']

const s = (
  id: string,
  label: string,
  modes: readonly ShortcutMode[],
  keys: readonly Chord[],
  extra?: { macKeys?: readonly Chord[]; note?: string },
): Shortcut => ({ id, label, modes, keys, ...extra })

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    id: 'general',
    title: 'General',
    shortcuts: [
      s('undo', 'Undo', ALL, [['Mod', 'Z']]),
      s('redo', 'Redo', ALL, [['Ctrl', 'Y'], ['Ctrl', 'Shift', 'Z']], { macKeys: [['Mod', 'Shift', 'Z']] }),
      s('mode-plan', 'Plan mode', ALL, [['1']]),
      s('mode-design', 'Design mode', ALL, [['2']]),
      s('mode-views', 'View mode', ALL, [['3']]),
      s('toggle-panels', 'Hide or show all panels', ALL, [['Mod', '\\']]),
      s('back-out', 'Close, back out or clear selection', ALL, [['Esc']], {
        note: 'In order: this sheet, an open panel, hidden panels, one group level, the selection',
      }),
      s('shortcuts', 'Show or hide this sheet', ALL, [['?']]),
    ],
  },
  {
    id: 'tools',
    title: 'Tools',
    shortcuts: [
      s('tool-select', 'Select', TWO_D, [['V']]),
      s('tool-rect', 'Rectangle', PLAN, [['R']]),
      s('tool-solid', 'Solid', PLAN, [['K']]),
      s('tool-pen', 'Pen', PLAN, [['P']]),
      s('tool-cutout', 'Cutout', PLAN, [['X']]),
      s('tool-artboard', 'Artboard', PLAN, [['A']]),
      s('tool-tape', 'Tape', TWO_D, [['M']], { note: 'Press again to leave the tape' }),
      s('ortho', '90° angle lock', PLAN, [['O']]),
      s('pen-undo-point', 'Pen: undo the last point', PLAN, [['Backspace']]),
      s('pen-close', 'Pen: close the polygon', PLAN, [['Enter']]),
      s('tool-cancel', 'Cancel the drag or leave the tool', TWO_D, [['Esc']]),
      s('no-snap', 'Turn off snapping while you draw or drag', TWO_D, [['hold', 'Mod']]),
    ],
  },
  {
    id: 'view',
    title: 'View and zoom',
    shortcuts: [
      s('zoom-in', 'Zoom in', ALL, [['+']]),
      s('zoom-out', 'Zoom out', ALL, [['-']]),
      s('zoom-100', 'Zoom to 100%', ALL, [['0']]),
      s('fit-all', 'Fit all', ALL, [['F'], ['Shift', '1']]),
      s('zoom-selection', 'Zoom to selection', ALL, [['Shift', '2']]),
      s('zoom-wheel', 'Zoom the canvas', TWO_D, [['Mod', 'scroll'], ['pinch']]),
      s('grid', 'Show or hide the grid', TWO_D, [['Mod', "'"]], { note: 'The grid is drawn in Plan mode' }),
      s('walls', 'Walls: off, back only, on', VIEWS, [['W']]),
      s('fit-3d', 'Fit the 3D camera', VIEWS, [['R']]),
      s('copy-3d-png', 'Copy the 3D view as PNG', VIEWS, [['Mod', 'Shift', 'C']]),
      s('walk-move', 'Walk: move', VIEWS, [['W', 'A', 'S', 'D']], {
        note: 'or Arrow keys, while in walk mode',
      }),
      s('walk-run', 'Walk: move faster', VIEWS, [['Shift']], { note: 'hold while moving in walk mode' }),
      s('walk-exit', 'Walk: exit walk mode', VIEWS, [['Esc']], { note: 'while in walk mode' }),
      s('page-next', 'Next page', ALL, [['PageDown']]),
      s('page-prev', 'Previous page', ALL, [['PageUp']]),
    ],
  },
  {
    id: 'edit',
    title: 'Edit',
    shortcuts: [
      s('delete', 'Delete selection', TWO_D, [['Del'], ['Backspace']]),
      s('duplicate', 'Duplicate', TWO_D, [['Mod', 'D']]),
      s('copy-artboard-png', 'Copy the artboard as PNG', TWO_D, [['Mod', 'Shift', 'C']]),
      s('copy', 'Copy furniture', DESIGN, [['Mod', 'C']]),
      s('cut', 'Cut furniture', DESIGN, [['Mod', 'X']]),
      s('paste', 'Paste furniture', DESIGN, [['Mod', 'V']]),
      s('copy-style', 'Copy properties', TWO_D, [['Ctrl', 'Alt', 'C']], { macKeys: [['Mod', 'Alt', 'C']] }),
      s('paste-style', 'Paste properties', TWO_D, [['Ctrl', 'Alt', 'V']], { macKeys: [['Mod', 'Alt', 'V']] }),
      s('rename', 'Rename the selected item', DESIGN, [['Mod', 'R']]),
      s('rename-artboard', 'Rename the focused artboard', TWO_D, [['F2']]),
      s('group', 'Group', DESIGN, [['Mod', 'G']]),
      s('ungroup', 'Ungroup', DESIGN, [['Mod', 'Shift', 'G']]),
      s('back-one', 'Furniture back one step', DESIGN, [['[']]),
      s('front-one', 'Furniture forward one step', DESIGN, [[']']]),
      s('to-back', 'Furniture to back', DESIGN, [['Mod', '[']]),
      s('to-front', 'Furniture to front', DESIGN, [['Mod', ']']]),
    ],
  },
  {
    id: 'selection',
    title: 'Selection',
    shortcuts: [
      s('select-all', 'Select all', TWO_D, [['Mod', 'A']]),
      s('multi-select', 'Add or remove from the selection', TWO_D, [['Shift', 'click']]),
      s('select-in-group', 'Select inside a group', DESIGN, [['Mod', 'click']]),
      s('next-item', 'Next item', DESIGN, [['Tab']]),
      s('prev-item', 'Previous item', DESIGN, [['Shift', 'Tab']]),
      s('enter-group', 'Enter group', DESIGN, [['Enter']]),
      s('exit-group', 'Exit group and select the whole group', DESIGN, [['Shift', 'Enter']]),
      s('nudge', 'Move by 1 cm', DESIGN, [['Arrows']]),
      s('nudge-10', 'Move by 10 cm', DESIGN, [['Shift', 'Arrows']]),
    ],
  },
  {
    id: 'arrange',
    title: 'Arrange',
    shortcuts: [
      s('align-left', 'Align left', DESIGN, [['Alt', 'A']]),
      s('align-right', 'Align right', DESIGN, [['Alt', 'D']]),
      s('align-top', 'Align top', DESIGN, [['Alt', 'W']]),
      s('align-bottom', 'Align bottom', DESIGN, [['Alt', 'S']]),
      s('align-center-h', 'Align centers horizontally', DESIGN, [['Alt', 'H']]),
      s('align-center-v', 'Align centers vertically', DESIGN, [['Alt', 'V']]),
      s('distribute-h', 'Distribute horizontally', DESIGN, [['Shift', 'Alt', 'H']], { macKeys: [['Ctrl', 'Alt', 'H']] }),
      s('distribute-v', 'Distribute vertically', DESIGN, [['Shift', 'Alt', 'V']], { macKeys: [['Ctrl', 'Alt', 'V']] }),
      s('flip-h', 'Flip horizontally', DESIGN, [['Shift', 'H']]),
      s('flip-v', 'Flip vertically', DESIGN, [['Shift', 'V']]),
    ],
  },
  {
    id: 'mouse',
    title: 'Mouse and fields',
    shortcuts: [
      s('pan', 'Pan the canvas', TWO_D, [['Space', 'drag']]),
      s('axis-lock', 'Lock the move to one axis', DESIGN, [['Shift', 'drag']]),
      s('resize-center', 'Resize from the center', DESIGN, [['Alt', 'drag']], { note: 'Drag a resize handle' }),
      s('drag-duplicate', 'Duplicate while you drag', DESIGN, [['Alt', 'drag']], { note: 'Drag the item' }),
      s('rotate-1', 'Rotate in 1° steps', DESIGN, [['Alt', 'drag']], { note: 'Drag the rotate handle' }),
      s('rotate-45', 'Rotate in 45° steps', DESIGN, [['Shift', 'drag']], { note: 'Drag the rotate handle' }),
      s('field-up', 'Number field: increase', ALL, [['Up']], { note: 'Shift steps by 10, Alt by 0.1' }),
      s('field-down', 'Number field: decrease', ALL, [['Down']], { note: 'Shift steps by 10, Alt by 0.1' }),
    ],
  },
]

const MODE_NAME: Record<ShortcutMode, string> = { plan: 'Plan', design: 'Design', views: 'View' }

export const MODE_FILTERS: readonly { value: ShortcutFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'plan', label: 'Plan' },
  { value: 'design', label: 'Design' },
  { value: 'views', label: 'View' },
]

/** True on macOS, iOS and iPadOS. */
export function isMacPlatform(nav?: { platform?: string; userAgent?: string } | null): boolean {
  const n = nav === undefined ? (typeof navigator !== 'undefined' ? navigator : undefined) : (nav ?? undefined)
  return /mac|iphone|ipad/i.test(n?.platform || n?.userAgent || '')
}

/** The tag of a shortcut: `all`, or the list of modes it works in. */
export function modeTag(sc: Shortcut): 'all' | readonly ShortcutMode[] {
  return ALL.every((m) => sc.modes.includes(m)) ? 'all' : sc.modes
}

/** Short visible text of the tag, e.g. "All", "Plan", "Plan, Design". */
export function modeTagLabel(sc: Shortcut): string {
  const tag = modeTag(sc)
  return tag === 'all' ? 'All' : tag.map((m) => MODE_NAME[m]).join(', ')
}

/** The chords of a shortcut on this platform. */
export function chordsFor(sc: Shortcut, mac: boolean): readonly Chord[] {
  return mac && sc.macKeys ? sc.macKeys : sc.keys
}

/** True for a mouse action word such as `drag`; false for a real key. */
export function isActionWord(token: string): boolean {
  return /^[a-z]+$/.test(token)
}

const MAC_GLYPH: Record<string, string> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃' }
const GLYPH: Record<string, string> = { Up: '↑', Down: '↓', Arrows: '←↑↓→', Mod: 'Ctrl', PageDown: 'PgDn', PageUp: 'PgUp' }

/** The text on a keycap. */
export function keyGlyph(token: string, mac: boolean): string {
  if (mac && MAC_GLYPH[token]) return MAC_GLYPH[token]
  return GLYPH[token] ?? token
}

const SPOKEN: Record<string, string> = {
  Esc: 'Escape',
  Del: 'Delete',
  Up: 'Up arrow',
  Down: 'Down arrow',
  Arrows: 'Arrow keys',
  PageDown: 'Page Down',
  PageUp: 'Page Up',
  '+': 'plus',
  '-': 'minus',
  '[': 'left bracket',
  ']': 'right bracket',
  '\\': 'backslash',
  "'": 'apostrophe',
  '?': 'question mark',
  Ctrl: 'Control',
  hold: 'hold',
}

/** The spoken name of a key, for screen readers. */
export function keySpoken(token: string, mac: boolean): string {
  if (token === 'Mod') return mac ? 'Command' : 'Control'
  if (token === 'Alt') return mac ? 'Option' : 'Alt'
  return SPOKEN[token] ?? token
}

/** Spoken chord: "Command Shift Z". */
export function chordSpoken(chord: Chord, mac: boolean): string {
  return chord.map((t) => keySpoken(t, mac)).join(' ')
}

/** Spoken keys of a shortcut: "Control Y, or Control Shift Z". */
export function shortcutSpoken(sc: Shortcut, mac: boolean): string {
  return chordsFor(sc, mac)
    .map((c) => chordSpoken(c, mac))
    .join(', or ')
}

/** Plain text of the keys, used for the search: glyphs and spoken names, plus `alt`/`ctrl` synonyms. */
function keysSearchText(sc: Shortcut, mac: boolean): string {
  const parts: string[] = []
  for (const chord of chordsFor(sc, mac)) {
    for (const t of chord) {
      parts.push(keyGlyph(t, mac), keySpoken(t, mac))
      if (t === 'Mod') parts.push(mac ? 'cmd' : 'ctrl')
      if (t === 'Alt') parts.push('alt', 'option')
    }
  }
  return parts.join(' ')
}

/** Normalised search words: lower case, split on spaces, empty words dropped. */
export function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean)
}

/** Does the shortcut match every word of the query (label, note, group, keys, mode)? */
export function matchesQuery(sc: Shortcut, groupTitle: string, query: string, mac: boolean): boolean {
  const terms = searchTerms(query)
  if (terms.length === 0) return true
  const hay = [sc.label, sc.note ?? '', groupTitle, modeTagLabel(sc), keysSearchText(sc, mac)].join(' ').toLowerCase()
  return terms.every((t) => hay.includes(t))
}

/** Filter the catalog by mode and live search. Groups with no match are dropped. */
export function filterShortcutGroups(
  groups: readonly ShortcutGroup[],
  filter: ShortcutFilter,
  query: string,
  mac: boolean,
): ShortcutGroup[] {
  const out: ShortcutGroup[] = []
  for (const g of groups) {
    const rows = g.shortcuts.filter(
      (sc) => (filter === 'all' || sc.modes.includes(filter)) && matchesQuery(sc, g.title, query, mac),
    )
    if (rows.length > 0) out.push({ ...g, shortcuts: rows })
  }
  return out
}

/** Number of shortcuts in a list of groups. */
export function countShortcuts(groups: readonly ShortcutGroup[]): number {
  return groups.reduce((n, g) => n + g.shortcuts.length, 0)
}
