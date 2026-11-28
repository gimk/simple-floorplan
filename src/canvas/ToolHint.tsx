// On-canvas tool hint strip. The Viewport overlay slot is SVG, so this renders an HTML strip
// through a portal into document.body (like the toast host). It works from inside the SVG tree.
// Usage: <ToolHint step="1/2" text={`Tape (M): Click or drag · Shift 45° · ${FREE_SNAP_LABEL} free · Esc exit`} />
import type { ReactNode } from 'react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export type ToolHintProps = {
  text: ReactNode
  /** Optional step badge, for example "1/3" or 2. */
  step?: string | number
  /** Show a close button. The hint stays hidden after the user closes it (until it remounts). */
  dismissible?: boolean
  /** Quieter colour for a hint that is already known (ink-3, still readable — no opacity). */
  muted?: boolean
  /** Where to place the hint. Default: top-center. */
  position?: 'top' | 'bottom'
  className?: string
}

export function ToolHint({ text, step, dismissible = false, muted = false, position = 'top', className = '' }: ToolHintProps) {
  const [closed, setClosed] = useState(false)
  if (closed || typeof document === 'undefined') return null
  const place = position === 'top' ? 'top-14' : 'bottom-20'
  return createPortal(
    <div
      data-testid="tool-hint"
      role="note"
      className={`pointer-events-none fixed left-1/2 z-30 flex max-w-[min(95vw,40rem)] -translate-x-1/2 justify-center ${place} ${className}`}
    >
      <div
        className={`glass-hud pointer-events-none flex items-center gap-2 border border-rule! px-3 py-1 text-center text-xs leading-snug ${
          muted ? 'text-ink-3' : 'text-ink'
        }`}
      >
        {step !== undefined && (
          <span className="shrink-0 bg-ink px-1.5 font-mono text-xs font-medium text-paper">{step}</span>
        )}
        <span className="min-w-0 text-balance break-words">{text}</span>
        {dismissible && (
          <button
            type="button"
            aria-label="Hide hint"
            className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center text-ink-3 hover:bg-paper hover:text-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            onClick={() => setClosed(true)}
          >
            <X size={14} strokeWidth={1.25} />
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
