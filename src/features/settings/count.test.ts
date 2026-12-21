import { expect, it } from 'vitest'
import { count } from './count'

it('says one and many', () => {
  expect([count(0, 'edit'), count(1, 'edit'), count(2, 'edit'), count(1, 'was', 'were')]).toEqual(['0 edits', '1 edit', '2 edits', '1 was'])
})
