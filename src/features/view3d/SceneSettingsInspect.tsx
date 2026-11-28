// Right Inspect panel of Views mode: scene settings of the 3D view (walls, projection, backdrop, shadows).
// Beton & Verre: square cells, 1 px rules and ink tokens; the legacy dark backdrop is not offered.
import { Box } from 'lucide-react'
import { useDoc } from '../../model/store'
import { DEFAULT_CEILING_HEIGHT_CM } from '../../model/defaults'
import type { ViewProjection, WallViewMode } from '../../model/types'
import { LABEL, PanelSection, Segmented, StatGrid, SwitchRow, formatDecimal } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import type { ViewBackdrop } from '../../shell/uiStore'
import { wallThicknessOf } from '../rooms/walls'
import { resolveBackdrop } from './backdropStudio'

const WALL_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'cutaway', label: 'Auto' },
  { value: 'on', label: 'On' },
] as const

const PROJECTION_OPTIONS = [
  { value: 'perspective', label: 'Perspective' },
  { value: 'ortho', label: 'Isometric' },
] as const

// 'dark' is still a valid value in the schema and in the renderer, but it is not offered any more:
// the light concrete studio is the default (see resolveBackdrop in backdrops.ts).
const BACKDROP_OPTIONS: { value: ViewBackdrop; label: string; title: string }[] = [
  { value: 'light', label: 'Studio', title: 'Light concrete studio (default)' },
  { value: 'daylight', label: 'Daylight', title: 'Daylight sky with hills' },
  { value: 'city', label: 'City', title: 'City skyline' },
]

export function SceneSettingsInspect() {
  const wallViewMode = useUi((s) => s.wallViewMode)
  const viewProjection = useUi((s) => s.viewProjection)
  const viewBackdrop = resolveBackdrop(useUi((s) => s.viewBackdrop))
  const viewShadows = useUi((s) => s.viewShadows)
  const viewSimpleFurniture = useUi((s) => s.viewSimpleFurniture)
  const setUi = useUi((s) => s.set)
  const activeId = useUi((s) => s.activeArtboardId)
  const artboard = useDoc((s) => s.doc.artboards.find((a) => a.id === activeId) ?? s.doc.artboards[0])
  const ceiling = artboard?.ceilingHeightCm ?? DEFAULT_CEILING_HEIGHT_CM
  const thickness = artboard ? wallThicknessOf(artboard) : 0

  return (
    <PanelSection title="Scene" icon={<Box size={14} strokeWidth={1.25} aria-hidden="true" />} description="3D settings">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className={LABEL}>Walls (W)</span>
          <Segmented options={WALL_OPTIONS} value={wallViewMode} ariaLabel="Walls" onChange={(v) => setUi({ wallViewMode: v as WallViewMode })} />
        </div>
        <div className="flex flex-col gap-1">
          <span className={LABEL}>Projection</span>
          <Segmented options={PROJECTION_OPTIONS} value={viewProjection} ariaLabel="Projection" onChange={(v) => setUi({ viewProjection: v as ViewProjection })} />
        </div>
        <div className="flex flex-col gap-1">
          <span className={LABEL}>Backdrop</span>
          {/* Sharp 3-up cells sharing 1 px rules; the current one inverts to ink on paper. */}
          <Segmented options={BACKDROP_OPTIONS} value={viewBackdrop} ariaLabel="Backdrop" onChange={(v) => setUi({ viewBackdrop: v as ViewBackdrop })} />
        </div>
        <SwitchRow label="Shadows" checked={viewShadows} onChange={(c) => setUi({ viewShadows: c })} />
        <SwitchRow label="Simple furniture" checked={viewSimpleFurniture} onChange={(c) => setUi({ viewSimpleFurniture: c })} />
        <StatGrid
          items={[
            { label: 'Ceiling height', value: `${formatDecimal(ceiling, 0)} cm` },
            { label: 'Wall thickness', value: thickness > 0 ? `${formatDecimal(thickness, 0)} cm` : 'Thin' },
          ]}
        />
      </div>
    </PanelSection>
  )
}
