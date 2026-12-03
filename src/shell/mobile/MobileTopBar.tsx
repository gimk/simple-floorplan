// Compact top bar of the phone viewer: plan name (opens the Plans sheet), the page picker and the
// artboard switcher. The artboard switcher lists only the artboards of the chosen page.
import { ChevronDown } from 'lucide-react'
import { useActivePageId } from '../../features/pages/activePage'
import { useDoc } from '../../model/store'
import { useUi } from '../uiStore'
import { artboardsOfPage, pageChoices, showPagePicker } from './plans'

type Props = {
  onOpenPlans: () => void
  onPage: (id: string) => void
  onArtboard: (id: string) => void
}

const SELECT =
  'h-11 shrink-0 truncate rounded-none border border-rule-inv bg-ink-inv-hover px-2 text-sm text-paper'

export function MobileTopBar({ onOpenPlans, onPage, onArtboard }: Props) {
  const doc = useDoc((s) => s.doc)
  const title = doc.title
  const pageId = useActivePageId()
  const pages = pageChoices(doc)
  const artboards = artboardsOfPage(doc, pageId)
  const activeId = useUi((s) => s.activeArtboardId)
  const active = artboards.find((a) => a.id === activeId) ?? artboards[0]
  return (
    <header
      data-testid="mobile-top-bar"
      data-masthead="true"
      className="flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b-2 border-accent bg-ink pl-1 pr-2 pt-[env(safe-area-inset-top)] text-paper"
    >
      <h1 className="sr-only">Simple Floorplan</h1>
      <button
        type="button"
        aria-label="Plans"
        aria-haspopup="dialog"
        data-testid="mobile-plan-name"
        onClick={onOpenPlans}
        className="flex h-12 min-w-0 flex-1 items-center gap-1.5 px-2 text-left active:bg-ink-inv-press"
      >
        <span className="truncate text-sm font-semibold uppercase tracking-[0.04em] text-paper">{title.trim() || 'Untitled plan'}</span>
        <ChevronDown size={16} strokeWidth={1.25} className="shrink-0 text-paper" aria-hidden="true" />
      </button>
      {showPagePicker(doc) && (
        <select
          aria-label="Page"
          data-testid="mobile-page-select"
          value={pageId}
          onChange={(e) => onPage(e.target.value)}
          className={`${SELECT} max-w-[32%]`}
        >
          {pages.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      )}
      {artboards.length > 1 && active && (
        <select
          aria-label="Floor"
          data-testid="mobile-artboard-select"
          value={active.id}
          onChange={(e) => onArtboard(e.target.value)}
          className={`${SELECT} max-w-[45%]`}
        >
          {artboards.map((a) => (
            <option key={a.id} value={a.id}>{a.name || 'Artboard'}</option>
          ))}
        </select>
      )}
    </header>
  )
}
