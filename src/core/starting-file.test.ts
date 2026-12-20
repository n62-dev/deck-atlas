import { expect, it } from 'vitest'
import { readStartingFile, STARTING_FORMAT, MAX_START_RECORDS } from './starting-file'

// Made-up data only.
const NOW = 1_800_000_000_000
const RESULT = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }
const file = (records: unknown[] = []) => ({
  format: STARTING_FORMAT, suite: 1,
  records: [
    { id: 'players/ada', time: NOW - 5, fields: { name: 'Ada' } },
    { id: 'decks/old1', time: NOW - 4, fields: { player: 'players/ada', commander: 'Made-up Commander', goneAt: null } },
    { id: 'games/g1', time: NOW - 3, fields: { result: RESULT, playedAt: NOW - 9 } },
    { id: 'group/this', time: NOW - 2, fields: { name: 'Table' } },
    ...records,
  ],
})

it('reads a starting file, in id order, with the fields in order, and keeps ids from before the move', () => {
  const read = readStartingFile(JSON.parse(JSON.stringify(file())), NOW)!
  expect(read.records.map(({ id }) => id)).toEqual(['decks/old1', 'games/g1', 'group/this', 'players/ada'])
  expect(Object.keys(read.records[0].fields)).toEqual(['commander', 'goneAt', 'player'])
  expect(readStartingFile(file(), NOW)).toEqual(readStartingFile({ ...file(), records: [...file().records].reverse() }, NOW))
})

it('turns down a file that is not one, with no throw', () => {
  const bad = [
    null, 'x', [], {}, { ...file(), format: 'other' }, { ...file(), suite: 0 }, { ...file(), suite: 1.5 }, { ...file(), records: {} },
    { ...file(), records: 'x' },
  ]
  for (const one of bad) expect(readStartingFile(one, NOW)).toBeNull()
  const record = (entry: unknown) => readStartingFile(file([entry]), NOW)
  for (const entry of [
    null, 5, { id: 'players/ada', time: 1, fields: { name: 'Twice' } }, { id: 'things/x', time: 1, fields: {} }, { id: 'x'.repeat(101), time: 1, fields: {} },
    { id: 'players/x', time: NOW + 1, fields: { name: 'Future' } }, { id: 'players/x', time: -1, fields: { name: 'x' } }, { id: 'players/x', time: 1.5, fields: { name: 'x' } },
    { id: 'players/x', time: 1, fields: { name: 'x', phones: { a: true } } }, { id: 'players/x', time: 1, fields: { name: 'x', edits: {} } },
    { id: 'players/x', time: 1, fields: { name: 'x', id: 'players/y' } }, { id: 'players/x', time: 1, fields: {} }, { id: 'players/x', time: 1 },
    { id: 'decks/x', time: 1, fields: { player: 'players/ada' } }, { id: 'decks/x', time: 1, fields: { player: 'decks/a', commander: 'c' } },
    { id: 'games/x', time: 1, fields: { result: { ...RESULT, winners: [] }, playedAt: 1 } },
    { id: 'players/x', time: 1, fields: { name: 'x', byOwner: true } }, { id: 'players/x', time: 1, fields: ['name'] },
  ]) expect(record(entry), JSON.stringify(entry)).toBeNull()
})

it('has a limit on the number of records', () => {
  const many = { ...file(), records: Array.from({ length: MAX_START_RECORDS + 1 }, (_, i) => ({ id: `players/p${i}`, time: 1, fields: { name: 'x' } })) }
  expect(readStartingFile(many, NOW)).toBeNull()
})
