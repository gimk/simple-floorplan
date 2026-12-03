// Label/value pairs with tabular numbers. Numbers are formatted with a French comma.
import { formatDecimal } from './number'
import { MUTED } from './styles'

export type StatTone = 'default' | 'ok' | 'warn' | 'bad' | 'muted'

export type StatItem = {
  label: string
  /** Pre-formatted string, or a number formatted with 2 decimals and a comma. */
  value: string | number
  /** Small line under the value. */
  hint?: string
  tone?: StatTone
}

export type StatGridProps = {
  items: readonly StatItem[]
  columns?: 1 | 2
  className?: string
}

const TONE: Record<StatTone, string> = {
  default: 'text-ink',
  ok: 'text-success',
  warn: 'text-warning',
  bad: 'text-danger',
  muted: 'text-ink-3',
}

export function StatGrid({ items, columns = 2, className }: StatGridProps) {
  return (
    <dl className={`-mx-3 grid gap-px rounded-none border-y border-rule bg-rule-hair ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'} ${className ?? ''}`}>
      {items.map((item, index) => (
        <div key={item.label} className="min-w-0 bg-slab px-3 py-2">
          <dt className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{item.label}</dt>
          {/* Editorial scale: the primary metric (Area) reads like an architectural monograph
              schedule entry, the secondary ones stay small annotations. */}
          <dd
            className={`flex flex-col items-baseline font-mono tabular-nums ${
              index === 0 ? 'text-xl font-bold leading-tight tracking-tight' : 'text-sm font-medium leading-snug'
            } ${TONE[item.tone ?? 'default']}`}
          >
            {typeof item.value === 'number' ? formatDecimal(item.value) : item.value}
            {item.hint && <span className={`block font-sans font-normal ${MUTED}`}>{item.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
