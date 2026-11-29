import { expect, it } from 'vitest'
import { createDefaultProject } from '../../model/schema'
import { isEmptyPlan, listLocalPlans } from './plans'

it('a new default plan is empty', () => {
  expect(isEmptyPlan(createDefaultProject())).toBe(true)
})

it('a plan with a room is not empty', () => {
  const doc = createDefaultProject()
  doc.artboards[0].rooms.push({ id: 'r', name: 'R', vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] } as never)
  expect(isEmptyPlan(doc)).toBe(false)
})

it('the local list is empty without IndexedDB', async () => {
  expect(await listLocalPlans()).toEqual([])
})
