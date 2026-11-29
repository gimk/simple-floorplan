// Backdrop values of the 3D Views mode, with no Three.js import: the Views panel and the tests read
// them without pulling 'three' out of the lazy 3D chunk. backdrops.ts paints the actual scene from
// these values (documentation/agent-guide.md).
import type { ViewBackdrop } from '../../shell/uiStore'

// Béton & Verre 3D studio: one light concrete cyclorama, no horizon line.
export const STUDIO_TOP = '#F3F4F4'
export const STUDIO_HORIZON = '#E2E4E5'
export const STUDIO_FLOOR = '#ECEDEE'

/** The legacy dark backdrop of older saves. */
export const DARK_ROOM = '#12161b'

/** Page fill shown behind the canvas (before WebGL paints). */
export function backdropCssColor(b: ViewBackdrop): string {
  if (b === 'dark') return DARK_ROOM
  // Same three concrete steps as the skybox, so the first frame is never a flash of another colour.
  if (b === 'light') {
    return `linear-gradient(180deg, ${STUDIO_TOP} 0%, ${STUDIO_HORIZON} 56%, ${STUDIO_FLOOR} 64%, ${STUDIO_FLOOR} 100%)`
  }
  return b === 'daylight' ? '#8fc4ee' : '#b9cfe3'
}

/**
 * 'dark' stays in the schema, in the saved UI state and in the renderer for backward compatibility,
 * but it is no longer offered in the UI: every legacy 'dark' resolves to the light concrete studio.
 */
export function resolveBackdrop(b: ViewBackdrop): ViewBackdrop {
  return b === 'dark' ? 'light' : b
}
