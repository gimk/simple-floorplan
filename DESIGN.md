# DESIGN — "Béton & Verre" (Concrete & Glass)

Locked design system. Light mode only. Cool concrete, ink text, one warm signal accent.
The drawing is the interface: rules, figures and poche marks, not cards and shadows.

## Principles

1. **The plan is the subject.** Chrome is thin, quiet, hairline. Nothing glows.
2. **Concrete, not paper-white.** Surfaces are cool and matte; paper appears only where
   the drawing is.
3. **Zero decoration.** No radius, no shadow, no gradient chrome. Structure comes from
   rules and weight.
4. **One accent, small.** Vermilion marks intent and danger of action, never mood.
5. **Mechanical motion.** Fast, linear, reversible. Nothing floats.

## Colour

### Concrete neutral ladder (ground → paper)

| Token | Hex | Use |
|---|---|---|
| `--ground` | `#E9EAEB` | App ground, canvas surround |
| `--paper` | `#FFFFFF` | Drawing surface, artboard |
| `--slab` | `#F4F5F5` | Docked panel, toolbar, inspector |
| `--inset` | `#E6E8E9` | Inset field, well, active segment track |
| `--hover` | `#DDE0E2` | Hover fill |
| `--press` | `#D0D4D6` | Pressed fill |

### Ink ladder

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#111315` | Primary text, figures, icons |
| `--ink-2` | `#3A3F44` | Secondary text, labels |
| `--ink-3` | `#5C6369` | Tertiary text, units, hints |
| `--ink-4` | `#9AA0A5` | Disabled, placeholder, grid |

### Signal

| Token | Hex | Use |
|---|---|---|
| `--signal` | `#D93A12` | The one accent: primary action, current tool, active vertex |
| `--signal-hover` | `#B82E0A` | Hover on signal |
| `--signal-tint` | `rgba(217,58,18,0.08)` | Selection wash, active row |
| `--danger` | `#A31621` | Destructive action, error text |
| `--ok` | `#1E7A4C` | Measured / saved / synced |
| `--warn` | `#9A5B00` | Offline, unsynced, approximate |

**Signal budget.** Vermilion never covers more than 5% of the screen. If a screen needs
more emphasis, use ink weight or a rule, not more accent.

## Lines, radii, shadows

- Borders: `1px` hairline (`#D0D4D6`), rule (`#9AA0A5`), or ink (`#111315`). No 2px+ borders.
- Radius: `--radius: 0`. Every corner is square. Pills, chips and avatars included.
- Shadows: none. No drop shadow, no outer or inner glow. Depth comes from the neutral
  ladder and the glass blur. Elevation is expressed by a hairline and a surface step.

## Glass

Frosted glass is the only translucent surface, and it sits over the drawing.

| Layer | Value |
|---|---|
| HUD frost | `background: rgba(255,255,255,0.66)`, `backdrop-filter: blur(14px)` |
| Strong overlay | `background: rgba(255,255,255,0.86)`, `backdrop-filter: blur(24px)`, over a light scrim |
| Fallback | Solid `#F4F5F5` while `[data-panning="true"]` on the viewport |

The data-panning fallback is mandatory: during a pan or pinch, glass resolves to a solid
slab so the frame rate holds. Glass never carries text below `--ink-2`, and never carries
body copy over busy geometry without the strong overlay.

## Typography

| Role | Family | Rules |
|---|---|---|
| UI, headings | Archivo Variable (`@fontsource-variable/archivo`) | Weight 400–700 through the variable axis. Tight tracking at large sizes. |
| Figures, units, codes | IBM Plex Mono (`@fontsource/ibm-plex-mono`) | `font-variant-numeric: tabular-nums`, slashed zero. Every dimension, area, angle and ID. |

- Figures never sit in the sans. If it is a number you might read twice, it is mono.
- Labels are sentence case, short, no ending punctuation.
- Alphabetical tracking is never positive; hierarchy comes from weight and colour step.

## Drawing language (2D)

- **Poche.** Walls are solid ink `#17191B`. Openings are cut to paper white (`#FFFFFF`)
  with their own hairline reveal. There is no wall hatch and no wall gradient.
- **Dimension ticks.** 45-degree ticks at each witness line end. No arrowheads.
- **Crop marks.** Corner crop marks on the artboard, `1px`, `--ink-4`.
- **Rules and leaders.** `1px`, `--ink-4` for construction, `--ink` only for the active
  measure.
- **Selection.** `--signal-tint` fill with a `1px` `--signal` outline. Handles are square,
  `--paper` fill, `1px` `--ink` border.

## 3D studio

| Element | Value |
|---|---|
| Backdrop | Vertical gradient `#F3F4F4` → `#E2E4E5`, no horizon line |
| Walls | Matte concrete `#D8DBDD`, roughness high, no reflection |
| Key light | Warm `#FFF4E6`, single soft source, low contrast |
| Fill | Cool ambient from the backdrop; no coloured bounce |
| Floor | Room finish only; no reflective studio floor |

The 3D view is a model on a concrete table under one warm lamp. It informs; it does not
advertise.

## Motion

| Interaction | Duration | Easing |
|---|---|---|
| Hover, focus | `100ms` | linear |
| Toggle inversion (state flip) | instant | — |
| Panel wipe, sheet slide, overlay reveal | `140–180ms` | `cubic-bezier(0.2,0,0,1)` |
| Pan, zoom, drag | 1:1 with the pointer | none |

- No bounce, no spring, no parallax, no entrance animation on load.
- Inversion is instant: a pressed segment or toggled chip changes fill on the same frame.
- Respect `prefers-reduced-motion: reduce` — wipes and slides become instant, hover
  transitions drop to `0ms`. Pan and zoom stay 1:1.
- Respect `prefers-reduced-transparency: reduce` — all glass becomes the solid slab
  fallback, permanently, blur removed.

## Do not

- Add a second accent colour, a gradient chrome, or a coloured shadow.
- Round a corner, add a card shadow, or nest a surface more than two steps.
- Set a dimension in the sans, or use a proportional figure anywhere.
- Use vermilion for decoration, for large fills, or above 5% of the screen.
- Animate a state change with a duration longer than 180ms.
