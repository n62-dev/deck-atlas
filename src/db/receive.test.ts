import { afterEach, expect, it, vi } from 'vitest'
import { create, edit } from './edit'
import { addMe, chooseMe, forgetMe, joinGroup, leaveGroup, startGroup } from './group'
import { everything, inPieces, onSaved, receive } from './receive'
import { LAST_TABLE_KEY, RUNNING_GAME_KEY } from './running-game'
import { aGame, aPhone, at, exchange, expectSame, fakeStorage, group, send } from './test-phones'

afterEach(() => vi.useRealTimers())

it('beats what its author saw, even when their clock is slow', async () => {
  const { ben, anna } = await group()
  at('20:10')
  const guest = await create(ben, 'players', { name: 'Finn' })
  await send(ben, anna)
  at('20:00')
  await edit(anna, guest, { name: 'Fynn' })
  await exchange(ben, anna)
  expect((await ben.players.get(guest))?.name).toBe('Fynn')
  await expectSame(ben, anna)
})

it('keeps edits to different fields, and a deleted deck stays deleted', async () => {
  const { ben, anna } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  const deck = await create(ben, 'decks', { player: guest, commander: 'Ember' })
  await send(ben, anna)
  await edit(ben, deck, { deletedAt: 5 })
  await edit(anna, deck, { bracket: 4, mix: { aggro: 10, control: 20, combo: 30, midrange: 40 } })
  await exchange(ben, anna)
  for (const db of [ben, anna]) expect(await db.decks.get(deck)).toMatchObject({ deletedAt: 5, bracket: 4, mix: { combo: 30 } })
})

it('gives the same in pieces', async () => {
  const { ben } = await group()
  for (const name of ['Finn', 'Gil', 'Hel']) await create(ben, 'players', { name })
  const pieces = []
  for await (const piece of inPieces(ben, 2)) pieces.push(piece)
  expect(pieces.map(piece => piece.length)).toEqual([2, 2, 2])
  expect(pieces.flat()).toEqual(await everything(ben))
})

it('changes nothing when everything is known already', async () => {
  const { ben, anna } = await group()
  await exchange(ben, anna)
  const nothing = { players: 0, decks: 0, games: 0 }
  expect(await send(ben, anna)).toEqual({ added: nothing, changed: nothing, unreadable: 0 })
})

it('leaves out records it can’t use, and takes the rest', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const game = await create(ben, 'games', aGame([ids.ben, deck], [ids.anna, deck], [ids.gorge, deck]))
  const all = JSON.parse(JSON.stringify(await everything(ben)))
  const [goodDeck, goodGame] = [deck, game].map(id => all.find((record: { id: string }) => record.id === id))
  const { result } = goodGame
  const results = [
    { ...result, type: 'chess' }, { ...result, extra: 1 }, { ...result, seats: result.seats.slice(0, 1) },
    { ...result, seats: [{ ...result.seats[0], player: null }, result.seats[1]] },
    { ...result, seats: [{ ...result.seats[0], deck: ids.ben }, result.seats[1]] },
    { ...result, winners: [] }, { ...result, winners: [3] }, { ...result, winners: [1, 0] }, { ...result, firstSeat: 3 }, { ...result, direction: 'left' },
  ]
  const wrong = [
    null, 'text', {}, { ...goodDeck, id: 'lists/x' }, { ...goodDeck, edits: null },
    { ...goodDeck, edits: { bracket: { time: 'now', byOwner: true } } }, { ...goodDeck, edits: { bracket: { time: 1 } } },
    { ...goodDeck, deckUrl: 'javascript:alert(1)' }, { ...goodDeck, mergedInto: 'players/x' },
    { ...goodDeck, mix: { aggro: 50, control: 0, combo: 0, midrange: 0 } }, { ...goodDeck, commander: undefined }, { ...goodDeck, commander: ' ' },
    { ...goodDeck, bracket: 2.5 },
    ...results.map(value => ({ ...goodGame, result: value })),
  ]
  expect(await receive(anna, [...wrong, goodDeck])).toMatchObject({ unreadable: wrong.length, added: { decks: 1, games: 0 } })
  expect(await anna.decks.get(deck)).toEqual(goodDeck)
})

it('ignores a field from a newer app, and gets it after the update', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const stored = (await ben.decks.get(deck))!
  const newer = { ...stored, sleeves: 'green', edits: { ...stored.edits, sleeves: { time: 1, byOwner: true } } }
  expect(await receive(anna, [newer])).toMatchObject({ unreadable: 0, added: { decks: 1 } })
  expect(await anna.decks.get(deck)).toEqual(stored)
})

it('fills in a field that an older app doesn’t have yet', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent', label: 'Cog' })
  const { label: _, ...older } = (await ben.decks.get(deck))!
  const { label: __, ...edits } = older.edits
  await receive(anna, [{ ...older, edits }])
  expect((await anna.decks.get(deck))?.label).toBe('')
  await send(ben, anna)
  expect((await anna.decks.get(deck))?.label).toBe('Cog')
})

