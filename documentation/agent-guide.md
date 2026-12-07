# Agent guide: Simple Floorplan

Start here. This file tells you what the app is, where each part lives, and which rules apply.

Read the code after this file. The code is the source of truth.

All paths are relative to the repo root. Every path in this file exists at commit `1a6920f`.

To add a 3D furniture model, read `documentation/how-to-add-models.md`.

## 1. What the app is

Simple Floorplan is a browser app. It draws the floorplan of a real apartment.

You measure a room with a tape measure. You draw the plan at true size. You add furniture. You look at the result in 3D. Then you export it or you sync it to the cloud.

One app. One project file. No CAD vocabulary.

Facts:

- The app is a PWA. It works offline.
- One project is one `ProjectDoc` with `schemaVersion: 3`.
- All units are centimetres (cm) and degrees. The x axis points right. The y axis points down.
- The browser saves projects in IndexedDB. Cloud sync is optional.
- The cloud is a Cloudflare Worker with D1 (documents) and R2 (images).
- There are three modes: Plan (key `1`), Design (key `2`), View (key `3`).
- A phone gets a read-only viewer. See section 6.5.
- Scripts and agents drive the same documents: in the page (`window.sfp`), over HTTP, or with the CLI.

### 1.1 Product principles

These rules come from the product intent. Keep them when you change the app.

1. **The drawing is the subject.** The chrome is thin and quiet. Nothing glows.
2. **Concrete, not paper white.** Surfaces are cool and matte. Paper appears only where the drawing is.
3. **No decoration.** No corner radius, no shadow, no gradient chrome. Structure comes from rules and weight.
4. **One accent, small.** The vermilion accent marks an action. It never covers more than 5% of a screen.
5. **Mechanical motion.** Motion is fast, linear and reversible. Nothing floats.
6. **Centimetres as measured.** A number enters the app as the user measured it. A number is always visible.
7. **No step is lost.** A closed browser and a lost network must not lose an edit. Undo has 100 steps.
8. **No hover-only action.** Every action has a click or a key. A phone has no hover.
9. **3D explains the plan.** The 3D view is not a render engine. It does not sell the apartment.
10. **No account for local use.** A user can draw and save with no network and no login.
11. **Light mode only.** The theme is locked to light. Do not add a `dark:` variant. See section 8.

Two facts that agents often get wrong:

- A phone is read-only. A user cannot correct a measurement on a phone. Only a screen of 768 px or wider can edit. The reason is in `src/shell/useDesktop.ts`.
- The document is `ProjectDoc`, not `PlanDoc`. There is no `pins` field.

## 2. Technologies and versions

Versions come from `package.json` at commit `1a6920f`.

| Area | Package | Version | Note |
|---|---|---|---|
| Frontend | `react`, `react-dom` | ^19.3.1 | Function components and hooks only |
| Build | `vite` | ^8.3.6 | `vite.config.ts` |
| Build | `@vitejs/plugin-react` | ^6.1.2 | |
| Language | `typescript` | ~7.0.2 | Project references, `tsc -b` |
| CSS | `tailwindcss`, `@tailwindcss/vite` | ^4.3.5 | v4, tokens in `src/index.css` |
| Icons | `lucide-react` | ^1.77.0 | |
| Fonts | `@fontsource-variable/archivo` | ^5.3.0 | UI text |
| Fonts | `@fontsource/ibm-plex-mono` | ^5.3.0 | Figures and units |
| 3D | `three` | `0.187.0` | Exact pin, not a range |
| 3D types | `@types/three` | `0.187.0` | |
| State | `zustand` | ^5.1.0 | `useDoc`, `useUi`, small stores |
| History | `zundo` | ^2.3.0 | Undo and redo of the document |
| Validation | `zod` | ^4.6.7 | `src/model/schema.ts` |
| Geometry | `polygon-clipping` | ^0.15.7 | Cutout and merge of rooms |
| PDF | `pdfjs-dist` | ^6.5.438 | Reference image import, lazy loaded |
| PWA | `vite-plugin-pwa` | ^2.0.0 | `registerType: 'autoUpdate'` |
| Storage (local) | IndexedDB | Browser API | `src/sync/idb.ts`, localStorage fallback |
| Storage (cloud) | Cloudflare D1 + R2 | `wrangler.toml` | D1 `DB`, R2 `IMAGES` |
| Backend | Cloudflare Worker | `main = "functions/worker.ts"` | `compatibility_date = "2025-06-01"` |
| Tests | `vitest` | ^4.1.12 | `npm test` = `vitest run` |
| Lint | `oxlint` | ^1.90.0 | Config in `.oxlintrc.json` |
| Runtime | Node | 22 | `.node-version` |

There is no DOM test library. There is no jsdom and no happy-dom in `package.json`. A component test renders with `renderToStaticMarkup` from `react-dom/server`. See section 9.1.

## 3. Commands

### 3.1 Every npm script

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server. `/api` is proxied to `http://localhost:8788`. |
| `npm run build` | Runs `tsc -b`, then `vite build` into `dist/`. |
| `npm run lint` | Runs `oxlint`. |
| `npm run preview` | Serves the built `dist/` with `vite preview`. It has no API. |
| `npm test` | Runs `vitest run`. All tests, one pass, then exit. |
| `npm run dev:api` | Runs `npm run build`, then `npx wrangler dev --port 8788`. This serves the Worker and `dist/`. |
| `npm run db:migrate:local` | `npx wrangler d1 migrations apply simple-floorplan --local` |
| `npm run db:migrate:remote` | `npx wrangler d1 migrations apply simple-floorplan --remote` |
| `npm run deploy` | Runs `npm run build`, then `npx wrangler deploy`. |
| `npm run smoke` | Runs `node scripts/smoke.mjs` against a running API. |
| `npm run sfp` | Runs `node cli/sfp.mjs`. See section 4.7. |

### 3.2 Type check

Run this command:

```bash
npx tsc -b
```

Do not use `tsc --noEmit -p .`. The root `tsconfig.json` has `"files": []` and only project references. That command checks no source file.

`npx tsc -b` builds three projects:

| Project | Includes |
|---|---|
| `tsconfig.app.json` | `src` |
| `tsconfig.node.json` | `vite.config.ts` |
| `tsconfig.worker.json` | `functions/worker.ts`, `functions/mcp.ts`, `src/core`, `src/model`, `src/features/export/artboardSvg.ts` |

`tsconfig.worker.json` excludes `**/*.test.ts`. A type error inside a test file does not fail `tsc -b`. The test run is the check for test files.

### 3.3 Tests and lint

```bash
npm test
npx vitest run src/features/rooms/ops.test.ts
npm run lint
```

### 3.4 Run the app locally

You need two terminals for the full app.

```bash
npm install
npm run dev        # terminal 1: the UI on the Vite port
npm run dev:api    # terminal 2: the Worker on port 8788
```

`npm run dev` alone is enough for the UI and for local storage. Cloud sync and `/api` need `npm run dev:api`.

`npm run dev:api` runs a full build first. It fails if `tsc -b` fails or if `vite build` fails.

### 3.5 D1 migrations

The migration files are `migrations/0001_projects.sql` and `migrations/0002_version_and_tokens.sql`.

1. Run `npm run db:migrate:local` to apply them to the local D1.
2. Run `npm run db:migrate:remote` to apply them to the live D1.

Run the remote migration before you push code that needs the new schema. A new column or table is missing until the migration runs.

### 3.6 Deploy: read this before you push

**A push to `main` deploys the live site.** The repository is connected to the Cloudflare Worker, so a push to `main` builds and publishes production.

Rules:

- Do not push to `main` to test your work. Test locally.
- Ask the user before any push.
- If a change needs a new D1 column or table, run `npm run db:migrate:remote` first.
- The manual path is `npm run deploy`. It does the same build and upload by hand.

