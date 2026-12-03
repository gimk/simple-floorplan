// UI store for the v2 shell: mode, tool, active artboard, selection and viewport.
import { create } from 'zustand'
import type { Vec } from '../model/geometry'
import type { OpeningKind, Selection, ViewProjection, WallViewMode } from '../model/types'
import type { TapeSnap } from '../features/tape/geometry'
import { isMobileViewerNow, subscribeMobileViewer } from './useDesktop'

export type View = { x: number; y: number; zoom: number }
/** 3D View mode backdrop: two studio colours, a procedural daylight sky and a city skyline. */
export type ViewBackdrop = 'dark' | 'light' | 'daylight' | 'city'
export type Mode = 'plan' | 'design' | 'views'
export type Tool = 'select' | 'rect' | 'pen' | 'cutout' | 'place-opening' | 'calibrate-image' | 'tape' | 'artboard'

type UiData = {
  /** World point at the screen origin (cm) + screen px per cm. */
  view: View
  tool: Tool
  mode: Mode
  activeArtboardId: string | null
  /** Page shown on the canvas; null or unknown = the first page (see features/pages/activePage.ts). */
  activePageId: string | null
  /** Saved camera of each page, by page id. UI state only: never in the document. */
  pageViews: Record<string, View>
  /** Saved 2D camera of each page and 2D mode, key `${pageId}|${mode}`. UI state only: never in the document. */
  modeViews: Record<string, View>
  selection: Selection
  /** Opening kind being placed while tool = 'place-opening'. */
  placingOpeningKind: OpeningKind | null
  /** Reference image being calibrated while tool = 'calibrate-image'. */
  calibratingImageId: string | null
  /** Left panel (Objects / Furniture) hidden on desktop to reclaim canvas width. */
  leftCollapsed: boolean
  /** Inspect panel hidden on desktop to reclaim canvas width. */
  inspectCollapsed: boolean
  /** Panel shown as a drawer (tablet) or bottom sheet (phone) over the canvas; null = none. */
  drawer: 'left' | 'inspect' | null
  /** Keyboard shortcuts cheat-sheet is open. */
  shortcutsOpen: boolean
  /** 90° angle lock (Plan mode): drawn and edited room angles stay orthogonal. */
  ortho: boolean
  /** Cmd/Ctrl+': draw the canvas grid in Plan mode. */
  showGrid: boolean
  /** Cmd/Ctrl+\: all panels and toolbars are hidden, the canvas keeps the whole window. */
  uiHidden: boolean
  /**
   * Furniture item whose name field the Rename shortcut (Cmd/Ctrl+R) has to focus. The Inspect card
   * of that item focuses the field and clears the request.
   */
  renameRequestId: string | null
  /**
   * The pinned (locked) Tape measurement, in world cm. It stays on the canvas after the Tape tool is
   * left, until its x button is pressed or a new measurement starts (one at a time).
   * UI state only: never saved in the document, never in the undo history.
   */
  pinnedTape: { a: TapeSnap; b: TapeSnap } | null
  /** 3D View mode: how the walls are drawn ('cutaway' by default, a doll-house look). */
  wallViewMode: WallViewMode
  /** 3D View mode: perspective or orthographic camera. */
  viewProjection: ViewProjection
  /** 3D View mode: backdrop of the 3D scene. */
  viewBackdrop: ViewBackdrop
  /** 3D View mode: draw shadows in the 3D scene. */
  viewShadows: boolean
  /** 3D View mode: the ceiling casts its shadow, in the orbit view and in walk mode. */
  viewCeilingShadow: boolean
  /** 3D View mode: the lamps (floor, table, pendant, ceiling, wall lights...) light the scene. */
  viewLamps: boolean
  /** 3D View mode: hour of the sun (6 to 23, local time; night after 21:30). UI state only. */
  viewSunHour: number
  /** 3D View mode: render furniture as simple boxes/cylinders instead of detailed 3D models. */
  viewSimpleFurniture: boolean
  /** 3D View mode: walk through the scene in first person (WASD + mouse look) instead of orbiting. */
  walkMode: boolean
  /** Walk mode: eye height of the camera above the floor, in cm. */
  walkEyeHeightCm: number
  /** Walk mode: vertical field of view of the first-person camera, in degrees. */
  walkFovDeg: number
  /** Walk mode: user scale of the touch swipe look speed (0.4 to 2, 1 = default). UI state only. */
  walkTouchLookScale: number
  /** Walk mode: the pointer is captured, so the mouse only looks around and keys move. */
  walkPointerLocked: boolean
  /**
   * Phone read-only viewer. True while MOBILE_VIEWER_QUERY matches (kept in sync below). Canvas layers
   * and shortcuts read it and ignore every edit input; the viewer shell shows no editing UI.
   */
  viewerMode: boolean
}

type UiState = UiData & {
  set: (patch: Partial<UiData>) => void
}

