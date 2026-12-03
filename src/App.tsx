// v2 shell: top bar (title, mode, undo/redo, JSON export/import, add image), left panel,
// SVG canvas (grid, reference images, artboard frames), right Inspect panel.
import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react'
import { Download, ClipboardCopy, ClipboardPaste, Ellipsis, ImagePlus, Keyboard, PanelLeft, PanelRight, Pencil, PenTool, Redo2, Square, Undo2, Upload, X } from 'lucide-react'
import { useStore } from 'zustand'
import { Viewport } from './canvas/Viewport'
import { ArtboardContent, ArtboardInspect, ArtboardsLayer } from './features/artboards'
import { copyArtboards, cutArtboards, pasteArtboards } from './features/artboards/clipboard'
import { CalibrateOverlay } from './features/background/CalibrateOverlay'
import { RefImageInspect } from './features/background/RefImageInspect'
import { RefImagesLayer } from './features/background/RefImagesLayer'
import { loadRefImageFile } from './features/background/upload'
import { copyArtboardPng, isCopyPngShortcut } from './features/export/download'
import {
  deleteFurniture,
  deleteFurnitureGroup,
  duplicateFurniture,
  duplicateFurnitureGroup,
  groupFurniture,
  reorderFurniture,
  setFurnitureSelection,
  ungroupFurniture,
} from './features/furniture/actions'
import { alignSelection, distributeSelection, type AlignOp } from './features/furniture/alignSelection'
import { copyFurniture, cutFurniture, pasteFurniture } from './features/furniture/clipboard'
import { flipSelection } from './features/furniture/flip'
import { resolveEscapeGroupSelection } from './features/furniture/groups'
import { moveSelectionToEnd } from './features/furniture/layerOrder'
import { nudgeFurnitureSelection } from './features/furniture/nudge'
import { copyStyle, pasteStyle } from './features/style/styleClipboard'
import { clearSelection, enterGroup, exitGroupToSelection, selectAll } from './features/furniture/selectionActions'
import { zoomToSelection } from './features/furniture/selectionBounds'
import { selectNextFurniture } from './features/furniture/tabOrder'
import { arrowDelta } from './canvas/useCanvasKeyboard'
import { DesignRoomInspect } from './features/furniture/DesignRoomInspect'
import { MeasurementCheatsheet } from './features/furniture/MeasurementCheatsheet'
import { DesignRoomsInspect } from './features/furniture/DesignRoomsInspect'
import { FurnitureInspect } from './features/furniture/FurnitureInspect'
import { FurnitureLayer } from './features/furniture/FurnitureLayer'
import { FurnitureMultiInspect } from './features/furniture/FurnitureMultiInspect'
import { FurniturePanel } from './features/furniture/FurniturePanel'
import { deleteOpening } from './features/openings/actions'
import { ObjectsPanel } from './features/openings/ObjectsPanel'
import { OpeningInspect } from './features/openings/OpeningInspect'
import { OpeningsLayer } from './features/openings/OpeningsLayer'
import { PlaceOpeningOverlay } from './features/openings/PlaceOpeningOverlay'
import { CanvasSelectLayer, MarqueeOverlay } from './features/rooms/CanvasSelectLayer'
import { deleteRoomVertex, deleteRoomWall, deleteRooms } from './features/rooms/actions'
import { PlanToolbar } from './features/rooms/PlanToolbar'
import { RoomInspect } from './features/rooms/RoomInspect'
import { RoomsLayer, type EditWallRequest } from './features/rooms/RoomsLayer'
import { ArtboardToolOverlay } from './features/artboards/ArtboardToolOverlay'
import { RoomToolsOverlay } from './features/rooms/RoomToolsOverlay'
import { WallInspect } from './features/rooms/WallInspect'
import { WallLengthEditor } from './features/rooms/WallLengthEditor'
import { deleteMultiItems } from './features/selection/deleteMulti'
import { MultiInspect } from './features/selection/MultiInspect'
import { normalizeSelection } from './features/selection/multiSelect'
import { PinnedTape, TapeOverlay } from './features/tape/TapeOverlay'
import type { View3DHandle } from './features/view3d/cameraPresets'
import { copyView3DPng } from './features/view3d/exportPng'
import { SceneSettingsInspect } from './features/view3d/SceneSettingsInspect'
import { ViewsPanel } from './features/view3d/ViewsPanel'
import { PagesPanel } from './features/pages/PagesPanel'
import { getActivePageId, getPageArtboards, usePageArtboards } from './features/pages/activePage'
import { usePageShortcuts } from './features/pages/usePageShortcuts'
import { WalkHud } from './features/view3d/WalkHud'
import { toast, undoShortcut } from './features/toast'
import { ToastHost } from './features/toast/ToastHost'
import { selectRoom } from './features/artboards/selection'
import { useDoc } from './model/store'
import type { Artboard, MultiTarget, ProjectDoc, Selection } from './model/types'
import { CanvasGrid } from './shell/CanvasGrid'
import { IconButton, Keycap, Segmented } from './shell/panel'
import { initTheme } from './shell/theme'
import { modeUiPatch } from './shell/modeUi'
import { useUi, type Mode } from './shell/uiStore'
import { shortcutsBlocked, useDialogFocus } from './shell/useDialogFocus'
import { isGridToggleShortcut } from './shell/shortcuts'
import { ShortcutsModal } from './shell/ShortcutsModal'
import { useMediaQuery } from './shell/useDesktop'
import { ZoomControls } from './shell/ZoomControls'
import { canvasCenterWorld, fitAll, zoomIn, zoomOut, zoomReset } from './shell/zoom'
import { MobileApp } from './shell/mobile/MobileApp'
import { CloudMenu } from './sync/CloudMenu'
import { exportProjectJson, importProjectJson, parseProjectJson, serializeProject } from './sync/jsonFile'

initTheme()

const MODES: { value: Mode; label: string; title: string; shortcut: string }[] = [
  { value: 'plan', label: 'Plan', title: 'Plan (1)', shortcut: '1' },
  { value: 'design', label: 'Design', title: 'Design (2)', shortcut: '2' },
  { value: 'views', label: 'Views', title: 'Views (3)', shortcut: '3' },
]

/** Text button of the inverted black top bar (Add image). 36 px high, 44 px on a coarse pointer. */
const BAR_BTN =
  'flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border border-rule-inv bg-transparent px-2 text-xs uppercase tracking-[0.04em] text-paper hover:bg-ink-inv-hover active:bg-ink-inv-press disabled:opacity-40 disabled:hover:bg-transparent aria-disabled:opacity-40 aria-disabled:hover:bg-transparent pointer-coarse:h-11'

/** Thin divider between the groups of the inverted black top bar. */
const DIVIDER = <div className="mx-1 hidden h-5 w-px bg-rule-inv lg:block" aria-hidden="true" />

const isMac = undoShortcut() === '⌘Z'
const REDO_KEYS = isMac ? '⌘⇧Z' : 'Ctrl+Y'

const isEditable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return (
    !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
  )
}

/** True while the object a mixed multi-selection target points at still exists in `artboard`. */
const multiItemExists = (artboard: Artboard | undefined, item: MultiTarget): boolean => {
  if (!artboard) return false
  switch (item.kind) {
    case 'room':
      return artboard.rooms.some((r) => r.id === item.roomId)
    case 'wall':
      return artboard.rooms.some((r) => r.id === item.roomId && item.edgeIndex < r.vertices.length)
    case 'opening':
      return artboard.openings.some((o) => o.id === item.openingId)
    case 'furniture':
      return artboard.furniture.some((f) => f.id === item.furnitureId)
  }
}

/** Targets of `items` that still exist on `artboard`, in selection order. */
const existingMultiItems = (artboard: Artboard | undefined, items: readonly MultiTarget[]): MultiTarget[] =>
  items.filter((t) => multiItemExists(artboard, t))

