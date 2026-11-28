// Fixed bottom-center toast stack, rendered in document.body via a portal.
// Split from ./index so this file only exports a component (fast refresh).
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { dismiss, pauseToast, resumeToast, undoShortcut, useToast } from './index'
import type { ToastKind } from './index'

const KIND_STYLE: Record<ToastKind, { border: string; icon: string }> = {
  info: { border: 'border-l-ink!', icon: 'text-ink' },
  success: { border: 'border-l-[#1E7A4C]!', icon: 'text-[#1E7A4C]' },
  error: { border: 'border-l-[#A31621]!', icon: 'text-[#A31621]' },
}
const KIND_ICON = { info: Info, success: CheckCircle2, error: AlertCircle } as const

/** Fixed bottom-center toast stack, rendered in document.body. It clears the floating bottom
 *  toolbar through the --toolbar-clear token of src/index.css, plus the phone safe area, so a
 *  toast never lands on the toolbar on a short mobile screen. */
export function ToastHost() {
  const toasts = useToast((s) => s.toasts)
  return createPortal(
    <div
      className="pointer-events-none fixed left-1/2 z-50 flex w-auto max-w-[95vw] -translate-x-1/2 flex-col items-center gap-2"
      style={{ bottom: 'calc(var(--toolbar-clear, 5rem) + env(safe-area-inset-bottom, 0px))' }}
    >
      {toasts.map((t) => {
        const Icon = KIND_ICON[t.kind]
        const style = KIND_STYLE[t.kind]
        const shortcut = t.actionShortcut ?? (t.actionLabel === 'Undo' ? undoShortcut() : undefined)
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            data-kind={t.kind}
            onPointerEnter={() => pauseToast(t.id)}
            onPointerLeave={() => resumeToast(t.id)}
            onFocus={() => pauseToast(t.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) resumeToast(t.id)
            }}
            className={`glass-hud anim-wipe-up pointer-events-auto flex min-h-9 items-center gap-3 border border-rule! border-l-2! px-3 py-1.5 text-sm text-ink ${style.border}`}
          >
            <Icon size={16} strokeWidth={1.25} aria-hidden="true" className={`shrink-0 ${style.icon}`} />
            <span className="text-ink">{t.message}</span>
            {t.actionLabel && (
              <button
                type="button"
                className="flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap border border-ink bg-ink px-3 text-center text-sm leading-none font-medium text-paper hover:bg-ink-2 pointer-coarse:min-h-11"
                onClick={() => {
                  t.onAction?.()
                  dismiss(t.id)
                }}
              >
                {t.actionLabel}
                {shortcut && <span className="ml-2 font-mono text-xs font-normal text-paper">{shortcut}</span>}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              className="flex h-9 w-9 items-center justify-center text-ink-3 hover:bg-paper hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11"
              onClick={() => dismiss(t.id)}
            >
              <X size={14} strokeWidth={1.25} />
            </button>
          </div>
        )
      })}
    </div>,
    document.body,
  )
}
