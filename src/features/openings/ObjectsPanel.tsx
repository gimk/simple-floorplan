// Left-panel content of Plan mode (documentation/agent-guide.md):
//   - "Openings": Door / Window / Passage picker buttons. A click arms the place-opening tool with
//     that kind; a second click on the active item goes back to Select. The placing hint shows only
//     while a kind is armed: when idle the section stays one clean 3-cell strip.
//   - "Reference": the canvas images of the project, one click to select one, plus a compact
//     "Upload image / PDF" button (the upload itself belongs to the shell).
//   - "Rooms": the rooms of the active artboard, one crisp row per room with its area in m².
// Beton Brut Zine (light, 0 px radius, no shadows), built from the shared sidebar primitives in
// src/shell/panel. Units: cm.
import type { ReactNode } from 'react'
import { DoorOpen, Eye, EyeOff, Frame, ImagePlus, Lock, LockOpen, RectangleHorizontal } from 'lucide-react'
import { useDoc } from '../../model/store'
import { usePageArtboards, usePageRefImages } from '../pages/activePage'
import type { OpeningKind } from '../../model/types'
import { BTN, EmptyHint, IconButton, MUTED, ON_ARMED, PanelSection, ROW, ROW_OFF, ROW_ON, RowButton, RowList, StatGrid, formatM2 } from '../../shell/panel'
import { isSolid } from '../../model/solids'
import { artboardAreaM2, roomNetAreaM2 } from '../artboards/frame'
import { selectRoom } from '../artboards/selection'
import { useUi } from '../../shell/uiStore'
import { DEFAULT_OPENING_WIDTH_CM } from './geometry'
import { PLACE_HINTS } from './placeHints'

export type ObjectsPanelProps = {
  /** Opens the shell file picker (PNG / JPG / WebP / SVG / PDF). */
  onUploadImage?: () => void
}

type PickerItem = {
  kind: OpeningKind
  label: string
  /** Small line under the label: the default width used by a new opening. */
  detail: string
  /** Styles the Inspect card offers for this kind (none for a plain passage). */
  styles?: string
  icon: ReactNode
}

/**
 * Full-bleed upload bar of the empty "Reference" section: edge to edge, one rule above it, 32 px
 * high (44 px on coarse pointers) like every control of the panel.
 */
const UPLOAD_BLEED =
  '-mx-3 -mb-3 flex h-8 w-[calc(100%+1.5rem)] items-center justify-center gap-1.5 border-t border-rule bg-paper font-mono text-[11px] uppercase tracking-[0.06em] text-ink-2 hover:bg-slab-hover hover:text-ink pointer-coarse:h-11'

const PICKERS: readonly PickerItem[] = [
  {
    kind: 'door',
    label: 'Door',
    detail: `${DEFAULT_OPENING_WIDTH_CM.door} cm`,
    styles: 'Standard · French · Pocket · Bypass',
    icon: <DoorOpen size={16} strokeWidth={1.25} aria-hidden="true" />,
  },
  {
    kind: 'window',
    label: 'Window',
    detail: `${DEFAULT_OPENING_WIDTH_CM.window} cm`,
    styles: 'Fixed · Sliding · Casement · Double',
    icon: <Frame size={16} strokeWidth={1.25} aria-hidden="true" />,
  },
  {
    kind: 'opening',
    label: 'Passage',
    detail: `${DEFAULT_OPENING_WIDTH_CM.opening} cm`,
    styles: 'Square · Arch',
    icon: <RectangleHorizontal size={16} strokeWidth={1.25} aria-hidden="true" />,
  },
]

/**
 * Arm the place-opening tool with `kind`, or go back to Select when that kind is already armed
 * (clicking the active item toggles).
 */
function pick(kind: OpeningKind, armed: boolean): void {
  const ui = useUi.getState()
  if (armed) {
    ui.set({ tool: 'select', placingOpeningKind: null })
    return
  }
  ui.set({ tool: 'place-opening', placingOpeningKind: kind })
}

