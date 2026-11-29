import { expect, it } from 'vitest'
import { createDefaultProject } from '../../model/schema'
import { duplicateSuffixes, isEmptyPlan, listLocalPlans, planCounts } from './plans'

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

it('adds no suffix to unique names', () => {
  expect(duplicateSuffixes([{ title: 'A', time: '2026-01-01T00:00:00Z' }, { title: 'B', time: '2026-01-02T00:00:00Z' }])).toEqual(['', ''])
})

it('numbers equal names from the oldest, keeping the list order', () => {
  const list = [
    { title: 'Untitled project', time: '2026-03-01T00:00:00Z' },
    { title: 'Joinville', time: '2026-02-01T00:00:00Z' },
    { title: 'untitled project ', time: '2026-01-01T00:00:00Z' },
    { title: 'Untitled project', time: '2026-02-01T00:00:00Z' },
  ]
  expect(duplicateSuffixes(list)).toEqual([' · 3', '', ' · 1', ' · 2'])
})

it('counts floors and rooms', () => {
  expect(planCounts(1, 1)).toBe('1 floor · 1 room')
  expect(planCounts(2, 0)).toBe('2 floors · 0 rooms')
})
