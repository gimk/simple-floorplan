// Titled block used by every sidebar panel. Headings are text only (no header icon, see the
// deprecated `icon` prop), with an optional collapsible body (the open state is remembered per
// viewer in localStorage) and optional header actions.
// Beton Brut Zine: two header tones, one component.
//   ink  (default) — the full-bleed INVERTED BLACK bar of the tool panels, 11 px paper caps.
//   slab           — the light concrete editorial bar of the Inspect panel: ink caps on slab,
//                    a hairline under the bar. Set it per section or once for a whole panel
//                    with `PanelToneProvider`.
// Both bars span the panel edge to edge (hence no horizontal padding on the outer <section>);
// the body carries the `px-3 py-3` padding, plus its own row gap.
import { createContext, useContext, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { MUTED, PANEL_CARD } from './styles'

/** Header tone of a section: `ink` = inverted black bar, `slab` = light concrete bar. */
export type PanelTone = 'ink' | 'slab'

/** Default tone of every `PanelSection` under it (default: `ink`). */
export const PanelToneCtx = createContext<PanelTone>('ink')

/** Sets the header tone of every `PanelSection` in its subtree. */
export function PanelToneProvider({ tone, children }: { tone: PanelTone; children: ReactNode }) {
  return <PanelToneCtx.Provider value={tone}>{children}</PanelToneCtx.Provider>
}

export type PanelSectionProps = {
  /** Optional memory key for the open state (default: the title). */
  id?: string
  /** Section heading (also the memory key when `id` is omitted). */
  title: string
  /**
   * @deprecated Ignored: section headers no longer show an icon. Kept so existing callers keep
   * compiling; drop it when the call site is touched.
   */
  icon?: ReactNode
  /** Right-hand header content, e.g. `<IconButton label="Delete room" … />`. */
  actions?: ReactNode
  /** Renders a toggle button. */
  collapsible?: boolean
  /** Open state on the very first visit (default: open). */
  defaultOpen?: boolean
  /** Muted line under the heading. */
  description?: string
  /** Header tone (default: the `PanelToneProvider` value, itself `ink` by default). */
  tone?: PanelTone
  children?: ReactNode
  className?: string
  /** Classes of the body wrapper after `px-3 py-3` (default: `flex flex-col gap-2`). */
  contentClassName?: string
}

/** Header bar frame: 32 / 44 px high, edge to edge. Identical for both tones. */
const HEADER_BAR = 'flex min-h-8 items-center gap-1 px-3 py-1 pointer-coarse:min-h-11'

/** Per-tone header colours: the bar, its heading, its chevron and its header actions. */
const HEADER_TONE: Record<PanelTone, { bar: string; heading: string; chevron: string; actions: string }> = {
  ink: {
    bar: 'bg-ink text-paper',
    heading: 'text-paper',
    chevron: 'text-ink-inv-muted',
    // `[&_button:hover]:text-paper` beats the `hover:text-ink` of an IconButton (no black glyph on the black bar).
    actions: '[&_button]:text-paper [&_button:hover]:text-paper [&_button:hover]:bg-ink-inv-hover',
  },
  slab: {
    bar: 'bg-slab text-ink border-b border-rule',
    heading: 'text-ink',
    chevron: 'text-ink-3',
    // Empty on purpose: a `IconButton variant="danger"` keeps its own text-danger here.
    actions: '',
  },
}

/** The section heading type: 11 px uppercase micro caps on the bar. */
const HEADING_BAR = 'text-[11px] font-semibold uppercase tracking-[0.08em]'

/** Padding of the body, once the header bar has the full width. */
const BODY_PAD = 'px-3 py-3'

const storageKey = (key: string) => `panel-section:${key}`

function readOpen(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(storageKey(key))
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

function writeOpen(key: string, open: boolean): void {
  try {
    localStorage.setItem(storageKey(key), open ? '1' : '0')
  } catch {
    // Storage blocked: the state just is not remembered.
  }
}

export function PanelSection({
  id,
  title,
  actions,
  collapsible = false,
  defaultOpen = true,
  description,
  tone,
  children,
  className,
  contentClassName,
}: PanelSectionProps) {
  const autoId = useId()
  const inheritedTone = useContext(PanelToneCtx)
  const look = HEADER_TONE[tone ?? inheritedTone]
  const memoryKey = id ?? title
  const [storedOpen, setStoredOpen] = useState(() => (collapsible ? readOpen(memoryKey, defaultOpen) : defaultOpen))
  const toggle = () => {
    const next = !storedOpen
    setStoredOpen(next)
    writeOpen(memoryKey, next)
  }
  const open = collapsible ? storedOpen : true
  const bodyId = `${autoId}-body`
  const heading = `${HEADING_BAR} ${look.heading}`
  return (
    <section className={`${PANEL_CARD} flex flex-col border-t border-rule-ink first:border-t-0 ${className ?? ''}`}>
      <div className={`${HEADER_BAR} ${look.bar}`} data-section-header="true">
        {collapsible ? (
          <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={toggle}
            className="flex min-h-8 w-full min-w-0 items-center gap-2 rounded-none text-left pointer-coarse:min-h-11"
          >
            <ChevronDown size={14} strokeWidth={1.25} className={`shrink-0 ${look.chevron} ${open ? '' : '-rotate-90'}`} />
            <span className={`truncate ${heading}`}>{title}</span>
          </button>
          </h2>
        ) : (
          <h2 className={`flex min-w-0 flex-1 items-center gap-2 ${heading}`}>
            <span className="truncate">{title}</span>
          </h2>
        )}
        {actions && (
          // `-my-1` cancels the bar padding, so a 32 / 44 px button keeps the bar at its 32 / 44 px height.
          <div className={`-my-1 flex shrink-0 items-center gap-1 ${look.actions}`}>
            {actions}
          </div>
        )}
      </div>
      {description && open && (
        <div className="px-3 pt-2">
          <p className={MUTED}>{description}</p>
        </div>
      )}
      <div id={bodyId} className={open ? `${BODY_PAD} ${contentClassName ?? 'flex flex-col gap-2'}` : 'hidden'}>
        {children}
      </div>
    </section>
  )
}
