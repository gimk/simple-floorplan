// The Plan tool bar: one horizontal architectural strip, not a floating island.
// Plan mode has Select V, Rectangle R, Solid K, Pen P, Cutout X, Artboard A, Tape M.
// Design mode has no drawing tools, so it shows a tiny strip with only Select V and Tape M.
// Keyboard: the bar is one tab stop (roving tabindex); Left / Right move between tools.
//
// Beton Brut Zine: paper slab, crisp 1 px ink frame, `divide-x divide-rule` cells, no radius and
// no shadow. Below xl a cell is a 16 px glyph plus its boxed keycap, so the bar stays narrow
// enough to share the bottom HUD row with ZoomControls on a 1024 px viewport. On xl the short
// uppercase word replaces the glyph, right beside the same keycap.
//
// The bar owns NO positioning: it is `pointer-events-auto flex items-stretch ...` and src/App.tsx
// places it inside the bottom HUD row, so it can never overlap the zoom strip.
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Frame, MousePointer2, PenTool, Ruler, Scissors, Square, SquareDashed } from 'lucide-react'
import { Keycap, ON_ARMED } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import type { Tool } from '../../shell/uiStore'

type ToolButton = {
  tool: Tool
  /** Accessible name and tooltip: the long word. */
  label: string
  /** Short uppercase word drawn on the button, xl and up. */
  short: string
  key: string
  icon: ReactNode
  group: 'select' | 'draw' | 'measure'
}
const ICON = 16
const TOOLS: ToolButton[] = [
  { tool: 'select', label: 'Select', short: 'SELECT', key: 'V', icon: <MousePointer2 size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'select' },
  { tool: 'rect', label: 'Room', short: 'ROOM', key: 'R', icon: <Square size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'draw' },
  { tool: 'pen', label: 'Pen', short: 'PEN', key: 'P', icon: <PenTool size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'draw' },
  { tool: 'cutout', label: 'Cutout', short: 'CUTOUT', key: 'X', icon: <Scissors size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'draw' },
  { tool: 'solid', label: 'Solid', short: 'SOLID', key: 'K', icon: <SquareDashed size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'draw' },
  { tool: 'artboard', label: 'Artboard', short: 'ARTBOARD', key: 'A', icon: <Frame size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'draw' },
  { tool: 'tape', label: 'Tape', short: 'TAPE', key: 'M', icon: <Ruler size={ICON} strokeWidth={1.25} aria-hidden="true" />, group: 'measure' },
]

/** Design mode can measure, but it draws no rooms: only Select and Tape. */
const DESIGN_TOOLS: typeof TOOLS = TOOLS.filter((t) => t.tool === 'select' || t.tool === 'tape')

/** One cell: 36 px high, 44 px on a coarse pointer, mono 11 px uppercase. */
const CELL =
  'flex h-9 items-center justify-center gap-1.5 px-2.5 font-mono text-[11px] uppercase tracking-[0.06em] pointer-coarse:h-11'

export function PlanToolbar({ className }: { className?: string } = {}) {
  const mode = useUi((s) => s.mode)
  const tool = useUi((s) => s.tool)
  const set = useUi((s) => s.set)
  const ortho = useUi((s) => s.ortho)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (mode !== 'plan') return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return
      // 'M' is left to the app shortcut, which toggles the tape tool in both modes; a second
      // listener here would set it and the toggle would undo it at once.
      const t = TOOLS.find((x) => x.tool !== 'tape' && x.key.toLowerCase() === e.key.toLowerCase())
      if (t) set({ tool: t.tool })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, set])

  const tools = mode === 'plan' ? TOOLS : DESIGN_TOOLS
  // Roving tabindex: the active tool is the tab stop; if it is not in this bar, the first tool is.
  const stop = tools.some((t) => t.tool === tool) ? tool : tools[0].tool

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
    const buttons = [...(barRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    if (buttons.length === 0) return
    const cur = buttons.indexOf(document.activeElement as HTMLButtonElement)
    let next = cur
    if (e.key === 'ArrowRight') next = (cur + 1 + buttons.length) % buttons.length
    else if (e.key === 'ArrowLeft') next = (cur - 1 + buttons.length) % buttons.length
    else if (e.key === 'Home') next = 0
    else next = buttons.length - 1
    e.preventDefault()
    buttons[next]?.focus()
  }

  return (
    <div
      ref={barRef}
      data-testid="plan-toolbar"
      role="toolbar"
      aria-label={mode === 'plan' ? 'Plan tools' : 'Design tools'}
      aria-orientation="horizontal"
      onKeyDown={onKeyDown}
      className={`pointer-events-auto flex items-stretch divide-x divide-rule border border-ink bg-paper ${className ?? ''}`}
    >
      {tools.map((t) => {
        const active = tool === t.tool
        return (
          <button
            key={t.tool}
            type="button"
            title={`${t.label} (${t.key})`}
            aria-label={t.label}
            aria-keyshortcuts={t.key}
            aria-pressed={active}
            tabIndex={stop === t.tool ? 0 : -1}
            onClick={() => set({ tool: t.tool })}
            className={`${CELL} ${active ? ON_ARMED : 'bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink'}`}
          >
            <span className="hidden whitespace-nowrap xl:inline">{t.short}</span>
            <span className="xl:hidden">{t.icon}</span>
            <Keycap tone={active ? 'active' : 'idle'} showFrom="md">{t.key}</Keycap>
          </button>
        )
      })}
      {mode === 'plan' && (
        <button
          type="button"
          data-testid="ortho-toggle"
          title="90° angle lock (O)"
          aria-label="90° angle lock"
          aria-keyshortcuts="O"
          aria-pressed={ortho}
          tabIndex={-1}
          onClick={() => useUi.getState().set({ ortho: !ortho })}
          className={`${CELL} ${ortho ? ON_ARMED : 'bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink'}`}
        >
          90°
          <Keycap tone={ortho ? 'active' : 'idle'} showFrom="xl">O</Keycap>
        </button>
      )}
    </div>
  )
}
