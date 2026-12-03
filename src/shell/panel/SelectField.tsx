// Custom dropdown with the shared field look. It replaces the native <select> of the desktop
// panels, so the list can carry the Beton & Verre look (0 px radius, no shadow, ink rules) and the
// accent block of the chosen row.
//
// Trigger: a button with the INPUT look (h-8, paper, 1 px rule, ink border on hover, focus and while
// open), role="combobox". Popup: a role="listbox" portal at the viewport position of the trigger,
// because the panels scroll (`overflow-y-auto`) and would clip an in-flow list.
//
// Keyboard (WAI-ARIA select-only combobox): the focus stays on the trigger the whole time and
// `aria-activedescendant` marks the active row. ArrowDown / ArrowUp move (disabled rows are
// skipped, the walk stops at the ends), Home / End jump, Enter / Space choose, Escape gives up,
// Tab leaves, and a printable key typeaheads (500 ms buffer). Every handled key stops its default
// and its propagation, so the global shortcuts of the app (a tool letter, a mode digit, Escape to
// deselect) never also fire; the closed trigger is guarded by its `data-select-field` attribute,
// which the shortcut guards of src/App.tsx, src/features/view3d/View3D.tsx and
// src/features/pages/usePageShortcuts.ts test with `closest` (see `ignoreShortcutTarget`).
//
// `searchable` adds a search box as the first (sticky) row of the popup and moves the focus there
// while the list is open, so the list is filtered as you type (see `filterChoices`): the letters
// are text, so there is no typeahead, and the arrows, Enter and Escape drive the list from the
// box. Home / End stay native there, to move the caret in the query. A field without the flag is
// unchanged.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { HEADING, INPUT } from './styles'
import {
  activeIndexForValue,
  estimatedPopupHeight,
  filterChoices,
  firstEnabledIndex,
  flatOptions,
  isSelectOptionGroup,
  lastEnabledIndex,
  nextEnabledIndex,
  popupPosition,
  typeaheadIndex,
  type FlatOption,
  type PopupPosition,
  type SelectChoice,
} from './selectLogic'

export type { SelectOption, SelectOptionGroup, SelectChoice } from './selectLogic'
export { isSelectOptionGroup } from './selectLogic'

export type SelectFieldProps = {
  /** Value of the chosen option. */
  value: string
  /** Plain options and groups, in display order. */
  options: readonly SelectChoice[]
  /** Called with the value of a chosen option, only when it differs from `value`. */
  onChange: (value: string) => void
  id?: string
  /** Adds a hidden input of that name, so a plain form post still sees the value. */
  name?: string
  ariaLabel?: string
  'aria-label'?: string
  disabled?: boolean
  /** Classes of the trigger. */
  className?: string
  /** `data-testid` of the trigger (the popup only exists while open). */
  testId?: string
  /** Adds a search box as the first row of the popup, which filters the options as you type. */
  searchable?: boolean
}

/** One row of the popup: h-8 on fine pointers, 44 px on coarse ones. */
const ROW = 'flex h-8 min-w-0 items-center gap-2 px-2 text-left text-sm pointer-coarse:h-11'
/** The row under the keyboard. */
const ROW_ON = 'bg-slab-hover text-ink'
/** A row the pointer can land on. */
const ROW_HOVER = 'cursor-pointer hover:bg-slab-hover hover:text-ink'
/** The chosen row: accent tint, ink type and a check mark. */
const ROW_SELECTED = 'bg-accent-tint text-ink'
/** The floating listbox: paper filled, 1 px ink rule, square, over every panel. */
const POPUP_BOX = 'scroll-visible fixed z-50 flex flex-col overflow-y-auto overscroll-contain border border-ink bg-paper'

/** How long a typed run stays a typeahead query, in ms. */
const TYPEAHEAD_MS = 500

/** Look of one row of the listbox: chosen, keyboard active, hoverable, or disabled. */
function rowTone(chosen: boolean, disabled: boolean, active: boolean): string {
  if (chosen) return ROW_SELECTED
  if (disabled) return 'cursor-default opacity-50'
  return `${ROW_HOVER} ${active ? ROW_ON : ''}`
}

/** True while `node` still holds the event target. */
function holds(node: Element | null, target: EventTarget | null): boolean {
  return !!node && !!target && target instanceof Node && node.contains(target)
}

