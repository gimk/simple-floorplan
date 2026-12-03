// Starter furniture presets, floor fill swatches and furniture colours (no React, no store).
// Colours are muted so they read well on the dark canvas (#12161b) at low opacity.

import type { FloorPattern, FurnitureModel } from '../../model/types'

/** A floor finish choice. `color` undefined means no fill (the default canvas look). */
export type Swatch = { id: string; label: string; color: string | undefined }

/** Floor fills for room polygons. Intended to be painted at ~0.28 opacity over the canvas. */
export const FLOOR_SWATCHES: Swatch[] = [
  { id: 'none', label: 'Default', color: undefined },
  { id: 'warm-wood', label: 'Warm Wood', color: '#8a6b4a' },
  { id: 'light-oak', label: 'Light Oak', color: '#b5976b' },
  { id: 'walnut', label: 'Walnut', color: '#5a4232' },
  { id: 'slate-tile', label: 'Slate Tile', color: '#4c5b6b' },
  { id: 'ceramic', label: 'Ceramic', color: '#8d969e' },
  { id: 'concrete', label: 'Concrete', color: '#6b7075' },
  { id: 'carpet', label: 'Carpet', color: '#6b5b73' },
  { id: 'terrace', label: 'Terrace', color: '#4f6b55' },
  { id: 'lawn', label: 'Lawn', color: '#5b7a3e' },
]

/** Floor textures offered in the room Inspect card. */
export const FLOOR_PATTERNS: { id: FloorPattern; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'wood', label: 'Wood' },
  { id: 'parquet', label: 'Parquet' },
  { id: 'tile', label: 'Tile' },
  { id: 'stone', label: 'Stone' },
  { id: 'carpet', label: 'Carpet' },
  { id: 'grass', label: 'Grass' },
]

/** Accent paint colours for single walls. `color` undefined clears the paint. */
export const WALL_ACCENT_COLORS: Swatch[] = [
  { id: 'none', label: 'Default', color: undefined },
  { id: 'warm-white', label: 'Warm White', color: '#e5e0d5' },
  { id: 'terracotta', label: 'Terracotta', color: '#b85d43' },
  { id: 'sage', label: 'Sage', color: '#5a7a65' },
  { id: 'slate-blue', label: 'Slate Blue', color: '#486581' },
  { id: 'ochre', label: 'Ochre', color: '#c4943a' },
  { id: 'charcoal', label: 'Charcoal', color: '#4b5563' },
  { id: 'blush', label: 'Blush', color: '#a66e76' },
]

/** Furniture body colours. */
export const FURNITURE_COLORS: { id: string; label: string; color: string }[] = [
  { id: 'slate', label: 'Slate', color: '#4b5563' },
  { id: 'sand', label: 'Sand', color: '#9c8669' },
  { id: 'sage', label: 'Sage', color: '#527362' },
  { id: 'terracotta', label: 'Terracotta', color: '#9e5a47' },
  { id: 'navy', label: 'Navy', color: '#3e5470' },
  { id: 'charcoal', label: 'Charcoal', color: '#374151' },
  { id: 'amber', label: 'Amber', color: '#9a7438' },
  { id: 'mauve', label: 'Mauve', color: '#73586d' },
]

/** A starter item: sizes in cm, `shape` 'circle' draws a round table or rug. */
export type FurniturePreset = {
  id: string
  name: string
  shape: 'rect' | 'circle'
  widthCm: number
  depthCm: number
  color: string
  heightCm: number
  /** Height of the item's bottom above the floor, cm; omitted = 0, on the floor. */
  elevationCm?: number
  /** Directional items (bed, sofa, desk...) draw a subtle front-direction arrow. */
  showDirection?: boolean
  /** Stack place of a new item: 'bottom' = under the existing items (a rug), default 'top'. */
  layer?: 'top' | 'bottom'
  /** 3D model. Omitted = automatic (built-in presets get theirs from their id). */
  model?: FurnitureModel
}

const DEFAULT_PRESET_COLOR = '#4b5563'

