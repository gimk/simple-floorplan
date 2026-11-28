# Furniture Models, Height from Floor, and Wall Snap UI Test Report

- **Date:** 2026-11-28
- **URL:** `http://localhost:8788` (new Playwright Chrome context, service workers unregistered, caches cleared, reloaded)
- **Build proof:** In Design mode, the `Lighting` category is present and contains `Floor Lamp`.
- **Test project:** Fresh test project with a rectangular room (`400 × 500 cm` for A/B/D/E/F/G, `700 × 700 cm` for 3D batch inspection and H) with `10 cm` walls and `250 cm` ceiling height.

---

## Summary Table (Checks A–H)

| Check | Result | Notes |
| :--- | :--- | :--- |
| **A. Furniture panel** | **PASS** | Categories after `Rugs` appear in exact order: `Living`, `Office`, `Utility`, `Lighting`, `Outdoor`, `Fitness`, `Decoration`. `Decoration` starts with `Plant`. New items are present in `Beds`, `Seating`, `Tables`, `Storage`, `Kitchen`, and `Bathroom`. |
| **B. 2D plan symbols (52 models)** | **PASS** | Placed all 52 new models. Every item renders a distinct 2D architectural plan symbol. `0` console errors and `0` page errors. |
| **C. 3D view (52 models)** | **PASS** | All 52 new models render recognizable 3D geometry in `Views` (`NE` and `SW` angles). Special checks passed: glowing lights (`Floor Lamp`, `Table Lamp`, `Ceiling Light`, `Wall Light`, `Chandelier`, `Track Light`; `Pendant Light` shade/canopy/cord renders cleanly), `Bunk Bed` has 2 levels + ladder, `Corner Bath` has curved front corner, `Bicycle` wheels stand upright, `Shower Screen` is translucent glass, `Sun Lounger` has raised backrest. |
| **D. Height from floor** | **PASS** | `Wall Cabinet 60` defaults to `Height from floor` = `145 cm` and floats on the wall in 3D. Changing to `100 cm` moves it down in 3D. `Cmd+Z` undo restores `145 cm`. `Pendant Light` (`260 cm`) and `Ceiling Light` (`280 cm`) hang near the ceiling. |
| **E. Wall snap** | **PASS** | Dragging `Wall Cabinet 60`, `Radiator`, and `Towel Rail` within ~30 cm of a wall turns the item (`180°` on top wall, `90°` on left wall), snaps its back flush to the wall inner face (`Y=17.5` for 35 cm cabinet, `Y=5` for 10 cm radiator/towel rail), shows an orange dashed snap guide, and slides along the wall. Holding `Alt` while dragging skips snapping. `Sofa` does not wall-snap. |
| **F. Inspector model dropdown** | **PASS** | Model `<select>` lists 74 options including all new models with readable labels (e.g., `Bunk bed`, `Wall cabinet`, `Corner bath`, `Grand piano`, `L-shaped desk`, `Floor lamp`). |
| **G. Save as custom preset** | **PASS** | Saved `Wall Cabinet 60` renamed to `My Raised Cabinet` with `Height from floor` = `160 cm`. Placing the new preset creates an item with `Height from floor` = `160 cm`. |
| **H. Reload persistence** | **PASS** | Reloaded the page; placed items, `model` values, and `Height from floor` values (e.g. `Wall Light` at `170 cm`, `Bicycle`) persisted. |

---

## Per-Model Results (Checks B & C)

