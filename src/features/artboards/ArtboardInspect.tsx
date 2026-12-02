// Right-panel Inspect card for one artboard (documentation/agent-guide.md):
// name, ceiling height, north direction, floor level, total area, room list, and the Duplicate / Add / Delete artboard actions.
// Beton & Verre: light mode, 0 px radius, no shadow, no `dark:` pair. Built from the shared sidebar
// primitives in src/shell/panel. Sub-headings reuse the panel LABEL style (12 px medium ink-2), one
// step above the 12 px ink-3 hints (L2/L3).
// The Export card (Phase 5) stays available in Plan AND Design mode: exporting changes no data.
import { useId, useState } from 'react'
import { Clipboard, Copy, Download, Frame, Image, Plus } from 'lucide-react'
import { artboardsOnPage, moveArtboardToPage, pageIdOf } from '../../model/pages'
import { useDoc } from '../../model/store'
import { MAX_WALL_THICKNESS_CM, MIN_WALL_THICKNESS_CM } from '../../model/types'
import type { Artboard, PrecisionCm } from '../../model/types'
import { wallThicknessOf } from '../rooms/walls'
import { renderArtboardSvg } from '../export/artboardSvg'
import { downloadArtboardPng, downloadArtboardSvg } from '../export/download'
import { toast } from '../toast'
import {
  BTN,
  DangerButton,
  EmptyHint,
  FieldRow,
  LABEL,
  MUTED,
  NumberField,
  PanelSection,
  ROW,
  ROW_OFF,
  ROW_ON,
  Segmented,
  SelectField,
  StatGrid,
  TextField,
  formatM2,
} from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import { usePageArtboards } from '../pages/activePage'
import { NumInput } from '../rooms/NumInput'
import { MIN_ARTBOARD_HEIGHT_CM, MIN_ARTBOARD_WIDTH_CM, artboardAreaM2, artboardFrame, roomAreaM2 } from './frame'
import { selectArtboard, selectRoom } from './selection'
import { MAX_FLOOR, MIN_FLOOR, normalizeDeg, northDegOf } from './compass'

export type ArtboardInspectProps = {
  /** Artboard to inspect. Falls back to the active artboard, then to the first artboard. */
  artboardId?: string | null
  className?: string
  /**
   * Read-only card (Design mode): no frame, ceiling, precision, room selection, duplicate, add or
   * delete edit. The name stays editable. The measured values (area, room list) stay visible.
   */
  readOnly?: boolean
}

/** Drawing precision choices, in cm: fine (1 mm), half and whole centimetre. */
const PRECISION_OPTIONS = [
  { value: '0.1', label: '1 mm', title: 'Draw to 1 mm' },
  { value: '0.5', label: '5 mm', title: 'Draw to 5 mm' },
  { value: '1', label: '1 cm', title: 'Draw to 1 cm' },
] as const