### 3.7 API smoke test

```bash
BASE_URL=http://localhost:8788 SFP_TOKEN=... node scripts/smoke.mjs
```

The smoke test walks the REST API. It needs a running Worker. It sends `Authorization: Bearer` for a `sfp_` token and `x-api-token` for any other secret.

## 4. Architecture

### 4.1 Folder map

| Path | Role |
|---|---|
| `src/main.tsx` | React entry. Mounts `<App />`. |
| `src/App.tsx` | Desktop shell: top bar, mode control, left panel, canvas, Inspect panel, shortcuts handler. |
| `src/model/` | The document: types, Zod schema, store with undo, geometry, defaults. |
| `src/core/` | Pure command and query layer for agents and the API. No React, no store. |
| `src/canvas/` | SVG viewport with pan and zoom, canvas keyboard, tool hint. |
| `src/shell/` | App shell: UI store, theme, shortcuts, panel primitives, URL parameters, phone shell. |
| `src/features/` | One folder per feature: artboards, background, export, furniture, openings, rooms, selection, style, tape, toast, view3d. |
| `src/sync/` | IndexedDB, JSON file, cloud client, cloud autosave, v1 conversion, cloud menu. |
| `src/agent/` | `window.sfp` bridge and the WebMCP tool set. |
| `functions/` | Cloudflare Worker: REST API (`worker.ts`) and MCP endpoint (`mcp.ts`). |
| `cli/` | Zero-dependency Node CLI for the REST API (`sfp.mjs`). |
| `migrations/` | D1 SQL migrations. |
| `scripts/` | Smoke test, icon generator, one-off v1 converter. |
| `public/` | Icons, PWA assets, `llms.txt` for agents. |

### 4.2 Data flow

The document flows in one direction. The UI never writes a second copy of the state.

```
src/model/types.ts + src/model/schema.ts     the document contract (Zod is the gate)
        |
        v
src/model/store.ts  useDoc                  the open ProjectDoc + zundo history
        |
        +--> src/features/**/*.tsx            reads the doc, writes with useDoc.update()
        |        |
        |        v
        |    src/canvas/Viewport.tsx          SVG in world cm, 2D layers
        |    src/features/view3d/View3D.tsx   Three.js scene built from the doc
        |
        +--> src/sync/idb.ts                  local autosave (debounced)
        +--> src/sync/cloudAutosave.ts        optional cloud upload and poll
        +--> src/agent/bridge.ts              window.sfp: applyCommand() then one update
                 |
                 v
             src/core/commands.ts             pure: doc in, new doc out, never mutates
```

Read these three rules before you edit anything:

1. A UI edit calls `useDoc.getState().update(fn)`. `fn` changes a draft copy. One `update` is one undo step.
2. `src/core/commands.ts` is the agent and API path. It takes a doc and returns a new doc. It never imports React, Zustand or the DOM.
3. Both paths must produce the same document. If you change a rule in `src/features/rooms/ops.ts`, check `src/core/commands.ts` too. The Worker in `functions/worker.ts` imports `src/core` directly.

The feature UI does not call `src/core`. Only `src/agent/bridge.ts`, `functions/worker.ts` and `functions/mcp.ts` use it.

### 4.3 Stores

| Store | File | Content | Saved | In undo |
|---|---|---|---|---|
| `useDoc` | `src/model/store.ts` | `doc: ProjectDoc` | Yes | Yes, limit 100 |
| `useUi` | `src/shell/uiStore.ts` | mode, tool, selection, view, viewer flags | No | No |
| `useMarquee` | `src/features/rooms/marqueeStore.ts` | live marquee box | No | No |
| `useCloudAutosave` | `src/sync/cloudAutosave.ts` | sync status | Partly, in localStorage | No |

`useUi` holds `viewerMode`. It is true while the phone read-only query matches. The canvas layers and the shortcuts handler read it and ignore edit input.

### 4.4 Undo and history

- `zundo` wraps `useDoc` in `src/model/store.ts`. The history holds only `doc`.
- One `update()` call is one undo step. The cap is `limit: 100` past states.
- `updateSilent()` changes the doc without a step. Use it inside a drag.
- `beginDrag()` and `endDrag()` make one drag one undo step. `endDrag` pushes the pre-drag document.
- `hydrate(doc)` replaces the document and clears the history. Load and import use it. The v1 conversion also lands here.
- A pinned Tape measurement lives in `useUi`, not in the document. It is never saved and never undone.
- The style clipboard lives in a module variable in `src/features/style/styleClipboard.ts`. It is not saved and not undone.

### 4.5 Rendering

- `src/canvas/Viewport.tsx` owns pan and zoom. World units are cm. It gives `useViewport()` with `zoom`, `toWorld()` and `px()`.
- Layers draw inside the world group: `src/features/background/RefImagesLayer.tsx`, `src/features/artboards/ArtboardsLayer.tsx`, `src/features/rooms/RoomsLayer.tsx`, `src/features/openings/OpeningsLayer.tsx`, `src/features/furniture/FurnitureLayer.tsx`.
- `src/features/artboards/index.ts` exports `ArtboardContent`. It wraps the room, opening and furniture layers of one artboard.
- Tool overlays draw in the viewport overlay slot: `src/features/rooms/RoomToolsOverlay.tsx`, `src/features/openings/PlaceOpeningOverlay.tsx`, `src/features/background/CalibrateOverlay.tsx`, `src/features/tape/TapeOverlay.tsx`, `src/features/artboards/ArtboardToolOverlay.tsx`.
- `src/features/view3d/View3D.tsx` is lazy loaded. `three` loads only when View mode opens. Keep it that way.
- `src/App.tsx` renders the desktop shell. `src/shell/mobile/MobileApp.tsx` renders the phone shell. The `viewerMode` read at the end of `src/App.tsx` selects one.

### 4.6 Sync

Local:

- `src/sync/idb.ts` saves one record per project id in the IndexedDB database `simple-floorplan2-docs`, store `docs`. `scheduleSave()` debounces. `loadInitialDoc()` restores the last project on start.
- If IndexedDB fails, the document goes to `localStorage` under `simple-floorplan2:doc`.

Cloud:

- `src/sync/cloud.ts` is the browser client for `/api/projects` and `/api/images`. `saveProjectToCloud()` sends `baseVersion`. A 409 becomes `CloudConflictError`.
- `src/sync/cloudAutosave.ts` uploads 3000 ms after the last change (`CLOUD_AUTOSAVE_DELAY_MS`). It polls every 5000 ms (`CLOUD_POLL_INTERVAL_MS`) while the tab is visible. A dirty local document or a 409 sets the status to `conflict`.
- `src/sync/CloudMenu.tsx` is the top-bar popover: token, save, load, delete.
- Large reference images go to R2. The D1 row keeps a short `/api/images/...` URL.

### 4.7 Agent surfaces

There are four surfaces. All four reach the same document rules.

| Surface | File | How to use it |
|---|---|---|
| In-page bridge | `src/agent/bridge.ts` | `window.sfp.exec(...)`, `getDoc()`, `getUi()`, `summarize()`, `validate()`, `setMode()`, `setTool()`, `select()`, `fitView()`, `loadProject()`, `exportSvg()`, `undo()`, `redo()`, `subscribe()` |
| WebMCP | `src/agent/webmcp.ts` | Registers `sfp_get_project`, `sfp_get_doc`, `sfp_validate`, `sfp_exec`, `sfp_undo`, `sfp_redo`, `sfp_set_ui`, `sfp_load_project`, `sfp_export_svg` on `navigator.modelContext` |
| REST API | `functions/worker.ts` | `/api/projects`, `/api/projects/:id`, `/api/projects/:id/commands`, `/api/projects/:id/query`, `/api/projects/:id/render.svg`, `/api/images/...`, `/api/tokens`, `/api/mcp`, `/api/openapi.json`, `/api/schema/project.v3.json` |
| MCP | `functions/mcp.ts` | `POST /api/mcp` with tools `list_projects`, `get_project`, `create_project`, `query_project`, `run_commands`, `render_svg`, `delete_project` |

