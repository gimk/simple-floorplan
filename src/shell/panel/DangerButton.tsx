// Shared red danger button (delete) with a Trash2 icon and an optional shortcut badge.
import type { ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { Keycap } from './Keycap'
import { BTN_DANGER } from './styles'

export type DangerButtonProps = {
  children: ReactNode
  onClick: () => void
  /** Shortcut hint shown as a badge, e.g. "Del". */
  shortcut?: string
  disabled?: boolean
  className?: string
}

export function DangerButton({ children, onClick, shortcut, disabled, className }: DangerButtonProps) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${BTN_DANGER} ${className ?? ''}`}>
      <Trash2 size={14} strokeWidth={1.25} aria-hidden="true" />
      <span className="min-w-0 truncate">{children}</span>
      {shortcut && (
        <Keycap tone="danger" showFrom="always" className="ml-1">
          {shortcut}
        </Keycap>
      )}
    </button>
  )
}
