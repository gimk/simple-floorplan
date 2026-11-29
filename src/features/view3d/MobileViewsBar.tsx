// Phone viewer overlay of the Views tab: a scrolling strip of saved camera views and a Walk button.
// Read-only: no scene settings, no save/rename/delete of views, no export.
// While walking, the strip is hidden and only "Exit walk" shows, at the top: the bottom 160 px of the
// 3D area stay free for the touch joystick.
import type { RefObject } from 'react'
import { Footprints, LogOut } from 'lucide-react'
import { useDoc } from '../../model/store'
import { useUi } from '../../shell/uiStore'
import { useMediaQuery } from '../../shell/useDesktop'
import { TouchJoystick } from './TouchStick'
import type { CameraPreset, View3DHandle } from './cameraPresets'

const PRESETS: { preset: CameraPreset; label: string }[] = [
  { preset: 'fit', label: 'Fit' },
  { preset: 'top', label: 'Top' },
  { preset: 'iso-ne', label: 'NE' },
  { preset: 'iso-nw', label: 'NW' },
  { preset: 'iso-se', label: 'SE' },
  { preset: 'iso-sw', label: 'SW' },
]

const CHIP =
  'flex h-11 shrink-0 items-center justify-center border border-rule bg-paper px-3 text-sm text-ink-2 active:bg-slab-press'
const BAR_BTN =
  'pointer-events-auto flex h-11 shrink-0 items-center justify-center gap-1.5 border border-ink bg-ink px-3 text-sm font-medium text-paper active:bg-ink-2'

export function MobileViewsBar({ handleRef }: { handleRef: RefObject<View3DHandle | null> }) {
  const walkMode = useUi((s) => s.walkMode)
  const coarsePointer = useMediaQuery('(pointer: coarse)')
  const activeId = useUi((s) => s.activeArtboardId)
  const artboards = useDoc((s) => s.doc.artboards)
  const artboard = artboards.find((a) => a.id === activeId) ?? artboards[0]
  const views = artboard?.views ?? []

  const startWalk = () => useUi.getState().set({ walkMode: true, walkPointerLocked: false })
  const exitWalk = () => {
    if (document.pointerLockElement) document.exitPointerLock?.()
    useUi.getState().set({ walkMode: false, walkPointerLocked: false })
  }

  if (walkMode) {
    return (
      <>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center p-2" data-testid="mobile-walk-bar">
          <button type="button" className={BAR_BTN} data-testid="mobile-walk-exit" onClick={exitWalk}>
            <LogOut size={18} strokeWidth={1.25} aria-hidden="true" /> Exit walk
          </button>
        </div>
        {coarsePointer && (
          <p className="glass-hud pointer-events-none absolute inset-x-0 top-14 z-30 mx-auto w-fit max-w-[calc(100%-1rem)] border border-rule! px-2 py-1 text-xs text-ink-2">
            Stick to walk, drag to look
          </p>
        )}
        {/* Thumb stick: bottom centre of the 3D area (which ends above the tab bar). */}
        {coarsePointer && <TouchJoystick />}
      </>
    )
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center gap-2 p-2" data-testid="mobile-views-bar">
      <div
        role="toolbar"
        aria-label="Saved views"
        className="glass-hud pointer-events-auto flex min-w-0 flex-1 gap-1 overflow-x-auto border border-rule! p-1"
      >
        {views.length > 0
          ? views.map((v) => (
              <button key={v.id} type="button" className={CHIP} data-testid="mobile-view-chip" onClick={() => handleRef.current?.flyTo(v)}>
                <span className="max-w-40 truncate">{v.name}</span>
              </button>
            ))
          : PRESETS.map((p) => (
              <button key={p.preset} type="button" className={CHIP} onClick={() => handleRef.current?.applyPreset(p.preset)}>
                {p.label}
              </button>
            ))}
      </div>
      <button type="button" className={BAR_BTN} data-testid="mobile-walk-start" onClick={startWalk}>
        <Footprints size={18} strokeWidth={1.25} aria-hidden="true" /> Walk
      </button>
    </div>
  )
}