The CLI is a thin client over the REST API:

```bash
npm run sfp -- projects
npm run sfp -- pull <id> out.json
npm run sfp -- exec <id> '{"type":"add_room_rect","name":"Kitchen","xCm":0,"yCm":0,"widthCm":400,"heightCm":300}'
npm run sfp -- render <id> out.svg --artboard <artboardId>
```

Flags: `--url`, `--token`, `--base-version`, `--artboard`, `--dry-run`. Environment: `SFP_URL` (default `http://localhost:8788`), `SFP_TOKEN`.

Auth: send `Authorization: Bearer <token>` or `x-api-token: <secret>`. The master secret is the Worker secret `PASSCODE`, or `API_TOKEN` (`PASSCODE` is used first). Scopes are `read` < `edit` < `admin`. If no secret is set, the API is open and a caller is admin, unless the caller sent an explicit `Bearer` token that matches nothing.

Run commands with `dryRun: true` first. Then send the same body with `baseVersion`. A 409 `version_conflict` means: read the project again and retry.

## 5. Data model

The contract is `src/model/types.ts`. The gate is `src/model/schema.ts` (Zod 4). Read both before you add a field.

Zod strips unknown keys. A new field that is missing from `src/model/schema.ts` is lost on import, on load and on a cloud read.

### 5.1 Tree

```
ProjectDoc (schemaVersion 3)
├── id, title
├── customColors?: string[]              # up to 24, '#rrggbb', lower case
├── refImages: RefImage[]                # project wide, drawn in Plan mode
└── artboards: Artboard[]                # at least 1
    ├── id, name, xCm, yCm
    ├── ceilingHeightCm, precisionCm, wallThicknessCm
    ├── widthCm?, heightCm?              # manual frame, minimum size
    ├── rooms: Room[]
    │   └── vertices, fill, floorPattern, floorPatternAngleDeg, wallColors, wallKinds
    ├── openings: Opening[]              # doors, windows, openings on a wall
    ├── furniture: FurnitureItem[]       # rect or circle items
    └── views?: SavedView[]              # saved 3D cameras
```

### 5.2 Units

| Quantity | Unit | Note |
|---|---|---|
| Coordinates, lengths, widths, heights | cm | Artboard-local for rooms, openings, furniture |
| Rotation, angles, `angleDeg` | degrees | |
| `floorPatternAngleDeg` | degrees | Omitted when 0 |
| `cmPerPx` | cm per image pixel | Reference image scale |
| Areas in the UI and in queries | m² | Computed, never stored |
| Artboard `xCm`, `yCm` | cm | World offset of the frame |
| 3D `position`, `target` | cm | X right, Y up, Z = plan y |

### 5.3 `ProjectDoc`

| Field | Type | Rule in Zod |
|---|---|---|
| `schemaVersion` | `3` | Literal 3 |
| `id` | string | Not empty |
| `title` | string | |
| `refImages` | `RefImage[]` | |
| `artboards` | `Artboard[]` | `.min(1)` |
| `customColors` | `string[]` | `/^#[0-9a-f]{6}$/i`, `.max(24)` |
| `northDeg` | number | 0 to < 360, optional. North for every plan, degrees clockwise from the top of the plan. Omitted = 0. Command `set_north` |

### 5.4 `Artboard`

| Field | Type | Rule |
|---|---|---|
| `id` | string | Not empty |
| `name` | string | |
| `xCm`, `yCm` | number | Frame origin in world cm |
| `ceilingHeightCm` | number | Positive, default 250 |
| `precisionCm` | `0.1 \| 0.5 \| 1` | Default 1. Snap and rounding step |
| `wallThicknessCm` | number | 0 to 50, optional. Default `DEFAULT_WALL_THICKNESS_CM` = 10. `0` = thin walls |
| `widthCm`, `heightCm` | number | Optional manual frame size, acts as a minimum |
| `floor` | integer | -10 to 200, optional. 0 = ground floor, negative = basement. Omitted = not set |
| `rooms`, `openings`, `furniture` | arrays | |
| `views` | `SavedView[]` | Optional |

The artboard frame is not stored. `src/features/artboards/frame.ts` computes it from the content plus a pad.

### 5.5 `Room` (type alias `RoomShape`)

| Field | Type | Note |
|---|---|---|
| `id` | string | Not empty |
| `name` | string | |
| `vertices` | `{x, y}[]` | Interior polygon, cm. Walls grow outward from each edge |
| `kind` | `'room' \| 'solid'` | Optional. Omitted means `'room'`. A `'solid'` is a filled space, not a room (see 5.5.1) |
| `fill` | string | Optional room colour |
| `floorPattern` | `'solid' \| 'wood' \| 'parquet' \| 'tile' \| 'stone' \| 'carpet' \| 'grass'` | Optional |
| `floorPatternAngleDeg` | number | Optional, degrees |
| `wallColors` | `Record<string, string>` | Per-edge accent paint. Keys are edge indices as strings: `"0"`, `"1"`, ... |
| `wallKinds` | `Record<string, 'wall' \| 'fence'>` | Per-edge kind. A missing key means `'wall'` |

A wall is an edge of a room. It has no id of its own. A wall is identified by `roomId` + `edgeIndex`.

A `fence` is a low railing, for example a balcony parapet. `src/model/defaults.ts` holds its height and thickness.

#### 5.5.1 Solids (columns and filled spaces)

A **solid** is a `Room` whose `kind` is `'solid'`: a column, a duct, a shaft, a boxed-in pipe, or any
other filled space that is not a room. There is no separate entity: helpers are in
`src/model/solids.ts` (`isSolid`, `realRooms`, `solidsOf`). A solid has the same rectangle or polygon
shapes as a room, and the same id, name and `vertices`.

| Aspect | Behaviour of a solid |
|---|---|
| 2D | the wall body fill (`WALL_COLOR`) with the wall outline stroke, drawn above the room floors and above the walls, so a column on a wall face stays visible. No name, no area, no floor pattern, no thick wall, no fence railing |
| Selection | same as a room: click, hover, move, resize and vertex handles work |
| Openings | hosts none: `hostWallIn`, `syncOpeningsForRoomChange`, `snapToWall`, the wall masks and `snapToWall` use `realRooms` only |
| Walls | `wallMaskModel`, `wallStrokeMaskModel`, `effectiveWallThickness`, `roomDoorThresholds` and `openingWall` ignore solids |
| Area | a room loses the part of the solids that overlap it: `roomNetAreaM2(room, rooms)` in `src/features/artboards/frame.ts` unites the solids with `polygon-clipping` and subtracts the intersection. `artboardAreaM2` sums the net area of the real rooms. A solid has no area in the UI |
| 3D | a prism from the floor to the ceiling, in the wall material (see `src/features/view3d/**`) |
| Snapping | solid edges and vertices snap like room edges and vertices |
| Style | a floor style is never pasted onto a solid (`src/features/style/styleClipboard.ts`) |

