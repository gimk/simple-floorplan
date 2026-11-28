# PRODUCT — Simple Floorplan

## What it is

A browser-based floorplan tool for real apartments. You measure a room with a tape
measure, draw the plan at true size, furnish it, and look at it in 3D. Then you export
it or keep it in the cloud.

One app. One project file. No CAD vocabulary.

## Product truth

| Item | Truth |
|---|---|
| Units | Centimetres and degrees, everywhere. x right, y down. |
| Precision | 0.1, 0.5 or 1 cm drawing precision per artboard. |
| UI modes | Three, switched by the mode control: Plan (structure), Design (furniture and tape), Views (3D). |
| Documents | One `ProjectDoc`, `schemaVersion: 3`, validated by zod, typed in `src/model/types.ts`. |
| Export | SVG per artboard, PNG, JSON for the whole project. Copy SVG and Copy JSON to clipboard. |
| Import | JSON files and Paste JSON. v1 exports are converted on import. |
| Storage | Local IndexedDB first. Optional cloud sync through the Cloudflare Worker (D1 for documents, R2 for images). |
| Offline | Installable PWA. Works with no network. Sync is an addition, not a requirement. |
| Access | API and CLI (`cli/sfp.mjs`) drive the same documents as the UI. |

## The four things it does

1. **Draw the plan.** Artboards hold one plan each (ceiling height, precision, wall
   thickness 0–50 cm). Rooms are interior polygons; walls grow outward from them.
   Doors, windows and plain openings sit on walls, with style variants.
2. **Furnish it.** Rectangles and circles with position, size, rotation, colour and an
   optional front arrow. A 3D model can be attached to a custom shape and is saved with
   the preset. Reference images (PNG, JPG, WebP, SVG, PDF) scale and rotate under the
   plan.
3. **See it in 3D.** Same document, real dimensions, ceiling included, cutaway to look
   inside a room.
4. **Hand it over.** SVG for print and drawing review, PNG for chat, JSON for backup and
   for other tools.

## UI modes

There are three UI modes. Each one is a tab in the mode control, and each one swaps the
tools and the panels around the same document:

1. **Plan.** Structure: rooms, walls, doors, windows, openings.
2. **Design.** Furniture and measurements: custom shapes, presets, tape.
3. **Views.** 3D: saved camera views of the same document.

## Operate mode

Operate is not a fourth UI tab. It is the UX surface mode that governs the whole editor:
one set of rules for touch, size, contrast, motion and chrome that applies in Plan, Design
and Views alike. `src/shell/uiStore.ts` types the UI modes as `'plan' | 'design' | 'views'`;
there is no `'operate'` value.

Operate mode is for the person standing in the room, not the person designing at a desk.

- The plan fills the screen. Chrome is minimal: a thin strip, the plan, one HUD.
- Figures are the interface. Dimensions stay readable at arm's length.
- Every control answers a touch: tap to select, drag to pan, pinch to zoom.
- Tap targets are large and never sit on top of the geometry you need to see.
- Measurements can be read and corrected on site, then synced when the network returns.

## Target user

Someone renovating their own apartment. They measure rooms with a tape measure. They are
not trained in CAD and do not want layers, blocks or line types. They do not work at one
screen: they sketch at a laptop, check a wall on a tablet in the room, and show a
dimension on a phone in a shop. They work with dirty hands, bad light and no signal.

Design consequences: centimetres enter as you measured them; a number is always visible;
nothing depends on hover; no step is lost when the browser closes or the network drops.

## Non-goals

- Not a CAD application. No layers, blocks, constraints or parametrics.
- Not a render engine. The 3D view explains the plan; it does not sell it.
- Not a contractor marketplace or a pricing tool.
- No account required to draw and save locally.

## Sources of truth

- `README.md` — features, scripts, data format.
- `src/model/types.ts`, `src/model/schema.ts` — the document contract.
- `DESIGN.md` — the locked visual system.
