// Model choices of a furniture item (3D solid and 2D plan symbol), for the model dropdowns of the
// Inspect card and the custom shape form. An item with no stored model shows the model that
// furnitureArchetype (src/features/view3d/furnitureSolids.ts) picks from its preset, name and size.
//
// The dropdown is grouped by room, in the order of the furniture panel, and each group is sorted
// A -> Z. The category of a model is stored on its entry, so this file is the one source of truth.
import type { FurnitureModel } from '../../model/types'
import type { SelectOption, SelectOptionGroup } from '../../shell/panel/SelectField'
import { isFurnitureModel } from '../view3d/furnitureSolids'

/** Model categories in dropdown order: the order of the furniture panel. */
export const FURNITURE_MODEL_CATEGORIES = [
  'Beds',
  'Seating',
  'Tables',
  'Storage',
  'Kitchen',
  'Bathroom',
  'Rugs',
  'Living',
  'Office',
  'Utility',
  'Lighting',
  'Outdoor',
  'Fitness',
  'Decoration',
  'Other',
] as const

export type FurnitureModelCategory = (typeof FURNITURE_MODEL_CATEGORIES)[number]

/** Human label and category of each model. The groups below are built from this list. */
export const FURNITURE_MODEL_LABELS: readonly {
  value: FurnitureModel
  label: string
  category: FurnitureModelCategory
}[] = [
  // Beds
  { value: 'cot', label: 'Baby cot', category: 'Beds' },
  { value: 'bed', label: 'Bed', category: 'Beds' },
  { value: 'pedestal', label: 'Bedside table', category: 'Beds' },
  { value: 'bunkBed', label: 'Bunk bed', category: 'Beds' },
  { value: 'changingTable', label: 'Changing table', category: 'Beds' },
  { value: 'dressingTable', label: 'Dressing table', category: 'Beds' },
  // Seating
  { value: 'barStool', label: 'Bar stool', category: 'Seating' },
  { value: 'bench', label: 'Bench', category: 'Seating' },
  { value: 'chair', label: 'Chair', category: 'Seating' },
  { value: 'chaiseLongue', label: 'Chaise longue', category: 'Seating' },
  { value: 'cornerSofa', label: 'Corner sofa', category: 'Seating' },
  { value: 'officeChair', label: 'Office chair', category: 'Seating' },
  { value: 'ottoman', label: 'Ottoman / pouf', category: 'Seating' },
  { value: 'recliner', label: 'Recliner', category: 'Seating' },
  { value: 'sofa', label: 'Sofa / armchair', category: 'Seating' },
  // Tables
  { value: 'desk', label: 'Desk', category: 'Tables' },
  { value: 'roundTable', label: 'Round table', category: 'Tables' },
  { value: 'table', label: 'Table', category: 'Tables' },
  // Storage
  { value: 'bookshelf', label: 'Bookshelf', category: 'Storage' },
  { value: 'wallShelf', label: 'Wall shelf', category: 'Storage' },
  { value: 'lowStorage', label: 'Chest / sideboard', category: 'Storage' },
  { value: 'mirrorWardrobe', label: 'Mirror wardrobe', category: 'Storage' },
  { value: 'toyChest', label: 'Toy chest', category: 'Storage' },
  { value: 'tvUnit', label: 'TV unit', category: 'Storage' },
  { value: 'tallStorage', label: 'Wardrobe / tall cabinet', category: 'Storage' },
  { value: 'storageSeat', label: 'Storage seat cube (drawer)', category: 'Storage' },
  // Kitchen
  { value: 'americanFridge', label: 'American fridge', category: 'Kitchen' },
  { value: 'cooker', label: 'Cooker', category: 'Kitchen' },
  { value: 'appliance', label: 'Fridge / dishwasher', category: 'Kitchen' },
  { value: 'counter', label: 'Kitchen counter', category: 'Kitchen' },
  { value: 'kitchenTrolley', label: 'Kitchen trolley', category: 'Kitchen' },
  { value: 'rangeHood', label: 'Range hood', category: 'Kitchen' },
  { value: 'sink', label: 'Sink unit', category: 'Kitchen' },
  { value: 'tallUnit', label: 'Tall unit (oven)', category: 'Kitchen' },
  { value: 'tallCabinet', label: 'Tall cabinet (no oven)', category: 'Kitchen' },
  { value: 'wallCabinet', label: 'Wall cabinet', category: 'Kitchen' },
  { value: 'pegboard', label: 'Pegboard', category: 'Kitchen' },
  // Bathroom
  { value: 'bathtub', label: 'Bathtub', category: 'Bathroom' },
  { value: 'bidet', label: 'Bidet', category: 'Bathroom' },
  { value: 'cornerBath', label: 'Corner bath', category: 'Bathroom' },
  { value: 'shower', label: 'Shower', category: 'Bathroom' },
  { value: 'showerScreen', label: 'Shower screen', category: 'Bathroom' },
  { value: 'toilet', label: 'Toilet', category: 'Bathroom' },
  { value: 'vanityUnit', label: 'Vanity unit', category: 'Bathroom' },
  { value: 'basin', label: 'Washbasin', category: 'Bathroom' },
  { value: 'drumAppliance', label: 'Washing machine / dryer', category: 'Bathroom' },
  { value: 'towelRail', label: 'Towel rail', category: 'Bathroom' },
  // Rugs
  { value: 'rug', label: 'Rug', category: 'Rugs' },
  // Living
  { value: 'fireplace', label: 'Fireplace', category: 'Living' },
  { value: 'grandPiano', label: 'Grand piano', category: 'Living' },
  { value: 'radiator', label: 'Radiator', category: 'Living' },
  { value: 'tv', label: 'TV', category: 'Living' },
  { value: 'piano', label: 'Upright piano', category: 'Living' },
  // Office
  { value: 'filingCabinet', label: 'Filing cabinet', category: 'Office' },
  { value: 'lDesk', label: 'L-shaped desk', category: 'Office' },
  { value: 'monitor', label: 'Monitor', category: 'Office' },
  // Utility
  { value: 'boiler', label: 'Boiler', category: 'Utility' },
  { value: 'coatRack', label: 'Coat rack', category: 'Utility' },
  { value: 'ironingBoard', label: 'Ironing board', category: 'Utility' },
  { value: 'laundryBasket', label: 'Laundry basket', category: 'Utility' },
  // Lighting
  { value: 'ceilingLight', label: 'Ceiling light', category: 'Lighting' },
  { value: 'chandelier', label: 'Chandelier', category: 'Lighting' },
  { value: 'floorLamp', label: 'Floor lamp', category: 'Lighting' },
  { value: 'pendantLight', label: 'Pendant light', category: 'Lighting' },
  { value: 'tableLamp', label: 'Table lamp', category: 'Lighting' },
  { value: 'trackLight', label: 'Track light', category: 'Lighting' },
  { value: 'wallLight', label: 'Wall light', category: 'Lighting' },
  // Outdoor
  { value: 'barbecue', label: 'Barbecue', category: 'Outdoor' },
  { value: 'bicycle', label: 'Bicycle', category: 'Outdoor' },
  { value: 'parasol', label: 'Parasol', category: 'Outdoor' },
  { value: 'sunLounger', label: 'Sun lounger', category: 'Outdoor' },
  // Fitness
  { value: 'exerciseBike', label: 'Exercise bike', category: 'Fitness' },
  { value: 'treadmill', label: 'Treadmill', category: 'Fitness' },
  // Decoration
  { value: 'floorMirror', label: 'Floor mirror (cheval)', category: 'Decoration' },
  { value: 'roundMirror', label: 'Round mirror', category: 'Decoration' },
  { value: 'wallMirror', label: 'Wall mirror', category: 'Decoration' },
  { value: 'personSit', label: 'Person sitting (chair)', category: 'Decoration' },
  { value: 'personSitFloor', label: 'Person sitting (floor)', category: 'Decoration' },
  { value: 'personStand', label: 'Person standing', category: 'Decoration' },
  { value: 'personWalk', label: 'Person walking', category: 'Decoration' },
  { value: 'plant', label: 'Plant', category: 'Decoration' },
  // Other
  { value: 'box', label: 'Plain box (rect / circle)', category: 'Other' },
]

/** Label of one model. */
export function furnitureModelLabel(model: FurnitureModel): string {
  return FURNITURE_MODEL_LABELS.find((m) => m.value === model)?.label ?? model
}

/** A -> Z order of two options, ignoring case and accents. */
const byLabel = (a: SelectOption, b: SelectOption): number =>
  a.label.localeCompare(b.label, 'en', { sensitivity: 'base' })

/** Dropdown options: one group per category, in panel order, each sorted A -> Z. */
export const FURNITURE_MODEL_GROUPS: readonly SelectOptionGroup[] = FURNITURE_MODEL_CATEGORIES.map(
  (group) => ({
    group,
    options: FURNITURE_MODEL_LABELS.filter((m) => m.category === group)
      .map(({ value, label }) => ({ value, label }))
      .sort(byLabel),
  }),
)

/** Dropdown value to stored model: an unknown value gives undefined. */
export function modelFromSelect(value: string): FurnitureModel | undefined {
  return isFurnitureModel(value) ? value : undefined
}
