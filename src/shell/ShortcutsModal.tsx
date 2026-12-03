// Keyboard shortcuts modal. Beton & Verre: square, no shadow, hairline rules, mono keycaps.
// Fixed header (title, search, mode filter) and footer; only the body scrolls.
import { useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Mode } from './uiStore'
import { IconButton } from './panel/IconButton'
import { Segmented } from './panel/Segmented'
import { useDialogFocus } from './useDialogFocus'
import {
  MODE_FILTERS,
  SHORTCUT_GROUPS,
  chordsFor,
  countShortcuts,
  filterShortcutGroups,
  isActionWord,
  isMacPlatform,
  keyGlyph,
  modeTag,
  modeTagLabel,
  shortcutSpoken,
  type Chord,
  type Shortcut,
  type ShortcutFilter,
  type ShortcutGroup,
} from './shortcuts'

const KEYCAP =
  'inline-flex min-w-6 items-center justify-center whitespace-nowrap border border-rule bg-paper px-1.5 py-0.5 font-mono text-xs text-ink'

function ChordView({ chord, mac }: { chord: Chord; mac: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {chord.map((token, i) =>
        isActionWord(token) ? (
          <span key={i} className="whitespace-nowrap text-xs text-ink-3" aria-hidden="true">
            {token}
          </span>
        ) : (
          <kbd key={i} className={KEYCAP} aria-hidden="true">
            {keyGlyph(token, mac)}
          </kbd>
        ),
      )}
    </span>
  )
}

function Row({ sc, mac }: { sc: Shortcut; mac: boolean }) {
  const chords = chordsFor(sc, mac)
  const tag = modeTag(sc)
  return (
    <li className="flex items-start justify-between gap-3 py-1" data-shortcut={sc.id} data-modes={tag === 'all' ? 'all' : tag.join(' ')}>
      <span className="min-w-0 text-ink-2">
        {sc.label}
        {tag !== 'all' && (
          <span className="ml-1.5 whitespace-nowrap text-xs text-ink-3">
            <span className="sr-only">Works in </span>
            {modeTagLabel(sc)}
          </span>
        )}
        {sc.note && <span className="block text-xs text-ink-3">{sc.note}</span>}
      </span>
      <span className="flex shrink-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1 whitespace-nowrap">
        {chords.map((chord, i) => (
          <span key={i} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            {i > 0 && (
              <span className="text-xs text-ink-3" aria-hidden="true">
                or
              </span>
            )}
            <ChordView chord={chord} mac={mac} />
          </span>
        ))}
        <span className="sr-only">{shortcutSpoken(sc, mac)}</span>
      </span>
    </li>
  )
}

function Group({ group, mac, idBase }: { group: ShortcutGroup; mac: boolean; idBase: string }) {
  const headingId = `${idBase}-group-${group.id}`
  return (
    <section aria-labelledby={headingId} className="mb-5 break-inside-avoid">
      <h3 id={headingId} className="mb-1 border-b border-rule-hair pb-1 text-xs font-semibold text-ink">
        {group.title}
      </h3>
      <ul>
        {group.shortcuts.map((sc) => (
          <Row key={sc.id} sc={sc} mac={mac} />
        ))}
      </ul>
    </section>
  )
}

export type ShortcutsModalProps = {
  /** The current mode: the mode filter starts there. */
  mode: Mode
  onClose: () => void
  /** Force the platform (tests). Detected from the browser by default. */
  mac?: boolean
  /** Start values (tests, server render). */
  initialFilter?: ShortcutFilter
  initialQuery?: string
}

/** Cheat-sheet modal. Esc clears a non-empty search first, then closes. */
export function ShortcutsModal({ mode, onClose, mac: macProp, initialFilter, initialQuery = '' }: ShortcutsModalProps) {
  const mac = macProp ?? isMacPlatform()
  const idBase = useId()
  const titleId = `${idBase}-title`
  const dialogRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [filter, setFilter] = useState<ShortcutFilter>(initialFilter ?? mode)
  const [query, setQuery] = useState(initialQuery)
  useDialogFocus(true, dialogRef)

  const groups = filterShortcutGroups(SHORTCUT_GROUPS, filter, query, mac)
  const count = countShortcuts(groups)
  const searching = query.trim() !== ''

  const reset = () => {
    setQuery('')
    setFilter('all')
    searchRef.current?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape') return
    // Stop here: the global handler must not also run (it would close the sheet a second time).
    e.preventDefault()
    e.stopPropagation()
    if (query !== '') {
      setQuery('')
      return
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" data-testid="shortcuts-modal">
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 bg-[var(--scrim)]"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="glass-overlay anim-wipe-down relative flex max-h-[min(85dvh,760px)] w-full max-w-3xl flex-col border border-ink! text-sm text-ink"
      >
        <header className="shrink-0 border-b border-rule-hair p-4 pr-14">
          <h2 id={titleId} className="mb-3 text-base font-semibold text-ink">
            Keyboard shortcuts
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shortcuts"
              aria-label="Search shortcuts"
              autoComplete="off"
              spellCheck={false}
              className="h-8 min-w-0 flex-1 rounded-none border border-rule bg-paper px-2 text-sm text-ink placeholder:text-ink-4 pointer-coarse:h-11"
            />
            <Segmented
              ariaLabel="Filter by mode"
              size="sm"
              // A dialog keeps sentence case: no mono caps and no positive tracking here.
              typography="sans"
              className="sm:w-64"
              options={MODE_FILTERS.map((f) => ({ value: f.value, label: f.label }))}
              value={filter}
              onChange={(v) => setFilter(v as ShortcutFilter)}
            />
          </div>
          {/* After the search in the DOM, so focus lands on the search, not on Close. */}
          <div className="absolute right-2 top-2">
            <IconButton label="Close" icon={<X size={16} />} onClick={onClose} />
          </div>
        </header>

        <div
          tabIndex={0}
          role="region"
          aria-label="Shortcut list"
          data-testid="shortcuts-body"
          className="min-h-0 flex-1 overflow-y-auto p-4 pb-0 md:columns-2 md:gap-x-8"
        >
          {groups.map((g) => (
            <Group key={g.id} group={g} mac={mac} idBase={idBase} />
          ))}
          {groups.length === 0 && (
            <div role="status" data-testid="shortcuts-empty" className="py-8 text-center text-ink-2 md:col-span-2">
              <p>{searching ? `No shortcuts match “${query.trim()}”.` : 'No shortcuts in this mode.'}</p>
              <button
                type="button"
                onClick={reset}
                className="mt-3 h-8 border border-rule bg-transparent px-3 text-sm text-ink hover:bg-slab-hover active:bg-slab-press pointer-coarse:h-11"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-rule-hair px-4 py-2 text-xs text-ink-3">
          <span aria-live="polite" data-testid="shortcuts-count">
            {count} {count === 1 ? 'shortcut' : 'shortcuts'}
          </span>
          <span>
            <kbd className="font-mono text-ink-2">Esc</kbd> to close · <kbd className="font-mono text-ink-2">?</kbd> to toggle
          </span>
        </footer>
      </div>
    </div>
  )
}
