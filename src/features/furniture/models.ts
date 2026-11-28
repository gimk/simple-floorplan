// Model choices of a furniture item (3D solid and 2D plan symbol), for the model dropdowns of the
// Inspect card and the custom shape form. An item with no stored model shows the model that
// furnitureArchetype (src/features/view3d/furnitureSolids.ts) picks from its preset, name and size.
import type { FurnitureModel } from '../../model/types'
import type { SelectOption } from '../../shell/panel/SelectField'
import { isFurnitureModel } from '../view3d/furnitureSolids'

/** Human label of each model, in the order of the dropdown (grouped by room). */
export const FURNITURE_MODEL_LABELS: readonly { value: FurnitureModel; label: string }[] = [
  { value: 'bed', label: 'Bed' },
  { value: 'bunkBed', label: 'Bunk bed' },
  { value: 'cot', label: 'Baby cot' },
  { value: 'changingTable', label: 'Changing table' },
  { value: 'dressingTable', label: 'Dressing table' },
  { value: 'pedestal', label: 'Bedside table' },
  { value: 'sofa', label: 'Sofa / armchair' },
  { value: 'cornerSofa', label: 'Corner sofa' },
  { value: 'recliner', label: 'Recliner' },
  { value: 'chaiseLongue', label: 'Chaise longue' },
  { value: 'chair', label: 'Chair' },
  { value: 'officeChair', label: 'Office chair' },
  { value: 'ottoman', label: 'Ottoman / pouf' },
  { value: 'bench', label: 'Bench' },
  { value: 'barStool', label: 'Bar stool' },
  { value: 'table', label: 'Table' },
  { value: 'roundTable', label: 'Round table' },
  { value: 'desk', label: 'Desk' },
  { value: 'lDesk', label: 'L-shaped desk' },
  { value: 'monitor', label: 'Monitor' },
  { value: 'tallStorage', label: 'Wardrobe / tall cabinet' },
  { value: 'mirrorWardrobe', label: 'Mirror wardrobe' },
  { value: 'bookshelf', label: 'Bookshelf' },
  { value: 'lowStorage', label: 'Chest / sideboard' },
  { value: 'filingCabinet', label: 'Filing cabinet' },
  { value: 'tvUnit', label: 'TV unit' },
  { value: 'tv', label: 'TV' },
  { value: 'radiator', label: 'Radiator' },
  { value: 'fireplace', label: 'Fireplace' },
  { value: 'piano', label: 'Upright piano' },
  { value: 'grandPiano', label: 'Grand piano' },
  { value: 'counter', label: 'Kitchen counter' },
  { value: 'wallCabinet', label: 'Wall cabinet' },
  { value: 'tallUnit', label: 'Tall unit (oven)' },
  { value: 'rangeHood', label: 'Range hood' },
  { value: 'kitchenTrolley', label: 'Kitchen trolley' },
  { value: 'sink', label: 'Sink unit' },
  { value: 'cooker', label: 'Cooker' },
  { value: 'appliance', label: 'Fridge / dishwasher' },
  { value: 'americanFridge', label: 'American fridge' },
  { value: 'drumAppliance', label: 'Washing machine / dryer' },
  { value: 'bathtub', label: 'Bathtub' },
  { value: 'cornerBath', label: 'Corner bath' },
  { value: 'shower', label: 'Shower' },
  { value: 'showerScreen', label: 'Shower screen' },
  { value: 'toilet', label: 'Toilet' },
  { value: 'bidet', label: 'Bidet' },
  { value: 'basin', label: 'Washbasin' },
  { value: 'vanityUnit', label: 'Vanity unit' },
  { value: 'towelRail', label: 'Towel rail' },
  { value: 'boiler', label: 'Boiler' },
  { value: 'ironingBoard', label: 'Ironing board' },
  { value: 'laundryBasket', label: 'Laundry basket' },
  { value: 'coatRack', label: 'Coat rack' },
  { value: 'floorLamp', label: 'Floor lamp' },
  { value: 'tableLamp', label: 'Table lamp' },
  { value: 'pendantLight', label: 'Pendant light' },
  { value: 'ceilingLight', label: 'Ceiling light' },
  { value: 'wallLight', label: 'Wall light' },
  { value: 'chandelier', label: 'Chandelier' },
  { value: 'trackLight', label: 'Track light' },
  { value: 'sunLounger', label: 'Sun lounger' },
  { value: 'parasol', label: 'Parasol' },
  { value: 'barbecue', label: 'Barbecue' },
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'treadmill', label: 'Treadmill' },
  { value: 'exerciseBike', label: 'Exercise bike' },
  { value: 'rug', label: 'Rug' },
  { value: 'plant', label: 'Plant' },
  { value: 'personStand', label: 'Person standing' },
  { value: 'personWalk', label: 'Person walking' },
  { value: 'personSit', label: 'Person sitting (chair)' },
  { value: 'personSitFloor', label: 'Person sitting (floor)' },
  { value: 'box', label: 'Plain box (rect / circle)' },
]

/** Label of one model. */
export function furnitureModelLabel(model: FurnitureModel): string {
  return FURNITURE_MODEL_LABELS.find((m) => m.value === model)?.label ?? model
}

/** Dropdown options: every model. */
export const FURNITURE_MODEL_OPTIONS: readonly SelectOption[] = FURNITURE_MODEL_LABELS

/** Dropdown value to stored model: an unknown value gives undefined. */
export function modelFromSelect(value: string): FurnitureModel | undefined {
  return isFurnitureModel(value) ? value : undefined
}
