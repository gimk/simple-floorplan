// Read-only reference card of Design mode: the usual planning sizes (see ./measurements).
// It sits at the bottom of the right Inspect panel, under whatever card the selection shows.
// Collapsible and closed on the first visit, so it never pushes the working card out of the way.
// One group at a time: a wrapping row of chips (the short group names) picks the group, the chip
// row is the only heading of the list, and the last choice is kept in localStorage. Each row puts
// the label on the left (it may wrap) and the value on the right (it never wraps), with the note on
// a quieter second line, so the card fits var(--panel-w-right) and the phone bottom sheet without a
// horizontal scroll.
// Beton & Verre: light mode, 0 px radius, no shadow, no `dark:` pair. The chips are square; the
// active one inverts to ink with a 2 px accent bar on top, and every size prints in mono digits.
import { useState } from 'react'
import { Ruler } from 'lucide-react'
import { PanelSection } from '../../shell/panel'
import { MEASUREMENT_GROUPS } from './measurements'

/** Where the last shown group is remembered. */
const GROUP_KEY = 'measurements:group'

/** Read the last shown group; missing, unknown or blocked storage gives the first group. */
function loadGroup(): string {
  const fallback = MEASUREMENT_GROUPS[0].short
  try {
    const raw = localStorage.getItem(GROUP_KEY)
    if (raw && MEASUREMENT_GROUPS.some((group) => group.short === raw)) return raw
  } catch {
    // storage blocked: fall back to the first group
  }
  return fallback
}

/** Write the chosen group. Errors (blocked or full storage) are ignored. */
function saveGroup(short: string): void {
  try {
    localStorage.setItem(GROUP_KEY, short)
  } catch {
    // storage blocked: the choice stays in memory only
  }
}

export function MeasurementCheatsheet() {
  const [short, setShort] = useState(loadGroup)
  const group = MEASUREMENT_GROUPS.find((g) => g.short === short) ?? MEASUREMENT_GROUPS[0]

  const select = (next: string) => {
    setShort(next)
    saveGroup(next)
  }

  return (
    <PanelSection
      title="Measurements"
      icon={<Ruler size={14} strokeWidth={1.25} aria-hidden="true" />}
      collapsible
      defaultOpen={false}
    >
      <div role="group" aria-label="Measurement groups" className="flex flex-wrap gap-1">
        {MEASUREMENT_GROUPS.map((g) => {
          const active = g.short === group.short
          return (
            <button
              key={g.short}
              type="button"
              aria-pressed={active}
              onClick={() => select(g.short)}
              className={`relative flex h-8 min-w-0 items-center justify-center rounded-none border px-2.5 text-center text-xs font-medium leading-none pointer-coarse:h-11 ${
                active
                  ? 'border-ink bg-ink text-paper before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-accent'
                  : 'border-rule bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
              }`}
            >
              {g.short}
            </button>
          )
        })}
      </div>

      <dl className="mt-2 divide-y divide-rule-hair">
        {group.items.map((item) => (
          <div key={item.label} className="py-2">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="min-w-0 text-xs text-ink-2">{item.label}</dt>
              <dd className="shrink-0 whitespace-nowrap font-mono text-sm font-medium tabular-nums text-ink">
                {item.value}
              </dd>
            </div>
            {item.note ? <dd className="mt-0.5 text-xs text-ink-3">{item.note}</dd> : null}
          </div>
        ))}
      </dl>
    </PanelSection>
  )
}