The tool is **Solid** (`K`) in Plan mode (`src/features/rooms/PlanToolbar.tsx`): it draws a rectangle
like the Room tool and names the new polygon `Solid 1`, `Solid 2`, ... (`nextSolidName` in
`src/features/rooms/ops.ts`). The Inspect card has a **Type** row (`Room` / `Solid`) that calls
`setRoomKind` in `src/features/rooms/actions.ts`: one undo step, and the openings on the walls of the
room are removed (with a toast) when it becomes a solid. Merge is disabled when the selection mixes
solids and rooms. In the API, `add_room_rect` and `add_room_polygon` take `kind`, `set_room_kind`
changes an existing polygon, and the room query returns `kind` and the net `areaM2`.

### 5.6 `Opening`

| Field | Type | Note |
|---|---|---|
| `id` | string | Not empty |
| `kind` | `'door' \| 'window' \| 'opening'` | |
| `roomId` | string | Optional. The host room. Without it the nearest wall hosts the opening |
| `xCm`, `yCm` | number | Centre of the opening, artboard-local |
| `angleDeg` | number | Direction of the wall |
| `widthCm` | number | Positive |
| `hinge` | `'left' \| 'right'` | Optional |
| `swing` | `'in' \| 'out'` | Optional |
| `heightCm` | number | Positive, optional. Used by the 3D view |
| `sillCm` | number | 0 or more, optional |
| `variant` | `OpeningVariant` | Optional. Missing means `'standard'` |
| `color` | string | Optional |

Variants:

- Doors: `standard`, `pocket`, `bypass`, `bypass-glass`, `french`, `french-glass`.
- Windows: `standard`, `sliding`, `casement`, `double-casement`.
- Passages (`kind` `'opening'`): `standard` (square, a plain gap), `arch` (the same gap with a curved head).

The UI calls `kind` `'opening'` a **Passage**, so the word does not clash with the "Openings" section that holds doors, windows and passages.

### 5.7 `FurnitureItem`

| Field | Type | Note |
|---|---|---|
| `id`, `name` | string | Id not empty |
| `shape` | `'rect' \| 'circle'` | |
| `xCm`, `yCm` | number | Centre, artboard-local |
| `widthCm`, `depthCm` | number | Positive |
| `rotationDeg` | number | Degrees |
| `color` | string | Hex |
| `heightCm` | number | Positive, optional. 3D height |
| `elevationCm` | number | 0 to 1000, optional. Height of the bottom above the floor |
| `showDirection` | boolean | Optional. Front arrow near local -Y |
| `cornerRadiusCm` | number | 0 or more, optional. Rect only |
| `cornerRadiiCm` | `[number, number, number, number]` | Optional. Wins over `cornerRadiusCm`. Four equal values are stored back as `cornerRadiusCm` |
| `groupId` | string | Optional. Flat groups, no nesting |
| `flipX`, `flipY` | boolean | Optional mirrors |
| `presetId` | string | Optional. The built-in preset it came from |
| `model` | `FurnitureModel` | Optional. One of `FURNITURE_MODELS` in `src/model/types.ts`. Missing means automatic |

### 5.8 `SavedView` and `RefImage`

`SavedView`: `id`, `name`, `position: [x, y, z]`, `target: [x, y, z]`, `fov?` (degrees, perspective only), `projection?` (`'perspective' \| 'ortho'`), `wallMode` (`'off' \| 'cutaway' \| 'on'`). Space is artboard-local cm, Y up.

`RefImage`: `id`, `name`, `src` (data URL or object URL), `naturalWidth`, `naturalHeight`, `xCm`, `yCm`, `cmPerPx`, `rotationDeg`, `opacity` (0 to 1), `visible`, `locked`.

### 5.9 `Selection` and `MultiTarget`

`Selection` is a tagged union in `src/model/types.ts`: `none`, `artboard`, `room` (with `roomIds`), `wall` (with `roomId` and `edgeIndex`), `vertex`, `opening`, `furniture`, `furnitureMulti`, `multi` (with `items: MultiTarget[]`), `refImage`.

`MultiTarget` is the address of one object: `{kind: 'room', roomId}`, `{kind: 'wall', roomId, edgeIndex}`, `{kind: 'opening', openingId}`, `{kind: 'furniture', furnitureId}`.

Use `normalizeSelection()` in `src/features/selection/multiSelect.ts` to pick the narrowest kind. A single item is never `multi`.

### 5.10 Import of a v1 file

1. `parseProjectJson()` in `src/sync/jsonFile.ts` parses the text and calls `parseProjectDoc()`.
2. If Zod fails and `isV1Export()` is true, the text goes to `convertV1ToV2()` in `src/sync/convertV1.ts`.
3. `isV1Export()` accepts a single v1 document (`schemaVersion` 1 or 2 with a `rooms` array) or a v1 bundle (`{snapshots: [{version, data}]}`).
4. For a bundle, `convertV1ToV2()` takes the snapshot with the highest `version`.
5. The result is checked with `parseProjectDoc()` again before it reaches the store.
6. `src/agent/bridge.ts` `loadProject()` uses the same path. A v1 export is accepted there too.

The app never writes a v1 file. v1 is import only.

## 6. Features by mode

### 6.1 Plan mode

- **Tools.** `src/features/rooms/PlanToolbar.tsx` holds Select (V), Rectangle (R), Solid (K), Pen (P), Cutout (X), Artboard (A) and Tape (M). The `Tool` type in `src/shell/uiStore.ts` also has `place-opening` and `calibrate-image`. Those two come from panels, not from the toolbar.
- **Rooms.** Draw with Rectangle (`src/features/rooms/RoomToolsOverlay.tsx`) or Pen. Rooms are interior polygons. All edit maths is in `src/features/rooms/ops.ts`: `createRectRoom`, `insertVertexOnEdge`, `deleteVertex`, `moveVertex`, `moveRoom`, `setWallLength`, `cutoutRoom`, `mergeRooms`. Minimum side is `MIN_ROOM_SIDE_CM` = 10 cm.
- **Walls.** `src/features/rooms/walls.ts` builds the thick wall outward from each room edge. Default thickness 10 cm, range 0 to 50, `0` gives 1 px walls. Two rooms that touch share one unified wall. A `fence` edge is a low railing.
- **Wall length.** Click a wall to select it. `src/features/rooms/WallInspect.tsx` shows the exact length and the openings on the wall. Double-click a wall to type a new length in `src/features/rooms/WallLengthEditor.tsx`. `src/features/rooms/RoomInspect.tsx` has one length field per wall.
- **Openings.** Pick Door, Window or Passage in `src/features/openings/ObjectsPanel.tsx`. The place-opening tool then arms. A door needs two clicks: one for the wall position, one for the hinge and swing. A window or a passage needs one click. Style variants and the hinge and swing flips are in `src/features/openings/OpeningInspect.tsx`. A passage is `kind` `'opening'`: style Square (a plain gap) or Arch. An arch passage keeps a rectangular cut in 3D and fills its two upper corners with spandrel slices (`openingModelKind` returns `'arch'` in `src/features/view3d/buildScene.ts`); in plan it draws the gap plus a dashed line across it, on the wall centre line.
- **Openings follow the room.** `src/features/openings/sync.ts` keeps `Opening.roomId` and the opening position correct after a room edit. Call `syncOpeningsForRoomChange()` and `syncOpeningsForMerge()` when you change a room.
- **Compass and floor.** Each frame shows a compass in its top-right corner (`ArtboardCompass` in `src/features/artboards/ArtboardsLayer.tsx`, maths in `src/features/artboards/compass.ts`). North is one value for the whole project (`ProjectDoc.northDeg`); the floor is per artboard (`Artboard.floor`). In Plan mode, drag a compass to set north (5 degree steps, `Mod` = free). The Artboard Inspect card has the North and Floor fields. The SVG export draws the compass when `northDeg` is set (pass it in `ExportOptions`), and the floor in the header when `floor` is set. `liftArtboardNorth` in `src/model/schema.ts` moves an older per-artboard north to the project on load. In the 3D view (`src/features/view3d/site.ts`), north and the Sun time slider (`useUi.viewSunHour`, 6:00 to 20:00, a simple summer-day model) place the sun; a low sun is weaker and warmer; no north = north up. The ceiling, the walls and the corner posts cast a full-height shadow in every mode through shadow-only copies (so a cutaway wall does not let the sun in) (Scene switch "Ceiling shadow", `useUi.viewCeilingShadow`, on by default), so the sun reaches the rooms only through the windows. The floor (3 m per floor) drops the painted Daylight and City landscape under the horizon, near layers more than far ones. Both update live through `setSite`, with no renderer rebuild.
- **Artboards.** `src/features/artboards/ArtboardsLayer.tsx` draws the frames. Rename by double-click, duplicate from the header, resize from the frame edges. `src/features/artboards/ArtboardInspect.tsx` edits the name, the ceiling height, the wall thickness and the precision, and holds the Duplicate / Add / Delete actions.
- **Reference images.** `src/features/background/upload.ts` accepts PNG, JPG, WebP, SVG and PDF. A PDF goes through `src/features/background/pdf.ts` (page 1, lazy loaded). `src/features/background/calibrate.ts` and `CalibrateOverlay.tsx` set `cmPerPx` from a known distance. `src/features/background/RefImagesLayer.tsx` moves and resizes the image.
- **Solids.** A column or any filled space is a room with `kind: 'solid'` (see 5.5.1). The Solid tool (K) draws one, the Type row of the Inspect card changes the kind of a polygon.
- **Cutout and merge.** Cutout cuts one polygon out of the selected rooms. Merge joins two or more rooms into the first one. UI: `src/features/rooms/RoomToolsOverlay.tsx` and `src/features/rooms/RoomInspect.tsx`. Maths: `cutoutRoom` and `mergeRooms` in `src/features/rooms/ops.ts`, with `polygon-clipping`.
- **Snapping.** `src/features/rooms/snap.ts` snaps to walls, vertices and the precision step. Hold the no-snap key (`Mod`) to turn snapping off. The 90 degree lock is the `ortho` flag in `useUi`, key O.
- **Dimensions.** Wall lengths are drawn as labels on each wall (`src/features/rooms/RoomsLayer.tsx`), with zoom level of detail in `src/features/rooms/textLod.ts`. Room labels show the name and the area. The Tape tool measures any distance. The Measurement cheatsheet in Design mode shows reference sizes.

