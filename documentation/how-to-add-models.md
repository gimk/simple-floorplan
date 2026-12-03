# How to add a furniture model

This guide shows how to add one new furniture or object model to Simple Floorplan.
The model must show in 2D Design mode and in the 3D View mode.
This guide gives the exact files, the exact code shape and the checks.

For the general rules of the repository, read `documentation/agent-guide.md`.

Units: cm and degrees. In 2D, y points down. In 3D, Y points up.

---

## 1. How one item becomes a symbol and a mesh

One `FurnitureItem` (`src/model/types.ts`) carries a `model` field of type `FurnitureModel` (line 122).
`FurnitureModel` is one value of `FURNITURE_MODELS` (`src/model/types.ts`, line 74).

Data flow, in order:

1. The user places an item from a preset (`src/features/furniture/presets.ts`, `FURNITURE_PRESETS`) or from the custom shape form (`src/features/furniture/FurniturePanel.tsx`). The item gets a `presetId`, a `model`, or neither.
2. `furnitureArchetype(f, heightCm)` picks the model (`src/features/view3d/furnitureSolids.ts`, line 126). Order: the stored `model`, then `PRESET_ARCHETYPE[presetId]` (line 89), then the name, then the size.
3. `furnitureParts(f, heightCm, cornerRadiiCm, opts)` (line 907) calls the builder of that model. It gives `FurniturePartData[]`: boxes, rounded boxes and cylinders in item-local cm.
4. 2D: `planSymbolParts(item)` (`src/features/furniture/planSymbol.ts`, line 71) projects the same parts from above. It gives `PlanPart[]`. `FurnitureLayer.tsx` draws them.
5. 3D: `buildFurniture(f, simplified)` (`src/features/view3d/buildScene.ts`, line 1098) wraps the parts in `FurnitureMeshData`. `View3D.tsx` turns each part into a Three.js mesh (`partGeometry`, line 115).

One single source of shapes feeds both modes. Do not draw the 2D symbol by hand.
A new model needs a 3D builder and one label. The 2D symbol follows automatically.

The `box` model gives no parts. The canvas then draws only the item outline.

---

## 2. Files to change, in order

| # | File | What to add |
|---|------|-------------|
| 1 | `src/model/types.ts` | One value in `FURNITURE_MODELS` |
| 2 | `src/features/view3d/furnitureSolids.ts` | The builder function, and its entry in `BUILDERS` |
| 3 | `src/features/furniture/models.ts` | One entry in `FURNITURE_MODEL_LABELS` |
| 4 | `src/features/furniture/presets.ts` | Optional: the preset, and its category |
| 5 | `src/features/view3d/furnitureSolids.test.ts` | Part check, and the `EXPECTED` map when you add a preset |
| 6 | `src/features/furniture/furniture.test.ts` | Preset count, direction list, category list |
| 7 | `src/features/furniture/planSymbol.test.ts` | Only for a model with special 2D drawing |

You do not change `src/model/schema.ts`. The Zod enum reads `FURNITURE_MODELS` (line 59: `model: z.enum(FURNITURE_MODELS).optional()`).

### Step 1 — `src/model/types.ts`

Add the model id to `FURNITURE_MODELS` (line 74). Keep the list grouped as it is:

```ts
export const FURNITURE_MODELS = [
  'bed', 'cot', 'sofa', 'cornerSofa', 'chair', 'officeChair', 'table', 'desk', 'roundTable',
  'pedestal', 'tallStorage', 'bookshelf', 'lowStorage', 'tvUnit', 'counter', 'sink', 'cooker', 'appliance',
  ...
  'box',
] as const
```

Add `'bathScreen'` for example after `'showerScreen'`. The type `FurnitureModel` follows from the list.

### Step 2 — `src/features/view3d/furnitureSolids.ts`

Write one builder function. Its signature is `(c: Ctx, s: Shades) => void`.
Here is a real, short builder (`pedestal`, line 474):

```ts
function pedestal(c: Ctx, s: Shades) {
  const { W, D, H } = c
  const t = 3
  span(c, -W / 2 + 2, W / 2 - 2, 0, H - t, -D / 2 + FR, D / 2 - 2, s.base)
  box(c, 0, H - t, 0, W, t, D, s.light)
  box(c, 0, (H - t) * 0.45, -D / 2 + FR / 2, W - 8, (H - t) * 0.4, FR, s.dark)
}
```

Register the builder in `BUILDERS` (line 895):

