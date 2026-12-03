// Segmented control: a radio group (role="radiogroup") with one role="radio" per choice,
// `aria-checked` on the active one. Used for wall type, element kind, units and the app mode.
//
// Keyboard (WAI-ARIA radio group): the checked radio is the single tab stop; Left/Up and
// Right/Down move the selection to the previous/next enabled choice, Home/End jump to the
// first/last one. The focus follows the new choice, so the arrow keys work in one press.
//
// Two looks, one behaviour:
//   default  — the light sidebar: paper cells, an international orange active cell with an accent
//              bar on top, mono uppercase micro type.
//   masthead — the inverted black top bar: an international orange block for the active cell.
import { useRef } from 'react'
import { Keycap } from './Keycap'
import { ON_ARMED } from './styles'

export type SegmentedOption = { value: string; label: string; title?: string; disabled?: boolean; shortcut?: string }

export type SegmentedProps = {
  options: readonly SegmentedOption[]
  value: string
  onChange: (value: string) => void
  /** Accessible name of the group, e.g. "Wall type". */
  ariaLabel: string
  disabled?: boolean
  /** Classes of the wrapper. */
  className?: string
  /** `sm` = compact text for tight rows. */
  size?: 'sm' | 'md'
  /** `default` = light sidebar look, `masthead` = inverted black top bar look. */
  variant?: 'default' | 'masthead'
  /**
   * Type of the cells. `caps` (default) is the panel look: mono, uppercase, micro tracking.
   * `sans` keeps sentence case in a dialog that forbids positive tracking.
   */
  typography?: 'caps' | 'sans'
}

export function Segmented({
  options,
  value,
  onChange,
  ariaLabel,
  disabled,
  className,
  size = 'md',
  variant = 'default',
  typography = 'caps',
}: SegmentedProps) {
  const groupRef = useRef<HTMLDivElement>(null)

  // Enabled choices, in display order: the arrow keys skip the disabled ones.
  const enabled = options.filter((o) => !(disabled || o.disabled))
  // The tab stop: the checked radio, or the first enabled one when the value matches nothing.
  const checked = enabled.some((o) => o.value === value) ? value : enabled[0]?.value

  const move = (to: string | undefined) => {
    if (!to || to === value) return
    onChange(to)
    // Focus the radio that is about to be checked, so the ring and the selection agree.
    const radios = groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []
    const i = options.findIndex((o) => o.value === to)
    radios[i]?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (enabled.length === 0) return
    const at = enabled.findIndex((o) => o.value === value)
    const cur = at < 0 ? 0 : at
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(enabled[(cur + 1) % enabled.length].value)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(enabled[(cur - 1 + enabled.length) % enabled.length].value)
    else if (e.key === 'Home') move(enabled[0].value)
    else if (e.key === 'End') move(enabled[enabled.length - 1].value)
    else return
    e.preventDefault()
  }

  const masthead = variant === 'masthead'
  // The masthead bar is an exact 32 px tall box (44 px on coarse pointers), like every other
  // control of the top bar: the wrapper owns the height, the cells just fill it.
  const wrapper = masthead
    ? 'flex h-8 divide-x divide-rule-inv rounded-none border border-rule-inv pointer-coarse:h-11'
    : 'flex divide-x divide-rule rounded-none border border-ink bg-paper'
  const cellBase = masthead
    ? 'flex h-full min-w-0 flex-1 items-center justify-center rounded-none text-center leading-none'
    : 'flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-none border-t-2 text-center leading-none pointer-coarse:min-h-11'
  const padding = size === 'sm' ? 'px-1' : 'px-2'
  // Type of a cell: mono uppercase micro caps by default (the panel look). The `masthead` bar and
  // an explicit `typography="sans"` choice (a dialog such as ShortcutsModal) keep sentence case.
  const type =
    masthead || typography === 'sans'
      ? size === 'sm'
        ? 'text-xs'
        : 'text-sm'
      : size === 'sm'
        ? 'font-mono text-[11px] uppercase tracking-[0.04em]'
        : 'font-mono text-xs uppercase tracking-[0.04em]'
  const ON = masthead ? `${ON_ARMED} uppercase tracking-[0.06em]` : `border-t-accent ${ON_ARMED}`
  const OFF = masthead
    ? 'bg-transparent uppercase tracking-[0.06em] text-ink-inv-muted hover:bg-ink-inv-hover hover:text-paper active:bg-ink-inv-press disabled:opacity-40'
    : 'border-t-transparent bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-50'

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={`${wrapper} ${className ?? ''}`}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title ?? o.label}
            tabIndex={o.value === checked ? 0 : -1}
            disabled={disabled || o.disabled}
            onClick={() => onChange(o.value)}
            className={`${cellBase} ${padding} ${type} ${active ? ON : OFF}`}
          >
            <span className="min-w-0 truncate">{o.label}</span>
            {masthead && o.shortcut && (
              <Keycap tone={active ? 'active' : 'inv'} showFrom="sm" className="ml-1.5">
                {o.shortcut}
              </Keycap>
            )}
          </button>
        )
      })}
    </div>
  )
}
