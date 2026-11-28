// Shared "‹ Artboard: <name>" button that returns from a detail panel to the artboard.
import { ChevronLeft } from 'lucide-react'

export type BackLinkProps = {
  /** Name shown after "Artboard:". */
  name?: string
  onClick: () => void
  /** Text before the name (default "Artboard"). */
  label?: string
  className?: string
}

export function BackLink({ name, onClick, label = 'Artboard', className }: BackLinkProps) {
  const text = name ? `${label}: ${name}` : label
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Back to ${text}`}
      className={`flex min-h-8 w-full min-w-0 items-center gap-1 rounded-none px-1 text-left text-sm text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press pointer-coarse:min-h-11 ${className ?? ''}`}
    >
      <ChevronLeft size={16} strokeWidth={1.25} aria-hidden="true" className="shrink-0" />
      <span className="truncate">{text}</span>
    </button>
  )
}
