// Virtual joystick of the touch walk mode. Rendered by WalkHud, only while walking on a coarse
// pointer device. Beton & Verre: glass surface, 1 px rule edge, paper knob; circles are the one
// shape the control needs. The component owns the pointer gesture and writes the live vector of
// touchJoystick.ts, which the 3D frame loop reads, so no React state reaches the camera.
// File name: this file cannot be TouchJoystick.tsx, because a case-insensitive file system
// (macOS, Windows) would then resolve './TouchJoystick' and './touchJoystick' to one module.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  JOYSTICK_BASE_PX,
  JOYSTICK_KNOB_PX,
  JOYSTICK_RADIUS_PX,
  clampToRadius,
  joystickVector,
  resetJoystickVector,
  setJoystickVector,
} from './touchJoystick'

/** A subtle lift, the only shadow in the design, so the stick reads over busy geometry. */
const SHADOW = 'inset 0 1px 0 rgba(255,255,255,0.9), 0 2px 10px rgba(17,19,21,0.14)'

/**
 * Thumb stick of the touch walk mode: one finger drags the knob, the walk speed follows the
 * offset, and the knob springs back to the centre on release. It captures its own pointer and
 * stops the event, so the same drag never turns the camera.
 */
export function TouchJoystick() {
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const pointerId = useRef<number | null>(null)
  const origin = useRef({ x: 0, y: 0 })
  const baseRef = useRef<HTMLDivElement>(null)

  /** Drop the finger: the knob returns to the centre and the walk input stops. */
  const release = useCallback(() => {
    pointerId.current = null
    setDragging(false)
    setKnob({ x: 0, y: 0 })
    resetJoystickVector()
  }, [])

  // A joystick that unmounts mid drag must not leave a walk input behind.
  useEffect(() => () => resetJoystickVector(), [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return
    e.stopPropagation()
    e.preventDefault()
    pointerId.current = e.pointerId
    setDragging(true)
    try { baseRef.current?.setPointerCapture?.(e.pointerId) } catch { /* pointer already gone: the drag still works through the move events */ }
    const rect = baseRef.current?.getBoundingClientRect()
    origin.current = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: e.clientX, y: e.clientY }
    const offset = clampToRadius(e.clientX - origin.current.x, e.clientY - origin.current.y, JOYSTICK_RADIUS_PX)
    setKnob(offset)
    setJoystickVector(joystickVector(offset.x, offset.y, JOYSTICK_RADIUS_PX))
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return
    e.stopPropagation()
    const offset = clampToRadius(e.clientX - origin.current.x, e.clientY - origin.current.y, JOYSTICK_RADIUS_PX)
    setKnob(offset)
    setJoystickVector(joystickVector(offset.x, offset.y, JOYSTICK_RADIUS_PX))
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return
    e.stopPropagation()
    try { baseRef.current?.releasePointerCapture?.(e.pointerId) } catch { /* capture already lost */ }
    release()
  }

  return (
    <div
      className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2"
      style={{ bottom: 'calc(24px + env(safe-area-inset-bottom))' }}
    >
      <div
        ref={baseRef}
        data-testid="touch-joystick"
        role="group"
        aria-label="Walk joystick"
        className="glass-hud pointer-events-auto relative touch-none select-none rounded-full border border-rule!"
        style={{ width: JOYSTICK_BASE_PX, height: JOYSTICK_BASE_PX, boxShadow: SHADOW }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Crosshair of the rest position: the knob covers it while the thumb is down. */}
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-rule" aria-hidden="true" />
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-rule" aria-hidden="true" />
        <div
          data-testid="touch-joystick-knob"
          className="pointer-events-none absolute left-1/2 top-1/2 rounded-full border border-rule bg-paper"
          style={{
            width: JOYSTICK_KNOB_PX,
            height: JOYSTICK_KNOB_PX,
            marginLeft: -JOYSTICK_KNOB_PX / 2,
            marginTop: -JOYSTICK_KNOB_PX / 2,
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            boxShadow: SHADOW,
            // The drag tracks the finger 1:1; the return to the centre is one short mechanical move.
            transition: dragging ? 'none' : 'transform 100ms linear',
          }}
        />
      </div>
    </div>
  )
}
