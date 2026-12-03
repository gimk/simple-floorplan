// Square icon-only button: 32 px, 44 px on coarse pointers. `label` is both the
// aria-label and the tooltip, so it is required.
// Beton Brut Zine: square, no shadow, no `dark:` pairs. Callers pass icons with strokeWidth 1.25.
// `masthead` is the inverted black top bar: paper glyph, orange block when pressed.
import type { ReactNode } from 'react'

export type IconButtonProps = {
  /** Accessible name; also shown as the tooltip. */
  label: string
  icon: ReactNode
  onClick: () => void
  /**
   * `danger` = red action such as delete. `bar` = on a toolbar. `primary` = filled accent.
   * `ghost` = no hover fill. `masthead` = on the inverted black top bar.
   */
  variant?: 'default' | 'bar' | 'primary' | 'danger' | 'ghost' | 'masthead'
  disabled?: boolean
  /** Set for a toggle button (`aria-pressed`). */
  pressed?: boolean
  type?: 'button' | 'submit'
  className?: string
}

const LOOK: Record<NonNullable<IconButtonProps['variant']>, string> = {
  default: 'text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press',
  bar: 'border border-rule bg-transparent text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press',
  primary: 'bg-ink text-paper hover:bg-ink-2',
  danger: 'text-danger hover:bg-danger/10',
  ghost: 'text-ink-3 hover:text-ink',
  masthead: 'border border-rule-inv text-paper hover:bg-ink-inv-hover active:bg-ink-inv-press',
}

export function IconButton({ label, icon, onClick, variant = 'default', disabled, pressed, type = 'button', className }: IconButtonProps) {
  const masthead = variant === 'masthead'
  const on = pressed
    ? masthead
      ? 'bg-accent text-ink border-accent'
      : 'border-b-2 border-b-accent bg-slab-inset text-ink'
    : ''
  return (
    <button
      type={type}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-none disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:w-11 ${LOOK[variant]} ${on} ${className ?? ''}`}
    >
      {icon}
    </button>
  )
}