```ts
const BUILDERS: Partial<Record<FurnitureArchetype, (c: Ctx, s: Shades) => void>> = {
  ...KITCHEN_LIGHTS_BUILDERS, ...LIVING_BUILDERS, ...ROOMS_BUILDERS, ...OUTDOOR_BUILDERS,
  bed, cot, sofa, cornerSofa, chair, officeChair, table, desk, roundTable, pedestal, tallStorage, bookshelf,
  lowStorage, tvUnit, counter, sink, cooker, appliance, drumAppliance, americanFridge, bathtub, shower, toilet, basin,
  personStand, personWalk, personSit, personSitFloor,
}
```

Add `bathScreen` to that list.

A big model can live in a group file under `src/features/view3d/solids/`.
Each group file exports its own map: `LIVING_BUILDERS` (`solids/living.ts`, line 229), `ROOMS_BUILDERS` (`solids/rooms.ts`, line 281), `OUTDOOR_BUILDERS` (`solids/outdoor.ts`, line 238), `KITCHEN_LIGHTS_BUILDERS` (`solids/kitchenLights.ts`, line 277).
The map spreads into `BUILDERS` with `...`.

Optional: add a name rule in `furnitureArchetype` (line 126). Add it before the more general rule:

```ts
  if (has('bath screen', 'bath panel')) return 'bathScreen'
```

### Step 3 — `src/features/furniture/models.ts`

Add one entry to `FURNITURE_MODEL_LABELS` (line 33). It gives the label and the category of the dropdown:

```ts
  { value: 'showerScreen', label: 'Shower screen', category: 'Bathroom' },
```

The groups of the dropdown are built from this list (line 144), so the dropdown and the labels cannot drift apart.
The categories come from `FURNITURE_MODEL_CATEGORIES` (line 12): Beds, Seating, Tables, Storage, Kitchen, Bathroom, Rugs, Living, Office, Utility, Lighting, Outdoor, Fitness, Decoration, Other.

### Step 4 — `src/features/furniture/presets.ts` (optional)

A preset gives the default size, height, elevation, colour and direction arrow. Add it in its category block of `FURNITURE_PRESETS` (line 80):

```ts
  { id: 'dishwasher', name: 'Dishwasher', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
```

Then add the id to `FURNITURE_CATEGORY_BY_ID` (line 204). The panel reads this map for its chips:

```ts
  dishwasher: 'Kitchen',
```

Set `model: 'bathScreen'` on the preset when the name would not give the right model.
The `plant` preset does this (line 191): `{ id: 'plant', name: 'Plant', shape: 'circle', widthCm: 45, depthCm: 45, color: '#5b7a3e', heightCm: 100, model: 'plant' }`.

---

## 3. 2D Design mode configuration

### Preset fields

`FurniturePreset` (`src/features/furniture/presets.ts`) has these fields:

| Field | Meaning |
|-------|---------|
| `id` | Stable id, also used by `PRESET_ARCHETYPE` in 3D |
| `name` | Text of the panel button and the item name |
| `shape` | `'rect'` or `'circle'` |
| `widthCm`, `depthCm` | Footprint. `widthCm` runs on local X, `depthCm` on local Y |
| `color` | Body colour. Use `DEFAULT_PRESET_COLOR` (`#4b5563`) or a value of `FURNITURE_COLORS` |
| `heightCm` | Height above the floor. The 3D builder scales from it |
| `elevationCm` | Optional bottom height (`FurnitureItem.elevationCm`). Omitted means 0 |
| `showDirection` | Draw the front arrow |
| `layer` | `'bottom'` puts a new item under the others (the three rugs do this) |
| `model` | Optional model id. Omitted means automatic |

### Category in the panel

`FurniturePanel.tsx` builds its chips from `FURNITURE_CATEGORY_BY_ID` (`BUILT_IN_CATEGORIES`). A missing entry gives the `Other` chip, and the test at `furniture.test.ts` line 144 fails.

### Plan symbol drawing

`src/features/furniture/planSymbol.ts` needs no change for a normal model. It maps each 3D part to a `PlanPart`:

- a cylinder with its axis up gives an `ellipse`;
- a box or a rounded box gives a `rect`, with `radii` when `cornerRadiiCm` is set;
- a part turned on X (the washing machine door) shows its length along y from above;
- parts smaller than `MIN_PART_CM` (1 cm) on both axes are dropped;
- parts are sorted lowest top first, so higher parts cover lower ones;
- a `translucent` part is drawn faint (`fillOpacity` 0.25 in `FurnitureLayer.tsx`, line 70);
- a `mirror` part is filled with the one fixed gradient `url(#sfp-mirror-gradient)`, declared in the
  layer's own `<defs>` and again in the SVG export (`mirrorGradientSvg()` in `planSymbol.ts`).

