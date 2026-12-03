// A wrapping group of single-choice chips: square mono caps cells, one armed in orange.
// Beton Brut Zine: 0 px radius, no shadow, no `dark:` pair. Use `Segmented` when the cells
// must join into one bar; use `ChipGroup` when they wrap onto several lines.
import { ON_ARMED } from './styles'

export type ChipOption = { value: string; label: string; title?: string; disabled?: boolean }

export type ChipGroupProps = {
  options: readonly ChipOption[]
  value: string
  onChange: (value: string) => void
  /** Accessible name of the group. */
  ariaLabel: string
  className?: string
}

/** Frame of one chip: square, 1 px rule, mono caps, 32 / 44 px high. */
const CHIP = 'min-h-8 rounded-none border px-2 font-mono text-[11px] uppercase tracking-[0.06em] pointer-coarse:min-h-11'

const ON = `border-ink ${ON_ARMED}`

const OFF =
  'border-rule bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-50'

export function ChipGroup({ options, value, onChange, ariaLabel, className }: ChipGroupProps) {
  return (
    <div role="group" aria-label={ariaLabel} className={`flex flex-wrap gap-1 ${className ?? ''}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            title={o.title ?? o.label}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`${CHIP} ${active ? ON : OFF}`}
          >
            <span className="min-w-0 truncate">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
