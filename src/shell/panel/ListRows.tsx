// A short list inside a panel: square slab rows divided by hairlines, each row a full-width
// button. Beton Brut Zine: 0 px radius, no shadow, no `dark:` pair. The selected row keeps a
// 2 px transparent left border so its content does not move when it is armed.
import type { ReactNode } from 'react'

export type RowListProps = {
  children: ReactNode
  /** Accessible name of the list. */
  ariaLabel?: string
  /** `true` = full-bleed list, for a `px-3` body: rules above and below only. */
  bleed?: boolean
  className?: string
}

export type RowButtonProps = {
  /** Armed state: accent left bar and accent tint. */
  active?: boolean
  onClick: () => void
  ariaLabel?: string
  title?: string
  /** Left-hand glyph or swatch. */
  leading?: ReactNode
  /** Right-hand meta, printed in mono tabular digits. */
  trailing?: ReactNode
  children: ReactNode
  className?: string
  testId?: string
  disabled?: boolean
}

/** The slab of a row list: square, 1 px ink frame, hairline rules between rows. */
export function RowList({ children, ariaLabel, bleed = false, className }: RowListProps) {
  const frame = bleed
    ? '-mx-3 flex flex-col divide-y divide-rule-hair border-x-0 border-y border-rule bg-slab'
    : 'flex flex-col divide-y divide-rule-hair border border-ink bg-slab'
  return (
    <ul aria-label={ariaLabel} className={`${frame} ${className ?? ''}`}>
      {children}
    </ul>
  )
}

/** One row of a `RowList`: square, left-accent when active, 32 / 44 px high. */
export function RowButton({
  active = false,
  onClick,
  ariaLabel,
  title,
  leading,
  trailing,
  children,
  className,
  testId,
  disabled,
}: RowButtonProps) {
  const state = active
    ? 'border-l-accent bg-accent-tint text-ink'
    : 'border-l-transparent bg-slab text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={active}
        aria-label={ariaLabel}
        title={title}
        data-testid={testId}
        disabled={disabled}
        onClick={onClick}
        className={`flex min-h-8 w-full min-w-0 items-center gap-2 rounded-none border-l-2 px-2 py-1.5 text-left pointer-coarse:min-h-11 ${state} ${className ?? ''}`}
      >
        {leading}
        <span className="min-w-0 flex-1 truncate text-sm">{children}</span>
        {trailing && <span className="shrink-0 font-mono text-xs tabular-nums text-ink-3">{trailing}</span>}
      </button>
    </li>
  )
}
