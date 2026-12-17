import { expect, it } from 'vitest'
import { allows, type Kind } from './fields'
import { readStored } from './merge'

/** What another phone may send: for each limit the last value allowed and the first refused, so a limit can't move either way unnoticed. */

const text = (length: number) => 'x'.repeat(length)
const seat = (side: number) => ({ player: 'players/a', deck: 'decks/a', side })
const result = (sides: number[], winners = [0]) => ({ type: 'free-for-all', seats: sides.map(seat), winners, firstSeat: null, direction: null })
const mix = { aggro: 25, control: 25, combo: 25, midrange: 25 }
const life = (fields: object) => [{ kind: 'life', at: 0, seat: 0, delta: -3, ...fields }]

const LIMITS: [kind: Kind, field: string, allowed: unknown[], refused: unknown[]][] = [
  ['players', 'name', ['x', text(40)], ['', ' ', text(41)]],
  ['group', 'name', ['x', text(40), 'Café Ümlaut'], ['', ' ', text(41), null]],
  // Empty only once a deck without games is deleted for good and wiped.
  ['decks', 'commander', ['x', text(120), ''], [' ', text(121)]],
  ['decks', 'goneAt', [null, 0, Number.MAX_SAFE_INTEGER], [-1, 1.5, '']],
  ['decks', 'secondCommander', ['', text(120)], [text(121)]],
  ['decks', 'label', ['', text(40)], [text(41)]],
  ['decks', 'bracket', [null, 1, 5], [0, 6, 2.5]],
  ['decks', 'mix', [null, mix, { ...mix, aggro: 100, control: 0, combo: 0, midrange: 0 }],
    [{ ...mix, aggro: 24 }, { ...mix, extra: 0 }, { ...mix, control: 24.5, combo: 25.5 }]],
  ['decks', 'deckUrl', ['', 'https://a', 'http://a/b?c'],
    ['xhttps://a', 'https://a b', 'javascript:x//http://a', 'https://', 'https://a\n']],
  ['games', 'note', ['', text(2000)], [text(2001)]],
  ['games', 'winningMove', ['', text(200)], [text(201)]],
  ['games', 'turns', [null, 1, 999], [0, 1000]],
  ['games', 'startingLife', [null, 1, 9999], [0, 10000]],
  ['games', 'playedAt', [0, Number.MAX_SAFE_INTEGER], [-1, 1.5, null]],
  ['games', 'result', [result([0, 1]), result([0, 1, 2, 3, 4, 5, 6, 7]), result([0, 0, 1, 1], [0, 1])],
    [result([0]), result([0, 0]), result([0, 1, 2, 3, 4, 5, 6, 7, 0]), result([0, 8]), result([0, 1], [1, 0]), result([0, 1], [])]],
  ['games', 'timeline', [null, [], life({ delta: 9999 }), life({ delta: -9999 }), life({ seat: 7 })],
    [life({ delta: 10000 }), life({ delta: -10000 }), life({ at: -1 }), life({ seat: 8 }), life({ extra: 1 })]],
]

it.each(LIMITS)('%s: %s takes what it should and refuses the rest', (kind, field, allowed, refused) => {
  expect(allowed.filter(value => !allows(kind, field, value))).toEqual([])
  expect(refused.filter(value => allows(kind, field, value))).toEqual([])
})

it('takes ids of up to 100 letters', () => {
  const player = (id: string) => ({ id, name: 'Anna', edits: {} })
  expect(readStored(player(`players/${text(92)}`))).not.toBeNull()
  expect(readStored(player(`players/${text(93)}`))).toBeNull()
})

it('takes only one record of the group, `group/this`', () => {
  expect(readStored({ id: 'group/this', name: 'Friday table', edits: {} })).toMatchObject({ name: 'Friday table' })
  expect(readStored({ id: 'group/other', name: 'Friday table', edits: {} })).toBeNull()
  expect(readStored({ id: 'group/this', name: '', edits: {} })).toBeNull()
})