it('is all or nothing when something fails halfway', async () => {
  const { ben, anna, ids } = await group()
  await create(ben, 'players', { name: 'Finn' })
  await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const before = await everything(anna)
  anna.decks.hook('creating', () => { throw new Error('storage is full') })
  await expect(send(ben, anna)).rejects.toThrow('storage is full')
  expect(await everything(anna)).toEqual(before)
  await expect(create(ben, 'decks', { player: ids.ben })).rejects.toThrow('commander')
  await expect(edit(ben, 'decks/unknown', { bracket: 3 })).rejects.toThrow("doesn't exist")
})

it('takes back a wrong answer to "Who are you?", and what others then edit stays', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide', bracket: 2 })
  await forgetMe(anna)
  await exchange(anna, ben)
  await edit(ben, deck, { bracket: 3 })
  await exchange(ben, anna)
  for (const db of [ben, anna]) expect((await db.decks.get(deck))?.bracket).toBe(3)
  await chooseMe(anna, ids.anna)
  await exchange(anna, ben)
  await expect(edit(ben, deck, { bracket: 4 })).rejects.toThrow('Only the owner')
})

it('keeps Anna’s decks hers when another phone takes back the answer that it is hers', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide', bracket: 2 })
  const other = aPhone()
  await joinGroup(other, 'key')
  await send(anna, other)

  // Someone picked her name by mistake.
  await chooseMe(other, ids.anna)
  await forgetMe(other)
  await exchange(other, anna)
  await exchange(anna, ben)
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')

  // She has a new phone, and takes back the answer on the old one.
  await chooseMe(other, ids.anna)
  await exchange(other, anna)
  await forgetMe(anna)
  await exchange(anna, ben)
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
})

it('adds someone once, however often they tap', async () => {
  const { ben } = await group()
  const finn = aPhone()
  await joinGroup(finn, 'key')
  await send(ben, finn)
  await Promise.all([addMe(finn, 'Finn'), addMe(finn, 'Finn')])
  expect((await finn.players.toArray()).filter(player => player.name === 'Finn')).toHaveLength(1)
})

it('gets everything back on a new phone, and leaving removes it from one phone only', async () => {
  const { ben, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const fresh = aPhone()
  await joinGroup(fresh, 'key')
  await expect(startGroup(fresh, 'other key', 'Ben')).rejects.toThrow()
  await send(ben, fresh)
  await expectSame(ben, fresh)
  await chooseMe(fresh, ids.ben)
  await edit(fresh, deck, { bracket: 4 })
  const game = aGame([ids.ben, deck], [ids.anna, deck])
  await create(fresh, 'games', game)
  await send(fresh, ben)
  expect((await ben.decks.get(deck))?.bracket).toBe(4)

  const storage = fakeStorage({ [RUNNING_GAME_KEY]: 'the running game', [LAST_TABLE_KEY]: 'the last table', other: 'kept' })
  await leaveGroup(fresh, storage)
  for (const table of fresh.tables) expect(await table.count()).toBe(0)
  expect(storage.items).toEqual({ other: 'kept' })
  expect((await everything(ben)).length).toBe(5)
  // A game finished after leaving would go to the next group the phone joins.
  await expect(create(fresh, 'games', game)).rejects.toThrow('no group')
})

it('ends the same on every phone, whatever the order of edits and exchanges', async () => {
  let seed = 7
  const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below
  const { ben, anna, gorge, ids } = await group()
  const all = [ben, anna, gorge]
  const guest = await create(ben, 'players', { name: 'Finn' })
  const decks = [
    await create(ben, 'decks', { player: guest, commander: 'Ember' }), await create(ben, 'decks', { player: ids.anna, commander: 'Tide' }),
  ]
  for (const db of [anna, gorge]) await send(ben, db)

  let edits = 0
  for (let step = 0; step < 150; step++) {
    at(`20:0${random(10)}`) // clocks that jump back and forth
    const db = all[random(3)]
    const values = [
      { bracket: 1 + random(5) }, { label: `Label ${random(3)}` }, { deletedAt: random(2) ? 1 : null }, { player: [guest, ids.anna, ids.ben][random(3)] },
    ][random(4)]
    if (random(3) === 0) await send(all[random(3)], db)
    else await edit(db, decks[random(2)], values).then(() => edits++, () => {})
  }
  expect(edits).toBeGreaterThan(50)
  for (const [x, y] of [[0, 1], [1, 2], [0, 1]]) await exchange(all[x], all[y])
  await expectSame(...all)
})

it('tells what was saved, and stays quiet when an import brings nothing new', async () => {
  const { ben, anna, ids } = await group()
  const told: string[][] = []
  const stop = onSaved(anna, records => told.push(records.map(record => record.id).sort()))
  const next = (count: number) => vi.waitFor(() => expect(told).toHaveLength(count))

  const tide = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await next(1)
  await edit(anna, tide, { bracket: 3 })
  await next(2)
  const [regent, storm] = [
    await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' }), await create(ben, 'decks', { player: ids.ben, commander: 'Storm' }),
  ]
  await send(ben, anna)
  await send(ben, anna)
  await next(3)
  await leaveGroup(anna, fakeStorage())
  await joinGroup(anna, 'other key')
  await startGroup(aPhone(), 'key', 'Dora')
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(told).toEqual([[tide], [tide], [regent, storm].sort()])
  stop()
})
