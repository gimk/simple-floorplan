// Single source of canvas colours (light mode, Beton & Verre) for everything drawn on the canvas
// (SVG layers, overlays and the SVG export). Keep values here: no duplicated literals elsewhere.
// Values match the tokens in src/index.css.

/** Canvas and export sheet background (same value as --color-ground). */
export const CANVAS_BG = '#E9EAEB'
/** Paper: the drawing sheet and raised surfaces (same value as --color-paper). */
export const CANVAS_PAPER = '#FFFFFF'
/** Halo drawn around labels (paint-order stroke) so text stays readable over lines. */
export const CANVAS_HALO = '#FFFFFF'

/** Selection and active-tool accent. */
export const CANVAS_SELECT = '#D93A12'
/** Strong accent for large selection chrome such as the marquee and the artboard frame. */
export const CANVAS_SELECT_STRONG = '#D93A12'
/** Deepest accent: reference-image frame and calibration marks. */
export const CANVAS_SELECT_DEEP = '#B82E0A'
/** Soft translucent accent fills. */
export const CANVAS_SELECT_FILL = 'rgba(217,58,18,0.08)'
export const CANVAS_SELECT_HOVER = 'rgba(217,58,18,0.16)'
/** Old name of CANVAS_SELECT_HOVER, kept so existing callers still build. */
export const CANVAS_SELECT_FILL_HOVER = CANVAS_SELECT_HOVER
export const CANVAS_MARQUEE_FILL = 'rgba(217,58,18,0.06)'

/** Label and handle fills. */
export const CANVAS_LABEL = '#111315'
export const CANVAS_LABEL_2 = '#5C6369'
export const CANVAS_HANDLE_FILL = '#FFFFFF'
/** Invalid or destructive preview. */
export const CANVAS_DANGER = '#A31621'
export const CANVAS_DANGER_FILL = 'rgba(163,22,33,0.10)'

/** Structure and linework. */
export const CANVAS_WALL = '#17191B'
export const CANVAS_FENCE = '#5C6369'
export const CANVAS_STROKE = '#111315'

/** Grid, snap and guides. */
export const CANVAS_GRID_MINOR = 'rgba(17,19,21,0.05)'
export const CANVAS_GRID_MAJOR = 'rgba(17,19,21,0.11)'
export const CANVAS_SNAP = '#D93A12'
export const CANVAS_GUIDE = 'rgba(17,19,21,0.70)'

/** Tape measure label. */
export const CANVAS_TAPE_BG = '#111315'
export const CANVAS_TAPE_FG = '#FFFFFF'

/** Rooms, floors and furniture. */
export const CANVAS_ROOM_DEFAULT = 'rgba(17,19,21,0.04)'
export const CANVAS_DESIGN_FLOOR_BASE = '#FAFAFA'
export const CANVAS_FURNITURE_FILL = 'rgba(255,255,255,0.92)'
export const CANVAS_FURNITURE_STROKE = 'rgba(17,19,21,0.75)'
export const CANVAS_FURNITURE_DETAIL = 'rgba(17,19,21,0.55)'
