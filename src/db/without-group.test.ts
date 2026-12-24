import { expect, it } from 'vitest'
import { fakeStorage } from './test-phones'
import { clearWithoutGroup, forgetWithoutGroup, markWithoutGroup, withoutGroup } from './without-group'

it('remembers the devices that never got the group, for each group, until they got it or the group is left', () => {
  const storage = fakeStorage()
  expect(withoutGroup('a', storage)).toEqual([])
  markWithoutGroup('a', 'one', storage)
  markWithoutGroup('a', 'two', storage)
  markWithoutGroup('a', 'two', storage)
  expect(withoutGroup('a', storage)).toEqual(['one', 'two'])
  expect(withoutGroup('b', storage)).toEqual([])
  clearWithoutGroup('a', ['one', 'else'], storage)
  expect(withoutGroup('a', storage)).toEqual(['two'])
  clearWithoutGroup('a', ['two'], storage)
  expect(storage.items).toEqual({})
  markWithoutGroup('a', 'one', storage)
  forgetWithoutGroup('a', storage)
  expect(storage.items).toEqual({})
})

it('is empty with no storage, or with anything but a list in it', () => {
  expect(withoutGroup('a', undefined)).toEqual([])
  for (const text of ['nonsense', '{}', 'null']) expect(withoutGroup('a', fakeStorage({ 'deck-atlas-without-group-a': text }))).toEqual([])
  markWithoutGroup('a', 'one', undefined)
})