/**
 * One cell of the 3-column picker grid: icon, an uppercase compact label and the default width in
 * mono digits. `aria-pressed` when its tool is armed; the armed cell inverts to the accent fill.
 */
function PickerButton({ item, armed }: { item: PickerItem; armed: boolean }) {
  return (
    <li className="flex min-w-0">
      <button
        type="button"
        aria-pressed={armed}
        aria-label={`Place ${item.label.toLowerCase()}`}
        title={`Place: ${item.label} (default ${item.detail})${item.styles ? ` · ${item.styles}` : ''}`}
        onClick={() => pick(item.kind, armed)}
        className={`flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 py-2 text-center pointer-coarse:min-h-16 ${
          armed
            ? ON_ARMED
            : 'bg-paper text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
        }`}
      >
        <span className={`shrink-0 ${armed ? 'text-ink' : 'text-ink-3'}`}>{item.icon}</span>
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">{item.label}</span>
        <span className={`font-mono text-[10px] tabular-nums ${armed ? 'text-ink' : 'text-ink-3'}`}>
          {item.detail}
        </span>
      </button>
    </li>
  )
}

/**
 * The rooms of the active artboard (else the first one of the page): the total area on top, then one
 * row per room, a click selects it. The header shows the count in mono digits on the inverted black
 * bar. The measured values of an artboard live here, in the left panel, not in the Inspect card.
 */
