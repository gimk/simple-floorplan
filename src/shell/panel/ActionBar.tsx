// A bar of flat action cells, divided by 1 px rules: the bottom of a panel section, a tool
// strip under a list. Beton Brut Zine: 0 px radius, no shadow, no `dark:` pair, mono caps.
// `bleed` runs the bar edge to edge inside a `px-3` body (the section keeps its padding).
import type { ReactNode } from 'react'
import { BAR_CELL } from './styles'

export type ActionBarItem = {
  /** React key (default: the label). */
  key?: string
  label: string
  icon?: ReactNode
  onClick: () => void
  disabled?: boolean
  /** `default` = quiet cell, `danger` = delete, `primary` = filled ink cell. */
  tone?: 'default' | 'danger' | 'primary'
  /** Tooltip, when it should differ from the label. */
  title?: string
  /** Accessible name, when the label alone is not enough. */
  ariaLabel?: string
  testId?: string
}

export type ActionBarProps = {
  items: readonly ActionBarItem[]
  /** Cell count per row (default: 2 for two items, 3 otherwise). */
  columns?: 2 | 3
  /** `true` = full-bleed bar: edge to edge, rules above and below only. */
  bleed?: boolean
  className?: string
  /** Accessible name of the group. */
  ariaLabel?: string
}

const TONE: Record<NonNullable<ActionBarItem['tone']>, string> = {
  default: 'text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press',
  danger: 'text-danger hover:bg-danger/10',
  primary: 'bg-ink text-paper hover:bg-ink-2',
}

export function ActionBar({ items, columns, bleed = false, className, ariaLabel }: ActionBarProps) {
  const cols = columns ?? (items.length === 2 ? 2 : 3)
  const frame = bleed
    ? '-mx-3 grid divide-x divide-rule border-y border-rule bg-slab'
    : 'grid divide-x divide-rule border border-ink bg-paper'
  const columnsClass = cols === 2 ? 'grid-cols-2' : 'grid-cols-3'
  return (
    <div role="group" aria-label={ariaLabel} className={`${frame} ${columnsClass} ${className ?? ''}`}>
      {items.map((item) => (
        <button
          key={item.key ?? item.label}
          type="button"
          title={item.title ?? item.label}
          aria-label={item.ariaLabel}
          data-testid={item.testId}
          disabled={item.disabled}
          onClick={item.onClick}
          className={`${BAR_CELL} w-full rounded-none ${TONE[item.tone ?? 'default']}`}
        >
          {item.icon}
          <span className="min-w-0 truncate">{item.label}</span>
        </button>
      ))}
    </div>
  )
}
