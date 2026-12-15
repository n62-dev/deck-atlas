import { expect, it } from 'vitest'
import type { Change } from '../core/changes'
import type { GameResult } from '../core/records'
import { sign } from '../core/signing'
import { openDatabase, type Database } from './database'
import { create, edit } from './edit'
import { receive } from './receive'
import { enteredGame, exchange, fileOf, phone, phones, send, sharedDeck, shown } from './test-phones'

/** A change signed by this phone although the app would never make it. */
async function forge(db: Database, parts: Partial<Change>): Promise<Change> {
  const own = (await db.own.get('own'))!
  const { signature: _, ...change } = (await fileOf(db))[0]
  const id = crypto.randomUUID()
  return sign({ ...change, id, seq: 999, time: Date.now(), replaces: [], ...parts }, own.privateKey, db.group)
}

it.each([
  ['value', { value: 'Bob' }],
  ['time', { time: 1 }],
  ['record', { record: 'players/other' }],
  ['device', { device: 'someone' }],
  ['replaces', { replaces: ['x'] }],
  ['signature', { signature: 'not base64!' }],
])('leaves out a change whose %s was altered, and takes the rest', async (_, altered) => {
  const [a, b] = await phones(2)
  const player = await create(a, 'players', { name: 'Ada' })
  const changes = await fileOf(a)
  const index = changes.findIndex(change => change.field === 'deletedAt')
  changes[index] = { ...changes[index], ...altered }
  expect(await receive(b, changes)).toMatchObject({ broken: 1, added: [player] })
  expect(await b.changes.count()).toBe(changes.length - 1)
})

it('leaves out what isn’t a change or has a value that isn’t allowed, though signed', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  const before = await shown(b)
  const wrong = [
    null, 'text', {}, { ...(await forge(a, {})), seq: 0 },
    await forge(a, { record: deck, field: 'deckUrl', value: 'javascript:alert(1)' }),
    await forge(a, { record: deck, field: 'mix', value: { aggro: 50, control: 0, combo: 0, midrange: 0 } }),
    await forge(a, { record: deck, field: 'mergedInto', value: 'players/x' }),
    await forge(a, { record: deck, field: 'deckUrl', value: `https://example.com/${'x'.repeat(300_000)}` }),
    await forge(a, { record: deck, field: 'sleeves', value: 'green' }),
    await forge(a, { record: 'lists/x', field: 'name', value: 'x' }),
  ]
  expect(await receive(b, wrong)).toMatchObject({ broken: wrong.length, added: [], changed: [] })
  expect(await shown(b)).toEqual(before)
})