function RoomsSection() {
  const artboards = usePageArtboards()
  const activeArtboardId = useUi((s) => s.activeArtboardId)
  const selection = useUi((s) => s.selection)
  const board = artboards.find((a) => a.id === activeArtboardId) ?? artboards[0]
  const rooms = board?.rooms ?? []

  return (
    <PanelSection
      title="Rooms"
      actions={
        <span className="font-mono text-[11px] font-semibold tabular-nums text-accent">
          {String(rooms.length).padStart(2, '0')}
        </span>
      }
    >
      {board && (
        <StatGrid
          className="-mt-3 border-t-0"
          items={[{ label: 'Total area', value: `${formatM2(artboardAreaM2(board))} m²` }]}
          columns={1}
        />
      )}
      {!board || rooms.length === 0 ? (
        <EmptyHint>No rooms yet. Draw with Room (R), Solid (K) or Pen (P).</EmptyHint>
      ) : (
        <RowList bleed ariaLabel="Rooms" className="-mt-2 -mb-3 border-t-0 border-b-0">
          {rooms.map((room) => {
            const on =
              selection.kind === 'room' &&
              selection.artboardId === board.id &&
              selection.roomIds.includes(room.id)
            return (
              <RowButton
                key={room.id}
                active={on}
                onClick={() => selectRoom(board.id, room.id)}
                title={`Select ${room.name || 'Untitled room'}`}
                leading={
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 ${on ? 'bg-accent' : 'border border-ink-3 bg-transparent'}`}
                  />
                }
                // A solid has no area of its own: it only cuts the area of the rooms it overlaps.
                trailing={isSolid(room) ? 'Solid' : `${formatM2(roomNetAreaM2(room, rooms))} m²`}
              >
                {room.name || 'Untitled room'}
              </RowButton>
            )
          })}
        </RowList>
      )}
    </PanelSection>
  )
}

/** Left panel of Plan mode: the opening picker, the reference images and the room list. */
export function ObjectsPanel({ onUploadImage }: ObjectsPanelProps) {
  // Only the reference images of the active page: the list follows what the canvas shows.
  const refImages = usePageRefImages()
  const tool = useUi((s) => s.tool)
  const placingKind = useUi((s) => s.placingOpeningKind)
  const selection = useUi((s) => s.selection)
  const placing = tool === 'place-opening'
  const selectedImageId = selection.kind === 'refImage' ? selection.imageId : null

  const selectImage = (imageId: string) => {
    useUi.getState().set({ selection: { kind: 'refImage', imageId } })
  }

  return (
    <>
      <PanelSection title="Openings">
        <ul
          className={`-mx-3 -mt-3 grid grid-cols-3 divide-x divide-rule bg-paper ${
            placing && placingKind ? 'border-b border-rule' : '-mb-3 border-b-0'
          }`}
          aria-label="Architectural objects"
        >
          {PICKERS.map((item) => (
            <PickerButton
              key={item.kind}
              item={item}
              armed={placing && placingKind === item.kind}
            />
          ))}
        </ul>
        {placing && placingKind && <EmptyHint>{PLACE_HINTS[placingKind]}</EmptyHint>}
      </PanelSection>

      <PanelSection title="Reference">
        {refImages.length === 0 ? (
          <>
            <EmptyHint>No reference image yet. Trace a scan or a photo of your plan.</EmptyHint>
            {onUploadImage ? (
              // Full-bleed bar: the upload action reads as the bottom rule of the section, not as
              // a box floating inside the padding.
              <button type="button" className={UPLOAD_BLEED} onClick={onUploadImage}>
                <ImagePlus size={14} strokeWidth={1.25} aria-hidden="true" />
                Upload image
              </button>
            ) : (
              <EmptyHint>Image upload is not available in this view.</EmptyHint>
            )}
          </>
        ) : (
          <>
            <ul className="-mx-3 -mt-3 flex flex-col divide-y divide-rule-hair border-b border-rule bg-slab" aria-label="Reference images">
              {refImages.map((img) => {
                const on = img.id === selectedImageId
                const name = img.name.trim() === '' ? 'Untitled image' : img.name
                return (
                  <li key={img.id} className="flex items-center gap-1 pr-2">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Select reference image ${name}`}
                      title={img.locked ? 'This image is locked' : 'Select this image'}
                      onClick={() => selectImage(img.id)}
                      className={`${ROW} flex min-h-8 min-w-0 flex-1 items-center gap-2 text-left pointer-coarse:min-h-11 ${
                        on ? ROW_ON : ROW_OFF
                      }`}
                    >
                      <img
                        src={img.src}
                        alt=""
                        width={32}
                        height={32}
                        className={`h-8 w-8 shrink-0 rounded-none border border-rule bg-slab-inset object-cover ${img.visible ? '' : 'opacity-40'}`}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{name}</span>
                      {!img.visible && <span className={`shrink-0 ${MUTED}`}>hidden</span>}
                    </button>
                    <IconButton
                      label={img.visible ? `Hide ${name}` : `Show ${name}`}
                      pressed={!img.visible}
                      icon={img.visible ? <Eye size={16} strokeWidth={1.25} aria-hidden="true" /> : <EyeOff size={16} strokeWidth={1.25} aria-hidden="true" />}
                      onClick={() => useDoc.getState().updateRefImage(img.id, { visible: !img.visible })}
                    />
                    <IconButton
                      label={img.locked ? `Unlock ${name}` : `Lock ${name}`}
                      pressed={img.locked}
                      icon={img.locked ? <Lock size={16} strokeWidth={1.25} aria-hidden="true" /> : <LockOpen size={16} strokeWidth={1.25} aria-hidden="true" />}
                      onClick={() => useDoc.getState().updateRefImage(img.id, { locked: !img.locked })}
                    />
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              className={BTN}
              onClick={onUploadImage}
              disabled={!onUploadImage}
              title={onUploadImage ? 'Upload an image or a PDF page as a reference image' : 'Image upload is not available in this view'}
            >
              <ImagePlus size={14} strokeWidth={1.25} aria-hidden="true" />
              Upload image / PDF
            </button>
            {!onUploadImage && <EmptyHint>Image upload is not available in this view.</EmptyHint>}
          </>
        )}
      </PanelSection>

      <RoomsSection />
    </>
  )
}