export function ArtboardInspect({ artboardId, className, readOnly = false }: ArtboardInspectProps) {
  // Only the artboards of the active page: the card must never show an artboard of another page
  // (after a page switch, after moving an artboard away, or on an empty page).
  const pageArtboards = usePageArtboards()
  const totalArtboards = useDoc((s) => s.doc.artboards.length)
  const pages = useDoc((s) => s.doc.pages)
  const projectTitle = useDoc((s) => s.doc.title)
  const projectNorth = useDoc((s) => s.doc.northDeg)
  const activeArtboardId = useUi((s) => s.activeArtboardId)
  const mode = useUi((s) => s.mode)
  const selection = useUi((s) => s.selection)
  const nameId = useId()
  const ceilingId = useId()
  const wallId = useId()
  const northId = useId()
  const floorId = useId()
  const pageId = useId()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const wanted = artboardId ?? activeArtboardId
  // Neither the wanted artboard nor any other of this page: the card shows nothing.
  const artboard: Artboard | undefined = pageArtboards.find((a) => a.id === wanted) ?? pageArtboards[0]
  if (!artboard) return null

  const areaM2 = artboardAreaM2(artboard)
  const frame = artboardFrame(artboard)
  // Page of the artboard: its own page, else the first one (same rule as the model, see pageIdOf).
  const pageList = pages ?? []
  const artboardPage = pageList.find((p) => p.id === artboard.pageId) ?? pageList[0]
  const onlyOne = totalArtboards <= 1
  const selectedRooms = new Set(
    selection.kind === 'room' && selection.artboardId === artboard.id ? selection.roomIds : [],
  )

  const patch = (fn: (a: Artboard) => void) => {
    useDoc.getState().update((doc) => {
      const a = doc.artboards.find((x) => x.id === artboard.id)
      if (a) fn(a)
    })
  }

  const commitName = (value: string): boolean | void => {
    const name = value.trim()
    if (name === '') return false
    if (name === artboard.name) return
    patch((a) => { a.name = name })
  }

  /**
   * Move the artboard to another page. One undo step; the current page stays active, so the artboard
   * leaves the canvas and the card says where it went.
   */
  const commitPage = (value: string) => {
    const page = pageList.find((p) => p.id === value)
    if (!page || page.id === artboardPage?.id) return
    useDoc.getState().update((doc) => { moveArtboardToPage(doc, artboard.id, value) })
    // The moved artboard is gone from this page: drop the selection and the active artboard, and
    // make the first artboard left on this page active (read AFTER the move, like `remove`).
    const after = useDoc.getState().doc
    const next = artboardPage ? artboardsOnPage(after, artboardPage.id)[0] : undefined
    useUi.getState().set({ selection: { kind: 'none' }, activeArtboardId: next?.id ?? null })
    toast(`Moved to ${page.name}`)
  }

  const commitCeiling = (value: number | null): boolean | void => {
    if (value == null || !(value > 0)) return false
    if (value === artboard.ceilingHeightCm) return
    patch((a) => { a.ceilingHeightCm = value })
  }

  const commitWallThickness = (value: number | null): boolean | void => {
    if (value == null || !(value >= 0) || value > MAX_WALL_THICKNESS_CM) return false
    if (value === wallThicknessOf(artboard)) return
    patch((a) => { a.wallThicknessCm = value })
  }

  const commitNorth = (value: number | null): boolean | void => {
    if (value == null || !Number.isFinite(value)) return false
    const deg = normalizeDeg(value)
    if (projectNorth !== undefined && deg === northDegOf({ northDeg: projectNorth })) return
    // North belongs to the whole project, not to this artboard.
    useDoc.getState().update((doc) => { doc.northDeg = deg })
  }

  /** An emptied field clears the floor level (not set). */
  const commitFloor = (value: number | null): boolean | void => {
    if (value == null) {
      if (artboard.floor !== undefined) patch((a) => { delete a.floor })
      return
    }
    if (!Number.isInteger(value) || value < MIN_FLOOR || value > MAX_FLOOR) return false
    if (value === artboard.floor) return
    patch((a) => { a.floor = value })
  }

  /** Move the frame so its left/top edge sits at the typed world cm (content stays inside it). */
  const commitFrameX = (value: number): boolean | void => {
    const dx = value - frame.x
    if (dx === 0) return
    patch((a) => { a.xCm += dx })
  }
  const commitFrameY = (value: number): boolean | void => {
    const dy = value - frame.y
    if (dy === 0) return
    patch((a) => { a.yCm += dy })
  }
  const commitFrameW = (value: number): boolean | void => {
    if (!(value >= MIN_ARTBOARD_WIDTH_CM)) return false
    patch((a) => { a.widthCm = value })
  }
  const commitFrameH = (value: number): boolean | void => {
    if (!(value >= MIN_ARTBOARD_HEIGHT_CM)) return false
    patch((a) => { a.heightCm = value })
  }

  const setPrecision = (value: string) => {
    const precisionCm = Number(value) as PrecisionCm
    if (precisionCm === artboard.precisionCm) return
    patch((a) => { a.precisionCm = precisionCm })
  }

  const duplicate = () => {
    const id = useDoc.getState().duplicateArtboard(artboard.id)
    if (id) selectArtboard(id)
  }

  const add = () => {
    // The new artboard joins the page of the artboard in the card (else the first page).
    const id = useDoc.getState().addArtboard(artboard.pageId)
    selectArtboard(id)
  }

  const remove = () => {
    const doc = useDoc.getState()
    if (doc.doc.artboards.length <= 1) return
    const deletedName = artboard.name.trim() === '' ? 'artboard' : artboard.name
    doc.deleteArtboard(artboard.id)
    setConfirmingDelete(false)
    toast(`Deleted ${deletedName}`, { kind: 'info', actionLabel: 'Undo', onAction: () => useDoc.getState().undo() })
    // Read the artboards AFTER the delete: `doc.doc` is the document before it, so the old code
    // always selected the deleted artboard again (and the card showed nothing useful).
    const after = useDoc.getState().doc
    const next = artboardsOnPage(after, pageIdOf(after, artboard))[0]
    if (next) selectArtboard(next.id, 'none')
  }

  // Export options: Design mode always shows the furniture; Plan mode only when there is some.
  const exportOptions = {
    projectTitle,
    northDeg: projectNorth,
    includeFurniture: mode === 'design' || artboard.furniture.length > 0,
    includeWallLabels: true,
  }

  const exportSvg = () => {
    downloadArtboardSvg(artboard, exportOptions)
    toast('Exported SVG')
  }

  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(renderArtboardSvg(artboard, exportOptions).svg)
      toast('SVG copied')
    } catch (err) {
      toast(`Copy failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const exportPng = async () => {
    try {
      await downloadArtboardPng(artboard, exportOptions)
      toast('Exported PNG')
    } catch (err) {
      toast(`Export failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <>
      <PanelSection
        title="Artboard"
        icon={<Frame size={14} strokeWidth={1.25} aria-hidden="true" />}
        className={className}
      >
        <FieldRow label="Name" htmlFor={nameId}>
          <TextField
            id={nameId}
            ariaLabel="Artboard name"
            value={artboard.name}
            onCommit={commitName}
            invalidMessage="Type a name for the artboard."
          />
        </FieldRow>

        {pageList.length > 1 && (
          <FieldRow label="Page" htmlFor={pageId} hint="moves the artboard">
            <SelectField
              id={pageId}
              ariaLabel="Artboard page"
              value={artboardPage?.id ?? ''}
              options={pageList.map((p) => ({ value: p.id, label: p.name }))}
              onChange={commitPage}
              disabled={readOnly}
            />
          </FieldRow>
        )}

        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Artboard frame" data-testid="artboard-frame-form">
          {([
            ['X', frame.x, 'artboard-x-input', commitFrameX, undefined],
            ['Y', frame.y, 'artboard-y-input', commitFrameY, undefined],
            ['Width', frame.width, 'artboard-width-input', commitFrameW, MIN_ARTBOARD_WIDTH_CM],
            ['Height', frame.height, 'artboard-height-input', commitFrameH, MIN_ARTBOARD_HEIGHT_CM],
          ] as const).map(([label, value, testId, onCommit, min]) => (
            <label key={testId} className="flex flex-col gap-1">
              <span className={LABEL}>{label} (cm)</span>
              <NumInput testId={testId} ariaLabel={`Artboard ${label.toLowerCase()} (cm)`} value={value} min={min} disabled={readOnly} onCommit={onCommit} />
            </label>
          ))}
        </div>

        <FieldRow label="Ceiling" htmlFor={ceilingId} hint="for the 3D view">
          <NumberField
            id={ceilingId}
            ariaLabel="Ceiling height"
            value={artboard.ceilingHeightCm}
            unit="cm"
            min={1}
            max={1000}
            disabled={readOnly}
            onCommit={commitCeiling}
          />
        </FieldRow>

        <FieldRow label="North" htmlFor={northId} hint="all plans; or drag the compass">
          <NumberField
            id={northId}
            ariaLabel="North direction"
            value={northDegOf({ northDeg: projectNorth })}
            unit="°"
            disabled={readOnly}
            onCommit={commitNorth}
          />
        </FieldRow>

        <FieldRow label="Floor" htmlFor={floorId} hint="0 = ground">
          <NumberField
            id={floorId}
            ariaLabel="Floor level"
            value={artboard.floor ?? null}
            placeholder="—"
            min={MIN_FLOOR}
            max={MAX_FLOOR}
            disabled={readOnly}
            invalidMessage={`Type a whole number from ${MIN_FLOOR} to ${MAX_FLOOR}.`}
            onCommit={commitFloor}
          />
        </FieldRow>

        <FieldRow label="Wall thickness" htmlFor={wallId} hint="0 = thin walls">
          <NumberField
            id={wallId}
            ariaLabel="Wall thickness (cm)"
            value={wallThicknessOf(artboard)}
            unit="cm"
            min={MIN_WALL_THICKNESS_CM}
            max={MAX_WALL_THICKNESS_CM}
            disabled={readOnly}
            onCommit={commitWallThickness}
          />
        </FieldRow>

        <FieldRow label="Precision" hint="drawing step">
          <Segmented
            options={PRECISION_OPTIONS}
            value={String(artboard.precisionCm)}
            onChange={setPrecision}
            ariaLabel="Drawing precision"
            size="sm"
            disabled={readOnly}
          />
        </FieldRow>

        <StatGrid
          items={[
            { label: 'Total area', value: `${formatM2(areaM2)} m²` },
            { label: artboard.rooms.length === 1 ? 'Room' : 'Rooms', value: String(artboard.rooms.length) },
          ]}
        />

        <div className="flex flex-col gap-1">
          <h3 className={LABEL}>Rooms</h3>
          {artboard.rooms.length === 0 ? (
            <EmptyHint>No room yet. Draw a room in Plan mode.</EmptyHint>
          ) : (
            <ul className="flex flex-col gap-1" aria-label="Rooms of the artboard">
              {artboard.rooms.map((r) => {
                const on = selectedRooms.has(r.id)
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => selectRoom(artboard.id, r.id)}
                      disabled={readOnly}
                      aria-pressed={on}
                      className={`${ROW} ${on ? ROW_ON : ROW_OFF} flex min-h-8 w-full items-center justify-between gap-2 text-left pointer-coarse:min-h-11`}
                    >
                      <span className="truncate text-sm text-ink">
                        {r.name.trim() === '' ? 'Untitled room' : r.name}
                      </span>
                      <span className={`shrink-0 font-mono text-xs tabular-nums ${MUTED}`}>
                        {formatM2(roomAreaM2(r))} m²
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {readOnly && (
          <EmptyHint>Only the name is editable in Design mode. Switch to Plan mode to move, resize, duplicate, add or delete artboards.</EmptyHint>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={BTN}
            onClick={duplicate}
            disabled={readOnly}
            title={readOnly ? 'Switch to Plan mode to edit the artboard' : 'Duplicate artboard'}
          >
            <Copy size={14} strokeWidth={1.25} aria-hidden="true" />
            Duplicate
          </button>
          <button
            type="button"
            className={BTN}
            onClick={add}
            disabled={readOnly}
            title={readOnly ? 'Switch to Plan mode to edit the artboard' : 'Add an empty artboard'}
          >
            <Plus size={14} strokeWidth={1.25} aria-hidden="true" />
            Add
          </button>
        </div>

        <div className="flex flex-col gap-2 border-t border-rule-hair pt-3">
          {confirmingDelete && !readOnly && !onlyOne ? (
            <div role="group" aria-label="Confirm artboard delete" className="flex flex-col gap-2">
              <p className="text-sm text-ink">Delete artboard?</p>
              <EmptyHint>
                {`This also deletes its ${artboard.rooms.length} room${artboard.rooms.length === 1 ? '' : 's'}, ${artboard.openings.length} opening${artboard.openings.length === 1 ? '' : 's'} and ${artboard.furniture.length} furniture item${artboard.furniture.length === 1 ? '' : 's'}. You can undo it.`}
              </EmptyHint>
              <div className="flex gap-2">
                <DangerButton className="flex-1" onClick={remove}>
                  Yes
                </DangerButton>
                <button type="button" className={`${BTN} flex-1`} onClick={() => setConfirmingDelete(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <DangerButton
              onClick={() => setConfirmingDelete(true)}
              disabled={onlyOne || readOnly}
            >
              Delete artboard
            </DangerButton>
          )}
          {onlyOne && !readOnly && <EmptyHint>The document keeps at least one artboard.</EmptyHint>}
        </div>
      </PanelSection>

      <PanelSection title="Export" icon={<Download size={14} strokeWidth={1.25} aria-hidden="true" />}>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={BTN}
            onClick={exportPng}
            title="Download this artboard as a PNG picture"
          >
            <Image size={14} strokeWidth={1.25} aria-hidden="true" />
            Export PNG
          </button>
          <button
            type="button"
            className={BTN}
            onClick={exportSvg}
            title="Download this artboard as an SVG file"
          >
            <Download size={14} strokeWidth={1.25} aria-hidden="true" />
            Export SVG
          </button>
          <button
            type="button"
            className={`${BTN} col-span-2`}
            data-testid="copy-svg-btn"
            aria-label="Copy SVG"
            onClick={copySvg}
            title="Copy this artboard as SVG text"
          >
            <Clipboard size={14} strokeWidth={1.25} aria-hidden="true" />
            Copy SVG
          </button>
        </div>
      </PanelSection>
    </>
  )
}
