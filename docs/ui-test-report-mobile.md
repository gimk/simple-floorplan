# Mobile viewer: test and audit report

Date: 2026-11-29. Build: commit 8e2d8e6 plus the fixes below (not committed).

## How the test ran
- Server: `npm run dev:api` on http://localhost:8788. Service worker and caches were cleared before each build was tested.
- The `resize_window` tool did not give a reliable phone size (the window size changed late and by the wrong amount). So the phone was tested in a same-origin iframe of 390 px wide. A media query inside an iframe uses the iframe width, so this is a real phone layout. Desktop was tested in a 1280 x 800 iframe.
- Chrome on desktop has no coarse pointer. For the joystick, `matchMedia('(pointer: coarse)')` was forced to true inside the iframe. This shows layout only. It does not prove touch.
- Test data: the local plan "Untitled project" (2 rooms, door, furniture, one saved view) and the cloud plan "Joinville" (3 saved views).
- Proof of new build: the tab bar (Plan / Design / Views) shows at phone width.

## Step 1: joystick fix
`MobileViewsBar.tsx` now mounts `TouchJoystick` in walk mode when the pointer is coarse. The 3D area ends above the tab bar, so the joystick (bottom 24 px) does not touch it. Measured: joystick bottom is 24 px above the 3D area end. Only one "Exit walk" button shows. No keyboard hints are mounted. A short hint "Stick to walk, drag to look" was added under the Exit button (coarse only).

## Test results (Chrome)
| Test | Result |
|---|---|
| Tab bar Plan / Design / Views, 56 px tall, switches mode | Pass |
| Top bar plan name opens Plans sheet (local + cloud lists) | Pass |
| Open a plan from the sheet | Pass (Joinville and a local plan) |
| Floor switch | Not tested: both test plans have one artboard. Select is in code (`artboards.length > 1`). |
| One-finger (mouse) pan | Pass |
| Pinch zoom | Not testable with a mouse. Needs a real phone. |
| Double click zoom | Pass |
| Fit button | Pass |
| Tap or drag selects or moves nothing; no edit UI | Pass (0 inputs, 0 selected items, 5 buttons in Plan tab) |
| Design tab | Pass (same viewer, read only) |
| Views chips fly to the saved view | Pass |
| Chips when no saved view (presets) | Not tested (code review only) |
| Walk button, Exit walk | Pass. One Exit button. |
| 3D orbit by mouse drag | Pass |
| Joystick render (forced coarse) | Pass: 128 px circle, bottom 24 px. Touch not proven. |
| Landscape (height 390) | Pass, with a layout problem (F2, fixed) |
| Empty state | Not tested live: no empty plan was found. Code review only. |
| Desktop at 1280 x 800 | Pass: tools, inspector, Views panel, Walk mode checkbox, Save current view all present. No mobile shell. |
| tsc -b, vitest (1998 tests), oxlint | Pass. No new warnings. |

One transient: after a fly-to and an orbit drag started at once, the 3D view was grey for one frame set. It did not come back in later tries. Listed as P3.

## Audit findings (impeccable audit, code and rendered)
| ID | Severity | Finding | Status |
|---|---|---|---|
| F1 | P1 | Plan fit used 48 px margin on all sides. On a 390 px phone, the plan used 74% of the width. | Fixed: 16 px margin (`MobileApp.tsx`) |
| F2 | P1 | Landscape phone: top bar + tab bar took 104 of 390 px (27%). | Fixed: tab bar is 44 px, icon beside label, when height <= 500 px. Canvas 237 -> 297 px. |
| F3 | P1 | Joystick missing on phones (Step 1). | Fixed |
| F4 | P2 | No hint in walk mode on phone (WalkHud not mounted). | Fixed: one-line hint |
| F5 | P2 | Joystick `setPointerCapture` / `releasePointerCapture` can throw for a lost pointer. Then the stick stays on. | Fixed: try/catch |
| F6 | P2 | Plans list: many plans have the same name ("Untitled project") and only a time. Hard to choose. | Open. Needs data (room count or thumbnail) from the list API. |
| F7 | P2 | The active saved-view chip has no current state (no fill, no `aria-pressed`). | Open |
| F8 | P3 | The joystick uses a shadow. DESIGN.md says no shadow. The touch agent chose it so the stick reads over 3D. | Open: owner decision |
| F9 | P3 | Walk mode is not announced to screen readers (no live region). | Open |
| F10 | P3 | Section heads in the Plans sheet are 11 px. | Open |
| F11 | P3 | Grey frame after fly-to plus orbit drag at the same time. | Open: not reproduced |

Checked and fine: touch targets (Plans 48 px, Fit 48, chips 44, Walk 44, Close 48, tab 56, floor select 44); safe-area padding on top bar, tab bar, joystick, Plans sheet; text contrast (ink-2 and ink-3 on slab pass 4.5:1); loading state "Loading 3D view..."; no motion longer than 100 ms; `aria-label` on tab bar, toolbar, joystick, Fit, Plans; `aria-current` on the active tab.

## Files changed in this task
- `src/features/view3d/MobileViewsBar.tsx` (joystick, hint)
- `src/features/view3d/TouchStick.tsx` (capture guard)
- `src/shell/mobile/MobileApp.tsx` (fit margin)
- `src/shell/mobile/MobileTabBar.tsx` (landscape)

## Needs a real phone
- Pinch zoom and two-finger pan feel.
- Double tap zoom with a finger.
- Joystick walk with a thumb and swipe look with the other finger at once.
- 3D orbit and pinch with touch (touch-action).
- Safe-area insets (notch, home bar) and the iOS address-bar height (`h-dvh`).
- Landscape with a coarse pointer (viewer query uses `pointer: coarse and max-height: 500px`).
- Empty state with a really empty plan; floor select with two artboards.
