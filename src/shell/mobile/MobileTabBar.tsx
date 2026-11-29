// Bottom tab bar of the phone viewer: Plan / Design / Views. Fixed to the bottom of the screen,
// full width, 56 px high (plus the safe area), every tab 56 px tall. It reuses the existing mode state.
import { Armchair, Box, Ruler } from 'lucide-react'
import { modeUiPatch } from '../modeUi'
import { useUi, type Mode } from '../uiStore'

/** Height of the tab bar without the bottom safe-area inset, in px. */
export const MOBILE_TAB_BAR_PX = 56

const TABS: { mode: Mode; label: string; Icon: typeof Ruler }[] = [
  { mode: 'plan', label: 'Plan', Icon: Ruler },
  { mode: 'design', label: 'Design', Icon: Armchair },
  { mode: 'views', label: 'Views', Icon: Box },
]

export function MobileTabBar() {
  const mode = useUi((s) => s.mode)
  return (
    <nav
      aria-label="Mode"
      data-testid="mobile-tab-bar"
      className="z-40 flex shrink-0 border-t border-ink bg-slab pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ mode: m, label, Icon }) => {
        const active = m === mode
        return (
          <button
            key={m}
            type="button"
            aria-current={active ? 'page' : undefined}
            data-testid={`mobile-tab-${m}`}
            onClick={() => {
              const ui = useUi.getState()
              if (ui.mode !== m) ui.set(modeUiPatch(m, ui.selection))
            }}
            className={`flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-t-2 text-xs [@media(max-height:500px)]:h-11 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:gap-2 ${
              active ? 'border-t-accent bg-ink font-semibold text-paper' : 'border-t-transparent text-ink-2 active:bg-slab-press'
            }`}
          >
            <Icon size={20} strokeWidth={1.25} aria-hidden="true" />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