### 6.2 Design mode

- **Furniture.** Rectangles and circles. `src/features/furniture/FurniturePanel.tsx` adds a custom shape or a preset. `src/features/furniture/presets.ts` holds the starter presets, the floor swatches and the furniture colours. Custom presets are saved in localStorage (`src/features/furniture/customPresets.ts`).
- **Gestures.** `src/features/furniture/FurnitureLayer.tsx` moves, resizes from four corners and four edges, rotates (15 degrees, Shift 45, Alt 1) and drags the corner radii. Alt duplicates while dragging. Shift drags on one axis. No-snap is the `Mod` key.
- **Selection.** Click, Shift-click, box select, Tab through items. `src/features/furniture/selectionActions.ts`, `src/features/furniture/tabOrder.ts`, `src/features/rooms/marqueeSelect.ts`.
- **Groups.** `src/features/furniture/groups.ts` is the flat group logic: expand, enter a group, exit a group, cleanup of 1-member groups. Keys: Cmd/Ctrl+G, Cmd/Ctrl+Shift+G, Enter, Shift+Enter.
- **Multi-select.** `src/features/selection/multiSelect.ts` holds the rules. `src/features/furniture/FurnitureMultiInspect.tsx` edits several furniture items at once. `src/features/selection/MultiInspect.tsx` edits a mixed selection (walls, rooms, openings, furniture) with visual fields only.
- **Style copy and paste.** `src/features/style/styleClipboard.ts`. Keys: Cmd/Ctrl+Alt+C and Cmd/Ctrl+Alt+V. Only visual fields travel: furniture colour, opening colour, wall colour, room floor. No geometry.
- **Floor patterns.** `src/features/rooms/floorPatterns.ts` defines one tile per pattern, in cm, shared by the canvas and the SVG export. `src/features/furniture/DesignRoomInspect.tsx` sets `fill`, `floorPattern` and `floorPatternAngleDeg`.
- **Wall colours.** `Room.wallColors` — one colour per edge. Set them in `src/features/rooms/WallInspect.tsx`, in `MultiInspect.tsx`, or with a paste of a copied wall style.
- **Custom colours.** `src/shell/panel/ColorRow.tsx` shows the presets, then `doc.customColors`, then a `+` swatch. `addCustomColor()` and `removeCustomColor()` in `src/model/store.ts` keep at most 24 colours.
- **Align and distribute.** `src/features/furniture/alignSelection.ts`. Keys: Alt+A, Alt+D, Alt+W, Alt+S, Alt+H, Alt+V, Shift+Alt+H, Shift+Alt+V. A group moves as one block.
- **Other edits.** Flip (`src/features/furniture/flip.ts`), nudge by 1 cm or 10 cm (`src/features/furniture/nudge.ts`), layer order (`src/features/furniture/layerOrder.ts`), duplicate, clipboard (`src/features/furniture/clipboard.ts`).

### 6.3 View mode (3D)

- **Renderer.** `src/features/view3d/View3D.tsx` draws with Three.js. It is lazy loaded from `src/App.tsx` and from `src/shell/mobile/MobileApp.tsx`.
- **Scene data.** `src/features/view3d/buildScene.ts` is pure. It turns one artboard into plain data: floors, walls outward, unified shared walls, openings, furniture solids. No React and no Three.js.
- **Furniture models.** `src/features/view3d/furnitureSolids.ts` picks the model. The models are in `src/features/view3d/solids/living.ts`, `rooms.ts`, `kitchenLights.ts` and `outdoor.ts`. To add a model, read `documentation/how-to-add-models.md`.
- **Floors.** `src/features/view3d/floorTextures.ts` builds one canvas texture per pattern and fill, with tile sizes from `src/features/rooms/floorPatterns.ts`.
- **Walls.** `wallViewMode` in `useUi` is `'off'`, `'cutaway'` (default) or `'on'`. Key W cycles the three. Cutaway removes the wall parts above the camera so you can look inside.
- **Backdrops.** `src/features/view3d/backdrops.ts` and `backdropStudio.ts`. `'light'` is the Béton & Verre concrete studio. `'dark'` is kept for old saves. `'daylight'` and `'city'` are procedural panoramas, also used as image-based lighting.
- **Saved views.** `SavedView[]` on the artboard. `src/features/view3d/ViewsPanel.tsx` adds, renames and deletes them, and exports a PNG. `src/features/view3d/cameraPresets.ts` holds the default cameras and the `View3DHandle`.
- **Settings panel.** `src/features/view3d/SceneSettingsInspect.tsx`: walls, projection (perspective or ortho), backdrop, shadows, walk eye height, walk field of view.
- **Shadows.** `viewShadows` in `useUi`, default true.
- **Walk mode.** `walkMode: true` switches to first person. `src/features/view3d/walkMode.ts` is the pure maths. `src/features/view3d/WalkHud.tsx` is the HUD. Keys: WASD or arrows to move, Shift to run, Esc to exit. `src/features/view3d/TouchStick.tsx` and `touchJoystick.ts` give a phone joystick.
- **PNG.** `src/features/view3d/exportPng.ts` copies the 3D view as a PNG.

### 6.4 Export

