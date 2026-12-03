// Unit tests of the pure dropdown logic (src/shell/panel/selectLogic.ts): the flat option list of
// plain options and groups, the search filter of a searchable field, the keyboard walk (next /
// previous enabled, Home / End, typeahead) and the viewport position of the floating listbox. No
// DOM is involved, so each rule is checked directly.
import { describe, expect, it } from 'vitest'
import {
  POPUP_EDGE,
  POPUP_GAP,
  POPUP_MAX_HEIGHT,
  POPUP_MIN_WIDTH,
  activeIndexForValue,
  estimatedPopupHeight,
  filterChoices,
  firstEnabledIndex,
  flatOptions,
  isSelectOptionGroup,
  lastEnabledIndex,
  nextEnabledIndex,
  normalizeSearch,
  popupPosition,
  typeaheadIndex,
  type SelectChoice,
} from './selectLogic'

const GROUPED: readonly SelectChoice[] = [
  { group: 'Beds', options: [{ value: 'bed', label: 'Bed' }, { value: 'cot', label: 'Baby cot' }] },
  { value: 'plain', label: 'Plain option' },
  { group: 'Rugs', options: [{ value: 'rug', label: 'Rug', disabled: true }, { value: 'runner', label: 'Runner' }] },
]

describe('flatOptions', () => {
  it('flattens the groups in display order and keeps the group name', () => {
    const flat = flatOptions(GROUPED)
    expect(flat.map((o) => o.value)).toEqual(['bed', 'cot', 'plain', 'rug', 'runner'])
    expect(flat.map((o) => o.label)).toEqual(['Bed', 'Baby cot', 'Plain option', 'Rug', 'Runner'])
    expect(flat[0].group).toBe('Beds')
    expect(flat[2].group).toBeUndefined()
    expect(flat[3].group).toBe('Rugs')
    // A disabled option keeps its flag.
    expect(flat[3].disabled).toBe(true)
    expect(flat[4].disabled).toBeUndefined()
  })

  it('gives an empty list for no choices', () => {
    expect(flatOptions([])).toEqual([])
  })
})

describe('enabled index walk', () => {
  const OPTIONS = flatOptions(GROUPED)

  it('finds the first and last enabled option, skipping a disabled edge', () => {
    expect(firstEnabledIndex(OPTIONS)).toBe(0)
    expect(lastEnabledIndex(OPTIONS)).toBe(4)
    // A disabled last option is skipped by lastEnabledIndex.
    expect(lastEnabledIndex([{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }])).toBe(0)
    expect(firstEnabledIndex([{ value: 'a', label: 'A', disabled: true }])).toBe(-1)
    expect(firstEnabledIndex([])).toBe(-1)
    expect(lastEnabledIndex([])).toBe(-1)
  })

  it('skips a disabled option and stops at the ends', () => {
    // Rug (index 3) is disabled: down from Baby cot (1) lands on Plain option (2), then Runner (4).
    expect(nextEnabledIndex(OPTIONS, 2, 1)).toBe(4)
    expect(nextEnabledIndex(OPTIONS, 1, 1)).toBe(2)
    // The walk stops at the ends instead of wrapping around.
    expect(nextEnabledIndex(OPTIONS, 4, 1)).toBe(4)
    expect(nextEnabledIndex(OPTIONS, 0, -1)).toBe(0)
    // Up from Runner (4) skips the disabled Rug (3) and lands on Plain option (2).
    expect(nextEnabledIndex(OPTIONS, 4, -1)).toBe(2)
  })

  it('opens on the selected option, else on the first enabled one', () => {
    expect(activeIndexForValue(OPTIONS, 'cot')).toBe(1)
    expect(activeIndexForValue(OPTIONS, 'nope')).toBe(0)
    expect(activeIndexForValue([{ value: 'a', label: 'A', disabled: true }], 'nope')).toBe(-1)
  })
})

