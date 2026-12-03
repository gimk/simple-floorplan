// Beton Brut Zine: one look for every sidebar block, field and button.
// Light mode, raw brutalism: 0 px radius, no shadows, no dark: variants.
// A panel is one slab. Sections are separated by full-width 1 px ink rules, rows by hairlines.
// Tokens come from the @theme block of src/index.css (ink, paper, slab, rule, accent ...).
// Focus rings are NOT repeated here: the base layer of src/index.css draws the app-wide
// :focus-visible outline on button, input, select, textarea, summary and [tabindex].
// Touch targets: h-8 (32 px) on fine pointers, `pointer-coarse:h-11` (44 px) on coarse ones.
// Type scale: 11 px uppercase micro headers, 12 px labels and hints, 13/14 px body.

/** The slab of a panel section: no card box, no radius, no border-in-border. */
export const PANEL_CARD = 'rounded-none bg-transparent text-sm text-ink'

/** Section padding (horizontal and vertical). */
export const SECTION_PAD = 'px-3 py-3'

/** Gap between the rows inside a section body. */
export const ROW_GAP = 'gap-2'

/** Gap between a label and its field, or a field and its hint. */
export const FIELD_GAP = 'gap-1'

/** One selectable row inside a section. Same padding and border when selected, so nothing moves. */
export const ROW = 'rounded-none border p-2'
export const ROW_OFF = 'border-transparent hover:bg-slab-hover'
export const ROW_ON = 'border-ink bg-accent-tint'

/** Uppercase micro header of a section. */
export const HEADING = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3'

/** One inspector label: 12 px, medium weight. */
export const LABEL = 'text-xs font-medium text-ink-2'

/** One muted/help colour. */
export const MUTED = 'text-xs text-ink-3'

/** A hint line under a label: same 12 px, regular weight, one step quieter. */
export const HINT = 'text-xs font-normal text-ink-3'

/** Text/number/select input: square, paper fill, 1 px rule, ink on hover and focus. */
export const INPUT =
  'h-8 w-full min-w-0 rounded-none border border-rule bg-paper px-2 text-sm text-ink placeholder:text-ink-3 hover:border-ink focus:border-ink disabled:opacity-50 pointer-coarse:h-11'

/** Numeric input: same as INPUT with mono tabular digits. */
export const INPUT_NUM = `${INPUT} font-mono tabular-nums`

/** Added to an input whose current text is rejected. */
export const INPUT_INVALID = 'border-danger'

/** Input drawn inside a group that owns the border (so a unit chip can sit in the field). */
export const INPUT_BARE =
  'h-full min-h-8 w-full min-w-0 flex-1 rounded-none bg-transparent px-2 text-sm text-ink outline-none placeholder:text-ink-3 focus-visible:outline-none pointer-coarse:min-h-11'

/** Bordered wrapper of a bare input: ink border on hover and focus, danger when invalid. */
export const inputGroup = (invalid: boolean) =>
  `flex h-8 items-center rounded-none border bg-paper pointer-coarse:h-11 ${
    invalid ? 'border-danger' : 'border-rule hover:border-ink focus-within:border-ink'
  }`

/** Bordered action button (ghost/bar): square, quiet, slab hover and press. */
export const BTN =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap text-center [&>svg]:shrink-0 rounded-none border border-rule bg-transparent px-2.5 text-sm leading-none text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-50 pointer-coarse:h-11'

/** Filled primary action button: ink on paper. */
export const BTN_PRIMARY =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap text-center [&>svg]:shrink-0 rounded-none border border-ink bg-ink px-2.5 text-sm leading-none font-medium text-paper hover:bg-ink-2 disabled:opacity-50 pointer-coarse:h-11'

/** Danger action button (delete): crisp danger border and text. */
export const BTN_DANGER =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap text-center [&>svg]:shrink-0 rounded-none border border-danger bg-transparent px-2.5 text-sm leading-none font-medium text-danger hover:bg-danger/10 disabled:opacity-50 pointer-coarse:h-11'

/** Inline error text under a field. */
export const ERROR = 'text-xs text-danger'

/** Mono uppercase micro type: the one type voice of a bar cell, a chip and a keycap. */
export const MONO_CAPS = 'font-mono text-[11px] uppercase tracking-[0.06em]'

/** Armed (selected) chip or cell: a solid international orange block, ink type. */
export const ON_ARMED = 'bg-accent font-semibold text-ink'

/** Pressed toggle: a 2 px accent bar under the glyph, inset slab, ink type. */
export const PRESSED = 'border-b-2 border-b-accent bg-slab-inset text-ink'

/** One cell of an action bar (ActionBar): 32 px on fine pointers, 44 px on coarse ones. */
export const BAR_CELL =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap px-2 font-mono text-[11px] uppercase tracking-[0.06em] leading-none pointer-coarse:h-11 disabled:opacity-50'

/** Value state colours: grey estimated, green measured, amber mismatch, accent solved. */
export const MEASURED_TEXT = 'text-success'
export const MEASURED_FILL = 'fill-success'
/** A measured value the plan does not fit: amber, with the "~" of the text (documentation/agent-guide.md). */
export const MISMATCH_TEXT = 'text-warning'
export const MISMATCH_FILL = 'fill-warning'
export const MISMATCH_HEX = '#8C5200'
export const ESTIMATED_TEXT = 'text-ink-3'
export const ESTIMATED_FILL = 'fill-ink-3'
export const SOLVED_TEXT = 'text-accent-bright'
export const SOLVED_FILL = 'fill-accent'
export const SOLVED_STROKE = 'stroke-accent'
export const SOLVED_BG = 'bg-accent-tint'
export const SOLVED_BORDER = 'border-accent'
export const SOLVED_ACCENT = 'accent-accent'
export const SOLVED_HEX = '#FF3B00'
