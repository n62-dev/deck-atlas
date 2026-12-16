import { expect, it } from 'vitest'
import { readStored } from '../../src/core/merge'
import { madeUpGroup } from './made-up-group'

it('makes records that every phone takes in, the same every time', () => {
  const group = madeUpGroup(200)
  expect(group).toHaveLength(10 + 60 + 200)
  for (const record of group) expect(readStored(JSON.parse(JSON.stringify(record)))).toEqual(record)
  expect(madeUpGroup(200)).toEqual(group)
})