describe('typeaheadIndex', () => {
  const OPTIONS = flatOptions(GROUPED)

  it('moves to the next option whose label starts with the typed text', () => {
    // From nothing active: the first match of "r" is Rug, which is disabled, so Runner (4).
    expect(typeaheadIndex(OPTIONS, 'r', -1)).toBe(4)
    // From Runner, "b" wraps around the list and finds Bed (0).
    expect(typeaheadIndex(OPTIONS, 'b', 4)).toBe(0)
    // A longer run narrows the match: "bab" only fits Baby cot (1).
    expect(typeaheadIndex(OPTIONS, 'bab', 0)).toBe(1)
  })

  it('is case-insensitive and never jumps when nothing matches', () => {
    expect(typeaheadIndex(OPTIONS, 'RUN', 0)).toBe(4)
    expect(typeaheadIndex(OPTIONS, 'zzz', 2)).toBe(2)
    expect(typeaheadIndex(OPTIONS, '', 2)).toBe(2)
    expect(typeaheadIndex([], 'a', -1)).toBe(-1)
  })
})

describe('estimatedPopupHeight', () => {
  it('counts one row per option, a shorter header per group, and no border', () => {
    expect(estimatedPopupHeight([])).toBe(0)
    expect(estimatedPopupHeight([{ value: 'a', label: 'A' }])).toBe(32)
    // Two options and two groups: 2 x 32 + 2 x 25.
    expect(estimatedPopupHeight(GROUPED)).toBe(5 * 32 + 2 * 25)
  })
})

describe('popupPosition', () => {
  const VIEWPORT = { width: 1000, height: 800 }
  /** A trigger 300 px wide at x = 300, from y = 100 to y = 132 (a 32 px field). */
  const ANCHOR = { top: 100, bottom: 132, left: 300, width: 300 }

  it('opens below the trigger, as wide as it, when there is room', () => {
    const pos = popupPosition(ANCHOR, VIEWPORT, 200)
    expect(pos.below).toBe(true)
    expect(pos.top).toBe(132 + POPUP_GAP)
    expect(pos.left).toBe(300)
    expect(pos.width).toBe(300)
    expect(pos.maxHeight).toBe(200)
  })

  it('gives a narrow trigger a list of at least the minimum width', () => {
    const pos = popupPosition({ top: 100, bottom: 132, left: 300, width: 120 }, VIEWPORT, 200)
    expect(pos.width).toBe(POPUP_MIN_WIDTH)
    expect(pos.left).toBe(300)
  })

  it('flips above the trigger when the room below is too small', () => {
    const low = { top: 700, bottom: 732, left: 300, width: 200 }
    const pos = popupPosition(low, VIEWPORT, 900)
    expect(pos.below).toBe(false)
    // The bottom edge sits one gap above the trigger, so the list grows upward.
    expect(pos.bottom).toBe(800 - 700 + POPUP_GAP)
    // There is more room above than below, so the list keeps its full height up there.
    expect(pos.maxHeight).toBe(POPUP_MAX_HEIGHT)
  })

  it('never gets taller than the maximum, and never leaves the viewport', () => {
    const pos = popupPosition(ANCHOR, VIEWPORT, 900)
    expect(pos.maxHeight).toBe(POPUP_MAX_HEIGHT)
    // A trigger near the right edge keeps its list inside the viewport.
    const right = { top: 100, bottom: 132, left: 950, width: 300 }
    const clamped = popupPosition(right, VIEWPORT, 200)
    expect(clamped.width).toBe(300)
    expect(clamped.left).toBe(1000 - 300 - POPUP_EDGE)
  })

  it('narrows the list to a narrow viewport and keeps the left edge', () => {
    const narrow = popupPosition({ top: 10, bottom: 42, left: 90, width: 400 }, { width: 320, height: 640 }, 200)
    expect(narrow.width).toBe(320 - 2 * POPUP_EDGE)
    expect(narrow.left).toBe(POPUP_EDGE)
  })

  it('never lets a tall list overflow the room it has', () => {
    // A short viewport where neither side fits the whole list: the bigger room wins and the list
    // is clamped to it.
    const pos = popupPosition({ top: 40, bottom: 72, left: 10, width: 100 }, { width: 400, height: 300 }, 280)
    expect(pos.below).toBe(true)
    expect(pos.maxHeight).toBe(300 - 72 - POPUP_GAP - POPUP_EDGE)
  })

  it('keeps a list with no room at all at zero height instead of a negative one', () => {
    const pos = popupPosition({ top: 8, bottom: 40, left: 10, width: 100 }, { width: 400, height: 50 }, 200)
    expect(pos.maxHeight).toBe(0)
  })
})

