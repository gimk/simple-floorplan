// Single source of canvas colours (light mode, Beton Brut Zine) for everything drawn on the canvas
// (SVG layers, overlays and the SVG export). Keep values here: no duplicated literals elsewhere.
// Values match the tokens in src/index.css.

/** Canvas and export sheet background (same value as --color-ground). */
export const CANVAS_BG = '#CFCFC8'
/** Paper: the drawing sheet and raised surfaces (same value as --color-paper). */
export const CANVAS_PAPER = '#F7F6F2'
/** Halo drawn around labels (paint-order stroke) so text stays readable over lines. */
export const CANVAS_HALO = '#F7F6F2'

/** Selection and active-tool accent: international orange. */
export const CANVAS_SELECT = '#FF3B00'
/** Strong accent for large selection chrome such as the marquee and the artboard frame. */
export const CANVAS_SELECT_STRONG = '#FF3B00'
/** Deepest accent: reference-image frame and calibration marks. */
export const CANVAS_SELECT_DEEP = '#B82B00'
/** Soft translucent accent fills. */
export const CANVAS_SELECT_FILL = 'rgba(255,59,0,0.10)'
export const CANVAS_SELECT_HOVER = 'rgba(255,59,0,0.18)'
/** Old name of CANVAS_SELECT_HOVER, kept so existing callers still build. */
export const CANVAS_SELECT_FILL_HOVER = CANVAS_SELECT_HOVER
export const CANVAS_MARQUEE_FILL = 'rgba(255,59,0,0.08)'

/** Label and handle fills. */
export const CANVAS_LABEL = '#0D0D0D'
export const CANVAS_LABEL_2 = '#52534F'
export const CANVAS_HANDLE_FILL = '#F7F6F2'
/** Invalid or destructive preview. */
export const CANVAS_DANGER = '#A31621'
export const CANVAS_DANGER_FILL = 'rgba(163,22,33,0.10)'

/** Structure and linework. */
export const CANVAS_WALL = '#0D0D0D'
export const CANVAS_FENCE = '#52534F'
export const CANVAS_STROKE = '#0D0D0D'

/** Grid, snap and guides. */
export const CANVAS_GRID_MINOR = 'rgba(13,13,13,0.06)'
export const CANVAS_GRID_MAJOR = 'rgba(13,13,13,0.14)'
export const CANVAS_SNAP = '#FF3B00'
export const CANVAS_GUIDE = 'rgba(13,13,13,0.75)'

/** Tape measure label. */
export const CANVAS_TAPE_BG = '#0D0D0D'
export const CANVAS_TAPE_FG = '#F7F6F2'

/** Rooms, floors and furniture. */
export const CANVAS_ROOM_DEFAULT = 'rgba(13,13,13,0.04)'
export const CANVAS_DESIGN_FLOOR_BASE = '#F7F6F2'
export const CANVAS_FURNITURE_FILL = 'rgba(247,246,242,0.94)'
export const CANVAS_FURNITURE_STROKE = 'rgba(13,13,13,0.82)'
export const CANVAS_FURNITURE_DETAIL = 'rgba(13,13,13,0.58)'
