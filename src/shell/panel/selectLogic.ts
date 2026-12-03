// Pure logic of the custom dropdown (SelectField): the flat option list of plain options and
// groups, the search filter of a searchable field, the keyboard walk (next / previous enabled,
// Home / End, typeahead) and the viewport position of the floating listbox. No DOM access here,
// so every rule is unit-tested directly.

/** One choice of a dropdown: a plain option, with an optional disabled flag. */
export type SelectOption = { value: string; label: string; disabled?: boolean }

/** Options under one group label (the header row of the popup). */
export type SelectOptionGroup = { group: string; options: readonly SelectOption[] }

/** One choice of a dropdown: a plain option, or a group of options. */
export type SelectChoice = SelectOption | SelectOptionGroup

/** True when the choice is a group, not a plain option. */
export function isSelectOptionGroup(choice: SelectChoice): choice is SelectOptionGroup {
  return 'group' in choice
}

/** One option of the flat, display-ordered list of a dropdown (the groups are flattened). */
export type FlatOption = { value: string; label: string; disabled?: boolean; group?: string }

/**
 * The text a search compares: lower case and without accents, so "Café" and "cafe" both match
 * "CAFE". `NFD` splits a letter from its diacritics, and the `\p{Diacritic}` filter drops them.
 */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * The choices a search keeps, in display order. An option matches when its label holds the query,
 * or when the name of its group holds it (so typing "kitchen" keeps the whole Kitchen group). A
 * group with no matching option is dropped with its header. An empty query keeps everything as is.
 */
export function filterChoices(choices: readonly SelectChoice[], query: string): SelectChoice[] {
  const needle = normalizeSearch(query.trim())
  if (needle === '') return choices.slice()
  const matches = (text: string) => normalizeSearch(text).includes(needle)
  const out: SelectChoice[] = []
  for (const choice of choices) {
    if (isSelectOptionGroup(choice)) {
      const options = matches(choice.group) ? choice.options.slice() : choice.options.filter((o) => matches(o.label))
      if (options.length > 0) out.push({ group: choice.group, options })
    } else if (matches(choice.label)) {
      out.push(choice)
    }
  }
  return out
}

/**
 * Every option of `choices` in display order, groups flattened and marked with their group name.
 * This is the single index space of the keyboard: the option at index 3 of the flat list is the
 * option at index 3 of `flatOptions`, whether it sits in a group or not.
 */
export function flatOptions(choices: readonly SelectChoice[]): FlatOption[] {
  const out: FlatOption[] = []
  for (const choice of choices) {
    if (isSelectOptionGroup(choice)) {
      for (const option of choice.options) {
        out.push({ value: option.value, label: option.label, disabled: option.disabled, group: choice.group })
      }
    } else {
      out.push({ value: choice.value, label: choice.label, disabled: choice.disabled })
    }
  }
  return out
}

/** Index of the first enabled option, or -1 when every option is disabled (or the list is empty). */
export function firstEnabledIndex(options: readonly FlatOption[]): number {
  return options.findIndex((o) => !o.disabled)
}

/** Index of the last enabled option, or -1 when every option is disabled (or the list is empty). */
export function lastEnabledIndex(options: readonly FlatOption[]): number {
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i].disabled) return i
  }
  return -1
}

/**
 * The enabled option `step` rows after `from` (+1 down, -1 up). The walk skips disabled options and
 * stops at the ends: it returns `from` when there is no enabled option further on.
 */
export function nextEnabledIndex(options: readonly FlatOption[], from: number, step: 1 | -1): number {
  for (let i = from + step; i >= 0 && i < options.length; i += step) {
    if (!options[i].disabled) return i
  }
  return from
}

/** The option to make active when the list opens: the selected one, else the first enabled one. */
export function activeIndexForValue(options: readonly FlatOption[], value: string): number {
  const at = options.findIndex((o) => o.value === value)
  return at >= 0 ? at : firstEnabledIndex(options)
}

/**
 * The next enabled option after `from` whose label starts with `text` (case-insensitive), wrapping
 * around the list once. Returns `from` when nothing matches, so the active row never jumps away.
 */
export function typeaheadIndex(options: readonly FlatOption[], text: string, from: number): number {
  const needle = text.trim().toLowerCase()
  if (needle === '' || options.length === 0) return from
  const start = from < 0 ? -1 : from
  for (let step = 1; step <= options.length; step++) {
    const i = (start + step) % options.length
    const option = options[i]
    if (!option.disabled && option.label.toLowerCase().startsWith(needle)) return i
  }
  return from
}

/** Gap between the trigger and the popup, in px. */
export const POPUP_GAP = 4

/** Margin the popup keeps from every viewport edge, in px. */
export const POPUP_EDGE = 8

/** Tallest the popup gets before it scrolls, in px. */
export const POPUP_MAX_HEIGHT = 480

/** Narrowest the popup gets, in px: a narrow trigger still gets a list wide enough to read. */
export const POPUP_MIN_WIDTH = 240

/** Height of one option row (h-8) and of one 1 px border of the box, in px. */
const OPTION_HEIGHT = 32
/** Height of one group header row, in px. */
const GROUP_HEIGHT = 25

/** Height the popup would like before it is clamped to the viewport: rows plus group headers. */
export function estimatedPopupHeight(choices: readonly SelectChoice[]): number {
  let height = 0
  for (const choice of choices) {
    if (isSelectOptionGroup(choice)) height += GROUP_HEIGHT + choice.options.length * OPTION_HEIGHT
    else height += OPTION_HEIGHT
  }
  return height
}

/** The box of a trigger in the viewport: `getBoundingClientRect()` gives these four numbers. */
export type AnchorRect = { top: number; bottom: number; left: number; width: number }

/** The viewport size the popup must fit in. */
export type ViewportSize = { width: number; height: number }

/**
 * Where the floating listbox goes. It is as wide as the trigger (at least `POPUP_MIN_WIDTH`), drops below it, flips above it when
 * the room below is the smaller of the two, and keeps `POPUP_EDGE` from the viewport edges. The
 * result is a `position: fixed` box: `top` when it drops, `bottom` when it flips (so it grows up
 * from the trigger without measuring its height).
 */
export type PopupPosition = {
  /** True when the list drops below the trigger, false when it flips above it. */
  below: boolean
  left: number
  width: number
  maxHeight: number
  /** Distance from the viewport top, used when `below`. */
  top: number
  /** Distance from the viewport bottom, used when the list flips above. */
  bottom: number
}

export function popupPosition(anchor: AnchorRect, viewport: ViewportSize, contentHeight = POPUP_MAX_HEIGHT): PopupPosition {
  const width = Math.max(0, Math.min(Math.max(anchor.width, POPUP_MIN_WIDTH), viewport.width - 2 * POPUP_EDGE))
  const left = Math.min(Math.max(POPUP_EDGE, anchor.left), Math.max(POPUP_EDGE, viewport.width - width - POPUP_EDGE))
  const wanted = Math.max(0, Math.min(contentHeight, POPUP_MAX_HEIGHT))
  const roomBelow = viewport.height - anchor.bottom - POPUP_GAP - POPUP_EDGE
  const roomAbove = anchor.top - POPUP_GAP - POPUP_EDGE
  const below = roomBelow >= wanted || roomBelow >= roomAbove
  const maxHeight = Math.max(0, Math.min(wanted, below ? roomBelow : roomAbove))
  const top = Math.max(POPUP_EDGE, anchor.bottom + POPUP_GAP)
  const bottom = Math.max(POPUP_EDGE, viewport.height - anchor.top + POPUP_GAP)
  return { below, left, width, maxHeight, top, bottom }
}
