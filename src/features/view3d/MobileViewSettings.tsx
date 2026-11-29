// Bottom sheet of the phone viewer with the 3D view settings: walls, backdrop, walk eye height and
// field of view, and touch look speed. Every value is UI state (ui store): nothing writes the plan.
import { useRef } from 'react'
import { X } from 'lucide-react'
import { DEFAULT_CEILING_HEIGHT_CM } from '../../model/defaults'
import { useDoc } from '../../model/store'
import type { WallViewMode } from '../../model/types'
import { HINT, LABEL, RangeField, Segmented } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import type { ViewBackdrop } from '../../shell/uiStore'
import { useDialogFocus } from '../../shell/useDialogFocus'
import { resolveBackdrop } from './backdropStudio'
import {
  CEILING_CLEARANCE_CM,
  MAX_TOUCH_LOOK_SCALE,
  MAX_WALK_FOV_DEG,
  MIN_TOUCH_LOOK_SCALE,
  MIN_WALK_EYE_HEIGHT_CM,
  MIN_WALK_FOV_DEG,
  clampEyeHeight,
  clampFov,
  clampTouchLookScale,
} from './walkMode'

const WALL_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'cutaway', label: 'Back' },
  { value: 'on', label: 'On' },
] as const

const BACKDROP_OPTIONS: { value: ViewBackdrop; label: string; title: string }[] = [
  { value: 'light', label: 'Studio', title: 'Light concrete studio' },
  { value: 'daylight', label: 'Daylight', title: 'Daylight sky with hills' },
  { value: 'city', label: 'City', title: 'City skyline' },
]

export function MobileViewSettings({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDialogFocus(true, ref)
  const wallViewMode = useUi((s) => s.wallViewMode)
  const backdrop = resolveBackdrop(useUi((s) => s.viewBackdrop))
  const eyeHeight = useUi((s) => s.walkEyeHeightCm)
  const fov = useUi((s) => s.walkFovDeg)
  const lookScale = useUi((s) => s.walkTouchLookScale)
  const setUi = useUi((s) => s.set)
  const activeId = useUi((s) => s.activeArtboardId)
  const artboard = useDoc((s) => s.doc.artboards.find((a) => a.id === activeId) ?? s.doc.artboards[0])
  const ceiling = artboard?.ceilingHeightCm ?? DEFAULT_CEILING_HEIGHT_CM
  const maxEye = Math.max(50, ceiling - CEILING_CLEARANCE_CM)

  return (
    <div className="absolute inset-0 z-40" data-testid="mobile-view-settings-root">
      <button type="button" aria-label="Close view settings" tabIndex={-1} className="absolute inset-0 h-full w-full bg-ink/30" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="View settings"
        data-testid="mobile-view-settings"
        className="absolute inset-x-0 bottom-0 flex max-h-[70vh] flex-col border-t border-ink bg-slab text-ink"
      >
        <div className="flex shrink-0 flex-col items-center pt-2" aria-hidden="true">
          <div className="h-1 w-10 bg-rule" />
        </div>
        <div className="flex shrink-0 items-center justify-between border-b border-rule pl-3 pr-1">
          <h2 className="text-base font-semibold tracking-tight">View settings</h2>
          <button type="button" aria-label="Close view settings" className="flex h-12 w-12 items-center justify-center text-ink-2 active:bg-slab-press" onClick={onClose}>
            <X size={20} strokeWidth={1.25} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className={LABEL}>Walls</span>
              <Segmented options={WALL_OPTIONS} value={wallViewMode} ariaLabel="Walls" onChange={(v) => setUi({ wallViewMode: v as WallViewMode })} />
            </div>
            <div className="flex flex-col gap-1">
              <span className={LABEL}>Backdrop</span>
              <Segmented options={BACKDROP_OPTIONS} value={backdrop} ariaLabel="Backdrop" onChange={(v) => setUi({ viewBackdrop: v as ViewBackdrop })} />
            </div>
            <RangeField
              label="Eye height"
              value={clampEyeHeight(eyeHeight, ceiling)}
              min={MIN_WALK_EYE_HEIGHT_CM}
              max={maxEye}
              step={5}
              unit="cm"
              testId="mobile-eye-height"
              onChange={(v) => setUi({ walkEyeHeightCm: clampEyeHeight(v, ceiling) })}
            />
            <RangeField
              label="Field of view"
              value={fov}
              min={MIN_WALK_FOV_DEG}
              max={MAX_WALK_FOV_DEG}
              step={1}
              unit="°"
              testId="mobile-fov"
              onChange={(v) => setUi({ walkFovDeg: clampFov(v) })}
            />
            <div className="flex flex-col gap-1">
              <RangeField
                label="Look speed"
                value={lookScale}
                min={MIN_TOUCH_LOOK_SCALE}
                max={MAX_TOUCH_LOOK_SCALE}
                step={0.1}
                unit="×"
                testId="mobile-look-speed"
                onChange={(v) => setUi({ walkTouchLookScale: Math.round(clampTouchLookScale(v) * 10) / 10 })}
              />
              <p className={HINT}>How fast a swipe turns the view in walk mode.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
