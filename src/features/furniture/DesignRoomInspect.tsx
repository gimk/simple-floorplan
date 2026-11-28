// Right-panel Inspect card for one room in Design mode (docs/simple-floorplan-2.md §6, Phase 4):
// the name, the measured area, the floor colour of the room, and the furniture that sits in it
// (front-most first, with the two stack steps). The geometry of the room is read-only here: walls
// and dimensions belong to Plan mode.
// Beton & Verre: light mode, 0 px radius, no shadow, no `dark:` pair. Built from the shared
// sidebar primitives in src/shell/panel. Units: cm, m².
import { useId, useState } from 'react'
import { Armchair, ChevronDown, ChevronUp, PaintBucket, Paintbrush, Plus, Square } from 'lucide-react'
import { pointInPolygon } from '../../model/geometry'
import { useDoc } from '../../model/store'
import type { FurnitureItem, Room } from '../../model/types'
import { BTN, BackLink, EmptyHint, FieldRow, IconButton, MUTED, NumberField, PanelSection, TextField, formatM2 } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import { isPatterned } from '../rooms/floorPatterns'
import { roomAreaM2 } from '../artboards/frame'
import { selectArtboard } from '../artboards/selection'
import { renameRoom } from '../rooms/actions'
import { roomWalls, formatLengthCm } from '../rooms/ops'
import { addFurniture, reorderFurniture, setRoomFill, setRoomFloorPattern, setRoomFloorPatternAngle, setRoomWallColor } from './actions'
import { FLOOR_PATTERNS, FLOOR_SWATCHES, FURNITURE_COLORS, WALL_ACCENT_COLORS } from './presets'

export type DesignRoomInspectProps = {
  /** Artboard that holds the room. */
  artboardId: string
  /** Room to inspect. Unknown ids render nothing. */
  roomId: string
}

/** One floor swatch: the colour square, or a diagonal slash when the room has no fill. */
export function FloorSwatch({
  label,
  color,
  active,
  onPick,
}: {
  label: string
  color: string | undefined
  active: boolean
  onPick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={color ? label : `${label} (no fill)`}
      title={color ? label : `${label} — no fill`}
      onClick={onPick}
      style={color ? { backgroundColor: color } : undefined}
      className={`relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-none border border-rule pointer-coarse:h-11 pointer-coarse:w-11 ${
        color ? '' : 'bg-slab-inset'
      } ${active ? 'outline outline-2 outline-offset-1 outline-ink' : 'hover:border-ink'}`}
    >
      {!color && (
        <svg viewBox="0 0 32 32" aria-hidden="true" className="h-full w-full text-ink-4">
          <line x1="6" y1="26" x2="26" y2="6" stroke="currentColor" strokeWidth="2" />
        </svg>
      )}
    </button>
  )
}

/**
 * Inspect card of one room in Design mode: name, area and floor colour. Renders nothing when the
 * artboard or the room is unknown, so the shell can mount it unconditionally.
 */
