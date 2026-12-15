import { afterEach, expect, it, vi } from 'vitest'
import { mergeFinder } from '../core/merged-into'
import { ranking, resultsOf } from '../core/ranking'
import { openDatabase, type Database } from './database'
import { create, edit } from './edit'
import { receive } from './receive'
import {
  at, conflictsOn, enteredGame, exchange, expectOn, fileOf, phone, phones, send, sharedDeck, shown, values,
} from './test-phones'

/*
 * The examples under "Conflict rules" in docs/data-and-sync.md, by their number. 18 is tested as far as it goes without files.
 */

afterEach(() => vi.useRealTimers())

/** How many games each player has in the ranking. */
async function played(db: Database) {
  const results = resultsOf(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
  return Object.fromEntries(ranking(results, result => result.player).map(row => [row.id, row.games]))
}

it('1: two edits without knowing of each other: the newest, and a conflict', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  at('20:00', '2026-12-18')
  await edit(a, deck, { bracket: 3 })
  at('20:00', '2026-12-20')
  await edit(b, deck, { bracket: 4 })

  expect(await send(a, b)).toMatchObject({ added: [], changed: [] })
  const summary = await send(b, a)
  expect(summary.changed).toEqual([deck])
  expect(values(summary.conflicts)).toEqual([['bracket', 4, 3]])
  await expectOn([a, b], deck, { bracket: 4, conflicts: [['bracket', 4, 3]] })
})

it('2: an edit that knows the other one: no conflict', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await edit(a, deck, { bracket: 3 })
  await send(a, b)
  await edit(b, deck, { bracket: 4 })
  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 4, conflicts: [] })
})

it('3: picking the other value settles the conflict everywhere', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await edit(a, deck, { bracket: 3 })
  at('22:00')
  await edit(b, deck, { bracket: 4 })
  await exchange(a, b)
  await edit(a, deck, { bracket: 3 })
  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 3, conflicts: [] })
})

it('4: edits to different fields are both kept', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await edit(a, deck, { label: 'Karn' })
  await edit(b, deck, { bracket: 4 })
  await exchange(a, b)
  for (const db of [a, b]) expect(await db.decks.get(deck)).toMatchObject({ label: 'Karn', bracket: 4 })
  await expectOn([a, b], deck, { bracket: 4, conflicts: [] })
})

it('5: the same value twice is no conflict', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await edit(a, deck, { bracket: 4, mix: { aggro: 10, control: 20, combo: 30, midrange: 40 } })
  await edit(b, deck, { bracket: 4, mix: { midrange: 40, combo: 30, control: 20, aggro: 10 } })
  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 4, conflicts: [] })
})

it('6: an edit beats what its author knew, even when their clock is slow', async () => {
  const [a, b] = await phones(2)
  at('19:00')
  const deck = await sharedDeck(a, b)
  at('20:10')
  await edit(b, deck, { bracket: 3 })
  at('20:00')
  await send(b, a)
  await edit(a, deck, { bracket: 4 })
  await exchange(a, b)

  await expectOn([a, b], deck, { bracket: 4, conflicts: [] })
  const newest = await b.changes.orderBy('time').last()
  expect(newest).toMatchObject({ value: 4, time: new Date('2026-12-18T20:10:00.001').getTime() })
})

it('7: a change dated a year ahead is left out, everything else is imported', async () => {
  const [a, b] = await phones(2)
  at('20:00')
  const deck = await sharedDeck(a, b)
  await edit(b, deck, { label: 'Karn' })
  at('20:00', '2027-12-18')
  await edit(b, deck, { bracket: 5 })

  at('20:05')
  expect(await send(b, a)).toMatchObject({ tooFarAhead: 1, broken: 0, changed: [deck] })
  expect(await a.decks.get(deck)).toMatchObject({ label: 'Karn', bracket: null })
  expect((await b.decks.get(deck))?.bracket).toBe(5)
})