describe('isSelectOptionGroup', () => {
  it('tells a group from a plain option', () => {
    expect(isSelectOptionGroup({ group: 'Beds', options: [] })).toBe(true)
    expect(isSelectOptionGroup({ value: 'bed', label: 'Bed' })).toBe(false)
  })
})

describe('normalizeSearch', () => {
  it('folds case and drops the accents', () => {
    expect(normalizeSearch('Café')).toBe('cafe')
    expect(normalizeSearch('ÉCLAIR')).toBe('eclair')
    expect(normalizeSearch('Kitchen')).toBe('kitchen')
    expect(normalizeSearch('')).toBe('')
  })
})

describe('filterChoices', () => {
  const CATALOGUE: readonly SelectChoice[] = [
    { group: 'Kitchen', options: [{ value: 'sink', label: 'Sink' }, { value: 'fridge', label: 'Réfrigérateur' }] },
    { value: 'Bed', label: 'Bed' },
    { group: 'Rugs', options: [{ value: 'rug', label: 'Rug', disabled: true }, { value: 'runner', label: 'Runner' }] },
  ]

  it('keeps everything, untouched, for an empty query', () => {
    expect(filterChoices(CATALOGUE, '')).toEqual(CATALOGUE)
    expect(filterChoices(CATALOGUE, '   ')).toEqual(CATALOGUE)
  })

  it('matches the label, without case or accents', () => {
    expect(filterChoices(CATALOGUE, 'sink')).toEqual([{ group: 'Kitchen', options: [{ value: 'sink', label: 'Sink' }] }])
    expect(filterChoices(CATALOGUE, 'REFRIGERATEUR')).toEqual([
      { group: 'Kitchen', options: [{ value: 'fridge', label: 'Réfrigérateur' }] },
    ])
    // A plain option keeps its own shape.
    expect(filterChoices(CATALOGUE, 'bed')).toEqual([{ value: 'Bed', label: 'Bed' }])
  })

  it('keeps the whole group when its name matches', () => {
    expect(filterChoices(CATALOGUE, 'kitchen')).toEqual([
      { group: 'Kitchen', options: [{ value: 'sink', label: 'Sink' }, { value: 'fridge', label: 'Réfrigérateur' }] },
    ])
  })

  it('drops a group with no matching option, with its header', () => {
    // "run" fits only Runner: the Kitchen group and the plain Bed are both gone.
    expect(filterChoices(CATALOGUE, 'run')).toEqual([{ group: 'Rugs', options: [{ value: 'runner', label: 'Runner' }] }])
    expect(filterChoices(CATALOGUE, 'zzz')).toEqual([])
  })

  it('keeps one index space: the flat list of the kept choices is what the rows and keys walk', () => {
    const flat = flatOptions(filterChoices(CATALOGUE, 'kitchen'))
    expect(flat.map((o) => o.label)).toEqual(['Sink', 'Réfrigérateur'])
    expect(firstEnabledIndex(flat)).toBe(0)
    expect(nextEnabledIndex(flat, 0, 1)).toBe(1)
    expect(lastEnabledIndex(flat)).toBe(1)
  })
})