- `src/features/export/artboardSvg.ts` is a pure SVG 1.1 renderer for one artboard. It produces the SVG file and the source of the PNG.
- `src/features/export/download.ts` downloads the SVG, and the PNG through a canvas. It also holds `copyArtboardPng()` and `isCopyPngShortcut()`, which copy a PNG to the clipboard. Key: Cmd/Ctrl+Shift+C. In 2D it copies the artboard. In View it copies the 3D view.
- `src/sync/jsonFile.ts` writes the project JSON and reads it back.
- The Artboard Inspect card also has Copy SVG. The top bar has Copy JSON and Paste JSON.

### 6.5 Phone read-only viewer

- The trigger is `MOBILE_VIEWER_QUERY` in `src/shell/useDesktop.ts`: `(max-width: 767px), (pointer: coarse) and (max-height: 500px)`.
- `useUi.viewerMode` mirrors the query. When it turns on, the store drops the tool, the selection, the placing opening, the calibration, the pinned tape, the drawer and the shortcuts sheet.
- `src/canvas/Viewport.tsx` takes every pointer event in the capture phase and drops the edit inputs. One finger pans, two fingers pan and pinch.
- The shell is `src/shell/mobile/MobileApp.tsx`: top bar (`MobileTopBar.tsx`), canvas or 3D, bottom tab bar (`MobileTabBar.tsx`, 56 px). `PlansSheet.tsx` and `PlansList.tsx` switch plans. `plans.ts` and `doubleTap.ts` are the pure helpers.
- `src/features/view3d/MobileViewsBar.tsx` and `MobileViewSettings.tsx` are the phone 3D controls. Every value is UI state. Nothing writes the document.
- There is no tool, no inspector and no library on a phone. Do not add an edit path there.

### 6.6 Keyboard shortcuts

The catalog is `src/shell/shortcuts.ts` (`SHORTCUT_GROUPS`). The sheet is `src/shell/ShortcutsModal.tsx`, opened with `?`. The handler is in `src/App.tsx`.

| Key | Action | Mode |
|---|---|---|
| `Cmd/Ctrl+Z` | Undo | All |
| `Ctrl+Y` or `Ctrl+Shift+Z` (`Cmd+Shift+Z` on Mac) | Redo | All |
| `1` `2` `3` | Plan, Design, View | All |
| `Cmd/Ctrl+\` | Hide or show all panels | All |
| `Esc` | Close, back out, clear selection | All |
| `?` | Shortcuts sheet | All |
| `V` | Select | Plan, Design |
| `R` `K` `P` `X` `A` | Rectangle, Solid, Pen, Cutout, Artboard | Plan |
| `M` | Tape (press again to leave) | Plan, Design |
| `O` | 90 degree angle lock | Plan |
| `Backspace`, `Enter` | Pen: undo last point, close polygon | Plan |
| `Cmd/Ctrl+'` | Grid | Plan, Design |
| `+` `-` `0` | Zoom in, zoom out, 100% | All |
| `F` or `Shift+1` | Fit all | All |
| `Shift+2` | Zoom to selection | All |
| `W` | Walls: off, back only, on | View |
| `R` | Fit the 3D camera | View |
| `Cmd/Ctrl+Shift+C` | Copy artboard PNG (2D) or 3D view PNG | Plan, Design, View |
| `W` `A` `S` `D` | Walk: move | View |
| `Delete` or `Backspace` | Delete the selection | Plan, Design |
| `Cmd/Ctrl+D` | Duplicate | Plan, Design |
| `Cmd/Ctrl+C` `X` `V` | Copy, cut, paste furniture | Design |
| `Cmd/Ctrl+Alt+C` `V` | Copy, paste properties | Plan, Design |
| `Cmd/Ctrl+R` | Rename the selected item | Design |
| `F2` | Rename the focused artboard | Plan, Design |
| `Cmd/Ctrl+G`, `Cmd/Ctrl+Shift+G` | Group, ungroup | Design |
| `[` `]`, `Cmd/Ctrl+[` `]` | Furniture stack order | Design |
| `Cmd/Ctrl+A` | Select all | Plan, Design |
| `Shift+click`, `Cmd/Ctrl+click` | Add to selection, select inside a group | Plan, Design |
| `Tab`, `Shift+Tab` | Next, previous item | Design |
| `Enter`, `Shift+Enter` | Enter group, exit group | Design |
| Arrows, `Shift+Arrows` | Move 1 cm, 10 cm | Design |
| `Alt+A` `D` `W` `S` `H` `V` | Align left, right, top, bottom, centres | Design |
| `Shift+Alt+H`, `Shift+Alt+V` | Distribute horizontally, vertically | Design |
| `Shift+H`, `Shift+V` | Flip horizontally, vertically | Design |
| `Space+drag` | Pan the canvas | Plan, Design |

On a canvas focus, `src/canvas/useCanvasKeyboard.ts` walks the selection with Tab and nudges with the arrows.

## 7. Where to find what

