// Compact top bar of the phone viewer: plan name (opens the Plans sheet) and the artboard switcher.
import { ChevronDown } from 'lucide-react'
import { useDoc } from '../../model/store'
import { useUi } from '../uiStore'

export function MobileTopBar({ onOpenPlans, onArtboard }: { onOpenPlans: () => void; onArtboard: (id: string) => void }) {
  const title = useDoc((s) => s.doc.title)
  const artboards = useDoc((s) => s.doc.artboards)
  const activeId = useUi((s) => s.activeArtboardId)
  const active = artboards.find((a) => a.id === activeId) ?? artboards[0]
  return (
    <header
      data-testid="mobile-top-bar"
      className="flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b border-ink bg-slab pl-1 pr-2 pt-[env(safe-area-inset-top)]"
    >
      <h1 className="sr-only">Simple Floorplan</h1>
      <button
        type="button"
        aria-label="Plans"
        aria-haspopup="dialog"
        data-testid="mobile-plan-name"
        onClick={onOpenPlans}
        className="flex h-12 min-w-0 flex-1 items-center gap-1.5 px-2 text-left active:bg-slab-press"
      >
        <span className="truncate text-sm font-semibold text-ink">{title.trim() || 'Untitled plan'}</span>
        <ChevronDown size={16} strokeWidth={1.25} className="shrink-0 text-ink-3" aria-hidden="true" />
      </button>
      {artboards.length > 1 && active && (
        <select
          aria-label="Floor"
          data-testid="mobile-artboard-select"
          value={active.id}
          onChange={(e) => onArtboard(e.target.value)}
          className="h-11 max-w-[45%] shrink-0 truncate rounded-none border border-rule bg-paper px-2 text-sm text-ink"
        >
          {artboards.map((a) => (
            <option key={a.id} value={a.id}>{a.name || 'Artboard'}</option>
          ))}
        </select>
      )}
    </header>
  )
}