/** localStorage key of the 3D render switches (shadows, ceiling shadow, lamps) the user set last. */
const VIEW_PREFS_KEY = 'sfp.view3dPrefs'
type ViewPrefs = Pick<UiData, 'viewShadows' | 'viewCeilingShadow' | 'viewLamps'>
/** All three are off by default: they make the 3D view much heavier to run. */
const VIEW_PREFS_DEFAULT: ViewPrefs = { viewShadows: false, viewCeilingShadow: false, viewLamps: false }

/** Read the saved 3D render switches (best effort: any problem gives the defaults). */
function loadViewPrefs(): ViewPrefs {
  try {
    const raw = globalThis.localStorage?.getItem(VIEW_PREFS_KEY)
    if (!raw) return VIEW_PREFS_DEFAULT
    const v = JSON.parse(raw) as Partial<Record<keyof ViewPrefs, unknown>>
    const pick = (k: keyof ViewPrefs) => (typeof v[k] === 'boolean' ? (v[k] as boolean) : VIEW_PREFS_DEFAULT[k])
    return { viewShadows: pick('viewShadows'), viewCeilingShadow: pick('viewCeilingShadow'), viewLamps: pick('viewLamps') }
  } catch {
    return VIEW_PREFS_DEFAULT
  }
}

const initialViewPrefs = loadViewPrefs()

export const useUi = create<UiState>((set) => ({
  view: { x: -100, y: -100, zoom: 1 },
  tool: 'select',
  mode: 'plan',
  activeArtboardId: null,
  activePageId: null,
  pageViews: {},
  modeViews: {},
  selection: { kind: 'none' },
  placingOpeningKind: null,
  calibratingImageId: null,
  leftCollapsed: false,
  inspectCollapsed: false,
  drawer: null,
  shortcutsOpen: false,
  ortho: false,
  showGrid: true,
  uiHidden: false,
  renameRequestId: null,
  pinnedTape: null,
  wallViewMode: 'cutaway',
  viewProjection: 'perspective',
  viewBackdrop: 'light',
  viewShadows: initialViewPrefs.viewShadows,
  viewSimpleFurniture: false,
  viewSunHour: 14,
  viewCeilingShadow: initialViewPrefs.viewCeilingShadow,
  viewLamps: initialViewPrefs.viewLamps,
  walkMode: false,
  walkEyeHeightCm: 165,
  walkFovDeg: 50,
  walkTouchLookScale: 1,
  walkPointerLocked: false,
  viewerMode: isMobileViewerNow(),
  set: (patch) => set(patch),
}))

// Save the 3D render switches when the user changes one, so the next visit starts with them.
useUi.subscribe((s, prev) => {
  if (s.viewShadows === prev.viewShadows && s.viewCeilingShadow === prev.viewCeilingShadow && s.viewLamps === prev.viewLamps) return
  try {
    const prefs: ViewPrefs = { viewShadows: s.viewShadows, viewCeilingShadow: s.viewCeilingShadow, viewLamps: s.viewLamps }
    globalThis.localStorage?.setItem(VIEW_PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Private mode or full storage: keep the switches for this session only.
  }
})

/** Key of the saved 2D camera of a mode on a page, in `modeViews`. */
export const modeViewKey = (pageId: string, mode: Mode): string => `${pageId}|${mode}`

// Keep one 2D camera per page and 2D mode: Plan and Design share `view`, View mode has none.
// Only a mode change runs the body: the setState below keeps the mode, so the subscriber returns early.
useUi.subscribe((s, prev) => {
  if (s.mode === prev.mode) return
  // `activePageId` only: importing features/pages here would make an import cycle.
  const page = s.activePageId ?? ''
  const modeViews = { ...s.modeViews }
  if (prev.mode !== 'views') modeViews[modeViewKey(page, prev.mode)] = prev.view
  const restore = s.mode !== 'views' ? modeViews[modeViewKey(page, s.mode)] : undefined
  useUi.setState(restore ? { modeViews, view: restore } : { modeViews })
})

/** True while the phone read-only viewer is active. Use it to guard any edit path. */
export const isViewerMode = (): boolean => useUi.getState().viewerMode

// Keep `viewerMode` in sync with the media query. Entering the viewer drops every edit state.
subscribeMobileViewer((viewer) => {
  if (viewer === useUi.getState().viewerMode) return
  useUi.setState(
    viewer
      ? { viewerMode: true, tool: 'select', selection: { kind: 'none' }, placingOpeningKind: null, calibratingImageId: null, pinnedTape: null, drawer: null, shortcutsOpen: false }
      : { viewerMode: false },
  )
})

/** Pin a locked Tape measurement: it replaces the previous pinned one (only one at a time). */
export const pinTape = (a: TapeSnap, b: TapeSnap): void => useUi.getState().set({ pinnedTape: { a, b } })

/** Drop the pinned Tape measurement (its × button, or the first pointer down of a new measurement). */
export const clearPinnedTape = (): void => useUi.getState().set({ pinnedTape: null })

export type { Vec }