| # | Model | 2D Plan (B) | 3D View (C) | Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Bunk Bed | PASS | PASS | OK — 2 levels and side ladder clearly visible. |
| 2 | Changing Table | PASS | PASS | OK — chest with raised changing pad rim on top. |
| 3 | Dressing Table | PASS | PASS | OK — table on 4 legs with upright mirror panel. |
| 4 | Recliner | PASS | PASS | OK — armchair with reclined back and extended footrest. |
| 5 | Chaise Longue | PASS | PASS | OK — long lounge seat with raised backrest cushion. |
| 6 | Ottoman | PASS | PASS | OK — square padded pouf on short feet. |
| 7 | Bench | PASS | PASS | OK — narrow bench top on legs. |
| 8 | Bar Stool | PASS | PASS | OK — tall round seat on pedestal and footrest ring. |
| 9 | Extending Table | PASS | PASS | OK — rectangular dining table on 4 legs. |
| 10 | Console Table | PASS | PASS | OK — narrow console table with rounded corners on 4 legs. |
| 11 | Mirror Wardrobe | PASS | PASS | OK — tall wardrobe with recessed front mirror panel. |
| 12 | Wall Cabinet 60 | PASS | PASS | OK — wall-mounted cabinet floating at 145 cm. |
| 13 | Tall Oven Unit | PASS | PASS | OK — tall 210 cm unit with recessed oven front. |
| 14 | Range Hood | PASS | PASS | OK — chimney and flared hood floating at wall height. |
| 15 | Corner Cabinet | PASS | PASS | OK — 90×90 corner counter/cabinet block. |
| 16 | Kitchen Trolley | PASS | PASS | OK — 3-tier rolling cart with 4 caster wheels. |
| 17 | Freezer | PASS | PASS | OK — upright freezer box with top seam. |
| 18 | Bidet | PASS | PASS | OK — low ceramic fixture with bowl and tap. |
| 19 | Towel Rail | PASS | PASS | OK — heated ladder towel rail with horizontal rungs. |
| 20 | Vanity Unit | PASS | PASS | OK — cabinet on legs with integrated sink basin and tap. |
| 21 | Corner Bath | PASS | PASS | OK — quarter-round tub with curved front corner. |
| 22 | Shower Screen | PASS | PASS | OK — translucent glass panel with thin frame. |
| 23 | TV | PASS | PASS | OK — flat-screen display on center stand. |
| 24 | Radiator | PASS | PASS | OK — ribbed panel radiator. |
| 25 | Fireplace | PASS | PASS | OK — mantel surround with dark firebox opening. |
| 26 | Upright Piano | PASS | PASS | OK — upright cabinet with keybed, keys, and pedals. |
| 27 | Grand Piano | PASS | PASS | OK — curved grand piano body, lid, legs, keyboard, and bench. |
| 28 | L-Shaped Desk | PASS | PASS | OK — L-shaped desktop on legs. |
| 29 | Monitor | PASS | PASS | OK — thin widescreen display on stand. |
| 30 | Filing Cabinet | PASS | PASS | OK — 3-drawer vertical cabinet with handles. |
| 31 | Printer Stand | PASS | PASS | OK — small stand with printer unit on top. |
| 32 | Coat Rack | PASS | PASS | OK — tall pole on round base with radiating top hooks. |
| 33 | Boiler | PASS | PASS | OK — wall-mounted rectangular boiler unit. |
| 34 | Ironing Board | PASS | PASS | OK — tapered board on folding legs. |
| 35 | Laundry Basket | PASS | PASS | OK — cylindrical basket with rim/lid. |
| 36 | Floor Lamp | PASS | PASS | OK — tall stand with glowing warm shade. |
| 37 | Table Lamp | PASS | PASS | OK — short base with glowing warm shade. |
| 38 | Pendant Light | PASS | PASS | OK — ceiling canopy, cord, and drum shade hanging from ceiling. |
| 39 | Ceiling Light | PASS | PASS | OK — flush ceiling disc with glowing warm ring. |
| 40 | Wall Light | PASS | PASS | OK — wall-mounted sconce with glowing shade. |
| 41 | Chandelier | PASS | PASS | OK — central stem with curved arms and candle bulbs. |
| 42 | Track Light | PASS | PASS | OK — ceiling track rail with 4 spot heads. |
| 43 | Garden Table | PASS | PASS | OK — wooden/tan outdoor table on 4 legs. |
| 44 | Garden Chair | PASS | PASS | OK — wooden/tan outdoor chair with backrest. |
| 45 | Outdoor Sofa | PASS | PASS | OK — 3-seat sofa with cushions and armrests. |
| 46 | Sun Lounger | PASS | PASS | OK — long lounger with raised angled backrest. |
| 47 | Parasol | PASS | PASS | OK — tall pole, base, and wide circular canopy. |
| 48 | Barbecue | PASS | PASS | OK — round grill on 4 legs. |
| 49 | Bicycle | PASS | PASS | OK — both wheels stand upright with frame, seat, and handlebars. |
| 50 | Treadmill | PASS | PASS | OK — running deck with upright handrails and console. |
| 51 | Exercise Bike | PASS | PASS | OK — stationary bike base, flywheel housing, seat, and handlebars. |
| 52 | Plant | PASS | PASS | OK — pot with green stacked foliage. |

---

## Problems to Fix

No blocking or functional failures were found across checks A–H (`0` console errors, `0` page errors).
