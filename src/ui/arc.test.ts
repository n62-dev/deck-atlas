import { expect, it } from 'vitest'
import { arc } from './arc'

it('takes the long way round past half a circle: the turn mark of three teammates in Archenemy', () => {
  expect(arc(10, -45, 45)).toBe('M-7.07 -7.07A10 10 0 0 1 7.07 -7.07')
  expect(arc(10, -135, 135)).toBe('M-7.07 7.07A10 10 0 1 1 7.07 7.07')
})