it('8: the same millisecond: the higher device wins, and a conflict', async () => {
  const [a, b] = await phones(2)
  at('20:00')
  const deck = await sharedDeck(a, b)
  at('21:00')
  await edit(a, deck, { bracket: 3 })
  await edit(b, deck, { bracket: 4 })
  await exchange(a, b)
  const aIsHigher = (await a.own.get('own'))!.device > (await b.own.get('own'))!.device
  const [winner, other] = aIsHigher ? [3, 4] : [4, 3]
  await expectOn([a, b], deck, { bracket: winner, conflicts: [['bracket', winner, other]] })
})

it('9: deleted and edited: stays deleted, and restoring shows the edit', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await edit(a, deck, { deletedAt: Date.now() })
  await edit(b, deck, { deckUrl: 'https://example.com/new' })
  expect((await send(b, a)).deleted).toEqual([deck])
  expect((await send(a, b)).deleted).toEqual([deck])
  for (const db of [a, b]) {
    expect(await db.decks.get(deck)).toMatchObject({ deletedAt: expect.any(Number), deckUrl: 'https://example.com/new' })
  }

  await edit(a, deck, { deletedAt: null })
  await send(a, b)
  for (const db of [a, b]) {
    expect(await db.decks.get(deck)).toMatchObject({ deletedAt: null, deckUrl: 'https://example.com/new' })
  }
})

it('9, continued: deleting the same deck twice is no conflict, restoring it meanwhile is one', async () => {
  const [a, b, c] = await phones(3)
  const deck = await sharedDeck(a, b, c)
  at('20:00')
  await edit(a, deck, { deletedAt: Date.now() })
  at('20:05')
  await edit(b, deck, { deletedAt: Date.now() })
  await exchange(a, b)
  expect(await conflictsOn(a, deck)).toEqual([])
  expect(await conflictsOn(b, deck)).toEqual([])

  at('20:10')
  await edit(c, deck, { deletedAt: null })
  await exchange(a, c)
  expect(await conflictsOn(a, deck)).toEqual([['deletedAt', null, expect.any(Number)]])
})

it('10: the same game recorded twice: both count until someone deletes one', async () => {
  const [a, b] = await phones(2)
  const [ada, brik] = [await create(a, 'players', { name: 'Ada' }), await create(a, 'players', { name: 'Brik' })]
  await send(a, b)
  await create(a, 'games', enteredGame(ada, brik))
  const onB = await create(b, 'games', enteredGame(ada, brik))
  await exchange(a, b)
  for (const db of [a, b]) expect(await played(db)).toEqual({ [ada]: 2, [brik]: 2 })

  await edit(a, onB, { deletedAt: Date.now() })
  await exchange(a, b)
  for (const db of [a, b]) expect(await played(db)).toEqual({ [ada]: 1, [brik]: 1 })
})

it('11: merged in opposite directions: the smaller id stays', async () => {
  const [a, b] = await phones(2)
  const x = await create(a, 'players', { name: 'Cleo' })
  const y = await create(a, 'players', { name: 'Cleo' })
  await send(a, b)
  await edit(a, x, { mergedInto: y })
  await edit(b, y, { mergedInto: x })
  await exchange(a, b)
  for (const db of [a, b]) {
    const find = mergeFinder(await db.players.toArray())
    expect([find(x), find(y)]).toEqual([x < y ? x : y, x < y ? x : y])
  }
})

it('12: the same player added twice: both stay until merged, then one with the games of both', async () => {
  const [a, b] = await phones(2)
  const onA = await create(a, 'players', { name: 'Cleo' })
  const onB = await create(b, 'players', { name: 'Cleo' })
  await create(a, 'games', enteredGame(onA, null))
  await create(b, 'games', enteredGame(onB, null))
  await exchange(a, b)
  for (const db of [a, b]) expect(await played(db)).toEqual({ [onA]: 1, [onB]: 1 })

  await edit(b, onB, { mergedInto: onA })
  await exchange(a, b)
  for (const db of [a, b]) expect(await played(db)).toEqual({ [onA]: 2 })
})