export function SelectField({
  value,
  options,
  onChange,
  id,
  name,
  ariaLabel,
  'aria-label': ariaLabelProp,
  disabled,
  className,
  testId,
  searchable = false,
}: SelectFieldProps) {
  const base = useId()
  const listId = `${base}-listbox`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  /** Index in the flat option list of the row the keyboard and the pointer walk. -1 = none. */
  const [active, setActive] = useState(-1)
  /** Fixed viewport spot of the open listbox; null before it opens. */
  const [pos, setPos] = useState<PopupPosition | null>(null)
  /** Text of the search box of a searchable field. Empty while the field is closed. */
  const [query, setQuery] = useState('')
  /** Typed letters of the current typeahead run, and when the last one arrived. */
  const typed = useRef({ text: '', at: 0 })
  const searchRef = useRef<HTMLInputElement>(null)

  // The trigger label comes from the whole list: a search must never blank the field.
  const everyOption = useMemo(() => flatOptions(options), [options])
  const selected = everyOption.find((o) => o.value === value)
  const label = selected?.label ?? ''
  // What the popup shows: the whole list, or the choices the search keeps. Its flat list is the
  // one index space of the rows and of the keyboard, so a hidden option never shifts a row.
  const shown = useMemo(() => (searchable && query !== '' ? filterChoices(options, query) : options), [options, query, searchable])
  const flat = useMemo(() => flatOptions(shown), [shown])

  const close = (refocus = false) => {
    setOpen(false)
    setPos(null)
    setQuery('')
    if (refocus) triggerRef.current?.focus()
  }

  const openList = () => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    typed.current = { text: '', at: 0 }
    // The search starts empty, so the list that opens is the whole one.
    setQuery('')
    setActive(activeIndexForValue(everyOption, value))
    // The spot is measured once: filtering may shrink the list but must never flip it.
    setPos(popupPosition(rect, { width: window.innerWidth, height: window.innerHeight }, estimatedPopupHeight(options)))
    setOpen(true)
  }

  const choose = (index: number) => {
    const option = flat[index]
    if (!option || option.disabled) return
    close(true)
    if (option.value !== value) onChange(option.value)
  }

  // The floating list closes on a press outside itself and its trigger, and on a scroll (of a
  // panel or of the page) or a resize of anything but its own list: its fixed spot would drift
  // away from the trigger, or the trigger would leave the screen.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (holds(triggerRef.current, e.target) || holds(popupRef.current, e.target)) return
      close()
    }
    const onMove = (e: Event) => {
      if (e.type === 'scroll' && holds(popupRef.current, e.target)) return
      close()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
    // `close` only sets state and focuses the trigger, so the open flag alone drives this effect.
  }, [open])

  // The active row stays visible in the scrolling listbox, like a native select.
  useEffect(() => {
    if (!open || active < 0) return
    popupRef.current?.querySelector<HTMLElement>(`[data-select-option="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  // A searchable list opens with the caret in its search box, so a search starts at once.
  useEffect(() => {
    if (!open || !searchable) return
    searchRef.current?.focus()
  }, [open, searchable])

  /** Stores a new query, and puts the active row on the first enabled option it keeps. */
  const applyQuery = (next: string) => {
    setQuery(next)
    setActive(firstEnabledIndex(flatOptions(filterChoices(options, next))))
  }

  // Keys of the search box: every letter is text (no typeahead), and the arrows and Enter drive
  // the list the way they do on the trigger. Home / End stay native, so they still move the caret
  // inside the typed query instead of jumping to the ends of the list.
  const onSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (disabled) return
    const key = e.key
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (key === 'ArrowDown') {
        setActive(active < 0 ? firstEnabledIndex(flat) : nextEnabledIndex(flat, active, 1))
      } else if (key === 'ArrowUp') {
        setActive(active < 0 ? lastEnabledIndex(flat) : nextEnabledIndex(flat, active, -1))
      } else if (key === 'Enter') {
        choose(active)
      } else {
        close(true)
      }
    } else if (key === 'Tab') {
      // Left native so the focus moves on by itself: the list only closes.
      close()
    }
  }

  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    const key = e.key
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        e.preventDefault()
        e.stopPropagation()
        openList()
      }
      return
    }
    // Every key handled here stops: Escape must not also deselect, and a letter or a digit must
    // not also switch tool or mode.
    const stop = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    if (key === 'ArrowDown') {
      stop()
      setActive(nextEnabledIndex(flat, active, 1))
    } else if (key === 'ArrowUp') {
      stop()
      setActive(nextEnabledIndex(flat, active, -1))
    } else if (key === 'Home') {
      stop()
      setActive(firstEnabledIndex(flat))
    } else if (key === 'End') {
      stop()
      setActive(lastEnabledIndex(flat))
    } else if (key === 'Enter' || key === ' ') {
      stop()
      choose(active)
    } else if (key === 'Escape') {
      stop()
      close(true)
    } else if (key === 'Tab') {
      // Let the focus move on to the next field.
      close()
    } else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      stop()
      const now = Date.now()
      const run = typed.current
      const text = now - run.at <= TYPEAHEAD_MS ? run.text + key : key
      typed.current = { text, at: now }
      setActive(typeaheadIndex(flat, text, active))
    }
  }

  // One row of the listbox. `at` is the index of the option in the flat list, which is also the
  // index the keyboard walks, so a group header never shifts the row after it.
  const row = (option: FlatOption, at: number) => {
    const chosen = option.value === value
    return (
      <div
        key={`${at}-${option.value}`}
        id={`${base}-opt-${at}`}
        role="option"
        aria-selected={chosen}
        aria-disabled={option.disabled || undefined}
        data-select-option={at}
        // A press on a row must not move the focus away from the trigger.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => choose(at)}
        className={`${ROW} ${rowTone(chosen, option.disabled === true, at === active)}`}
      >
        <span className="min-w-0 flex-1 truncate">{option.label}</span>
        {chosen && <Check size={14} strokeWidth={1.25} aria-hidden="true" className="shrink-0 text-ink" />}
      </div>
    )
  }

  /** Index in the flat list of the first option of the choice at `choiceIndex`. */
  const startOf = (choiceIndex: number) =>
    shown.slice(0, choiceIndex).reduce((n, choice) => n + (isSelectOptionGroup(choice) ? choice.options.length : 1), 0)

  const rows = shown.map((choice, i) => {
    const start = startOf(i)
    return isSelectOptionGroup(choice) ? (
      <div key={`g-${i}`} role="group" aria-labelledby={`${base}-group-${i}`}>
        <div id={`${base}-group-${i}`} className={`${HEADING} px-2 pt-2 pb-1`}>
          {choice.group}
        </div>
        {choice.options.map((option, j) =>
          row({ value: option.value, label: option.label, disabled: option.disabled, group: choice.group }, start + j),
        )}
      </div>
    ) : (
      row({ value: choice.value, label: choice.label, disabled: choice.disabled }, start)
    )
  })

  /** Reader name of the search box, taken from the field name when the field has one. */
  const named = ariaLabel ?? ariaLabelProp
  const searchLabel = named ? `Search ${named}` : 'Search options'

  // The search box, the first row of a searchable list. It sticks at the top of the scrolling
  // box and draws its own rule, so the options scroll under it. shrink-0: the popup is a flex column
  // with a max height, and a long list must not squeeze the row.
  const searchRow = (
    <div className="sticky top-0 z-10 flex h-10 shrink-0 items-center gap-2 border-b border-rule bg-paper px-2.5 pointer-coarse:h-14">
      <Search size={16} strokeWidth={1.25} aria-hidden="true" className="shrink-0 text-ink-3" />
      <input
        ref={searchRef}
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${base}-opt-${active}` : undefined}
        aria-label={searchLabel}
        value={query}
        autoComplete="off"
        spellCheck={false}
        data-select-search=""
        onChange={(e) => applyQuery(e.target.value)}
        onKeyDown={onSearchKeyDown}
        className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
        placeholder="Search…"
      />
    </div>
  )

  const listbox =
    open && pos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popupRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel ?? ariaLabelProp}
            className={searchable ? `${POPUP_BOX} scroll-pt-10 pointer-coarse:scroll-pt-14` : POPUP_BOX}
            style={{
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              ...(pos.below ? { top: pos.top } : { bottom: pos.bottom }),
            }}
          >
            {searchable && searchRow}
            {rows}
            {searchable && rows.length === 0 && <div className="px-2 py-2 text-sm text-ink-3">No match</div>}
          </div>,
          document.body,
        )
      : null

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={!searchable && open && active >= 0 ? `${base}-opt-${active}` : undefined}
        aria-label={ariaLabel ?? ariaLabelProp}
        disabled={disabled}
        data-select-field=""
        data-testid={testId}
        onClick={() => (open ? close(true) : openList())}
        onKeyDown={onKeyDown}
        className={`${INPUT} flex items-center justify-between gap-1 text-left ${open ? 'border-ink' : ''} ${className ?? ''}`}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronDown
          size={14}
          strokeWidth={1.25}
          aria-hidden="true"
          className={`shrink-0 text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {name !== undefined && <input type="hidden" name={name} value={value} />}
      {listbox}
    </>
  )
}