/**
 * Delete every object of a 'multi' selection in ONE useDoc update (= one undo step), then clear the
 * selection. Objects that already vanished are skipped, so a fully stale selection records nothing.
 */
function deleteMultiSelection(selection: { artboardId: string; items: MultiTarget[] }): void {
  const artboard = useDoc.getState().doc.artboards.find((a) => a.id === selection.artboardId)
  const items = artboard ? existingMultiItems(artboard, selection.items) : []
  const artboardId = selection.artboardId
  if (artboard && items.length > 0) {
    useDoc.getState().update((d) => {
      const draft = d.artboards.find((a) => a.id === artboardId)
      if (draft) deleteMultiItems(draft, items)
    })
  }
  useUi.getState().set({ selection: { kind: 'none' } })
}

/** Alt + this physical key aligns the furniture selection. Option changes e.key on macOS: use e.code. */
const ALIGN_CODES: Record<string, AlignOp> = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'top',
  KeyS: 'bottom',
  KeyH: 'center-h',
  KeyV: 'center-v',
}

// 'three' lives in its own chunk: it loads only when Views mode opens.
const View3D = lazy(() => import('./features/view3d/View3D'))

/** Modal to paste project JSON text (no file picker). Same parsing as the file import, incl. v1 conversion. */
function PasteJsonModal({ onClose, onImported }: { onClose: () => void; onImported: (doc: ProjectDoc) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  useDialogFocus(true, dialogRef)
  const submit = () => {
    const r = parseProjectJson(text)
    if (!r.ok) { setError(r.error); return }
    onImported(r.doc)
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" data-testid="paste-json-modal-root">
      <button type="button" aria-label="Close paste JSON" tabIndex={-1} className="absolute inset-0 bg-[var(--scrim)]" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Paste JSON"
        data-testid="paste-json-modal"
        className="glass-overlay anim-wipe-down relative flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto border border-ink! p-4 text-sm text-ink"
      >
        <div className="flex items-center justify-between border-b border-rule-hair pb-2">
          <h2 className="text-base font-semibold tracking-tight text-ink">Paste JSON</h2>
          <IconButton label="Close" icon={<X size={16} />} onClick={onClose} />
        </div>
        <textarea
          data-testid="paste-json-textarea"
          aria-label="Project JSON"
          value={text}
          onChange={(e) => { setText(e.target.value); setError(null) }}
          rows={12}
          spellCheck={false}
          className="w-full resize-y border border-rule bg-paper p-2 font-mono text-xs text-ink hover:border-ink focus:border-ink"
        />
        {error && <p role="alert" data-testid="paste-json-error" className="text-xs text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="flex h-9 shrink-0 items-center justify-center gap-1.5 border border-ink bg-paper px-3 text-sm text-ink hover:bg-slab-hover pointer-coarse:h-11" onClick={onClose}>Cancel</button>
          <button type="button" data-testid="paste-json-submit" className="flex h-9 shrink-0 items-center justify-center gap-1.5 border border-ink bg-ink px-3 text-sm font-medium text-paper hover:bg-ink-2 pointer-coarse:h-11" onClick={submit}>Import</button>
        </div>
      </div>
    </div>
  )
}

/** Name of a mode in a sentence, for the hints of the actions that need Plan mode. */
const modeName = (mode: Mode): string => (mode === 'views' ? 'Views' : mode === 'design' ? 'Design' : 'Plan')

const key0 = (e: KeyboardEvent) => e.key.toLowerCase()

function DesktopApp() {
  const mode = useUi((s) => s.mode)
  const tool = useUi((s) => s.tool)
  const setUi = useUi((s) => s.set)
  const selection = useUi((s) => s.selection)
  const activeArtboardId = useUi((s) => s.activeArtboardId)
  const viewZoom = useUi((s) => s.view.zoom)
  const calibratingImageId = useUi((s) => s.calibratingImageId)
  const refImages = useDoc((s) => s.doc.refImages)
  const title = useDoc((s) => s.doc.title)
  const pageCount = useDoc((s) => s.doc.pages?.length ?? 1)
  const hasAnyRoom = useDoc((s) => s.doc.artboards.some((a) => a.rooms.length > 0))
  // Only the artboards of the active page reach the canvas (frames, rooms, furniture, openings).
  const artboards = usePageArtboards()
  usePageShortcuts()
  const canUndo = useStore(useDoc.temporal, (s) => s.pastStates.length > 0)
  const canRedo = useStore(useDoc.temporal, (s) => s.futureStates.length > 0)
  const view3dRef = useRef<View3DHandle | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const [dropping, setDropping] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [pasteOpen, setPasteOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)
  const moreOpenRef = useRef(false)
  // Mirror the state into a ref (not during render) so the global key handler below
  // sees the current value without re-subscribing on every change.
  useEffect(() => {
    moreOpenRef.current = moreOpen
  }, [moreOpen])
  const moreId = useId()
  const drawer = useUi((s) => s.drawer)
  const leftCollapsed = useUi((s) => s.leftCollapsed)
  const inspectCollapsed = useUi((s) => s.inspectCollapsed)
  const shortcutsOpen = useUi((s) => s.shortcutsOpen)
  const uiHidden = useUi((s) => s.uiHidden)
  const showGrid = useUi((s) => s.showGrid)
  const isMd = useMediaQuery('(min-width: 768px)')
  const isLg = useMediaQuery('(min-width: 1024px)')
  // Wall-length editor request + the selection object that opened it (see `wallEditor` below).
  const [editWall, setEditWall] = useState<{ req: EditWallRequest; openedWith: Selection } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey
      const key = e.key.toLowerCase()
      // Walk mode owns the keyboard of the 3D view (WASD, Shift, Esc, click and drag to look):
      // W (wall cycle), R (fit), F, +, - and 0 must not steal the walk keys.
      const walking = () => {
        const ui = useUi.getState()
        return ui.mode === 'views' && ui.walkMode
      }
      // Escape closes the cheat sheet first, then an open panel drawer / bottom sheet.
      if (e.key === 'Escape') {
        const ui = useUi.getState()
        if (ui.shortcutsOpen) {
          e.preventDefault()
          ui.set({ shortcutsOpen: false })
          return
        }
        if (ui.drawer) {
          e.preventDefault()
          ui.set({ drawer: null })
          return
        }
        // A hidden UI (Cmd/Ctrl+\) comes back before anything else.
        if (ui.uiHidden) {
          e.preventDefault()
          ui.set({ uiHidden: false })
          return
        }
        // Walk mode without the pointer captured: Esc leaves the walk. When the pointer IS captured,
        // the browser uses Esc to release it and the next Esc leaves the walk.
        if (ui.mode === 'views' && ui.walkMode && !document.pointerLockElement) {
          e.preventDefault()
          ui.set({ walkMode: false, walkPointerLocked: false })
          return
        }
        if (ui.mode === 'design' && ui.selection.kind === 'furniture') {
          const sel = ui.selection
          const ab = useDoc.getState().doc.artboards.find((a) => a.id === sel.artboardId)
          const groupIds = resolveEscapeGroupSelection(ab, sel)
          if (groupIds) {
            e.preventDefault()
            setFurnitureSelection(sel.artboardId, groupIds)
            return
          }
        }
        // Esc has no other job left: clear the selection.
        if (ui.selection.kind !== 'none') {
          e.preventDefault()
          clearSelection()
        }
        return
      }
      // '?' toggles the keyboard shortcuts cheat sheet.
      if (plain && e.key === '?') {
        e.preventDefault()
        useUi.getState().set({ shortcutsOpen: !useUi.getState().shortcutsOpen })
        return
      }
      // Nothing below may fire behind an open cheat sheet, More menu or dialog.
      if (shortcutsBlocked({ shortcutsOpen: useUi.getState().shortcutsOpen, moreOpen: moreOpenRef.current }, document)) return
      // Plain '1' / '2' / '3' switch the mode (same state reset as the Mode control). They come
      // first so that they keep working in Views mode, where every other shortcut is off.
      // Shift is excluded: on AZERTY, Shift+1 / Shift+2 report key '1' / '2' and are the fit shortcuts.
      if (plain && !e.shiftKey && (key === '1' || key === '2' || key === '3')) {
        e.preventDefault()
        const ui = useUi.getState()
        ui.set(modeUiPatch(key === '1' ? 'plan' : key === '2' ? 'design' : 'views', ui.selection))
        return
      }
      // Zoom: + / = in, - out, 0 = 100%, F or Shift+1 = fit all.
      if (plain && (e.key === '+' || e.key === '=') && !walking()) { e.preventDefault(); zoomIn(); return }
      if (plain && (e.key === '-' || e.key === '_') && !walking()) { e.preventDefault(); zoomOut(); return }
      if (plain && e.key === '0' && !walking()) { e.preventDefault(); zoomReset(); return }
      if (plain && !walking() && (key0(e) === 'f' || (e.shiftKey && e.code === 'Digit1'))) { e.preventDefault(); fitAll(); return }
      // Undo: Cmd/Ctrl+Z. Redo: Cmd/Ctrl+Shift+Z, or Ctrl+Y on Windows/Linux.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && (key === 'z' || key === 'y')) {
        e.preventDefault()
        if (key === 'y' || e.shiftKey) useDoc.getState().redo()
        else useDoc.getState().undo()
        return
      }
      // Shift+2 zooms to fit the current selection (F / Shift+1 fit everything).
      if (plain && e.shiftKey && e.code === 'Digit2') {
        if (zoomToSelection()) e.preventDefault()
        return
      }
      // Cmd/Ctrl+\ hides every panel and toolbar; Esc or the same key shows them again.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.code === 'Backslash' || e.key === '\\')) {
        e.preventDefault()
        const ui = useUi.getState()
        ui.set({ uiHidden: !ui.uiHidden })
        return
      }
      // W cycles the wall display of the 3D view: off -> back only (cutaway) -> on -> off.
      if (plain && !e.shiftKey && key === 'w' && useUi.getState().mode === 'views' && !walking()) {
        e.preventDefault()
        const ui = useUi.getState()
        ui.set({ wallViewMode: ui.wallViewMode === 'off' ? 'cutaway' : ui.wallViewMode === 'cutaway' ? 'on' : 'off' })
        return
      }
      // R flies the 3D camera back to the fit view. Shift+Cmd/Ctrl+C copies the current 3D view as a PNG.
      if (useUi.getState().mode === 'views') {
        if (plain && !e.shiftKey && key === 'r' && !walking()) {
          e.preventDefault()
          view3dRef.current?.applyPreset('fit')
          return
        }
        if (isCopyPngShortcut(e)) {
          e.preventDefault()
          void view3dRef.current?.capturePngBlob().then((blob) => {
            if (blob) return copyView3DPng(blob)
            toast('The 3D view is not ready', { kind: 'error' })
          }).catch((err: unknown) => toast(`Copy failed: ${err instanceof Error ? err.message : String(err)}`, { kind: 'error' }))
          return
        }
      }
      // Views mode is a read-only 3D surface: no 2D tool, edit or selection shortcut runs there.
      // Undo / redo, the zoom keys and the panel-hiding toggle above stay live.
      if (useUi.getState().mode === 'views') return
      // Cmd/Ctrl+' shows or hides the canvas grid. Matched on the key character and on the
      // physical code, so a French AZERTY keyboard (where `'` is not Quote) works too.
      if (isGridToggleShortcut(e)) {
        e.preventDefault()
        const ui = useUi.getState()
        ui.set({ showGrid: !ui.showGrid })
        return
      }
      // Cmd/Ctrl+A selects all furniture of the artboard (Plan mode: all rooms of a multi-room selection).
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.code === 'KeyA' || key === 'a')) {
        if (selectAll()) {
          e.preventDefault()
          return
        }
        if (useUi.getState().mode === 'design') e.preventDefault()
        return
      }
      // Cmd/Ctrl+R renames the single selected item: the Inspect card focuses its name field.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.code === 'KeyR' || key === 'r')) {
        const ui = useUi.getState()
        if (ui.mode === 'design' && ui.selection.kind === 'furniture') {
          e.preventDefault()
          // The name field lives in the Inspect panel: make sure the panel is on screen.
          ui.set({ renameRequestId: ui.selection.furnitureId, inspectCollapsed: false })
          return
        }
        return
      }
      // Distribute (equal gaps): Ctrl+Option+H / V on a Mac (as in Figma), Shift+Alt+H / V elsewhere,
      // because Ctrl+Alt+V is Paste properties there. Kept apart from Option+Cmd+V on a Mac.
      const distributeChord = isMac
        ? e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey
        : e.shiftKey && e.altKey && !e.ctrlKey && !e.metaKey
      if (distributeChord && (e.code === 'KeyH' || e.code === 'KeyV')) {
        e.preventDefault()
        distributeSelection(e.code === 'KeyH' ? 'horizontal' : 'vertical')
        return
      }
      // Option+Cmd+C / Option+Cmd+V (Ctrl+Alt elsewhere) copy and paste the colour/material style of
      // the selected furniture, doors/windows, walls and rooms (a mixed multi-selection too).
      // preventDefault runs even when there is nothing to copy or paste, because Chrome opens its
      // DevTools inspect tool on Option+Cmd+C.
      if ((isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && e.altKey && !e.shiftKey) {
        if (e.code === 'KeyC') {
          e.preventDefault()
          copyStyle()
          return
        }
        if (e.code === 'KeyV') {
          e.preventDefault()
          pasteStyle()
          return
        }
      }
      // Cmd/Ctrl+C, Cmd/Ctrl+X and Cmd/Ctrl+V copy, cut and paste the selected furniture.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && useUi.getState().mode === 'design') {
        if (e.code === 'KeyC' || key === 'c') {
          if (copyFurniture() > 0) {
            e.preventDefault()
            return
          }
        }
        if (e.code === 'KeyX' || key === 'x') {
          if (cutFurniture() > 0) {
            e.preventDefault()
            return
          }
        }
        if (e.code === 'KeyV' || key === 'v') {
          if (pasteFurniture().length > 0) {
            e.preventDefault()
            return
          }
        }
      }
      // Cmd/Ctrl+C, Cmd/Ctrl+X and Cmd/Ctrl+V copy, cut and paste the selected ARTBOARD (Plan mode).
      // The three calls do nothing unless an artboard is selected (cut, paste: and the clipboard
      // holds one), so the keys of a room, wall, opening or reference-image selection stay free for
      // their own handler.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && useUi.getState().mode === 'plan') {
        if (e.code === 'KeyC' || key === 'c') {
          if (copyArtboards() > 0) {
            e.preventDefault()
            return
          }
        }
        if (e.code === 'KeyX' || key === 'x') {
          if (cutArtboards() > 0) {
            e.preventDefault()
            return
          }
        }
        if (e.code === 'KeyV' || key === 'v') {
          if (pasteArtboards().length > 0) {
            e.preventDefault()
            return
          }
        }
      }
      // Alt + A / D / W / S / H / V align the selected furniture inside the selection bounds.
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        const op = ALIGN_CODES[e.code]
        if (op && alignSelection(op)) {
          e.preventDefault()
          return
        }
      }
      // Tab / Shift+Tab step through the furniture of the artboard, in layer order and wrapping around.
      if (plain && e.key === 'Tab' && useUi.getState().mode === 'design' && !e.defaultPrevented) {
        if (selectNextFurniture(e.shiftKey)) {
          e.preventDefault()
          return
        }
      }
      // Enter enters a selected group (its top member), Shift+Enter selects the whole group again.
      if (plain && e.key === 'Enter' && useUi.getState().mode === 'design') {
        if (e.shiftKey ? exitGroupToSelection() : enterGroup()) {
          e.preventDefault()
          return
        }
        return
      }
      // Arrow keys nudge the selected furniture by 1 cm (10 cm with Shift). The focused canvas
      // already handles them, so a handled event is left alone.
      if (!e.metaKey && !e.ctrlKey && !e.altKey && useUi.getState().mode === 'design' && e.key.startsWith('Arrow')) {
        if (e.defaultPrevented) return
        const delta = arrowDelta(e.key, e.shiftKey)
        if (delta && nudgeFurnitureSelection(delta.dx, delta.dy)) {
          e.preventDefault()
          return
        }
      }
      // Shift+H / Shift+V flip the selected furniture.
      if (plain && e.shiftKey && (e.code === 'KeyH' || e.code === 'KeyV')) {
        if (flipSelection(e.code === 'KeyH' ? 'x' : 'y')) {
          e.preventDefault()
          return
        }
      }
      // Plain 'm' toggles the quick Tape measure in both modes; in Design mode 'v' leaves it.
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (key === 'm' || key === 'v')) {
        const ui = useUi.getState()
        if (key === 'm') {
          e.preventDefault()
          ui.set({ tool: ui.tool === 'tape' ? 'select' : 'tape' })
          return
        }
        if (ui.mode === 'design' && ui.tool === 'tape') {
          e.preventDefault()
          ui.set({ tool: 'select' })
          return
        }
      }
      // Plain 'o' toggles the 90° angle lock in Plan mode.
      if (key === 'o' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const ui = useUi.getState()
        if (ui.mode === 'plan') {
          e.preventDefault()
          ui.set({ ortho: !ui.ortho })
          return
        }
      }
      // Cmd/Ctrl+G groups 2+ selected furniture items; Cmd/Ctrl+Shift+G ungroups touched groups.
      if ((e.metaKey || e.ctrlKey) && key === 'g' && !e.altKey) {
        const ui = useUi.getState()
        if (ui.mode === 'design') {
          if (e.shiftKey && (ui.selection.kind === 'furniture' || ui.selection.kind === 'furnitureMulti')) {
            e.preventDefault()
            const ids = ui.selection.kind === 'furniture' ? [ui.selection.furnitureId] : ui.selection.furnitureIds
            ungroupFurniture(ui.selection.artboardId, ids)
            return
          }
          if (!e.shiftKey && ui.selection.kind === 'furnitureMulti' && ui.selection.furnitureIds.length >= 2) {
            e.preventDefault()
            groupFurniture(ui.selection.artboardId, ui.selection.furnitureIds)
            return
          }
        }
      }
      // Cmd/Ctrl+D duplicates the selected item: furniture in Design mode, the artboard in Plan mode.
      if ((e.metaKey || e.ctrlKey) && key === 'd' && !e.altKey && !e.shiftKey) {
        const ui = useUi.getState()
        if (ui.mode === 'design' && ui.selection.kind === 'furniture') {
          e.preventDefault()
          duplicateFurniture(ui.selection.artboardId, ui.selection.furnitureId)
        } else if (ui.mode === 'design' && ui.selection.kind === 'furnitureMulti') {
          // One update for the whole group, then the copies become the selection.
          e.preventDefault()
          duplicateFurnitureGroup(ui.selection.artboardId, ui.selection.furnitureIds)
        } else if (ui.mode === 'plan' && ui.selection.kind === 'artboard') {
          e.preventDefault()
          const copyId = useDoc.getState().duplicateArtboard(ui.selection.artboardId)
          if (copyId) {
            useUi.getState().set({
              activeArtboardId: copyId,
              selection: { kind: 'artboard', artboardId: copyId },
            })
          }
        }
        return
      }
      // Shift+Cmd+C (Mac) / Ctrl+Shift+C copies the selected (or active) artboard to the clipboard as a PNG.
      if (isCopyPngShortcut(e)) {
        const ui = useUi.getState()
        const doc = useDoc.getState().doc
        const targetId = ui.selection.kind === 'artboard' ? ui.selection.artboardId : ui.activeArtboardId
        // Fall back to the first artboard of the active page: copying a picture of another page is a surprise.
        const ab = doc.artboards.find((a) => a.id === targetId) ?? getPageArtboards()[0] ?? doc.artboards[0]
        if (!ab) return
        e.preventDefault()
        void copyArtboardPng(ab, {
          projectTitle: doc.title,
          northDeg: doc.northDeg,
          includeFurniture: ui.mode === 'design' || ab.furniture.length > 0,
          includeWallLabels: true,
        }).then(
          () => toast('PNG copied'),
          (err) => toast(`Copy failed: ${err instanceof Error ? err.message : String(err)}`, { kind: 'error' }),
        )
        return
      }
      // Cmd/Ctrl+[ / ] send the selected furniture to the back / front; [ and ] step it once.
      if (!e.altKey && (e.key === '[' || e.key === ']' || e.code === 'BracketLeft' || e.code === 'BracketRight')) {
        const ui = useUi.getState()
        const back = e.key === '[' || e.code === 'BracketLeft'
        if (ui.mode === 'design' && (ui.selection.kind === 'furniture' || ui.selection.kind === 'furnitureMulti')) {
          e.preventDefault()
          if (e.metaKey || e.ctrlKey) {
            // Whole selection (groups included) to one end of the stack, relative order kept.
            moveSelectionToEnd(back ? 'back' : 'front')
          } else if (ui.selection.kind === 'furniture') {
            reorderFurniture(ui.selection.artboardId, ui.selection.furnitureId, back ? 'backward' : 'forward')
          }
          return
        }
      }
      // Delete / Backspace removes the selected opening, reference image, furniture, rooms, or every
      // object of a mixed multi-selection (one undo step).
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const ui = useUi.getState()
      // Design mode: only furniture can be deleted (the room geometry is locked).
      if (ui.mode === 'design') {
        if (ui.selection.kind === 'furniture') {
          e.preventDefault()
          deleteFurniture(ui.selection.artboardId, ui.selection.furnitureId)
        } else if (ui.selection.kind === 'furnitureMulti') {
          // One update for the whole group = one undo step; the selection is cleared by the action.
          e.preventDefault()
          deleteFurnitureGroup(ui.selection.artboardId, ui.selection.furnitureIds)
        } else if (ui.selection.kind === 'multi') {
          // Mixed furniture and rooms: one update = one undo step, then the selection is cleared.
          e.preventDefault()
          deleteMultiSelection(ui.selection)
        }
        return
      }
      if (ui.tool === 'calibrate-image') return
      const sel = ui.selection
      if (sel.kind === 'refImage') {
        e.preventDefault()
        useDoc.getState().deleteRefImage(sel.imageId)
        useUi.getState().set({ selection: { kind: 'none' }, calibratingImageId: null })
        return
      }
      if (sel.kind === 'opening') {
        e.preventDefault()
        deleteOpening(sel.artboardId, sel.openingId)
        useUi.getState().set({ selection: { kind: 'none' } })
        return
      }
      if (sel.kind === 'vertex') {
        e.preventDefault()
        if (deleteRoomVertex(sel.artboardId, sel.roomId, sel.vertexIndex)) selectRoom(sel.artboardId, sel.roomId)
        else toast('A room needs at least 3 points')
        return
      }
      if (sel.kind === 'wall') {
        e.preventDefault()
        if (deleteRoomWall(sel.artboardId, sel.roomId, sel.edgeIndex)) selectRoom(sel.artboardId, sel.roomId)
        else toast('A room needs at least 3 walls')
        return
      }
      if (sel.kind === 'room' && sel.roomIds.length > 0) {
        e.preventDefault()
        deleteRooms(sel.artboardId, sel.roomIds)
        useUi.getState().set({ selection: { kind: 'none' } })
        return
      }
      // A mixed selection deletes every object it holds in one undo step (deleteMulti.ts).
      if (sel.kind === 'multi') {
        e.preventDefault()
        deleteMultiSelection(sel)
        return
      }
      // An artboard delete keeps at least one artboard in the document. The page may become empty:
      // the first artboard of the active page then becomes active, or none does.
      if (sel.kind === 'artboard') {
        if (useDoc.getState().doc.artboards.length <= 1) return
        e.preventDefault()
        useDoc.getState().deleteArtboard(sel.artboardId)
        const next = getPageArtboards()[0]
        if (next) useUi.getState().set({ activeArtboardId: next.id, selection: { kind: 'artboard', artboardId: next.id } })
        else useUi.getState().set({ activeArtboardId: null, selection: { kind: 'none' } })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Chrome opens its DevTools inspect tool on Option+Cmd+C even while a text field has focus,
  // where the main keydown handler above returns early. Block only that combo; Option+Cmd+V keeps
  // its default behavior in text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) && e.altKey && !e.shiftKey && e.code === 'KeyC') {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [])

  // Block the browser page zoom from a trackpad pinch (Chrome sends a 'wheel' event with
  // ctrlKey) and from Ctrl+scroll. This listener only calls preventDefault and never stops
  // propagation, so the canvas wheel / pinch zoom in Viewport.tsx keeps working.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault()
    }
    const onGesture = (e: Event) => e.preventDefault()
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('gesturestart', onGesture, { passive: false })
    window.addEventListener('gesturechange', onGesture, { passive: false })
    window.addEventListener('gestureend', onGesture, { passive: false })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('gesturestart', onGesture)
      window.removeEventListener('gesturechange', onGesture)
      window.removeEventListener('gestureend', onGesture)
    }
  }, [])

  // B7: a "calibrating image" id that outlives its tool would re-open the overlay with the old
  // 2 points on the next calibration. Clear it as soon as the tool leaves 'calibrate-image'.
  useEffect(() => {
    if (tool !== 'calibrate-image' && calibratingImageId) useUi.getState().set({ calibratingImageId: null })
  }, [tool, calibratingImageId])

  // Close the overflow menu on Escape or a press outside it.
  useEffect(() => {
    if (!moreOpen) return
    const onDown = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false)
        moreRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  // A drawer / bottom sheet gets out of the way once the user picks a tool to work on the canvas.
  useEffect(() => {
    if (tool !== 'select' && useUi.getState().drawer === 'left') useUi.getState().set({ drawer: null })
  }, [tool])

  const onImport = async (file: File | undefined) => {
    if (!file) return
    const r = await importProjectJson(file)
    if (r.ok) {
      useDoc.getState().hydrate(r.doc)
      setUi({ activeArtboardId: null, selection: { kind: 'none' }, pinnedTape: null })
      toast(`Imported "${r.doc.title}"`)
    } else toast(`Import failed: ${r.error}`)
  }

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(serializeProject(useDoc.getState().doc))
      toast('Project JSON copied')
    } catch (err) {
      toast(`Copy failed: ${err instanceof Error ? err.message : 'clipboard unavailable'}`)
    }
  }

  const onPasted = (doc: ProjectDoc) => {
    useDoc.getState().hydrate(doc)
    setUi({ activeArtboardId: null, selection: { kind: 'none' }, pinnedTape: null })
    setPasteOpen(false)
    toast(`Imported "${doc.title}"`)
  }

  /** Load every dropped/picked file as a reference image and select the last one. */
  const addRefImages = async (files: FileList | null) => {
    const list = files ? [...files] : []
    if (list.length === 0) return
    // No 2D canvas mounted (Views mode): the image still loads, on the world origin.
    const center = canvasCenterWorld() ?? { x: 0, y: 0 }
    for (const file of list) {
      try {
        const img = await loadRefImageFile(file, center)
        // A new image belongs to the page the user is drawing on.
        useDoc.getState().addRefImage({ ...img, pageId: getActivePageId() })
        useUi.getState().set({ selection: { kind: 'refImage', imageId: img.id } })
        toast(`Added reference image "${img.name}"`)
      } catch (err) {
        toast(`Could not add "${file.name}": ${err instanceof Error ? err.message : 'unknown error'}`)
      }
    }
  }

  // Drop a PNG/JPG/WebP/SVG or a PDF page on the canvas (Plan mode only).
  const onDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    // Always swallow the file drag: otherwise the browser opens the file by itself.
    e.preventDefault()
    // 'copy' in both modes, so the drop event fires and Design mode can explain why nothing was added.
    e.dataTransfer.dropEffect = 'copy'
    setDropping(true)
  }
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDropping(false)
    if (mode !== 'plan') {
      toast('Reference images can only be added in Plan mode. Press 1 to switch.')
      return
    }
    void addRefImages(e.dataTransfer.files)
  }

  /**
   * True while the room, wall or opening of the selection still exists. A deleted item (or an undo
   * of its creation) leaves a stale selection: the Inspect panel then falls back to the artboard card
   * instead of showing an empty column.
   */
  const selectionExists =
    selection.kind === 'room'
      ? !!artboards
          .find((a) => a.id === selection.artboardId)
          ?.rooms.some((r) => selection.roomIds.includes(r.id))
      : selection.kind === 'wall'
        ? !!artboards
            .find((a) => a.id === selection.artboardId)
            ?.rooms.some((r) => r.id === selection.roomId && selection.edgeIndex < r.vertices.length)
        : selection.kind === 'vertex'
          ? !!artboards
              .find((a) => a.id === selection.artboardId)
              ?.rooms.some((r) => r.id === selection.roomId && selection.vertexIndex < r.vertices.length)
        : selection.kind === 'opening'
          ? !!artboards
              .find((a) => a.id === selection.artboardId)
              ?.openings.some((o) => o.id === selection.openingId)
          : selection.kind === 'refImage'
            ? refImages.some((i) => i.id === selection.imageId)
            : selection.kind === 'furniture'
              ? !!artboards
                  .find((a) => a.id === selection.artboardId)
                  ?.furniture.some((f) => f.id === selection.furnitureId)
              : selection.kind === 'furnitureMulti'
                ? // A group needs at least 2 items that still exist; a lone survivor shows as missing.
                  (artboards
                    .find((a) => a.id === selection.artboardId)
                    ?.furniture.filter((f) => selection.furnitureIds.includes(f.id)).length ?? 0) >= 2
                : selection.kind === 'multi'
                  ? // One live item is enough: the mixed card styles what is left.
                    existingMultiItems(
                      artboards.find((a) => a.id === selection.artboardId),
                      selection.items,
                    ).length > 0
                  : true

  // An undo or an edit can remove objects that a 'multi' selection holds: drop the items that are
  // gone, so the Inspect card and Delete only work on live objects. A lone survivor falls back to
  // its own single kind through normalizeSelection.
  useEffect(() => {
    if (selection.kind !== 'multi') return
    const board = artboards.find((a) => a.id === selection.artboardId)
    const live = existingMultiItems(board, selection.items)
    if (live.length === selection.items.length) return
    setUi({ selection: normalizeSelection(selection.artboardId, live) })
  }, [selection, artboards, setUi])

  /**
   * The wall-length input only lives while the selection that opened it is still current, and only
   * in Plan mode with the select tool: any other mode, tool or selection closes it at once (no
   * stale input floats over the plan, and no setState-in-effect is needed to clear it).
   */
  const wallEditor =
    editWall && mode === 'plan' && tool === 'select' && editWall.openedWith === selection ? editWall.req : null

  const activeBoard = artboards.find((a) => a.id === activeArtboardId) ?? artboards[0]
  // Only show the first-room onboarding card on a single-page project that has no room yet.
  const emptyPlan = mode === 'plan' && tool === 'select' && !!activeBoard && pageCount <= 1 && !hasAnyRoom
  // The active page holds no artboard at all: nothing can be drawn until one exists.
  const emptyPage = mode === 'plan' && artboards.length === 0
  /** Add an empty artboard to the active page and make it active. */
  const addArtboardHere = () => {
    const id = useDoc.getState().addArtboard(getActivePageId())
    setUi({ activeArtboardId: id, selection: { kind: 'artboard', artboardId: id }, tool: 'select' })
  }
  const leftInline = isMd && !leftCollapsed && !uiHidden
  const inspectInline = isLg && !inspectCollapsed && !uiHidden
  const leftSheet = !isMd && drawer === 'left' && !uiHidden
  const inspectSheet = !isLg && drawer === 'inspect' && !uiHidden
  const closeDrawer = () => setUi({ drawer: null })
  const hasSelection = selection.kind !== 'none' && selectionExists
  const leftName = mode === 'plan' ? 'Objects panel' : mode === 'views' ? 'Views panel' : 'Furniture panel'
  const leftShown = isMd ? !leftCollapsed : drawer === 'left'
  const inspectShown = isLg ? !inspectCollapsed : drawer === 'inspect'
  const toggleLeft = () => (isMd ? setUi({ leftCollapsed: !leftCollapsed }) : setUi({ drawer: drawer === 'left' ? null : 'left' }))
  const toggleInspect = () =>
    isLg ? setUi({ inspectCollapsed: !inspectCollapsed }) : setUi({ drawer: drawer === 'inspect' ? null : 'inspect' })

  /** Phone: bottom sheet. Tablet: Inspect slides over from the right. */
  const sheetClass = () =>
    isMd
      ? 'fixed bottom-0 right-0 top-12 z-50 w-72 max-w-[85vw] border-l-2 border-ink'
      : `glass-overlay fixed inset-x-0 bottom-0 z-50 max-h-[75dvh] rounded-none border-t border-ink! pb-[max(0.75rem,env(safe-area-inset-bottom))]`
  const asideBase = 'min-h-0 overflow-y-auto overscroll-contain bg-slab text-sm text-ink-3'
  const sheetHeader = (name: string) => (
    <div className="flex flex-col gap-2 px-3 pt-2 pb-1">
      <span className="mx-auto h-0.5 w-8 bg-ink" aria-hidden="true" />
      <div className="flex items-center justify-between">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">{name}</h2>
      <IconButton label={`Close ${name.toLowerCase()}`} icon={<X size={16} />} onClick={closeDrawer} />
      </div>
    </div>
  )

  const moreItem =
    'flex h-9 w-full min-w-0 items-center gap-2 whitespace-nowrap px-2 text-left text-sm text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-40 disabled:hover:bg-transparent pointer-coarse:h-11'

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ground text-ink">
      <h1 className="sr-only">Simple Floorplan</h1>
      <header
        data-masthead="true"
        className={uiHidden ? 'hidden' : 'flex h-12 shrink-0 items-center gap-3 border-b-2 border-accent bg-ink px-3 text-paper'}
      >
        {/* Left panel toggle, docked at the far left of the masthead (the canvas stays clean). */}
        <IconButton
          label={`${leftShown ? 'Hide' : 'Show'} ${leftName.toLowerCase()}`}
          variant="masthead"
          icon={<PanelLeft size={18} strokeWidth={1.25} />}
          pressed={leftShown}
          onClick={toggleLeft}
        />
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center border border-accent bg-ink font-mono text-xs font-bold tracking-tight text-accent">SF</span>
        <div className="group relative flex w-44 shrink-0 flex-col justify-center lg:w-56">
          <div className="relative flex min-w-0 items-center">
            <input
              aria-label="Project title"
              data-testid="project-title"
              placeholder="Untitled plan"
              value={title}
              onChange={(e) => useDoc.getState().setTitle(e.target.value)}
              className="h-8 w-full min-w-0 truncate border-b border-transparent bg-transparent px-1.5 text-sm font-semibold uppercase tracking-[0.04em] text-paper placeholder:font-normal placeholder:normal-case placeholder:text-ink-inv-muted hover:border-rule-inv focus:border-accent lg:h-6"
            />
            <Pencil size={12} strokeWidth={1.25} aria-hidden="true" className="pointer-events-none -ml-5 shrink-0 text-ink-inv-muted opacity-0 transition-opacity group-hover:opacity-70 group-focus-within:opacity-0 max-md:hidden" />
          </div>
          {/* Sheet note under the title on desktop: the active artboard and the page count. */}
          <span className="hidden truncate px-1.5 font-mono text-[10px] uppercase leading-none tracking-[0.06em] text-ink-inv-muted lg:block">
            {activeBoard?.name || 'Plan'} · {artboards.length} {artboards.length === 1 ? 'board' : 'boards'}
          </span>
        </div>
        <Segmented
          ariaLabel="Mode"
          value={mode}
          options={MODES}
          onChange={(m) => {
            // Design mode drops the Plan-mode placement tools; Plan mode drops a furniture selection.
            setUi(modeUiPatch(m as Mode, selection))
          }}
          className="w-80 shrink-0 max-md:w-48"
          variant="masthead"
          // Below md the 3 labels only fit with the compact padding, and the project title keeps
          // the width it had before the third mode.
          size={isMd ? 'md' : 'sm'}
        />
        <div className="ml-auto flex shrink-0 items-center justify-end gap-1">
          <button
            type="button"
            className={`${BAR_BTN} max-lg:hidden`}
            aria-label={mode === 'plan' ? 'Add reference image' : `Add reference image (unavailable in ${modeName(mode)} mode)`}
            title={mode === 'plan' ? 'Add reference image (PNG, JPG, WebP, SVG, PDF)' : `Unavailable in ${modeName(mode)} mode. Press 1 to switch to Plan mode.`}
            aria-disabled={mode !== 'plan'}
            onClick={() => {
              if (mode === 'plan') imageRef.current?.click()
              else toast('Reference images need Plan mode. Press 1 to switch.')
            }}
          >
            <ImagePlus size={18} strokeWidth={1.25} />
            <span className="hidden xl:inline">Add image</span>
          </button>
          {DIVIDER}
          <IconButton label={`Undo (${undoShortcut()})`} variant="masthead" icon={<Undo2 size={18} strokeWidth={1.25} />} disabled={!canUndo} onClick={() => useDoc.getState().undo()} />
          <IconButton label={`Redo (${REDO_KEYS})`} variant="masthead" icon={<Redo2 size={18} strokeWidth={1.25} />} disabled={!canRedo} onClick={() => useDoc.getState().redo()} />
          <div className="hidden items-center gap-1 xl:flex">
            {DIVIDER}
            <IconButton label="Export JSON" variant="masthead" icon={<Download size={18} strokeWidth={1.25} />} onClick={() => exportProjectJson(useDoc.getState().doc)} />
            <IconButton label="Import JSON" variant="masthead" icon={<Upload size={18} strokeWidth={1.25} />} onClick={() => fileRef.current?.click()} />
            <button type="button" data-testid="copy-json-btn" aria-label="Copy JSON" title="Copy JSON" className={`${BAR_BTN} w-8 pointer-coarse:w-11 px-0`} onClick={() => void copyJson()}>
              <ClipboardCopy size={18} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <button type="button" data-testid="paste-json-btn" aria-label="Paste JSON" title="Paste JSON" className={`${BAR_BTN} w-8 pointer-coarse:w-11 px-0`} onClick={() => setPasteOpen(true)}>
              <ClipboardPaste size={18} strokeWidth={1.25} aria-hidden="true" />
            </button>
          </div>
          {DIVIDER}
          {/* Cloud and Shortcuts wait for xl: between lg and xl the More menu carries them. */}
          <div className="max-xl:hidden">
            <CloudMenu inverted />
          </div>
          <div className="max-xl:hidden">
            <IconButton label="Keyboard shortcuts (?)" variant="masthead" icon={<Keyboard size={18} strokeWidth={1.25} />} onClick={() => setUi({ shortcutsOpen: true })} />
          </div>
          <div ref={moreRef} className="relative xl:hidden">
            <button
              type="button"
              title="More actions"
              aria-label="More actions"
              aria-expanded={moreOpen}
              aria-controls={moreId}
              onClick={() => setMoreOpen((o) => !o)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center border-b-2 text-paper hover:bg-ink-inv-hover active:bg-ink-inv-press pointer-coarse:h-11 pointer-coarse:w-11 ${moreOpen ? 'border-b-accent bg-accent text-ink' : 'border-b-transparent'}`}
            >
              <Ellipsis size={18} strokeWidth={1.25} />
            </button>
            {moreOpen && (
              <div
                id={moreId}
                className="glass-overlay anim-wipe-down absolute right-0 top-full z-50 mt-1 w-56 max-w-[calc(100vw-1rem)] border border-ink! p-1"
              >
                <button
                  type="button"
                  className={`${moreItem} aria-disabled:opacity-40 aria-disabled:hover:bg-transparent`}
                  aria-disabled={mode !== 'plan'}
                  aria-label={mode === 'plan' ? 'Add image' : `Add image (unavailable in ${modeName(mode)} mode)`}
                  title={mode === 'plan' ? undefined : `Unavailable in ${modeName(mode)} mode. Press 1 to switch to Plan mode.`}
                  onClick={() => {
                    if (mode !== 'plan') { toast('Reference images need Plan mode. Press 1 to switch.'); return }
                    setMoreOpen(false)
                    imageRef.current?.click()
                  }}
                >
                  <ImagePlus size={18} strokeWidth={1.25} aria-hidden="true" /> Add image
                </button>
                <button type="button" className={moreItem} onClick={() => { setMoreOpen(false); exportProjectJson(useDoc.getState().doc) }}>
                  <Download size={18} strokeWidth={1.25} aria-hidden="true" /> Export JSON
                </button>
                <button type="button" className={moreItem} onClick={() => { setMoreOpen(false); fileRef.current?.click() }}>
                  <Upload size={18} strokeWidth={1.25} aria-hidden="true" /> Import JSON
                </button>
                <button type="button" data-testid="copy-json-btn-more" aria-label="Copy JSON" className={moreItem} onClick={() => { setMoreOpen(false); void copyJson() }}>
                  <ClipboardCopy size={18} strokeWidth={1.25} aria-hidden="true" /> Copy JSON
                </button>
                <button type="button" data-testid="paste-json-btn-more" aria-label="Paste JSON" className={moreItem} onClick={() => { setMoreOpen(false); setPasteOpen(true) }}>
                  <ClipboardPaste size={18} strokeWidth={1.25} aria-hidden="true" /> Paste JSON
                </button>
                <CloudMenu showLabel />
                <div className="my-1 border-t border-rule-hair" />
                <button type="button" className={moreItem} onClick={() => { setMoreOpen(false); setUi({ shortcutsOpen: true }) }}>
                  <Keyboard size={18} strokeWidth={1.25} aria-hidden="true" /> Keyboard shortcuts <Keycap tone="idle" showFrom="always" className="ml-auto">?</Keycap>
                </button>
              </div>
            )}
          </div>
          {/* Right panel toggle, docked at the far right of the masthead. The orange dot marks a
              live selection that the hidden Inspect panel would show. */}
          <IconButton
            label={`${inspectShown ? 'Hide' : 'Show'} inspect panel`}
            variant="masthead"
            icon={
              <span className="relative flex">
                <PanelRight size={18} strokeWidth={1.25} />
                {hasSelection && !inspectShown && (
                  <span data-testid="inspect-badge" className="absolute -right-1 -top-1 h-2 w-2 bg-accent" aria-hidden="true" />
                )}
              </span>
            }
            pressed={inspectShown}
            onClick={toggleInspect}
          />
          <input
            ref={imageRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,application/pdf,.png,.jpg,.jpeg,.webp,.svg,.pdf"
            multiple
            className="hidden"
            data-testid="add-ref-image"
            onChange={(e) => { void addRefImages(e.target.files); e.target.value = '' }}
          />
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="import-json"
            onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = '' }}
          />
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <div aria-hidden="true" className="hidden xl:flex w-8 shrink-0 flex-col items-center justify-center border-r-2 border-ink bg-ink py-3 text-ink-inv-muted select-none">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] [writing-mode:vertical-rl] -rotate-180 truncate max-h-full">
            SIMPLE FLOORPLAN // {mode.toUpperCase()} — {title.trim() ? title.trim().toUpperCase().slice(0, 28) : 'UNTITLED'}
          </span>
        </div>
        {(leftSheet || inspectSheet) && (
          <button type="button" aria-label="Close panel" tabIndex={-1} className="fixed inset-0 z-40 bg-[var(--scrim)]" onClick={closeDrawer} />
        )}
        <aside
          aria-label={leftName}
          data-testid="left-panel"
          className={`${asideBase} ${leftInline ? 'w-[var(--panel-w-left)] shrink-0 border-r-2 border-ink' : leftSheet ? sheetClass() : 'hidden'}`}
        >
          {leftSheet && sheetHeader(leftName)}
          <PagesPanel />
          {mode === 'plan' ? (
            <ObjectsPanel onUploadImage={() => imageRef.current?.click()} />
          ) : mode === 'views' ? (
            <ViewsPanel handleRef={view3dRef} />
          ) : (
            <FurniturePanel />
          )}
        </aside>
        <main
          data-testid="canvas-container"
          data-mode={mode}
          data-tool={tool}
          data-active-artboard={activeArtboardId ?? ''}
          data-selection={selectionAttr(selection)}
          data-zoom={String(Math.round(viewZoom * 100) / 100)}
          className={`relative min-w-0 flex-1 `}
          onDragOver={onDragOver}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false)
          }}
          onDrop={onDrop}
        >
          {mode === 'views' ? (
            <Suspense
              fallback={
                <div data-testid="views-3d-loading" className="absolute inset-0 flex items-center justify-center bg-ground text-xs text-ink-3">
                  Loading 3D view...
                </div>
              }
            >
              <View3D handleRef={view3dRef} />
            </Suspense>
          ) : (
          <Viewport
            overlay={
              <>
                <CalibrateOverlay key={calibratingImageId ?? 'none'} />
                <RoomToolsOverlay />
                <ArtboardToolOverlay />
                <PlaceOpeningOverlay />
                {/* The pinned Tape measurement outlives the Tape tool: drawn under the live overlay. */}
                <PinnedTape />
                <TapeOverlay />
                <MarqueeOverlay />
              </>
            }
          >
            <CanvasSelectLayer />
            <CanvasGrid />
            {/* Artboard sheets are opaque paper: reference images draw above them, below rooms. */}
            <ArtboardsLayer />
            <RefImagesLayer />
            {artboards.map((a) => (
              <ArtboardContent key={a.id} artboard={a}>
                <RoomsLayer
                  artboard={a}
                  onEditWall={(req) => setEditWall({ req, openedWith: useUi.getState().selection })}
                />
                {/* Furniture sits above the floors; the 1 px opening arcs stay above both. */}
                <FurnitureLayer artboard={a} />
                <OpeningsLayer artboard={a} />
              </ArtboardContent>
            ))}
          </Viewport>
          )}
          {!uiHidden && (
            <>
            {/* One single-baseline HUD row: the zoom strip on the left and the tool bar centred in
                the rest, on the same flex line and the same baseline. The panel toggles live in the
                masthead, so the canvas corners carry no floating control at all. */}
            {mode !== 'views' && (
              <div
                data-testid="bottom-hud"
                className={`pointer-events-none absolute inset-x-0 bottom-3 z-40 flex items-center justify-between gap-2 px-3 max-md:bottom-[max(1rem,env(safe-area-inset-bottom))] ${showGrid ? 'pl-7' : ''}`}
              >
                <ZoomControls />
                <div className="flex flex-1 justify-center">
                  <PlanToolbar />
                </div>
                {/* Right balance spacer: keeps the tool bar optically centred on wide monitors. */}
                <div className="hidden w-36 shrink-0 2xl:block" aria-hidden="true" />
              </div>
            )}
            {/* Walk mode HUD: reticle, keycaps, eye height / FOV and Exit. Renders nothing when walk is off. */}
            {mode === 'views' && <WalkHud />}
            </>
          )}
          {emptyPage && !uiHidden && (
            <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center px-4" data-testid="empty-page">
              <div className="glass-hud pointer-events-auto relative w-full max-w-xs p-4 text-center">
                <span className="pointer-events-none absolute -left-px -top-px h-1.5 w-1.5 border-l border-t border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -right-px -top-px h-1.5 w-1.5 border-r border-t border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-px -left-px h-1.5 w-1.5 border-b border-l border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-px -right-px h-1.5 w-1.5 border-b border-r border-ink" aria-hidden="true" />
                <h2 className="text-base font-semibold tracking-tight text-ink">This page is empty</h2>
                <p className="mt-1 text-xs text-ink-3">Add an artboard to start drawing on it.</p>
                <button type="button" className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 border border-ink bg-ink px-2 text-xs font-medium text-paper hover:bg-ink-2 pointer-coarse:h-11" onClick={addArtboardHere}>
                  <Square size={16} strokeWidth={1.25} aria-hidden="true" /> Add artboard
                </button>
              </div>
            </div>
          )}
          {emptyPlan && !uiHidden && (
            <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 flex justify-center px-4" data-testid="empty-state">
              <div className="glass-hud pointer-events-auto relative w-full max-w-xs p-4 text-center">
                <span className="pointer-events-none absolute -left-px -top-px h-1.5 w-1.5 border-l border-t border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -right-px -top-px h-1.5 w-1.5 border-r border-t border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-px -left-px h-1.5 w-1.5 border-b border-l border-ink" aria-hidden="true" />
                <span className="pointer-events-none absolute -bottom-px -right-px h-1.5 w-1.5 border-b border-r border-ink" aria-hidden="true" />
                <h2 className="text-base font-semibold tracking-tight text-ink">Draw your first room</h2>
                <p className="mt-1 text-xs text-ink-3">Drag a rectangle, or click corners with the pen.</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="flex h-9 flex-1 items-center justify-center gap-1.5 border border-ink bg-ink px-2 text-xs font-medium text-paper hover:bg-ink-2 pointer-coarse:h-11" onClick={() => setUi({ tool: 'rect' })}>
                    <Square size={16} strokeWidth={1.25} aria-hidden="true" /> Room (R)
                  </button>
                  <button type="button" className="flex h-9 flex-1 items-center justify-center gap-1.5 border border-ink bg-paper px-2 text-xs text-ink hover:bg-slab-hover pointer-coarse:h-11" onClick={() => setUi({ tool: 'pen' })}>
                    <PenTool size={16} strokeWidth={1.25} aria-hidden="true" /> Pen
                  </button>
                </div>
              </div>
            </div>
          )}
          {wallEditor && (
            <WallLengthEditor {...wallEditor} onClose={() => setEditWall(null)} />
          )}
          {dropping && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[var(--scrim)]" data-testid="drop-overlay">
              <span className="absolute inset-3 border border-dashed border-accent" aria-hidden="true" />
              <p className="glass-hud relative px-5 py-3 text-center text-sm font-medium text-ink">
                {mode === 'plan' ? 'Drop image to add as reference' : 'Reference images need Plan mode (press 1)'}
              </p>
            </div>
          )}
        </main>
        <aside
          aria-label="Inspect panel"
          data-testid="inspect-panel"
          className={`${asideBase} ${inspectInline ? 'w-[var(--panel-w-right)] shrink-0 border-l-2 border-ink' : inspectSheet ? sheetClass() : 'hidden'}`}
        >
          {inspectSheet && sheetHeader('Inspect')}
          {mode === 'views' ? (
            <SceneSettingsInspect />
          ) : mode === 'design' ? (
            <>
              {/* Design mode edits no geometry: furniture and room floors only. */}
              {selection.kind === 'furniture' && selectionExists ? (
                <FurnitureInspect artboardId={selection.artboardId} furnitureId={selection.furnitureId} />
              ) : selection.kind === 'furnitureMulti' && selectionExists ? (
                // Several items: one colour card for all of them, plus group Duplicate / Delete.
                <FurnitureMultiInspect artboardId={selection.artboardId} furnitureIds={selection.furnitureIds} />
              ) : selection.kind === 'multi' && selectionExists ? (
                // Mixed furniture and rooms: one card styles what the selection holds.
                <MultiInspect />
              ) : selection.kind === 'room' && selectionExists && selection.roomIds.length > 1 ? (
                // Several rooms: one floor card that styles all of them (one undo step per click).
                <DesignRoomsInspect artboardId={selection.artboardId} roomIds={selection.roomIds} />
              ) : selection.kind === 'room' && selectionExists && selection.roomIds.length > 0 ? (
                <DesignRoomInspect artboardId={selection.artboardId} roomId={selection.roomIds[0]} />
              ) : (
                <ArtboardInspect artboardId={selection.kind === 'artboard' ? selection.artboardId : activeArtboardId} readOnly />
              )}
              {/* Read-only reference, always last. The panel is a `space-y-3` block that scrolls,
                  so it simply follows the card above it. */}
              <MeasurementCheatsheet />
            </>
          ) : selection.kind === 'room' && selectionExists ? (
            <RoomInspect artboardId={selection.artboardId} roomIds={selection.roomIds} />
          ) : selection.kind === 'vertex' && selectionExists ? (
            <RoomInspect artboardId={selection.artboardId} roomIds={[selection.roomId]} />
          ) : selection.kind === 'wall' && selectionExists ? (
            <WallInspect artboardId={selection.artboardId} roomId={selection.roomId} edgeIndex={selection.edgeIndex} />
          ) : selection.kind === 'opening' && selectionExists ? (
            <OpeningInspect artboardId={selection.artboardId} openingId={selection.openingId} />
          ) : selection.kind === 'refImage' && selectionExists ? (
            <RefImageInspect imageId={selection.imageId} />
          ) : selection.kind === 'multi' && selectionExists ? (
            // Mixed walls, rooms and openings (Plan mode): one card for all of them.
            <MultiInspect />
          ) : (
            <ArtboardInspect artboardId={selection.kind === 'artboard' ? selection.artboardId : activeArtboardId} />
          )}
        </aside>
      </div>
      {shortcutsOpen && <ShortcutsModal mode={mode} onClose={() => setUi({ shortcutsOpen: false })} />}
      {pasteOpen && <PasteJsonModal onClose={() => setPasteOpen(false)} onImported={onPasted} />}
      <ToastHost />
    </div>
  )
}

/**
 * Phone (narrow window, or a short coarse-pointer screen): a strict read-only viewer.
 * 768 px and wider: the full editor, unchanged.
 */
export default function App() {
  const viewer = useUi((s) => s.viewerMode)
  return viewer ? <MobileApp /> : <DesktopApp />
}

/** Compact selection string for the canvas container: "none", "room:a,b", "wall:roomId:edge", ... */
function selectionAttr(sel: Selection): string {
  switch (sel.kind) {
    case 'none': return 'none'
    case 'artboard': return `artboard:${sel.artboardId}`
    case 'room': return `room:${sel.roomIds.join(',')}`
    case 'wall': return `wall:${sel.roomId}:${sel.edgeIndex}`
    case 'vertex': return `vertex:${sel.roomId}:${sel.vertexIndex}`
    case 'opening': return `opening:${sel.openingId}`
    case 'furniture': return `furniture:${sel.furnitureId}`
    case 'furnitureMulti': return `furnitureMulti:${sel.furnitureIds.join(',')}`
    case 'refImage': return `refImage:${sel.imageId}`
    case 'multi': return `multi:${sel.items.map((t) => t.kind === 'wall' ? `wall:${t.roomId}:${t.edgeIndex}` : t.kind === 'room' ? `room:${t.roomId}` : t.kind === 'opening' ? `opening:${t.openingId}` : `furniture:${t.furnitureId}`).join(',')}`
  }
}
