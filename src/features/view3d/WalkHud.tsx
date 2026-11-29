// Floating HUD of the 3D walk mode: pointer-lock reticle, keycaps, the eye height / field of view
// readout and the Exit button. Beton & Verre: square cells, 1 px rules, ink tokens; no shadow,
// no radius, no dark: variant. The 3D view owns the walking itself (this component only reads and
// writes the UI store).
// On a coarse pointer (finger, stylus) the keyboard hints are useless: they are replaced by the
// virtual joystick of TouchStick.tsx and the HUD moves up to clear it.
import { BTN } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import { useMediaQuery } from '../../shell/useDesktop'
import { TouchJoystick } from './TouchStick'

/** True on a touch screen, tablet or phone: the device reports a coarse primary pointer. */
export const COARSE_POINTER_QUERY = '(pointer: coarse)'

/** One keyboard key: 11 px mono glyph in a 1 px ruled paper cell. */
const KEYCAP = 'rounded-none border border-rule bg-paper px-1.5 py-0.5 font-mono text-[11px] leading-none text-ink'

/** One keycap plus its action word, e.g. [WASD] Move. */
function KeyHint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <kbd className={KEYCAP}>{keys}</kbd>
      <span className="text-ink-2">{label}</span>
    </span>
  )
}

/** First-person HUD of Views mode. Renders nothing when walk mode is off. */
export function WalkHud() {
  const walkMode = useUi((s) => s.walkMode)
  const walkEyeHeightCm = useUi((s) => s.walkEyeHeightCm)
  const walkFovDeg = useUi((s) => s.walkFovDeg)
  const walkPointerLocked = useUi((s) => s.walkPointerLocked)
  const coarsePointer = useMediaQuery(COARSE_POINTER_QUERY)

  if (!walkMode) return null

  /** Leave walk mode: release the captured pointer first, then drop both walk flags. */
  const exitWalk = () => {
    if (document.pointerLockElement) document.exitPointerLock?.()
    useUi.getState().set({ walkMode: false, walkPointerLocked: false })
  }

  return (
    <>
      {/* Aiming dot, only while the mouse is captured: nothing to aim at during drag-look. */}
      {walkPointerLocked && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" aria-hidden="true">
          <div className="h-1.5 w-1.5 bg-ink/70" />
        </div>
      )}
      {coarsePointer && <TouchJoystick />}
      {/* Touch: the bar sits above the joystick. Mouse: bottom centre, as before. */}
      <div
        className="pointer-events-none absolute bottom-4 left-1/2 z-40 -translate-x-1/2"
        style={coarsePointer ? { bottom: 'calc(168px + env(safe-area-inset-bottom))' } : undefined}
      >
        <div
          data-testid="walk-hud"
          className="glass-hud pointer-events-auto flex flex-wrap items-center gap-3 border border-rule! px-3 py-1.5 text-xs text-ink"
        >
          {/* Keyboard hints need a keyboard: a touch screen shows none of them. */}
          {!coarsePointer && (
            <>
              <KeyHint keys="WASD" label="Move" />
              <KeyHint keys="Shift" label="Fast" />
              {walkPointerLocked ? <KeyHint keys="Esc" label="Unlock cursor" /> : <KeyHint keys="Click / drag" label="Look" />}
            </>
          )}
          {coarsePointer && <span className="text-ink-2">Joystick to walk, drag to look</span>}
          <span className="font-mono tabular-nums text-ink-2">
            {walkEyeHeightCm} cm · {walkFovDeg}°
          </span>
          <button type="button" className={BTN} data-testid="walk-hud-exit" onClick={exitWalk}>
            Exit walk
          </button>
        </div>
      </div>
    </>
  )
}