`rotationY` becomes `part.rotationDeg = -rotationY` in degrees, because three.js `rotateY` turns +x towards -z.

`cachedPlanSymbolParts(item)` (line 109) caches the parts per item object. Keep `furnitureParts` pure: a builder must not read the store or the DOM.

`src/features/furniture/FurnitureLayer.tsx` (line 530, `renderShape`) draws the result:

- the item shape is the hit area only;
- the symbol group uses `FURNITURE_OPACITY` 0.78;
- the symbol shows only when `Math.min(w, d) * zoom >= SYMBOL_MIN_PX` (16 px);
- the item outline shows only when the item is selected.

Draw a special 2D symbol only when the projection is wrong. The person figures do this in `personPlanParts` (`planSymbol.ts`, line 31), and `planSymbolParts` (line 71) calls it for the four person models.

### Front direction arrow and flip

`showDirection` draws a chevron near the local -Y edge. `directionArrowGeometry` (`src/features/furniture/geometry.ts`, line 616) keeps it inside the item.

The flip flags `flipX` and `flipY` mirror the whole item, not the parts. The group transform is `translate(x y) rotate(deg) scale(flipX ? -1 : 1, flipY ? -1 : 1)` (`FurnitureLayer.tsx`, line 754). So call `cachedPlanSymbolParts(item)` without `mirror`, and do not build flipped parts yourself.
In 3D, `add()` mirrors `cx` on `flipX` and `cz` on `flipY`.

The corner radii come from `furnitureCornerRadiiCm(item)` (`src/features/furniture/geometry.ts`). The default is `DEFAULT_CORNER_RADIUS_CM` (0 cm, square corners), clamped to half the shorter side.

---

## 4. 3D View configuration

### Units and axes

`FurniturePartData` (`furnitureSolids.ts`, line 15) is in item-local cm:

- x runs along `widthCm`, centred on 0;
- y is the height above the item floor, centred on 0 in the part `cy`;
- z runs along `depthCm`. **-z is the 2D front** (the -Y side of the plan).

The pivot group of an item is at `(f.xCm, 0, f.yCm)`, with `group.rotation.y = f.rotationY` (`View3D.tsx`, line 527).
`buildFurniture` sets `rotationY: (-f.rotationDeg * Math.PI) / 180` (`buildScene.ts`, line 1108). The minus sign turns a clockwise plan angle into a three.js turn.

### Origin and elevation

`buildFurniture` gives `y = elevationCm + heightCm / 2 + lift`.
When `elevationCm > 0`, every part is raised: `parts: elevationCm > 0 ? parts.map((p) => ({ ...p, cy: p.cy + elevationCm })) : parts`.
Do not add the elevation inside a builder.

Flat items get a lift (`RUG_MAX_HEIGHT_CM` 2 and `RUG_LIFT_CM` 0.5, `buildScene.ts` line 57). A builder receives this lift in `c.lift`, and `add()` adds it to `cy`. Do not add it a second time.

### Building the solid

Three helpers add parts. Each one takes the **centre on x and z and the bottom on y**:

```ts
box(c, cx, y0, cz, sx, sy, sz, color, extra?)      // a box
cyl(c, cx, y0, cz, sx, sy, sz, color, extra?)      // a cylinder, axis on y; sx != sz gives an ellipse
rbox(c, cx, y0, cz, sx, sy, sz, color, radii, extra?) // a rounded box, 4 corner radii
span(c, x0, x1, y0, y1, z0, z1, color)             // a box between two ranges
```

Extra fields (`Extra`, line 218):

| Field | Effect |
|-------|--------|
| `radii` | Corner radii of a rounded box, clamped to half the smaller side |
| `rotationX` | Turn on X, in radians (a lying cylinder). Mixes `sy` and `sz` |
| `rotationY` | Turn on the vertical axis, in radians. A single flip reverses it |
| `translucent` | Glass: see-through in 2D and 3D |
| `mirror` | Mirror glass: a fixed silver-blue gradient in 2D and in 3D, no reflection |
| `emissive` | A light source: glows in its own colour |
| `overTop` | How far the part may rise above `H` (a tap, a burner) |

`add()` clamps every part inside the item box: `cx` inside `±W/2`, `cz` inside `±D/2`, and the top inside `c.H + overTop`. A builder cannot grow the footprint of the item.

### Materials and colours

A builder gets `s = deriveShades(item.color)` (`furnitureSolids.ts`, line 78):

```ts
export type Shades = { base: string; light: string; dark: string; deep: string; metal: string }
```