| I want to change | Look in |
|---|---|
| The document types (`ProjectDoc`, `Artboard`, `Room`, `Opening`, `FurnitureItem`, `SavedView`) | `src/model/types.ts` |
| A Zod rule, a default value, the empty project | `src/model/schema.ts` |
| The document store, undo, autosave hooks, custom colours | `src/model/store.ts` |
| 2D vector helpers, `area`, `pointInPolygon`, `fmtCm` | `src/model/geometry.ts` |
| Default ceiling, door, furniture and fence sizes | `src/model/defaults.ts` |
| An agent command or its validation | `src/core/commands.ts` |
| Agent summary queries, wall maths, opening placement maths | `src/core/query.ts` |
| Validation issues (zero wall, opening off a wall) | `src/core/validate.ts` |
| The barrel of the pure core | `src/core/index.ts` |
| The desktop shell, top bar, panels, key handler, import and export wiring | `src/App.tsx` |
| Pan, zoom, pinch, phone read-only lock | `src/canvas/Viewport.tsx` |
| Canvas Tab walk and arrow nudge | `src/canvas/useCanvasKeyboard.ts` |
| The on-canvas tool hint strip | `src/canvas/ToolHint.tsx` |
| Mode, tool, selection, view, 3D UI flags | `src/shell/uiStore.ts` |
| Canvas colours for the SVG layers and the export | `src/shell/canvasTokens.ts` |
| Design tokens, ink and slab surfaces, motion, focus ring | `src/index.css` |
| Panel class strings (`INPUT`, `BTN`, `LABEL`, `ROW`) | `src/shell/panel/styles.ts` |
| The design audit test that guards the panel classes | `src/shell/panel/panel-audit.test.tsx` |
| The shortcut catalog and its text helpers | `src/shell/shortcuts.ts` |
| The shortcuts sheet | `src/shell/ShortcutsModal.tsx` |
| Zoom buttons, fit, zoom to selection | `src/shell/ZoomControls.tsx`, `src/shell/zoom.ts`, `src/shell/viewMath.ts` |
| URL parameters | `src/shell/urlParams.ts` |
| The mode switch reset rules | `src/shell/modeUi.ts` |
| The phone shell | `src/shell/mobile/MobileApp.tsx` |
| The phone tab bar, plans list, plans sheet | `src/shell/mobile/MobileTabBar.tsx`, `PlansList.tsx`, `PlansSheet.tsx` |
| Room geometry ops: insert vertex, delete vertex, cutout, merge | `src/features/rooms/ops.ts` |
| Thick walls, shared walls, fences, wall length labels | `src/features/rooms/walls.ts` |
| The rooms canvas layer | `src/features/rooms/RoomsLayer.tsx` |
| Box and marquee selection rules | `src/features/rooms/boxSelect.ts`, `src/features/rooms/marqueeSelect.ts` |
| Snap to wall, vertex and precision | `src/features/rooms/snap.ts` |
| Room, wall and artboard Inspect cards | `src/features/rooms/RoomInspect.tsx`, `src/features/rooms/WallInspect.tsx`, `src/features/artboards/ArtboardInspect.tsx` |
| Door and window shapes and swing arcs | `src/features/openings/geometry.ts` |
| Opening placement gestures | `src/features/openings/PlaceOpeningOverlay.tsx` |
| Opening hit targets | `src/features/openings/hit.ts` |
| Opening and room sync after a room edit | `src/features/openings/sync.ts` |
| Furniture presets, floor swatches, furniture colours | `src/features/furniture/presets.ts` |
| Furniture move, resize, rotate, corner radii | `src/features/furniture/FurnitureLayer.tsx` |
| Furniture groups | `src/features/furniture/groups.ts` |
| Align and distribute | `src/features/furniture/alignSelection.ts` |
| Furniture clipboard and layer order | `src/features/furniture/clipboard.ts`, `src/features/furniture/layerOrder.ts` |
| Style copy and paste | `src/features/style/styleClipboard.ts` |
| Mixed selection rules and its Inspect card | `src/features/selection/multiSelect.ts`, `src/features/selection/MultiInspect.tsx` |
| Bulk delete of a mixed selection | `src/features/selection/deleteMulti.ts` |
| Reference image upload, PDF import, calibration | `src/features/background/upload.ts`, `pdf.ts`, `calibrate.ts` |
| Floor pattern tiles (2D) | `src/features/rooms/floorPatterns.ts` |
| SVG export of one artboard | `src/features/export/artboardSvg.ts` |
| SVG and PNG download, copy a PNG to the clipboard | `src/features/export/download.ts` |
| 3D scene data (pure) | `src/features/view3d/buildScene.ts` |
| The 3D renderer | `src/features/view3d/View3D.tsx` |
| 3D furniture models | `src/features/view3d/furnitureSolids.ts`, `src/features/view3d/solids/` |
| 3D backdrops and lighting | `src/features/view3d/backdrops.ts`, `src/features/view3d/backdropStudio.ts` |
| Saved views, camera presets, 3D PNG | `src/features/view3d/ViewsPanel.tsx`, `cameraPresets.ts`, `exportPng.ts` |
| Walk mode maths and HUD | `src/features/view3d/walkMode.ts`, `src/features/view3d/WalkHud.tsx` |
| Toasts | `src/features/toast/index.tsx`, `src/features/toast/ToastHost.tsx` |
| IndexedDB save and load | `src/sync/idb.ts` |
| Cloud API client and token | `src/sync/cloud.ts` |
| Cloud autosave, polling, conflict state | `src/sync/cloudAutosave.ts` |
| The cloud popover in the top bar | `src/sync/CloudMenu.tsx` |
| v1 to v3 import | `src/sync/convertV1.ts` |
| Project JSON file read and write | `src/sync/jsonFile.ts` |
| `window.sfp` | `src/agent/bridge.ts` |
| WebMCP tools | `src/agent/webmcp.ts` |
| REST routes, auth, OpenAPI, JSON Schema | `functions/worker.ts` |
| The MCP endpoint | `functions/mcp.ts` |
| The CLI | `cli/sfp.mjs` |
| D1 tables | `migrations/0001_projects.sql`, `migrations/0002_version_and_tokens.sql` |
| Worker name, bindings, static assets | `wrangler.toml` |
| PWA manifest and caching | `vite.config.ts` |
| API smoke test | `scripts/smoke.mjs` |
| Agent-readable API notes | `public/llms.txt` |

## 8. Design system rules

The system is "Beton Brut Zine": raw mineral concrete ground, an inverted black top bar, international orange for the active block, and solid opaque slabs with crisp ink borders. The app is light only.

Hard rules:

- **No dark mode.** Do not write a `dark:` class. `src/shell/theme.ts` sets `data-theme="light"` and `color-scheme: light`. The `dark` variant stays defined in `src/index.css` only so old classes compile.
- **Zero radius.** Use `rounded-none`. No other `rounded-*` class.
- **No shadow.** No `shadow-*` class and no drop shadow, anywhere.
- **No blur.** No `backdrop-blur` class and no `backdrop-filter`. `.glass-hud` and `.glass-overlay` are solid, opaque slabs.
- **No raw palette.** Do not use `slate`, `zinc`, `gray`, `stone`, `red`, `amber`, `white` or `black` utility classes. Use the ink, slab and rule tokens.
- **Tokens only.** Colours come from the `@theme` block of `src/index.css`. Do not write a hex value in a component. Canvas colours come from `src/shell/canvasTokens.ts`.
- **Touch targets.** 32 px on a fine pointer, 44 px on a coarse pointer. The class is `pointer-coarse:h-11`. A 44 px target is mandatory on a phone.
- **Motion.** Hover and focus 100 ms linear. Panel wipe and slide 140-180 ms with `--ease-mech` (`cubic-bezier(0.2, 0, 0, 1)`). Nothing longer than 180 ms for a state change. No bounce, no spring, no parallax, no entrance animation on load.
- **Reduced motion.** `src/index.css` removes movement animations only. Colour, opacity, border and shadow fades keep their duration.
- **Two slabs.** `.glass-hud` is paper with a 1 px ink border (toolbar, zoom strip, hints). `.glass-overlay` is slab with a 2 px ink border (menus, dialogs). Both are opaque.
- **Typing.** UI text uses Archivo. Every figure, dimension and unit uses IBM Plex Mono with `tabular-nums`.
- **Accent budget.** International orange (`--color-accent` `#FF3B00`) covers no more than 5% of a screen. Use ink weight or a rule for more emphasis. Orange text is unreadable on paper, so use `--color-accent-bright` `#B82B00` for a solved value.

Token names from the `@theme` block of `src/index.css`:

- Neutrals: `--color-ground` `#CFCFC8`, `--color-paper` `#F7F6F2`, `--color-slab` `#DFDFD8`, `--color-slab-inset` `#D3D3CB`, `--color-slab-hover` `#C8C8BF`, `--color-slab-press` `#BCBCB2`.
- Ink: `--color-ink` `#0D0D0D`, `--color-ink-2` `#2C2D2B`, `--color-ink-3` `#52534F`, `--color-ink-4` `#7A7B75`.
- Inverted top bar: `--color-ink-inv-hover` `#222320`, `--color-ink-inv-press` `#2E302C`, `--color-ink-inv-muted` `#A9A9A1`, `--color-rule-inv` `rgba(247, 246, 242, 0.24)`.
- Accent and state: `--color-accent` `#FF3B00`, `--color-accent-bright` `#B82B00`, `--color-accent-tint` `rgba(255, 59, 0, 0.12)`, `--color-danger` `#A31621`, `--color-success` `#186A40`, `--color-warning` `#8C5200`.
- Rules: `--color-rule-hair` `rgba(13, 13, 13, 0.14)`, `--color-rule` `rgba(13, 13, 13, 0.34)`, `--color-rule-ink` `#0D0D0D`.
- Fonts: `--font-sans`, `--font-mono`.
- `:root` values: `--radius: 0px`, `--scrim` `rgba(13, 13, 13, 0.38)`, `--focus-ring` `#0D0D0D`, `--ease-mech`, `--panel-w-left`, `--panel-w-right`, `--toolbar-clear`.

The top bar and the phone bars are inverted: `bg-ink` with `text-paper`, an orange top or bottom rule, and the `*-ink-inv-*` / `*-rule-inv` tokens for their text, hover and rules. The keyboard focus ring is orange inside `header[data-masthead="true"]`, because an ink ring vanishes on black. `Segmented` and `IconButton` take a `variant="masthead"` for that bar; `CloudMenu` takes `inverted`.

