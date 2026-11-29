import { expect, it } from 'vitest'
import { isDoubleTap, isTap } from './doubleTap'

it('a short still touch is a tap', () => {
  expect(isTap({ t: 0, x: 10, y: 10 }, { t: 120, x: 12, y: 11 })).toBe(true)
})

it('a long or moving touch is not a tap', () => {
  expect(isTap({ t: 0, x: 10, y: 10 }, { t: 900, x: 10, y: 10 })).toBe(false)
  expect(isTap({ t: 0, x: 10, y: 10 }, { t: 100, x: 40, y: 10 })).toBe(false)
})

it('two close taps are a double tap', () => {
  expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 200, x: 110, y: 104 })).toBe(true)
})

it('slow or far taps are not a double tap', () => {
  expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 700, x: 100, y: 100 })).toBe(false)
  expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 100, x: 300, y: 100 })).toBe(false)
  expect(isDoubleTap(null, { t: 100, x: 0, y: 0 })).toBe(false)
})