- `base` is the item colour. Use it for the main body.
- `light` is 1.22 times lighter, `dark` is 0.72, `deep` is 0.55. Use them for panels, cushions and recesses.
- `metal` is a light, mostly desaturated version. Use it for taps, handles, burners and rims.

Every body colour must come from `s`, so the colour row of the Inspect card repaints the item.
Two fixed colours exist:

- `GLASS_COLOR` (`#9fd3ff`, line 47) for glass parts: drawn faint in 2D, and with the fixed glass material in 3D;
- `MIRROR_COLOR` (`#c9d6de`, line 51) for mirror parts, with `{ mirror: true }`: a fixed silver-blue gradient in
  2D, and the shared mirror material (gradient texture, roughness 0.15) in 3D. A mirror part stays out of the
  selection repaint, like glass;
- `LIGHT_COLOR` (`#fff1cc`, line 49) for glowing parts.

`View3D.tsx` turns each part into a mesh (line 526):

- `partGeometry` (line 115): `CylinderGeometry` with 24 sides, or `roundedBoxGeometry`, or `BoxGeometry`, then `rotateY`;
- a solid part uses `std(p.color, furniturePartMaterialOptions(p))` (line 271): roughness 0.7, or `emissive` with intensity 0.9 and roughness 0.4;
- a `translucent` part uses `glassMat`: colour `GLASS` (`0xbfd3da`), opacity 0.25, roughness 0.05, no depth write;
- shadows: `mesh.castShadow = !p.translucent && !p.emissive`, `mesh.receiveShadow = !p.emissive`;
- every part also gets an edge outline from `EdgesGeometry(g, 30)` with `edgeMat` (`INK`, opacity 0.16).

### Worktop height and counter alignment

Kitchen base units put their top surface at the item height `H`. The item height is the worktop height.

`counterBody(c, s, hc)` (line 542) is the shared carcass: toe-kick plinth, cabinet, worktop slab of 4 cm:

```ts
function counterBody(c: Ctx, s: Shades, hc: number) {
  const { W, D } = c
  const ph = Math.min(8, hc * 0.1), wt = 4
  box(c, 0, 0, (FR + 1) / 2, W - 4, ph, D - FR - 5, s.dark)
  span(c, -W / 2, W / 2, ph, hc - wt, -D / 2 + FR, D / 2, s.base)
  box(c, 0, hc - wt, 0, W, wt, D, s.light)
}
```

`counter` calls `counterBody(c, s, c.H)`. `basin` calls `counterBody(c, s, H - 10)`, because the vessel bowl sits above the worktop.

A built-in appliance at counter height gets a 4 cm worktop, so its top is level with the counter (`appliance`, line 604, and `drumAppliance`, line 622, commit 1a6920f and d392087):

```ts
  const bodyH = H >= 88 ? H - 4 : H
  span(c, -W / 2, W / 2, 0, bodyH, -D / 2 + FR, D / 2, s.base)
  ...
  if (H >= 88) box(c, 0, H - 4, 0, W, 4, D, s.light)
```

A part that must pass above `H` uses `overTop`. The sink tap does this (line 588): `cyl(c, 0, H, tz, 2.6, 18, 2.6, s.metal, { overTop: 30 })`.
The preset heights keep the alignment: the kitchen presets use `heightCm: 90` and the bathroom presets use `heightCm: 85` (`presets.ts`, lines 122 to 143).

### Detail level

`furnitureParts(f, H, radii, { simplified: true })` gives one solid per item, because `kind` becomes `'box'` (line 920).
`buildScene(artboard, { simplifiedFurniture })` passes the flag. `View3D.tsx` reads `viewSimpleFurniture` (line 576), and the switch "Simple furniture" is in `src/features/view3d/SceneSettingsInspect.tsx` (line 76).
A builder does not handle this flag. It always builds the full solid.

---

## 5. Schema and agent surfaces

| Surface | Change |
|---------|--------|
| `src/model/schema.ts` | None. `model: z.enum(FURNITURE_MODELS).optional()` (line 59) follows step 1 |
| `src/core/commands.ts` | None. `add_furniture` has no `model` field (line 81) |
| `src/agent/webmcp.ts` | None. `COMMAND_SCHEMA` lists command types only (line 33) |
| `functions/worker.ts` | None. The OpenAPI `FurnitureItem` (line 509) does not list `model` |
| `public/llms.txt` | None. Line 13 describes furniture in general terms |
| `cli/sfp.mjs` | None. The CLI sends commands through `exec` (`src/core/commands.ts`) |

To set a model from an agent, use `update_furniture` with a patch:

