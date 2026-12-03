// Right Inspect panel of View mode: scene settings of the 3D view (walls, projection, backdrop,
// shadows) and the walk mode (eye height, field of view).
// Beton & Verre: square cells, 1 px rules and ink tokens; the legacy dark backdrop is not offered.
import { useDoc } from '../../model/store'
import { DEFAULT_CEILING_HEIGHT_CM } from '../../model/defaults'
import type { ViewProjection, WallViewMode } from '../../model/types'
import { ActionBar, HINT, LABEL, PanelSection, Segmented, StatGrid, SwitchRow, RangeField, formatDecimal } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import type { ViewBackdrop } from '../../shell/uiStore'
import { wallThicknessOf } from '../rooms/walls'
import { resolveBackdrop } from './backdropStudio'
import { DEFAULT_SUN_HOUR, SLIDER_END_H, SUNRISE_H, SUNSET_H, SUN_HOUR_STEP, clampSunHour, formatHour } from './site'
import { CEILING_CLEARANCE_CM, MIN_WALK_EYE_HEIGHT_CM, MIN_WALK_FOV_DEG, MAX_WALK_FOV_DEG, clampEyeHeight, clampFov } from './walkMode'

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
  const viewSunHour = useUi((s) => s.viewSunHour) ?? DEFAULT_SUN_HOUR
  const viewCeilingShadow = useUi((s) => s.viewCeilingShadow) ?? false
  const viewLamps = useUi((s) => s.viewLamps) ?? false
  const walkMode = useUi((s) => s.walkMode)
  const walkEyeHeightCm = useUi((s) => s.walkEyeHeightCm)
  const walkFovDeg = useUi((s) => s.walkFovDeg)
  const setUi = useUi((s) => s.set)
  const activeId = useUi((s) => s.activeArtboardId)
  const artboard = useDoc((s) => s.doc.artboards.find((a) => a.id === activeId) ?? s.doc.artboards[0])
  const ceiling = artboard?.ceilingHeightCm ?? DEFAULT_CEILING_HEIGHT_CM
  const thickness = artboard ? wallThicknessOf(artboard) : 0
  // Same limit as clampEyeHeight in walkMode.ts: the eye stays CEILING_CLEARANCE_CM under the ceiling.
  const maxEyeHeight = Math.max(50, ceiling - CEILING_CLEARANCE_CM)

  return (
    <>
      <PanelSection title="Scene" description="3D settings">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className={LABEL}>Walls (W)</span>
            <Segmented options={WALL_OPTIONS} value={wallViewMode} ariaLabel="Walls" onChange={(v) => setUi({ wallViewMode: v as WallViewMode })} />
          </div>
          <div className="flex flex-col gap-1">
            <span className={LABEL}>Projection</span>
            {/* Walk mode is first person only: the projection choice is locked, not changed. */}
            <div aria-disabled={walkMode} className={walkMode ? 'pointer-events-none opacity-50' : undefined}>
              <Segmented options={PROJECTION_OPTIONS} value={viewProjection} ariaLabel="Projection" disabled={walkMode} onChange={(v) => setUi({ viewProjection: v as ViewProjection })} />
            </div>
            {walkMode && <p className={HINT}>Perspective only in walk mode</p>}
          </div>
          <div className="flex flex-col gap-1">
            <span className={LABEL}>Backdrop</span>
            {/* Sharp 3-up cells sharing 1 px rules; the current one inverts to ink on paper. */}
            <Segmented options={BACKDROP_OPTIONS} value={viewBackdrop} ariaLabel="Backdrop" onChange={(v) => setUi({ viewBackdrop: v as ViewBackdrop })} />
          </div>
          <SwitchRow label="Shadows" checked={viewShadows} onChange={(c) => setUi({ viewShadows: c })} />
          <SwitchRow
            label="Ceiling shadow"
            description="Sun only through the windows"
            checked={viewCeilingShadow}
            disabled={!viewShadows}
            onChange={(c) => setUi({ viewCeilingShadow: c })}
          />
          <div className="flex flex-col gap-1">
            <RangeField
              label="Sun time"
              value={clampSunHour(viewSunHour)}
              min={SUNRISE_H}
              max={SLIDER_END_H}
              step={SUN_HOUR_STEP}
              unit="h"
              testId="sun-hour"
              onChange={(v) => setUi({ viewSunHour: clampSunHour(v) })}
            />
            <p className={HINT}>
              {formatHour(viewSunHour)}, {clampSunHour(viewSunHour) > SUNSET_H ? 'after sunset' : 'turns with the project north'}
            </p>
          </div>
          <SwitchRow
            label="Lamps"
            description="Lamps light the rooms, best in the evening"
            checked={viewLamps}
            onChange={(c) => setUi({ viewLamps: c })}
          />
          <SwitchRow label="Simple furniture" checked={viewSimpleFurniture} onChange={(c) => setUi({ viewSimpleFurniture: c })} />
          {/* Full-bleed schedule at the very bottom of the section, like the Room and Artboard cards. */}
          <StatGrid
            className="-mb-3"
            items={[
              { label: 'Ceiling height', value: `${formatDecimal(ceiling, 0)} cm` },
              { label: 'Wall thickness', value: thickness > 0 ? `${formatDecimal(thickness, 0)} cm` : 'Thin' },
            ]}
          />
        </div>
      </PanelSection>
      <PanelSection title="Walk" description="First person">
        <div className="flex flex-col gap-3">
          <SwitchRow
            label="Walk mode"
            checked={walkMode}
            onChange={(v) => setUi({ walkMode: v, walkPointerLocked: false })}
          />
          <div className="flex flex-col gap-1">
            <RangeField
              label="Eye height"
              value={clampEyeHeight(walkEyeHeightCm, ceiling)}
              min={MIN_WALK_EYE_HEIGHT_CM}
              max={maxEyeHeight}
              step={5}
              unit="cm"
              testId="walk-eye-height"
              onChange={(v) => setUi({ walkEyeHeightCm: clampEyeHeight(v, ceiling) })}
            />
            {/* Presets only clamp to the ceiling limit: the seat and the standing eye of a person.
                One sharp 2-cell bar, the same cells as the camera presets. */}
            <ActionBar
              columns={2}
              ariaLabel="Eye height presets"
              items={[
                { key: 'seated', label: 'Seated', title: 'Seated eye height (120 cm)', onClick: () => setUi({ walkEyeHeightCm: Math.min(120, maxEyeHeight) }) },
                { key: 'standing', label: 'Standing', title: 'Standing eye height (165 cm)', onClick: () => setUi({ walkEyeHeightCm: Math.min(165, maxEyeHeight) }) },
              ]}
            />
          </div>
          <RangeField
            label="Vertical FOV"
            value={walkFovDeg}
            min={MIN_WALK_FOV_DEG}
            max={MAX_WALK_FOV_DEG}
            step={1}
            unit="°"
            testId="walk-fov"
            onChange={(v) => setUi({ walkFovDeg: clampFov(v) })}
          />
        </div>
      </PanelSection>
    </>
  )
}