it('14: the winner and the first seat changed: one whole result wins, and a conflict', async () => {
  const [a, b] = await phones(2)
  at('20:00')
  const entered = enteredGame(null, null, null)
  const game = await create(a, 'games', entered)
  await send(a, b)
  const [onA, onB] = [{ ...entered.result, winners: [2] }, { ...entered.result, firstSeat: 1 }]
  at('21:00')
  await edit(a, game, { result: onA })
  at('21:05')
  await edit(b, game, { result: onB })
  await exchange(a, b)
  for (const db of [a, b]) {
    expect((await db.games.get(game))?.result).toEqual(onB)
    expect(await conflictsOn(db, game)).toEqual([['result', onB, onA]])
  }
})

it('17: the same file twice: the second time changes nothing', async () => {
  const [a, b] = await phones(2)
  await sharedDeck(a, b)
  const before = [await fileOf(b), await shown(b)]
  expect(await send(a, b)).toEqual({
    added: [], changed: [], deleted: [], conflicts: [], broken: 0, tooFarAhead: 0, needUpdate: 0,
  })
  expect([await fileOf(b), await shown(b)]).toEqual(before)
})

it('18: changes from another group: nothing changes', async () => {
  const a = await phone()
  await sharedDeck(a)
  const before = [await fileOf(a), await shown(a)]

  const stranger = await phone({ group: 'another group' })
  await sharedDeck(stranger)
  const changes = await fileOf(stranger)
  expect(await receive(a, changes)).toMatchObject({ added: [], changed: [], broken: changes.length })
  expect([await fileOf(a), await shown(a)]).toEqual(before)
})

it('19: an older app keeps and passes on what it can’t show, and shows it after updating', async () => {
  const name = crypto.randomUUID()
  const newer = await phone({ schema: 2 })
  const older = await openDatabase('made-up group', name, 1)
  const deck = await sharedDeck(older, newer)
  await edit(newer, deck, { deckUrl: 'https://example.com/new' })

  expect(await send(newer, older)).toMatchObject({ needUpdate: 1, broken: 0, changed: [] })
  expect((await older.decks.get(deck))?.deckUrl).toBe('')
  const third = await phone({ schema: 2 })
  await send(older, third)
  expect((await third.decks.get(deck))?.deckUrl).toBe('https://example.com/new')

  older.close()
  const updated = await openDatabase('made-up group', name, 2)
  expect((await updated.decks.get(deck))?.deckUrl).toBe('https://example.com/new')
})

it('19, continued: an edit on the older app doesn’t hide the value it couldn’t show', async () => {
  const [older, newer] = [await phone({ schema: 1 }), await phone({ schema: 2 })]
  const deck = await sharedDeck(older, newer)
  await edit(newer, deck, { bracket: 4 })
  await send(newer, older)
  await edit(older, deck, { bracket: 3 })
  await send(older, newer)
  await expectOn([newer], deck, { bracket: 3, conflicts: [['bracket', 3, 4]] })
})

it('three phones, files in a different order', async () => {
  const [a, b, c] = await phones(3)
  at('19:00')
  const deck = await sharedDeck(a, b, c)
  at('20:00')
  await edit(a, deck, { bracket: 2 })
  await send(a, b)
  await send(a, c)
  at('21:00')
  await edit(a, deck, { bracket: 3 })
  at('22:00')
  await edit(b, deck, { bracket: 4 })

  await send(b, c)
  await send(a, c)
  await send(a, b)
  await send(c, a)
  await expectOn([a, b, c], deck, { bracket: 4, conflicts: [['bracket', 4, 3]] })

  await edit(c, deck, { bracket: 3 })
  await send(c, a)
  await send(c, b)
  await expectOn([a, b, c], deck, { bracket: 3, conflicts: [] })
})
