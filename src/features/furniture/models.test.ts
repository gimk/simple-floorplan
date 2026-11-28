// Model dropdown data: one group per category, category order = the furniture panel order, and the
// options of each group sorted A -> Z. The categories live on FURNITURE_MODEL_LABELS, so the groups
// and the labels cannot drift apart.
import { describe, expect, it } from 'vitest'
import { FURNITURE_MODELS } from '../../model/types'
import {
  FURNITURE_MODEL_CATEGORIES,
  FURNITURE_MODEL_GROUPS,
  FURNITURE_MODEL_LABELS,
  furnitureModelLabel,
  modelFromSelect,
} from './models'

/** Every option of every group, in dropdown order. */
const allOptions = () => FURNITURE_MODEL_GROUPS.flatMap((g) => g.options.map((o) => o.value))

describe('groups of the model dropdown', () => {
  it('uses the panel order as the category order', () => {
    expect(FURNITURE_MODEL_GROUPS.map((g) => g.group)).toEqual([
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
    ])
    expect(FURNITURE_MODEL_GROUPS.map((g) => g.group)).toEqual([...FURNITURE_MODEL_CATEGORIES])
  })

  it('gives no empty group', () => {
    for (const group of FURNITURE_MODEL_GROUPS) expect(group.options.length, group.group).toBeGreaterThan(0)
  })

  it('puts every model of FURNITURE_MODELS in exactly one group', () => {
    const counts = new Map<string, number>()
    for (const value of allOptions()) counts.set(value, (counts.get(value) ?? 0) + 1)
    for (const model of FURNITURE_MODELS) expect(counts.get(model), model).toBe(1)
    // No extra id: the groups hold the models of the data model and nothing else.
    expect(counts.size).toBe(FURNITURE_MODELS.length)
  })

  it('sorts the labels of each group A -> Z', () => {
    const sorted = (labels: string[]) =>
      [...labels].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    for (const group of FURNITURE_MODEL_GROUPS) {
      const labels = group.options.map((o) => o.label)
      expect(labels, group.group).toEqual(sorted(labels))
    }
  })

  it('keeps the label of each model of FURNITURE_MODEL_LABELS', () => {
    expect(FURNITURE_MODEL_LABELS).toHaveLength(FURNITURE_MODELS.length)
    for (const entry of FURNITURE_MODEL_LABELS) {
      const group = FURNITURE_MODEL_GROUPS.find((g) => g.group === entry.category)
      expect(group?.options.find((o) => o.value === entry.value)?.label, entry.value).toBe(entry.label)
      expect(furnitureModelLabel(entry.value)).toBe(entry.label)
    }
    // "Baby cot" sorts before "Bed" but after nothing else: a spot check of the A -> Z order.
    expect(FURNITURE_MODEL_GROUPS[0].options.map((o) => o.label)).toEqual([
      'Baby cot',
      'Bed',
      'Bedside table',
      'Bunk bed',
      'Changing table',
      'Dressing table',
    ])
  })

  it('still lets the select value give a stored model', () => {
    expect(modelFromSelect('bunkBed')).toBe('bunkBed')
    expect(modelFromSelect('nope')).toBeUndefined()
  })
})