it('leaves out a game whose result doesn’t fit together', async () => {
  const [a, b] = await phones(2)
  const { result } = enteredGame(null, null, null)
  const { seats } = result
  const wrong = [
    { ...result, type: 'chess' }, { ...result, extra: 1 },
    { ...result, seats: seats.slice(0, 1) }, { ...result, seats: seats.map(seat => ({ ...seat, side: 0 })) },
    { ...result, seats: [{ ...seats[0], player: 'decks/x' }, seats[1]] }, { ...result, seats: [null, ...seats] },
    { ...result, winners: [3] }, { ...result, winners: [1, 0] }, { ...result, winners: [1, 1] }, { ...result, winners: null },
    { ...result, firstSeat: 3 }, { ...result, direction: 'left' },
  ]
  for (const value of wrong) {
    await expect(create(a, 'games', { result: value as GameResult, playedAt: 1 })).rejects.toThrow('result')
  }
  await create(a, 'games', { result: { ...result, winners: [0, 2], firstSeat: 2, direction: 'clockwise' }, playedAt: 1 })
  expect(await send(a, b)).toMatchObject({ broken: 0, added: [expect.stringMatching(/^games\//)] })
})

it('stores a game that was entered afterwards and a live one in the same form', async () => {
  const [a, b] = await phones(2)
  const entered = await create(a, 'games', enteredGame(null, null))
  const live = await create(a, 'games', {
    ...enteredGame(null, null), endedAt: 2, turns: 9, startingLife: 40, planechase: false, turnOrderBalance: true,
    winningMove: 'Ten copies of something', winningMoveType: 'combo', timeline: [{ kind: 'made up' }],
  })
  await send(a, b)
  expect(await b.games.get(entered)).toEqual({
    id: entered, ...enteredGame(null, null), playedAt: expect.any(Number), note: '', winningMove: '', winningMoveType: null,
    endedAt: null, turns: null, startingLife: null, planechase: null, turnOrderBalance: null, timeline: null, deletedAt: null,
  })
  expect(Object.keys((await b.games.get(live))!)).toEqual(Object.keys((await b.games.get(entered))!))
  expect(await b.games.get(live)).toMatchObject({ turns: 9, timeline: [{ kind: 'made up' }] })
})

it('adds a deck with only an owner and a commander, and its style can be emptied again', async () => {
  const a = await phone()
  const deck = await sharedDeck(a)
  expect(await a.decks.get(deck)).toEqual({
    id: deck, player: expect.any(String), commander: 'Cog Regent', secondCommander: '', label: '', bracket: null,
    colors: '', mix: null, artist: '', deckUrl: '', deletedAt: null, mergedInto: null,
  })
  await edit(a, deck, { mix: { aggro: 0, control: 0, combo: 0, midrange: 100 }, secondCommander: 'Cog Squire' })
  await edit(a, deck, { mix: null })
  expect(await a.decks.get(deck)).toMatchObject({ mix: null, secondCommander: 'Cog Squire' })
})

it('doesn’t show a wrong value from a newer app, also after updating', async () => {
  const [a, b] = [await phone({ schema: 2 }), await phone({ schema: 2 })]
  const deck = await sharedDeck(a, b)
  await receive(b, [await forge(a, { record: deck, field: 'deckUrl', value: 'javascript:alert(1)', schema: 3 })])
  b.close()
  const updated = await openDatabase(b.group, b.name, 3)
  expect((await updated.decks.get(deck))?.deckUrl).toBe('')
})

it('is all or nothing: a failure halfway leaves the database as it was', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a)
  b.decks.hook('creating', () => { throw new Error('storage is full') })
  await expect(send(a, b)).rejects.toThrow('storage is full')
  expect([await b.changes.count(), await b.players.count()]).toEqual([0, 0])
  await expect(edit(a, deck, { bracket: 9 })).rejects.toThrow('bracket')
  await expect(edit(a, 'decks/unknown', { bracket: 3 })).rejects.toThrow('doesn\'t exist')
  expect(await a.changes.where('record').equals('decks/unknown').count()).toBe(0)
})

it('numbers and dates changes without a gap or a double, also when several are saved at once', async () => {
  const [a, b] = await phones(2)
  const deck = await sharedDeck(a, b)
  await Promise.all([1, 2, 3, 4, 5].map(bracket => edit(a, deck, { bracket })))
  const changes = (await fileOf(a)).sort((x, y) => x.seq - y.seq)
  expect(changes.map(change => change.seq)).toEqual(changes.map((_, index) => index + 1))
  expect(new Set(changes.filter(change => change.field === 'bracket').map(change => change.time)).size).toBe(6)
  const [first, second] = await Promise.all([send(a, b), send(a, b)])
  expect([first.changed, second.changed].flat()).toEqual([deck])
})

it('ends the same on every phone, whatever the order of edits and files', async () => {
  let seed = 7
  const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below
  const all = await phones(3)
  const deck = await sharedDeck(all[0], all[1], all[2])

  for (let step = 0; step < 60; step++) {
    const db = all[random(3)]
    const action = random(4)
    if (action === 0) await edit(db, deck, { bracket: 1 + random(5) })
    if (action === 1) await edit(db, deck, { label: `Label ${random(3)}` })
    if (action === 2) await edit(db, deck, { deletedAt: random(2) ? Date.now() : null })
    if (action === 3) await receive(db, (await fileOf(all[random(3)])).sort(() => random(3) - 1))
  }
  for (const [x, y] of [[0, 1], [1, 2], [0, 1]]) await exchange(all[x], all[y])
  const [first, ...others] = await Promise.all(all.map(shown))
  for (const other of others) expect(other).toEqual(first)
})