/** 103 starter items, grouped by category. `widthCm` runs along the local X axis, `depthCm` along local Y. */
export const FURNITURE_PRESETS: FurniturePreset[] = [
  // Beds
  { id: 'bed', name: 'Bed', shape: 'rect', widthCm: 160, depthCm: 200, color: DEFAULT_PRESET_COLOR, heightCm: 50, showDirection: true },
  { id: 'single-bed', name: 'Single Bed', shape: 'rect', widthCm: 90, depthCm: 200, color: DEFAULT_PRESET_COLOR, heightCm: 50, showDirection: true },
  { id: 'bed-140', name: 'Double Bed 140', shape: 'rect', widthCm: 140, depthCm: 200, color: DEFAULT_PRESET_COLOR, heightCm: 50, showDirection: true },
  { id: 'bed-180', name: 'King Bed 180', shape: 'rect', widthCm: 180, depthCm: 200, color: DEFAULT_PRESET_COLOR, heightCm: 50, showDirection: true },
  { id: 'baby-cot', name: 'Baby Cot', shape: 'rect', widthCm: 60, depthCm: 120, color: DEFAULT_PRESET_COLOR, heightCm: 90 },
  { id: 'bedside-table', name: 'Bedside Table', shape: 'rect', widthCm: 45, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 55, showDirection: true },
  { id: 'bunk-bed', name: 'Bunk Bed', shape: 'rect', widthCm: 100, depthCm: 205, color: DEFAULT_PRESET_COLOR, heightCm: 160, showDirection: true, model: 'bunkBed' },
  { id: 'changing-table', name: 'Changing Table', shape: 'rect', widthCm: 80, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 95, showDirection: true, model: 'changingTable' },
  { id: 'dressing-table', name: 'Dressing Table', shape: 'rect', widthCm: 100, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 140, showDirection: true, model: 'dressingTable' },
  // Seating
  { id: 'sofa', name: 'Sofa', shape: 'rect', widthCm: 220, depthCm: 95, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'armchair', name: 'Armchair', shape: 'rect', widthCm: 85, depthCm: 85, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'sofa-2', name: '2-Seat Sofa', shape: 'rect', widthCm: 160, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'corner-sofa', name: 'Corner Sofa', shape: 'rect', widthCm: 250, depthCm: 160, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'dining-chair', name: 'Dining Chair', shape: 'rect', widthCm: 45, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'office-chair', name: 'Office Chair', shape: 'rect', widthCm: 65, depthCm: 65, color: DEFAULT_PRESET_COLOR, heightCm: 110 },
  { id: 'recliner', name: 'Recliner', shape: 'rect', widthCm: 90, depthCm: 95, color: DEFAULT_PRESET_COLOR, heightCm: 100, showDirection: true, model: 'recliner' },
  { id: 'chaise-longue', name: 'Chaise Longue', shape: 'rect', widthCm: 80, depthCm: 170, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true, model: 'chaiseLongue' },
  { id: 'ottoman', name: 'Ottoman', shape: 'rect', widthCm: 50, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 42, model: 'ottoman' },
  { id: 'bench', name: 'Bench', shape: 'rect', widthCm: 120, depthCm: 35, color: DEFAULT_PRESET_COLOR, heightCm: 45, model: 'bench' },
  { id: 'bar-stool', name: 'Bar Stool', shape: 'circle', widthCm: 38, depthCm: 38, color: DEFAULT_PRESET_COLOR, heightCm: 75, model: 'barStool' },
  // Tables
  { id: 'dining-table', name: 'Dining Table', shape: 'rect', widthCm: 180, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 75 },
  { id: 'round-table', name: 'Round Table', shape: 'circle', widthCm: 110, depthCm: 110, color: DEFAULT_PRESET_COLOR, heightCm: 75 },
  { id: 'coffee-table', name: 'Coffee Table', shape: 'rect', widthCm: 120, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 40 },
  { id: 'desk', name: 'Desk', shape: 'rect', widthCm: 140, depthCm: 70, color: DEFAULT_PRESET_COLOR, heightCm: 75, showDirection: true },
  { id: 'dining-table-4', name: 'Dining Table (4)', shape: 'rect', widthCm: 120, depthCm: 80, color: DEFAULT_PRESET_COLOR, heightCm: 75 },
  { id: 'side-table', name: 'Side Table', shape: 'circle', widthCm: 45, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 50 },
  { id: 'extending-table', name: 'Extending Table', shape: 'rect', widthCm: 160, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 75, model: 'table' },
  { id: 'console-table', name: 'Console Table', shape: 'rect', widthCm: 120, depthCm: 35, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true, model: 'table' },
  // Storage
  { id: 'wardrobe', name: 'Wardrobe', shape: 'rect', widthCm: 150, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 200, showDirection: true },
  { id: 'bookshelf', name: 'Bookshelf', shape: 'rect', widthCm: 100, depthCm: 35, color: DEFAULT_PRESET_COLOR, heightCm: 180, showDirection: true },
  { id: 'wall-shelf', name: 'Wall Shelf', shape: 'rect', widthCm: 80, depthCm: 22, color: DEFAULT_PRESET_COLOR, heightCm: 18, elevationCm: 140, showDirection: true, model: 'wallShelf' },
  { id: 'wall-shelves', name: 'Wall Shelves', shape: 'rect', widthCm: 80, depthCm: 25, color: DEFAULT_PRESET_COLOR, heightCm: 110, elevationCm: 100, showDirection: true, model: 'wallShelf' },
  { id: 'chest-of-drawers', name: 'Chest of Drawers', shape: 'rect', widthCm: 80, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'sideboard', name: 'Sideboard', shape: 'rect', widthCm: 160, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'tv-unit', name: 'TV Unit', shape: 'rect', widthCm: 180, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 120, showDirection: true },
  { id: 'shoe-cabinet', name: 'Shoe Cabinet', shape: 'rect', widthCm: 80, depthCm: 30, color: DEFAULT_PRESET_COLOR, heightCm: 100, showDirection: true },
  { id: 'storage-seat', name: 'Storage Seat Cube', shape: 'rect', widthCm: 45, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 45, showDirection: true, model: 'storageSeat' },
  { id: 'toy-chest', name: 'Toy Chest', shape: 'rect', widthCm: 80, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 55, showDirection: true, model: 'toyChest' },
  { id: 'mirror-wardrobe', name: 'Mirror Wardrobe', shape: 'rect', widthCm: 100, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 210, showDirection: true, model: 'mirrorWardrobe' },
  // Kitchen
  { id: 'kitchen-counter', name: 'Kitchen Counter', shape: 'rect', widthCm: 240, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'base-cabinet-60', name: 'Base Cabinet 60', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'sink-unit', name: 'Sink Unit', shape: 'rect', widthCm: 80, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'cooker', name: 'Cooker', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'dishwasher', name: 'Dishwasher', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'kitchen-washing-machine', name: 'Kitchen Washing Machine', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true },
  { id: 'fridge', name: 'Fridge', shape: 'rect', widthCm: 60, depthCm: 65, color: DEFAULT_PRESET_COLOR, heightCm: 185, showDirection: true },
  { id: 'american-fridge', name: 'American Fridge', shape: 'rect', widthCm: 90, depthCm: 70, color: DEFAULT_PRESET_COLOR, heightCm: 180, showDirection: true },
  { id: 'kitchen-island', name: 'Kitchen Island', shape: 'rect', widthCm: 180, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 90 },
  { id: 'wall-cabinet', name: 'Wall Cabinet 60', shape: 'rect', widthCm: 60, depthCm: 35, color: DEFAULT_PRESET_COLOR, heightCm: 70, elevationCm: 145, showDirection: true, model: 'wallCabinet' },
  { id: 'wall-pegboard', name: 'Wall Pegboard', shape: 'rect', widthCm: 80, depthCm: 12, color: DEFAULT_PRESET_COLOR, heightCm: 60, elevationCm: 145, showDirection: true, model: 'pegboard' },
  { id: 'tall-unit', name: 'Tall Oven Unit', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 210, showDirection: true, model: 'tallUnit' },
  { id: 'tall-cabinet', name: 'Tall Base Cabinet', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 210, showDirection: true, model: 'tallCabinet' },
  { id: 'range-hood', name: 'Range Hood', shape: 'rect', widthCm: 60, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 70, elevationCm: 155, showDirection: true, model: 'rangeHood' },
  { id: 'corner-cabinet', name: 'Corner Cabinet', shape: 'rect', widthCm: 90, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true, model: 'counter' },
  { id: 'kitchen-trolley', name: 'Kitchen Trolley', shape: 'rect', widthCm: 45, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 85, model: 'kitchenTrolley' },
  { id: 'freezer', name: 'Freezer', shape: 'rect', widthCm: 60, depthCm: 65, color: DEFAULT_PRESET_COLOR, heightCm: 90, showDirection: true, model: 'appliance' },
  // Bathroom
  { id: 'bathtub', name: 'Bathtub', shape: 'rect', widthCm: 170, depthCm: 75, color: DEFAULT_PRESET_COLOR, heightCm: 60 },
  { id: 'shower-tray', name: 'Shower 90x90', shape: 'rect', widthCm: 90, depthCm: 90, color: DEFAULT_PRESET_COLOR, heightCm: 200 },
  { id: 'toilet', name: 'Toilet', shape: 'rect', widthCm: 38, depthCm: 70, color: DEFAULT_PRESET_COLOR, heightCm: 80, showDirection: true },
  { id: 'washbasin', name: 'Washbasin', shape: 'rect', widthCm: 60, depthCm: 46, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true },
  { id: 'double-washbasin', name: 'Double Washbasin', shape: 'rect', widthCm: 120, depthCm: 46, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true },
  { id: 'washing-machine', name: 'Washing Machine', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true },
  { id: 'dryer', name: 'Dryer', shape: 'rect', widthCm: 60, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true },
  { id: 'bidet', name: 'Bidet', shape: 'rect', widthCm: 38, depthCm: 55, color: DEFAULT_PRESET_COLOR, heightCm: 40, showDirection: true, model: 'bidet' },
  { id: 'towel-rail', name: 'Towel Rail', shape: 'rect', widthCm: 50, depthCm: 10, color: DEFAULT_PRESET_COLOR, heightCm: 80, elevationCm: 40, showDirection: true, model: 'towelRail' },
  { id: 'vanity-unit', name: 'Vanity Unit', shape: 'rect', widthCm: 80, depthCm: 46, color: DEFAULT_PRESET_COLOR, heightCm: 85, showDirection: true, model: 'vanityUnit' },
  { id: 'corner-bath', name: 'Corner Bath', shape: 'rect', widthCm: 140, depthCm: 140, color: DEFAULT_PRESET_COLOR, heightCm: 55, model: 'cornerBath' },
  { id: 'shower-screen', name: 'Shower Screen', shape: 'rect', widthCm: 90, depthCm: 5, color: DEFAULT_PRESET_COLOR, heightCm: 200, model: 'showerScreen' },
  // Rugs
  { id: 'rug', name: 'Rug', shape: 'rect', widthCm: 200, depthCm: 300, color: DEFAULT_PRESET_COLOR, heightCm: 1, layer: 'bottom' },
  { id: 'rug-160', name: 'Rug 160x230', shape: 'rect', widthCm: 160, depthCm: 230, color: DEFAULT_PRESET_COLOR, heightCm: 1, layer: 'bottom' },
  { id: 'round-rug', name: 'Round Rug', shape: 'circle', widthCm: 160, depthCm: 160, color: DEFAULT_PRESET_COLOR, heightCm: 1, layer: 'bottom' },
  // Living
  { id: 'tv', name: 'TV', shape: 'rect', widthCm: 120, depthCm: 25, color: DEFAULT_PRESET_COLOR, heightCm: 75, showDirection: true, model: 'tv' },
  { id: 'radiator', name: 'Radiator', shape: 'rect', widthCm: 80, depthCm: 10, color: DEFAULT_PRESET_COLOR, heightCm: 60, elevationCm: 15, showDirection: true, model: 'radiator' },
  { id: 'fireplace', name: 'Fireplace', shape: 'rect', widthCm: 120, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 110, showDirection: true, model: 'fireplace' },
  { id: 'piano', name: 'Upright Piano', shape: 'rect', widthCm: 150, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 125, showDirection: true, model: 'piano' },
  { id: 'grand-piano', name: 'Grand Piano', shape: 'rect', widthCm: 150, depthCm: 180, color: DEFAULT_PRESET_COLOR, heightCm: 100, showDirection: true, model: 'grandPiano' },
  // Office
  { id: 'l-desk', name: 'L-Shaped Desk', shape: 'rect', widthCm: 160, depthCm: 140, color: DEFAULT_PRESET_COLOR, heightCm: 75, showDirection: true, model: 'lDesk' },
  { id: 'monitor', name: 'Monitor', shape: 'rect', widthCm: 60, depthCm: 20, color: DEFAULT_PRESET_COLOR, heightCm: 45, elevationCm: 75, showDirection: true, model: 'monitor' },
  { id: 'filing-cabinet', name: 'Filing Cabinet', shape: 'rect', widthCm: 40, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 70, showDirection: true, model: 'filingCabinet' },
  { id: 'printer-stand', name: 'Printer Stand', shape: 'rect', widthCm: 50, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 65, showDirection: true, model: 'pedestal' },
  // Utility
  { id: 'coat-rack', name: 'Coat Rack', shape: 'circle', widthCm: 50, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 180, model: 'coatRack' },
  { id: 'boiler', name: 'Boiler', shape: 'rect', widthCm: 45, depthCm: 35, color: DEFAULT_PRESET_COLOR, heightCm: 75, elevationCm: 140, showDirection: true, model: 'boiler' },
  { id: 'ironing-board', name: 'Ironing Board', shape: 'rect', widthCm: 40, depthCm: 130, color: DEFAULT_PRESET_COLOR, heightCm: 90, model: 'ironingBoard' },
  { id: 'laundry-basket', name: 'Laundry Basket', shape: 'circle', widthCm: 45, depthCm: 45, color: DEFAULT_PRESET_COLOR, heightCm: 55, model: 'laundryBasket' },
  // Lighting
  { id: 'floor-lamp', name: 'Floor Lamp', shape: 'circle', widthCm: 40, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 160, model: 'floorLamp' },
  { id: 'table-lamp', name: 'Table Lamp', shape: 'circle', widthCm: 30, depthCm: 30, color: DEFAULT_PRESET_COLOR, heightCm: 50, model: 'tableLamp' },
  { id: 'pendant-light', name: 'Pendant Light', shape: 'circle', widthCm: 40, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 80, elevationCm: 170, model: 'pendantLight' },
  { id: 'ceiling-light', name: 'Ceiling Light', shape: 'circle', widthCm: 40, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 10, elevationCm: 240, model: 'ceilingLight' },
  { id: 'wall-light', name: 'Wall Light', shape: 'rect', widthCm: 20, depthCm: 20, color: DEFAULT_PRESET_COLOR, heightCm: 30, elevationCm: 170, showDirection: true, model: 'wallLight' },
  { id: 'chandelier', name: 'Chandelier', shape: 'circle', widthCm: 70, depthCm: 70, color: DEFAULT_PRESET_COLOR, heightCm: 70, elevationCm: 180, model: 'chandelier' },
  { id: 'track-light', name: 'Track Light', shape: 'rect', widthCm: 120, depthCm: 10, color: DEFAULT_PRESET_COLOR, heightCm: 20, elevationCm: 230, model: 'trackLight' },
  // Outdoor
  { id: 'garden-table', name: 'Garden Table', shape: 'rect', widthCm: 140, depthCm: 80, color: '#9c8669', heightCm: 75, model: 'table' },
  { id: 'garden-chair', name: 'Garden Chair', shape: 'rect', widthCm: 50, depthCm: 55, color: '#9c8669', heightCm: 85, showDirection: true, model: 'chair' },
  { id: 'outdoor-sofa', name: 'Outdoor Sofa', shape: 'rect', widthCm: 180, depthCm: 80, color: DEFAULT_PRESET_COLOR, heightCm: 75, showDirection: true, model: 'sofa' },
  { id: 'sun-lounger', name: 'Sun Lounger', shape: 'rect', widthCm: 65, depthCm: 190, color: DEFAULT_PRESET_COLOR, heightCm: 75, showDirection: true, model: 'sunLounger' },
  { id: 'parasol', name: 'Parasol', shape: 'circle', widthCm: 250, depthCm: 250, color: DEFAULT_PRESET_COLOR, heightCm: 240, model: 'parasol' },
  { id: 'barbecue', name: 'Barbecue', shape: 'rect', widthCm: 60, depthCm: 50, color: DEFAULT_PRESET_COLOR, heightCm: 100, model: 'barbecue' },
  { id: 'bicycle', name: 'Bicycle', shape: 'rect', widthCm: 175, depthCm: 60, color: DEFAULT_PRESET_COLOR, heightCm: 100, model: 'bicycle' },
  // Fitness
  { id: 'treadmill', name: 'Treadmill', shape: 'rect', widthCm: 80, depthCm: 180, color: DEFAULT_PRESET_COLOR, heightCm: 140, showDirection: true, model: 'treadmill' },
  { id: 'exercise-bike', name: 'Exercise Bike', shape: 'rect', widthCm: 55, depthCm: 110, color: DEFAULT_PRESET_COLOR, heightCm: 130, showDirection: true, model: 'exerciseBike' },
  // Decoration
  { id: 'plant', name: 'Plant', shape: 'circle', widthCm: 45, depthCm: 45, color: '#5b7a3e', heightCm: 100, model: 'plant' },
  { id: 'wall-mirror', name: 'Wall Mirror', shape: 'rect', widthCm: 60, depthCm: 3, color: DEFAULT_PRESET_COLOR, heightCm: 90, elevationCm: 100, showDirection: true, model: 'wallMirror' },
  { id: 'round-mirror', name: 'Round Mirror', shape: 'rect', widthCm: 60, depthCm: 3, color: DEFAULT_PRESET_COLOR, heightCm: 60, elevationCm: 120, showDirection: true, model: 'roundMirror' },
  { id: 'floor-mirror', name: 'Floor Mirror', shape: 'rect', widthCm: 60, depthCm: 40, color: DEFAULT_PRESET_COLOR, heightCm: 170, showDirection: true, model: 'floorMirror' },
  { id: 'man-idle', name: 'Man 180 (idle)', shape: 'rect', widthCm: 50, depthCm: 30, color: '#9c8669', heightCm: 180, showDirection: true, model: 'personStand' },
  { id: 'man-walk', name: 'Man 180 (walking)', shape: 'rect', widthCm: 50, depthCm: 70, color: '#9c8669', heightCm: 180, showDirection: true, model: 'personWalk' },
  { id: 'man-sit', name: 'Man 180 (sitting)', shape: 'rect', widthCm: 50, depthCm: 70, color: '#9c8669', heightCm: 137, showDirection: true, model: 'personSit' },
  { id: 'woman-idle', name: 'Woman 160 (idle)', shape: 'rect', widthCm: 45, depthCm: 28, color: '#9c8669', heightCm: 160, showDirection: true, model: 'personStand' },
  { id: 'woman-walk', name: 'Woman 160 (walking)', shape: 'rect', widthCm: 45, depthCm: 62, color: '#9c8669', heightCm: 160, showDirection: true, model: 'personWalk' },
  { id: 'woman-sit', name: 'Woman 160 (sitting)', shape: 'rect', widthCm: 45, depthCm: 62, color: '#9c8669', heightCm: 128, showDirection: true, model: 'personSit' },
  { id: 'child-idle', name: 'Child 100 (idle)', shape: 'rect', widthCm: 32, depthCm: 20, color: '#9c8669', heightCm: 100, showDirection: true, model: 'personStand' },
  { id: 'child-walk', name: 'Child 100 (walking)', shape: 'rect', widthCm: 32, depthCm: 40, color: '#9c8669', heightCm: 100, showDirection: true, model: 'personWalk' },
  { id: 'child-sit', name: 'Child 100 (sitting)', shape: 'rect', widthCm: 32, depthCm: 55, color: '#9c8669', heightCm: 55, showDirection: true, model: 'personSitFloor' },
]