export function DesignRoomInspect({ artboardId, roomId }: DesignRoomInspectProps) {
  const artboard = useDoc((s) => s.doc.artboards.find((a) => a.id === artboardId))
  const room: Room | undefined = artboard?.rooms.find((r) => r.id === roomId)
  const nameId = useId()
  const [wallIndex, setWallIndex] = useState<number | null>(null)
  if (!artboard || !room) return null

  const fill = room.fill
  const currentLabel =
    fill === undefined
      ? 'Default (no fill)'
      : (FLOOR_SWATCHES.find((s) => s.color?.toLowerCase() === fill.toLowerCase())?.label ?? 'Custom color')

  const commitName = (value: string): boolean | void => {
    const name = value.trim()
    if (name === '') return false
    if (name === room.name) return
    renameRoom(artboard.id, room.id, name)
  }

  /** Paint every wall of the room with one colour (undefined clears them): one undo step. */
  const paintAllWalls = (color: string | undefined) => {
    useDoc.getState().update((d) => {
      const target = d.artboards.find((a) => a.id === artboard.id)?.rooms.find((r) => r.id === room.id)
      if (!target) return
      if (color === undefined) {
        delete target.wallColors
        return
      }
      target.wallColors = Object.fromEntries(target.vertices.map((_, i) => [String(i), color]))
    })
  }

  /** Add a first item (a 120 × 60 cm custom shape) at the centre of the room and select it. */
  const addFirstItem = () => {
    const xs = room.vertices.map((v) => v.x)
    const ys = room.vertices.map((v) => v.y)
    addFurniture(artboard.id, {
      name: 'Custom',
      shape: 'rect',
      widthCm: 120,
      depthCm: 60,
      color: FURNITURE_COLORS[0].color,
      xCm: (Math.min(...xs) + Math.max(...xs)) / 2,
      yCm: (Math.min(...ys) + Math.max(...ys)) / 2,
      rotationDeg: 0,
    })
  }

  /** Select one furniture item (the Inspect card then shows its own fields). */
  const selectItem = (item: FurnitureItem) => {
    useUi.getState().set({
      activeArtboardId: artboard.id,
      selection: { kind: 'furniture', artboardId: artboard.id, furnitureId: item.id },
    })
  }

  // Items whose centre is inside the room; the list runs front-most (top of the stack) first.
  const inRoom = artboard.furniture.filter((f) => pointInPolygon({ x: f.xCm, y: f.yCm }, room.vertices))
  const listed = [...inRoom].reverse()
  const topIndex = artboard.furniture.length - 1

  return (
    <>
      <PanelSection title="Room" icon={<Square size={14} strokeWidth={1.25} aria-hidden="true" />}>
        <BackLink
          name={artboard.name.trim() === '' ? 'Untitled artboard' : artboard.name}
          onClick={() => selectArtboard(artboard.id)}
        />

        <FieldRow label="Name" htmlFor={nameId}>
          <TextField
            id={nameId}
            ariaLabel="Room name"
            value={room.name}
            onCommit={commitName}
            invalidMessage="Type a name for the room."
          />
        </FieldRow>

        <FieldRow label="Area">
          <span className="font-mono text-sm tabular-nums text-ink">
            {`${formatM2(roomAreaM2(room))} m²`}
          </span>
        </FieldRow>

        <button
          type="button"
          className={BTN}
          onClick={() => useUi.getState().set({ mode: 'plan' })}
          title="Walls and dimensions are edited in Plan mode"
        >
          Switch to Plan mode to edit walls
        </button>
      </PanelSection>

      <PanelSection title="Floor color" icon={<PaintBucket size={14} strokeWidth={1.25} aria-hidden="true" />}>
        <div className="grid grid-cols-5 gap-2" role="group" aria-label="Floor color">
          {FLOOR_SWATCHES.map((swatch) => {
            const active =
              swatch.color === undefined
                ? fill === undefined
                : fill !== undefined && swatch.color.toLowerCase() === fill.toLowerCase()
            return (
              <FloorSwatch
                key={swatch.id}
                label={swatch.label}
                color={swatch.color}
                active={active}
                onPick={() => setRoomFill(artboard.id, room.id, swatch.color)}
              />
            )
          })}
        </div>
        <p className={MUTED}>{currentLabel}</p>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Floor pattern">
          {FLOOR_PATTERNS.map((p) => {
            const active = (room.floorPattern ?? 'solid') === p.id
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRoomFloorPattern(artboard.id, room.id, p.id)}
                className={`flex min-h-8 min-w-0 items-center justify-center rounded-none border px-2 text-center leading-none text-xs font-medium pointer-coarse:min-h-11 ${
                  active
                    ? 'border-t-2 border-t-accent border-ink bg-ink text-paper'
                    : 'border-t-2 border-t-transparent border-rule text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
                }`}
              >
                {p.label}
              </button>
            )
          })}
        </div>
        {isPatterned(room.floorPattern) && (
          <>
            <FieldRow label="Pattern angle" hint="degrees">
              <NumberField
                ariaLabel="Floor pattern angle"
                unit="°"
                min={0}
                max={359}
                value={room.floorPatternAngleDeg ?? 0}
                onCommit={(v) => setRoomFloorPatternAngle(artboard.id, room.id, v ?? 0)}
              />
            </FieldRow>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Quick pattern angle">
              {[0, 45, 90, 135].map((a) => {
                const active = (room.floorPatternAngleDeg ?? 0) === a
                return (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRoomFloorPatternAngle(artboard.id, room.id, a)}
                    className={`flex min-h-8 min-w-0 items-center justify-center rounded-none border px-1 text-center leading-none font-mono text-xs font-medium tabular-nums pointer-coarse:min-h-11 ${
                      active
                        ? 'border-t-2 border-t-accent border-ink bg-ink text-paper'
                        : 'border-t-2 border-t-transparent border-rule text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
                    }`}
                  >
                    {`${a}°`}
                  </button>
                )
              })}
            </div>
          </>
        )}
      </PanelSection>

      <PanelSection title="Wall paint" icon={<Paintbrush size={14} strokeWidth={1.25} aria-hidden="true" />}>
        <ul className="flex flex-col gap-1" aria-label="Walls of this room">
          {roomWalls(room).map((w) => {
            const paint = room.wallColors?.[String(w.index)]
            const open = wallIndex === w.index
            return (
              <li key={w.index} className="flex flex-col gap-1">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setWallIndex(open ? null : w.index)}
                  className={`flex min-h-8 items-center gap-2 rounded-none border px-2 py-1 text-left text-sm pointer-coarse:min-h-11 ${
                    open ? 'border-ink bg-accent-tint' : 'border-transparent hover:bg-slab-hover active:bg-slab-press'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={paint ? { backgroundColor: paint } : undefined}
                    className="h-3.5 w-3.5 shrink-0 rounded-none border border-rule"
                  />
                  <span className="min-w-0 truncate text-ink-2">
                    Wall <span className="font-mono tabular-nums">{w.index + 1}</span>
                    <span className="font-mono tabular-nums">
                      {` · ${formatLengthCm(w.lengthCm, artboard.precisionCm)} cm`}
                    </span>
                  </span>
                </button>
                {open && (
                  <div className="grid grid-cols-5 gap-2 px-1 pb-1" role="group" aria-label={`Paint for wall ${w.index + 1}`}>
                    {WALL_ACCENT_COLORS.map((sw) => (
                      <FloorSwatch
                        key={sw.id}
                        label={sw.label}
                        color={sw.color}
                        active={sw.color === undefined ? paint === undefined : paint?.toLowerCase() === sw.color.toLowerCase()}
                        onPick={() => setRoomWallColor(artboard.id, room.id, w.index, sw.color)}
                      />
                    ))}
                    <button
                      type="button"
                      className={`${BTN} col-span-5 mt-1`}
                      onClick={() => paintAllWalls(paint)}
                    >
                      {paint === undefined ? 'Clear paint on all walls' : 'Apply to all walls'}
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </PanelSection>

      <PanelSection title="Furniture" icon={<Armchair size={14} strokeWidth={1.25} aria-hidden="true" />}>
        {listed.length === 0 ? (
          <>
            <EmptyHint>No furniture in this room yet.</EmptyHint>
            <button type="button" className={BTN} onClick={addFirstItem}>
              <Plus size={14} strokeWidth={1.25} aria-hidden="true" />
              Add furniture
            </button>
          </>
        ) : (
          <ul className="flex flex-col gap-1" aria-label="Furniture in this room">
            {listed.map((item) => {
              const index = artboard.furniture.findIndex((f) => f.id === item.id)
              return (
                <li key={item.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Select ${item.name}`}
                    title={`Select ${item.name}`}
                    onClick={() => selectItem(item)}
                    className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-none border border-transparent px-2 py-1 text-left hover:bg-slab-hover active:bg-slab-press pointer-coarse:min-h-11"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: item.color }}
                      className="h-4 w-4 shrink-0 rounded-none border border-rule"
                    />
                    <span className="truncate text-sm font-medium leading-tight text-ink">
                      {item.name}
                    </span>
                  </button>
                  <IconButton
                    label={`Bring ${item.name} forward`}
                    icon={<ChevronUp size={14} strokeWidth={1.25} aria-hidden="true" />}
                    disabled={index === topIndex}
                    onClick={() => reorderFurniture(artboard.id, item.id, 'forward')}
                  />
                  <IconButton
                    label={`Send ${item.name} backward`}
                    icon={<ChevronDown size={14} strokeWidth={1.25} aria-hidden="true" />}
                    disabled={index <= 0}
                    onClick={() => reorderFurniture(artboard.id, item.id, 'backward')}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </PanelSection>
    </>
  )
}
