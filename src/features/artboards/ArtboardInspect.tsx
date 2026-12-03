// Right-panel Inspect card for one artboard (documentation/agent-guide.md): name, page, frame,
// ceiling height, north direction, floor level, wall thickness, precision, and the Duplicate / Add /
// Delete artboard actions. The total area and the room list live in the left panel (ObjectsPanel):
// the right card stays the place where the document is edited, not measured.
// Beton & Verre: light mode, 0 px radius, no shadow, no `dark:` pair. Built from the shared sidebar
// primitives in src/shell/panel: `FieldRow` for the fields and `ActionBar` for every bar of cells.
// Hints stay short, so no row wraps to four lines.
// The Export card (Phase 5) stays available in Plan AND Design mode: exporting changes no data.
import { useId, useState } from 'react'
import { Clipboard, Download, Frame, Image } from 'lucide-react'
import { artboardsOnPage, moveArtboardToPage, pageIdOf } from '../../model/pages'
import { useDoc } from '../../model/store'
import { MAX_WALL_THICKNESS_CM, MIN_WALL_THICKNESS_CM } from '../../model/types'
import type { Artboard, PrecisionCm } from '../../model/types'
import { wallThicknessOf } from '../rooms/walls'
import { renderArtboardSvg } from '../export/artboardSvg'
import { downloadArtboardPng, downloadArtboardSvg } from '../export/download'
import { toast } from '../toast'
import {
  ActionBar,
  EmptyHint,
  FieldRow,
  LABEL,
  NumberField,
  PanelSection,
  Segmented,
  SelectField,
  TextField,
} from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import { usePageArtboards } from '../pages/activePage'
import { MIN_ARTBOARD_HEIGHT_CM, MIN_ARTBOARD_WIDTH_CM, artboardFrame } from './frame'
import { selectArtboard } from './selection'
import { MAX_FLOOR, MIN_FLOOR, normalizeDeg, northDegOf } from './compass'

export type ArtboardInspectProps = {
  /** Artboard to inspect. Falls back to the active artboard, then to the first artboard. */
  artboardId?: string | null
  className?: string
  /**
   * Read-only card (Design mode): no frame, ceiling, precision, duplicate, add or delete edit.
   * The name stays editable.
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

  const frame = artboardFrame(artboard)
  // Page of the artboard: its own page, else the first one (same rule as the model, see pageIdOf).
  const pageList = pages ?? []
  const artboardPage = pageList.find((p) => p.id === artboard.pageId) ?? pageList[0]
  const onlyOne = totalArtboards <= 1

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
              <NumberField
                testId={testId}
                ariaLabel={`Artboard ${label.toLowerCase()} (cm)`}
                value={value}
                unit="cm"
                min={min}
                disabled={readOnly}
                onCommit={(v) => (v == null ? false : onCommit(v))}
              />
            </label>
          ))}
        </div>

        <FieldRow label="Ceiling" htmlFor={ceilingId} hint="3D view">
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

        <FieldRow label="North" htmlFor={northId} hint="0–359°">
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

        <FieldRow label="Wall thickness" htmlFor={wallId} hint="0 = thin">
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

        <FieldRow label="Precision" hint="Snap step">
          <Segmented
            options={PRECISION_OPTIONS}
            value={String(artboard.precisionCm)}
            onChange={setPrecision}
            ariaLabel="Drawing precision"
            size="sm"
            disabled={readOnly}
          />
        </FieldRow>

        {readOnly && (
          <EmptyHint>Only the name is editable in Design mode. Switch to Plan mode to move, resize, duplicate, add or delete artboards.</EmptyHint>
        )}

        {onlyOne && !readOnly && <EmptyHint>The document keeps at least one artboard.</EmptyHint>}

        <ActionBar
          bleed
          ariaLabel="Artboard actions"
          // Flush against the black EXPORT header below (no stray 12 px gap).
          className={confirmingDelete ? undefined : '-mb-3 border-b-0'}
          items={[
            {
              label: 'Duplicate',
              onClick: duplicate,
              disabled: readOnly,
              title: readOnly ? 'Switch to Plan mode to edit the artboard' : 'Duplicate artboard',
            },
            {
              label: 'Add',
              onClick: add,
              disabled: readOnly,
              title: readOnly ? 'Switch to Plan mode to edit the artboard' : 'Add an empty artboard',
            },
            {
              label: 'Delete',
              tone: 'danger',
              ariaLabel: 'Delete artboard',
              onClick: () => setConfirmingDelete(true),
              disabled: onlyOne || readOnly,
              title: onlyOne ? 'The document keeps at least one artboard' : 'Delete this artboard',
            },
          ]}
        />

        {confirmingDelete && !readOnly && !onlyOne ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-ink">Delete artboard?</p>
            <EmptyHint>
              {`This also deletes its ${artboard.rooms.length} room${artboard.rooms.length === 1 ? '' : 's'}, ${artboard.openings.length} opening${artboard.openings.length === 1 ? '' : 's'} and ${artboard.furniture.length} furniture item${artboard.furniture.length === 1 ? '' : 's'}. You can undo it.`}
            </EmptyHint>
            <ActionBar
              bleed
              ariaLabel="Confirm artboard delete"
              items={[
                { label: 'Yes, delete', tone: 'danger', onClick: remove },
                { label: 'Cancel', onClick: () => setConfirmingDelete(false) },
              ]}
            />
          </div>
        ) : null}
      </PanelSection>

      <PanelSection title="Export" icon={<Download size={14} strokeWidth={1.25} aria-hidden="true" />}>
        <ActionBar
          bleed
          ariaLabel="Export artboard"
          // Flush under the black EXPORT header: no 12 px top or bottom gap.
          className="-mt-3 -mb-3 border-t-0"
          items={[
            {
              label: 'PNG',
              icon: <Image size={14} strokeWidth={1.25} aria-hidden="true" />,
              ariaLabel: 'Export PNG',
              title: 'Download this artboard as a PNG picture',
              onClick: () => void exportPng(),
            },
            {
              label: 'SVG',
              icon: <Download size={14} strokeWidth={1.25} aria-hidden="true" />,
              ariaLabel: 'Export SVG',
              title: 'Download this artboard as an SVG file',
              onClick: exportSvg,
            },
            {
              label: 'Copy',
              icon: <Clipboard size={14} strokeWidth={1.25} aria-hidden="true" />,
              ariaLabel: 'Copy SVG',
              title: 'Copy this artboard as SVG text',
              testId: 'copy-svg-btn',
              onClick: () => void copySvg(),
            },
          ]}
        />
      </PanelSection>
    </>
  )
}
