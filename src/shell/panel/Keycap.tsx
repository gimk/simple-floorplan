// A keyboard keycap printed next to a label: a square 10 px mono badge with a 1 px rule.
// Beton Brut Zine: 0 px radius, no shadow, no `dark:` pair. The badge is decorative
// (`aria-hidden`): the shortcut itself is announced by the command, not by this glyph.
import type { ReactNode } from 'react'

export type KeycapProps = {
  children: ReactNode
  /**
   * `idle` = on paper. `active` = on an armed orange cell (ink rule). `danger` = on a delete
   * button. `inv` = on the inverted black masthead (paper-muted rule and type).
   */
  tone?: 'idle' | 'active' | 'danger' | 'inv'
  /** Breakpoint from which the badge shows: `always` (default) never hides. */
  showFrom?: 'always' | 'sm' | 'md' | 'xl'
  className?: string
}

/** Frame of every keycap: square, 1 px rule, mono micro type. */
const FRAME = 'rounded-none border px-1 py-0.5 font-mono text-[10px] leading-none font-normal'

const TONE: Record<NonNullable<KeycapProps['tone']>, string> = {
  idle: 'border-rule bg-paper text-ink-3',
  active: 'border-ink bg-transparent text-ink',
  danger: 'border-danger bg-transparent text-danger',
  inv: 'border-rule-inv bg-transparent text-ink-inv-muted',
}

const SHOW: Record<NonNullable<KeycapProps['showFrom']>, string> = {
  always: 'inline-block',
  sm: 'hidden sm:inline-block',
  md: 'hidden md:inline-block',
  xl: 'hidden xl:inline-block',
}

export function Keycap({ children, tone = 'idle', showFrom = 'always', className }: KeycapProps) {
  return (
    <kbd
      aria-hidden="true"
      className={`${FRAME} ${TONE[tone]} ${SHOW[showFrom]} ${className ?? ''}`}
    >
      {children}
    </kbd>
  )
}
