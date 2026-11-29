// UI state patch of a mode switch, shared by the desktop Mode control, the number shortcuts and the phone tab bar.
import type { Selection } from '../model/types'
import type { Mode } from './uiStore'

/**
 * UI state of a mode switch, shared by the Mode control and the plain '1' / '2' / '3' shortcuts.
 * Design mode has none of the Plan-mode placement tools, so their state is dropped. Views mode is a
 * read-only 3D surface: it keeps no 2D tool, selection or pinned measurement at all. Plan mode drops
 * a Design-mode furniture selection, because nothing in Plan mode can edit a furniture item (the
 * Inspect panel would keep an empty column and Delete would hit furniture from a locked plan).
 * Only Views mode has a walk camera: leaving it always stops the walk and releases the pointer.
 */
export const modeUiPatch = (mode: Mode, selection: Selection) => {
  if (mode === 'views') {
    return {
      mode,
      tool: 'select' as const,
      selection: { kind: 'none' } as Selection,
      placingOpeningKind: null,
      calibratingImageId: null,
      pinnedTape: null,
    }
  }
  if (mode === 'design') {
    return {
      mode,
      tool: 'select' as const,
      selection: { kind: 'none' } as Selection,
      placingOpeningKind: null,
      calibratingImageId: null,
      walkMode: false,
      walkPointerLocked: false,
    }
  }
  return {
    mode,
    ...(selection.kind === 'furniture' || selection.kind === 'furnitureMulti'
      ? { selection: { kind: 'none' } as Selection }
      : {}),
    walkMode: false,
    walkPointerLocked: false,
  }
}