The utility names follow the tokens: `bg-paper`, `bg-slab`, `bg-slab-hover`, `bg-slab-press`, `text-ink`, `text-ink-2`, `text-ink-3`, `border-rule`, `border-rule-hair`, `border-danger`, `text-success`, `text-warning`, `text-accent`, `text-accent-bright`, `bg-accent-tint`, `bg-ink-inv-hover`, `text-ink-inv-muted`, `border-rule-inv`.

### 8.1 The test that enforces the rules

`src/shell/panel/panel-audit.test.tsx` reads the raw source of every non-test module in `src/shell/panel/` with `import.meta.glob`. It fails on:

- any `dark:` class,
- any `rounded-*` class except `rounded-none`,
- any `shadow` class,
- any raw palette class (`slate`, `zinc`, `gray`, `neutral`, `stone`, `red`, `orange`, `amber`, `emerald`, `violet`, `purple`, `white`, `black`),
- any `bg-white/50`-style alpha class,
- any `surface-0`, `surface-1`, `surface-2` class.

It also checks that `styles.ts` uses the light ink, slab and rule tokens, and that `ColorRow` and `NumberField` keep their 32 px and 44 px heights.

Run it alone:

```bash
npx vitest run src/shell/panel/panel-audit.test.tsx
```

The audit covers `src/shell/panel/` only. Apply the same rules by hand in `src/features/`.

## 9. Conventions and rules for agents

### 9.1 Tests

- A test file sits next to its source: `ops.ts` and `ops.test.ts` in one folder.
- The suffix is `.test.ts` for logic and `.test.tsx` for a component. 103 test files exist.
- There is no DOM library. A component test renders with `renderToStaticMarkup` from `react-dom/server` and reads the markup string. See `src/features/furniture/FurnitureLayer.test.tsx`.
- Add `// @vitest-environment node` at the top when a test must run without a DOM. See `src/shell/modifiers.test.ts`.
- Test pure code: geometry, snapping, selection, commands, the scene builder, the SVG renderer.
- Run one file while you work:

```bash
npx vitest run src/features/rooms/ops.test.ts
```

### 9.2 Pure modules

Keep the maths pure. A module with no React import, no Zustand import and no DOM access is easy to test and easy to reuse in the Worker.

Pure modules in this repo: `src/model/geometry.ts`, `src/features/rooms/ops.ts`, `src/features/rooms/walls.ts`, `src/features/rooms/snap.ts`, `src/features/rooms/boxSelect.ts`, `src/features/rooms/marqueeSelect.ts`, `src/features/openings/geometry.ts`, `src/features/furniture/groups.ts`, `src/features/furniture/align.ts`, `src/features/export/artboardSvg.ts`, `src/features/view3d/buildScene.ts`, `src/features/view3d/walkMode.ts`, `src/core/commands.ts`, `src/core/query.ts`, `src/core/validate.ts`.

Rules:

- Put the maths in a pure module. Put the store call and the React wiring in the `.tsx` next to it.
- The Worker imports from `src/core`, `src/model` and `src/features/export/artboardSvg.ts`. Nothing else. `tsconfig.worker.json` lists exactly those paths.
- A pure function returns a new object. It never changes its input.

### 9.3 How to add a command

1. Add the variant to the `AgentCommand` union in `src/core/commands.ts`.
2. Add a `case` to the switch in `applyCommand()` in the same file. Throw `fail('message')` for a bad input. Never mutate the input document.
3. Reuse an existing pure helper from `src/features/`, then call `syncOpeningsForRoomChange()` or `syncOpeningsForMerge()` if the change moves a room or its vertices.
4. Add the new type to the command description in `src/agent/webmcp.ts` (the `COMMAND_SCHEMA` string, line 33).
5. Add the new type to the command list in `public/llms.txt`.
6. Add a test in `src/core/core.test.ts`: the happy path, a bad input, and one `dryRun: true` case.
7. Run `npx tsc -b`, `npm test` and `npm run lint`.

To add a document field instead, also update `src/model/types.ts` and `src/model/schema.ts`. A field missing from the Zod schema is dropped on load.

### 9.4 Check before a push

Run all four, in this order:

```bash
npx tsc -b
npm test
npm run lint
npm run build
```

- `npx tsc -b` must pass with no error.
- `npm test` must pass. A failing test in the folder you touched is your problem.
- `npm run lint` uses `oxlint` with `react/rules-of-hooks` as an error.
- `npm run build` proves that `vite build` also works, because `dev:api` and `deploy` run it.

Then state in your result what you ran and what passed. Never claim a check that you did not run.

### 9.5 Push and migration rules

- Do not push to `main` without the user's agreement. A push to `main` deploys the live site.
- A schema change needs a new numbered file in `migrations/` (the next number after `0002_version_and_tokens.sql`), then `npm run db:migrate:local`, then `npm run db:migrate:remote` before the push to `main`.
- After a remote migration, run `BASE_URL=... SFP_TOKEN=... node scripts/smoke.mjs` against the deployed API.

### 9.6 Other rules

- Do not add an npm package without a reason. Check `package.json` first.
- Do not install a DOM test library. The repo chose server rendering on purpose.
- Do not touch `src/index.css` tokens to restyle one panel. Use `src/shell/panel/styles.ts`.
- Do not write a hex colour in a component. Add a token or use `src/shell/canvasTokens.ts`.
- Do not add an edit path to `src/shell/mobile/`. The phone shell is read-only.
- Keep `three` behind the lazy import. Never import it from `src/App.tsx` or from a 2D layer.
- Comments in this repo are in plain English and explain a reason, not a restatement of the code. Match that style.

## 10. Known open issues

These are real. Check the code before you rely on the behaviour.

1. **`wallColors` is not remapped when a vertex is added or deleted.** `remapWallKinds()` in `src/features/rooms/ops.ts` (line 25) re-keys `wallKinds` only. `wallColors` keeps its old keys, so accent paint moves to the wrong wall after an insert or a delete. Fix: generalise `remapWallKinds()` to remap both maps, and add a test in `src/features/rooms/ops.test.ts`.
2. **Box select picks a room instead of a wall.** In Plan mode, `CanvasSelectLayer.tsx` (line 227) calls `findRoomsInBox()` and builds the selection from rooms only. `findWallsInBox()` and `findOpeningsInBox()` in `src/features/rooms/boxSelect.ts` are used by `src/features/rooms/marqueeSelect.ts` only. A box over one wall of a room therefore selects the whole room. Fix: use `planMarqueeSelection()` from `marqueeSelect.ts` in the canvas layer.
3. **No bulk Delete button in the mixed-selection Inspect card.** `src/features/selection/MultiInspect.tsx` has no Delete control. The delete logic exists in `src/features/selection/deleteMulti.ts` and the Delete key calls it from `src/App.tsx`. Fix: add a danger button that calls the same function in one `useDoc.update()`.
4. **The WebMCP command list is short.** `src/agent/webmcp.ts` line 33 lists 25 command types. `group_furniture` and `ungroup_furniture` are missing, though `src/core/commands.ts` implements both (line 537 and line 549). `public/llms.txt` has the same gap. Fix: add the two names to both strings.

Two smaller notes:

- `public/llms.txt` still says the app has two modes. The code has three. The file also lists `mode` values `plan` and `design` only; `src/shell/urlParams.ts` accepts `views`.
- A comment in `src/features/furniture/presets.ts` mentions a dark canvas colour. The canvas is light. The comment is stale.

## 11. First five minutes

1. Read `src/model/types.ts` and `src/model/schema.ts`. This is the whole document.
2. Read `src/App.tsx` around the render tree. This is the shell.
3. Find your feature folder in `src/features/`. Read the header comment of its main file. The comments state the rules.
4. Read one test in that folder. It shows how the feature is checked.
5. Run `npx tsc -b` and `npm test` before your first edit. You now know the baseline.
