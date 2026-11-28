# UI Test Report: People Figures in Chrome

- **Date**: 2026-11-28
- **Commit tested**: `90ac439` (`npm run build` + `npm run dev:api` at `http://localhost:8788`)
- **Browser**: Chrome via Chrome DevTools MCP (service worker unregistered and caches cleared before reload)

## Summary

The new `Decoration` category and all 9 people presets load in the Design mode furniture panel. The 2D plan symbols are readable and distinct for idle, walking, and sitting poses. In the 3D view, all 9 figures stand or sit on the floor with human proportions, heads on top, and swinging limbs for walking poses. One alignment issue was found when placing `Man 180 (sitting)` at the same center and rotation as a `Dining Chair`.

## Screenshots

- 2D plan (all 9 figures + Dining Chair): [2d-plan.png](ui-test-people/2d-plan.png)
- 3D view (all 9 figures together): [3d-all-9.png](ui-test-people/3d-all-9.png)
- 3D side view (`Man 180 (sitting)` on `Dining Chair`): [3d-side-man-chair.png](ui-test-people/3d-side-man-chair.png)
- 3D close-up (`Child 100 (sitting)` on floor, plus seated man and walking man): [3d-child-sitting.png](ui-test-people/3d-child-sitting.png)

## What Works

1. **Build & Service Worker Cache Busting**:
   - Unregistered `http://localhost:8788/` service worker and deleted `workbox-precache-v2-http://localhost:8788/` and `pages` caches.
   - After reload, Design mode shows the `Decoration` category chip and all 9 presets: `Man 180`, `Woman 160`, and `Child 100` (each in `idle`, `walking`, and `sitting`).
2. **2D Plan Symbols**:
   - **Idle** (`Man 180`, `Woman 160`, `Child 100`): Clear top-down shoulders and centered head.
   - **Walking** (`Man 180`, `Woman 160`, `Child 100`): Shoulders and head with two foot/leg shapes extending forward and backward.
   - **Sitting** (`Man 180`, `Woman 160`, `Child 100`): Shoulders and head with two legs extending forward.
3. **3D Standing (`idle`) Figures**:
   - `Man 180 (idle)`, `Woman 160 (idle)`, `Child 100 (idle)` stand flat on the floor (`y = 0`), with human proportions, arms at sides, and heads on top.
4. **3D Walking Figures**:
   - `Man 180 (walking)`, `Woman 160 (walking)`, `Child 100 (walking)` have opposite-swinging legs and arms, feet on the floor, and heads on top.
5. **3D Sitting on Floor (`Child 100 (sitting)`)**:
   - Sits directly on the floor with legs extended forward along the floor, feet upright, forearms forward, and head on top. Nothing floats or clips into the floor.
6. **3D Seated Adult (`Man 180 (sitting)`, `Woman 160 (sitting)`)**:
   - Hips/thighs are at chair seat height (~45 cm), lower legs drop vertically, and feet rest on the floor.

## Problems Found

1. **`Man 180 (sitting)` torso intersects `Dining Chair` backrest when centered on the chair**:
   - **Affected figures**: `Man 180 (sitting)` (`50 × 70 cm`) placed at the exact same `(X, Y)` center (`500, 205`) and rotation (`0°`) as `Dining Chair` (`45 × 50 cm`).
   - **What is wrong**: In the 3D side and close-up views ([3d-side-man-chair.png](ui-test-people/3d-side-man-chair.png), [3d-child-sitting.png](ui-test-people/3d-child-sitting.png)), the chair's vertical backrest passes through the man's torso and upper arms, and the back of his torso sticks out behind the chair backrest.
   - **Cause**: The seated man's bounding box is `70 cm` deep while the chair is `50 cm` deep. With both centered at the same coordinates, the man's torso sits too far back relative to the chair's backrest.