/** Category of each built-in preset id, in list order: the preset list stays grouped by category. */
export const FURNITURE_CATEGORY_BY_ID: Record<string, string> = {
  bed: 'Beds',
  'single-bed': 'Beds',
  'bed-140': 'Beds',
  'bed-180': 'Beds',
  'baby-cot': 'Beds',
  'bedside-table': 'Beds',
  'bunk-bed': 'Beds',
  'changing-table': 'Beds',
  'dressing-table': 'Beds',
  sofa: 'Seating',
  armchair: 'Seating',
  'sofa-2': 'Seating',
  'corner-sofa': 'Seating',
  'dining-chair': 'Seating',
  'office-chair': 'Seating',
  recliner: 'Seating',
  'chaise-longue': 'Seating',
  ottoman: 'Seating',
  bench: 'Seating',
  'bar-stool': 'Seating',
  'dining-table': 'Tables',
  'round-table': 'Tables',
  'coffee-table': 'Tables',
  desk: 'Tables',
  'dining-table-4': 'Tables',
  'side-table': 'Tables',
  'extending-table': 'Tables',
  'console-table': 'Tables',
  wardrobe: 'Storage',
  bookshelf: 'Storage',
  'wall-shelf': 'Storage',
  'wall-shelves': 'Storage',
  'chest-of-drawers': 'Storage',
  sideboard: 'Storage',
  'tv-unit': 'Storage',
  'shoe-cabinet': 'Storage',
  'storage-seat': 'Storage',
  'toy-chest': 'Storage',
  'mirror-wardrobe': 'Storage',
  'kitchen-counter': 'Kitchen',
  'base-cabinet-60': 'Kitchen',
  'sink-unit': 'Kitchen',
  cooker: 'Kitchen',
  dishwasher: 'Kitchen',
  'kitchen-washing-machine': 'Kitchen',
  fridge: 'Kitchen',
  'american-fridge': 'Kitchen',
  'kitchen-island': 'Kitchen',
  'wall-cabinet': 'Kitchen',
  'wall-pegboard': 'Kitchen',
  'tall-unit': 'Kitchen',
  'tall-cabinet': 'Kitchen',
  'range-hood': 'Kitchen',
  'corner-cabinet': 'Kitchen',
  'kitchen-trolley': 'Kitchen',
  freezer: 'Kitchen',
  bathtub: 'Bathroom',
  'shower-tray': 'Bathroom',
  toilet: 'Bathroom',
  washbasin: 'Bathroom',
  'double-washbasin': 'Bathroom',
  'washing-machine': 'Bathroom',
  dryer: 'Bathroom',
  bidet: 'Bathroom',
  'towel-rail': 'Bathroom',
  'vanity-unit': 'Bathroom',
  'corner-bath': 'Bathroom',
  'shower-screen': 'Bathroom',
  rug: 'Rugs',
  'rug-160': 'Rugs',
  'round-rug': 'Rugs',
  tv: 'Living',
  radiator: 'Living',
  fireplace: 'Living',
  piano: 'Living',
  'grand-piano': 'Living',
  'l-desk': 'Office',
  monitor: 'Office',
  'filing-cabinet': 'Office',
  'printer-stand': 'Office',
  'coat-rack': 'Utility',
  boiler: 'Utility',
  'ironing-board': 'Utility',
  'laundry-basket': 'Utility',
  'floor-lamp': 'Lighting',
  'table-lamp': 'Lighting',
  'pendant-light': 'Lighting',
  'ceiling-light': 'Lighting',
  'wall-light': 'Lighting',
  chandelier: 'Lighting',
  'track-light': 'Lighting',
  'garden-table': 'Outdoor',
  'garden-chair': 'Outdoor',
  'outdoor-sofa': 'Outdoor',
  'sun-lounger': 'Outdoor',
  parasol: 'Outdoor',
  barbecue: 'Outdoor',
  bicycle: 'Outdoor',
  treadmill: 'Fitness',
  'exercise-bike': 'Fitness',
  plant: 'Decoration',
  'wall-mirror': 'Decoration',
  'round-mirror': 'Decoration',
  'floor-mirror': 'Decoration',
  'man-idle': 'Decoration',
  'man-walk': 'Decoration',
  'man-sit': 'Decoration',
  'woman-idle': 'Decoration',
  'woman-walk': 'Decoration',
  'woman-sit': 'Decoration',
  'child-idle': 'Decoration',
  'child-walk': 'Decoration',
  'child-sit': 'Decoration',
}
