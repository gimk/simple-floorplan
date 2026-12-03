// PageUp / PageDown show the previous / next page of the project (like the page keys of Figma).
// One `keydown` listener on the window, mounted once by the shell (src/App.tsx).
// The keys do not wrap: PageDown on the last page and PageUp on the first page do nothing.
import { useEffect } from 'react'
import { useDoc } from '../../model/store'
import { useUi } from '../../shell/uiStore'
import { getActivePageId, setActivePage } from './activePage'
import { nextPageId, previousPageId } from './pageNav'

/**
 * True when the focused element owns the keyboard: an input, a textarea, a select, a
 * contenteditable element, or the trigger of a custom dropdown (SelectField, `data-select-field`).
 * Same rule as `isEditable` in src/App.tsx, so a key typed in a field never reaches a shortcut.
 */
export function isFieldTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable === true ||
    !!el.closest?.('[data-select-field]')
  )
}

/** Show the page after the active one. Nothing on the last page. */
export function goToNextPage(): void {
  const id = nextPageId(useDoc.getState().doc.pages ?? [], getActivePageId())
  if (id) setActivePage(id)
}

/** Show the page before the active one. Nothing on the first page. */
export function goToPreviousPage(): void {
  const id = previousPageId(useDoc.getState().doc.pages ?? [], getActivePageId())
  if (id) setActivePage(id)
}

/** Install the PageUp / PageDown listener for the life of the component (the app shell). */
export function usePageShortcuts(): void {
  useEffect(() => {
    // A drag owns the pointer: switching page would drop the item being dragged.
    let pointerDown = false
    const onPointerDown = () => {
      pointerDown = true
    }
    const onPointerUp = () => {
      pointerDown = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'PageDown' && e.key !== 'PageUp') return
      // A chord (Cmd/Ctrl, Alt, Shift) belongs to the browser or to another shortcut.
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (isFieldTarget(e.target)) return
      if (useUi.getState().viewerMode) return
      if (pointerDown) return
      e.preventDefault()
      if (e.key === 'PageDown') goToNextPage()
      else goToPreviousPage()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointerup', onPointerUp, true)
    window.addEventListener('pointercancel', onPointerUp, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointerup', onPointerUp, true)
      window.removeEventListener('pointercancel', onPointerUp, true)
    }
  }, [])
}
