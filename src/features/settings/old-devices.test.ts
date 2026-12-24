import { expect, it } from 'vitest'
import { removeTexts, type OldDevice } from './old-devices'

const device = (id: string, more: Partial<OldDevice> = {}): OldDevice => ({ id, label: '', added: new Date(2026, 11, 24, 20).getTime(), noGroup: false, ...more })
const texts = (...devices: OldDevice[]) => [...removeTexts('Tobin', devices)]

it('tells a player’s old devices apart by label, by the missing group, else by the day', () => {
  expect(texts(device('a', { label: 'tablet', noGroup: true }), device('b', { noGroup: true, added: device('').added + 1 }), device('c', { added: device('').added + 2 }))).toEqual([
    ['a', 'Remove Tobin’s tablet'], ['b', 'Remove: didn’t get the group'], ['c', 'Remove: added Thu 24 Dec'],
  ])
})

it('numbers the ones that would read the same, the oldest first', () => {
  const { added } = device('')
  expect(texts(device('late', { noGroup: true, added: added + 5 }), device('early', { noGroup: true }), device('c', { added: added + 9 }))).toEqual([
    ['early', 'Remove: didn’t get the group (1)'], ['late', 'Remove: didn’t get the group (2)'], ['c', 'Remove: added Thu 24 Dec'],
  ])
})