```json
{ "type": "update_furniture", "artboardId": "a1", "furnitureId": "f1", "patch": { "model": "bathScreen" } }
```

`update_furniture` takes `Partial<Omit<FurnitureItem, 'id'>>` (`src/core/commands.ts`, line 97), so any furniture field is a valid patch.
`add_furniture` stores `presetId` when a preset is given (line 480). The model then follows from `PRESET_ARCHETYPE`.

Custom presets are stored in localStorage. `isPreset` (`src/features/furniture/customPresets.ts`, line 11) checks `p.model` with `isFurnitureModel`, so an old stored model id is dropped safely.

---

## 6. Tests to add or update

`src/features/view3d/furnitureSolids.test.ts`:

- line 86, "gives at least one part for every model of FURNITURE_MODELS except box" runs over the whole list. It passes when the new model has a builder. It fails when the builder returns no part.
- line 52, "covers all 106 presets in the expected map" compares `Object.keys(EXPECTED)` (line 14) with `FURNITURE_PRESETS`. Update the count and the `EXPECTED` map when you add a preset.
- The per-preset test checks that each part stays strictly inside `W`, `D`, `H`, and that the colour is a hex triplet.
- Add a case for a special detail. The kitchen block (line 308) shows the shape:

```ts
    it('dishwasher: a 4 cm worktop puts the appliance top at 90; H = 85 has no full-size top slab', () => {
```

`src/features/furniture/furniture.test.ts`:

- line 66, "106 furniture presets": update the count.
- line 111, "marks only the directional presets with showDirection": add the id to the `directional` or the `plain` list.
- line 144, "gives every built-in preset a category other than Other": needs the `FURNITURE_CATEGORY_BY_ID` entry.

`src/features/furniture/models.test.ts` line 43, "puts every model of FURNITURE_MODELS in exactly one group": needs the step 3 entry. No edit is necessary.

`src/features/furniture/planSymbol.test.ts`: add a case only for a special symbol, like the person figures.

A group file has its own test with its own id list. Copy the pattern of `src/features/view3d/solids/living.test.ts` (`TYPICAL` map, `check()` bounds, "has exactly the 9 living-room and decor ids").

Run these commands:

```bash
npm test
npx tsc -b
npm run lint
```

---

## 7. Check it visually

The PWA service worker can serve an old build. Clear it first.

1. Run `npm run dev`.
2. Open the URL with `?nosw=1`: `unregisterServiceWorkersIfRequested` (`src/shell/urlParams.ts`, line 50) unregisters every service worker.
3. Or open DevTools, Application, Service Workers, and click Unregister. Then clear the site data.
4. Press `2` for Design mode.
5. Pick the category chip, then click the preset in the left panel. The item lands at the centre of the screen.
6. Look at the plan symbol. Zoom in: the parts must appear from `SYMBOL_MIN_PX` (16 px).
7. Press `3` for View mode. Turn the camera around the item.
8. Select the item in Design mode and change "Model" in the Inspect card. Both modes must follow.
9. Press `Shift+H` and `Shift+V` to flip. Check that the 2D symbol and the 3D mesh both mirror.

---

## 8. Checklist

- [ ] `'newModel'` is in `FURNITURE_MODELS` (`src/model/types.ts`, line 74).
- [ ] The builder function exists in `src/features/view3d/furnitureSolids.ts` or in `src/features/view3d/solids/`.
- [ ] The builder is in `BUILDERS` (line 895) or in the group map that `BUILDERS` spreads.
- [ ] Every part uses `box`, `cyl`, `rbox` or `span`, and a colour from `s` (`base`, `light`, `dark`, `deep`, `metal`).
- [ ] The top of a normal part is at or below `H`. A part above `H` uses `overTop`.
- [ ] The front of the item is -z. The group angle comes from `rotationDeg`, not from the builder.
- [ ] The elevation is not added in the builder.
- [ ] The label and category are in `FURNITURE_MODEL_LABELS` (`src/features/furniture/models.ts`, line 33).
- [ ] The preset and its category are in `src/features/furniture/presets.ts` (lines 80 and 204).
- [ ] `presetId` is in `PRESET_ARCHETYPE` (`furnitureSolids.ts`, line 89) when the preset has no `model` field.
- [ ] The preset count is updated in `furnitureSolids.test.ts` (line 52) and `furniture.test.ts` (line 66).
- [ ] The `EXPECTED` map has the new preset id (`furnitureSolids.test.ts`, line 14).
- [ ] `npm test` passes.
- [ ] `npx tsc -b` passes.
- [ ] `npm run lint` passes.
- [ ] The symbol shows in Design mode and the mesh shows in View mode, after a service worker clear.
