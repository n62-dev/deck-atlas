import { afterEach, expect, it, vi } from 'vitest'
import { ranking, resultsOf } from '../core/ranking'
import type { Database } from './database'
import { create, edit } from './edit'
import { chooseMe, joinGroup } from './group'
import { aGame, aPhone, at, exchange, expectSame, group, send } from './test-phones'

/* "An evening, as an example" in docs/data-and-sync.md. Ben, Anna and Gorge each have a new deck, and Ben's phone records the games. */

afterEach(() => vi.useRealTimers())

async function played(db: Database) {
  const results = resultsOf(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
  return Object.fromEntries(ranking(results, result => result.deck).map(row => [row.id, row.games]))
}

it('takes Ben’s version of his deck, also through Gorge', async () => {
  const { ben, anna, gorge, ids } = await group()
  at('18:00', '2026-11-01')
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent', bracket: 2 })
  await exchange(ben, anna)
  at('18:00')
  await edit(ben, deck, { commander: 'Cog Queen', bracket: 4 })

  expect((await send(anna, ben)).changed.decks).toBe(0)
  await exchange(ben, gorge)
  expect(await send(gorge, anna)).toMatchObject({ changed: { decks: 1 }, unreadable: 0 })
  expect(await anna.decks.get(deck)).toMatchObject({ commander: 'Cog Queen', bracket: 4 })
  await expectSame(ben, anna, gorge)
})

it('lets only Anna change her deck', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await exchange(anna, ben)
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
  await expect(edit(ben, ids.anna, { name: 'Bob' })).rejects.toThrow('Only the owner')
  await edit(anna, deck, { bracket: 3 })
  await exchange(anna, ben)
  expect((await ben.decks.get(deck))?.bracket).toBe(3)
})

it('lets Anna win against a newer edit that Ben made before he knew that she uses the app', async () => {
  const { ben, gorge } = await group()
  const dora = aPhone()
  const player = await create(ben, 'players', { name: 'Dora' })
  const deck = await create(ben, 'decks', { player, commander: 'Vale' })
  await joinGroup(dora, 'key')
  await send(ben, dora)
  at('20:00')
  await chooseMe(dora, player)
  await edit(dora, deck, { bracket: 2, label: 'Valley' })
  at('22:00')
  await edit(ben, deck, { bracket: 5, deckUrl: 'https://example.com/vale' })

  await exchange(ben, gorge)
  for (const [a, b] of [[ben, dora], [dora, gorge]]) await exchange(a, b)
  await expectSame(ben, dora, gorge)
  // Dora never touched the link, so Ben's is kept.
  expect(await ben.decks.get(deck)).toMatchObject({ bracket: 2, label: 'Valley', deckUrl: 'https://example.com/vale' })
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
})

it('lets Ben add Anna’s new deck at the table, and Anna fill in the rest', async () => {
  const { ben, anna, gorge, ids } = await group()
  const [regent, storm] = [
    await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' }),
    await create(gorge, 'decks', { player: ids.gorge, commander: 'Storm' }),
  ]
  await exchange(gorge, ben)
  const tide = await create(ben, 'decks', { player: ids.anna, commander: 'Tide' })
  const game = await create(ben, 'games', aGame([ids.ben, regent], [ids.anna, tide], [ids.gorge, storm]))

  await exchange(ben, anna)
  await exchange(ben, gorge)
  await edit(anna, tide, { bracket: 3 })
  // Anna writes the winning move and Gorge the description, without knowing of each other.
  await edit(anna, game, { winningMove: 'Ten tokens', winningMoveType: 'combat-damage' })
  await edit(gorge, game, { note: 'Close one' })
  await exchange(ben, anna)
  await exchange(ben, gorge)
  await exchange(ben, anna)

  await expectSame(ben, anna, gorge)
  expect(await ben.decks.get(tide)).toMatchObject({ player: ids.anna, bracket: 3 })
  expect(await ben.games.get(game)).toMatchObject({ winningMove: 'Ten tokens', winningMoveType: 'combat-damage', note: 'Close one' })
})

it('counts a deck that Anna had already added for the one that stays', async () => {
  const { ben, anna, gorge, ids } = await group()
  const regent = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const bens = await create(ben, 'decks', { player: ids.anna, commander: 'Tide' })
  const annas = await create(anna, 'decks', { player: ids.anna, commander: 'Tide', bracket: 3 })
  await create(ben, 'games', aGame([ids.ben, regent], [ids.anna, bens]))
  await exchange(ben, anna)
  expect(await played(ben)).toEqual({ [regent]: 1, [bens]: 1 })

  await edit(anna, bens, { mergedInto: annas })
  await exchange(anna, ben)
  await exchange(ben, gorge)
  for (const db of [ben, anna, gorge]) expect(await played(db)).toEqual({ [regent]: 1, [annas]: 1 })
})

it('lets everyone look after a guest’s deck until the guest joins', async () => {
  const { ben, anna, gorge } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  const deck = await create(ben, 'decks', { player: guest, commander: 'Ember' })
  await exchange(ben, anna)
  at('21:00')
  await edit(anna, deck, { bracket: 2 })
  await exchange(anna, ben)
  expect((await ben.decks.get(deck))?.bracket).toBe(2)

  const finn = aPhone()
  await joinGroup(finn, 'key')
  await send(ben, finn)
  await chooseMe(finn, guest)
  await edit(finn, deck, { bracket: 4 })
  at('23:00')
  await edit(anna, deck, { bracket: 1 }) // her phone doesn't know yet that Finn joined
  for (const other of [ben, anna, gorge]) await exchange(finn, other)
  await expectSame(finn, ben, anna, gorge)
  expect((await anna.decks.get(deck))?.bracket).toBe(4)
})

it('lets Finn’s edits win once Anna gave him her deck and he picked his name, also against Ben, who hadn’t heard yet', async () => {
  const { ben, anna, gorge, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  at('18:00')
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide', label: 'Tide', bracket: 2 })
  for (const other of [ben, gorge]) await exchange(anna, other)
  at('18:30')
  await edit(anna, deck, { player: guest })
  await exchange(anna, ben)

  const finn = aPhone()
  await joinGroup(finn, 'key')
  await send(ben, finn)
  at('19:00')
  await chooseMe(finn, guest)
  await edit(finn, deck, { label: 'Fire' })
  at('19:30')
  await edit(ben, deck, { label: 'Water', bracket: 3 }) // his phone doesn't know yet that Finn uses the app
  // Gorge still has Anna's version, with her edits as the owner.
  for (const [a, b] of [[gorge, ben], [ben, finn], [finn, anna], [anna, gorge]]) await exchange(a, b)

  await expectSame(ben, anna, gorge, finn)
  // Finn never touched the bracket, so Ben's is kept.
  expect(await gorge.decks.get(deck)).toMatchObject({ player: guest, label: 'Fire', bracket: 3 })
  await expect(edit(anna, deck, { label: 'Mine again' })).rejects.toThrow('Only the owner')
})

it('lets Anna’s edits win once she moved a deck that was hers to herself, and drops edits from before the move', async () => {
  const { ben, anna, gorge } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  at('18:00')
  // Ben thought it was Finn's.
  const deck = await create(ben, 'decks', { player: guest, commander: 'Tide', label: 'Finn’s', bracket: 2 })
  for (const other of [anna, gorge]) await exchange(ben, other)
  at('19:00')
  await edit(anna, deck, { player: (await anna.getOwn())!.me! })
  at('19:30')
  await edit(gorge, deck, { label: 'Gorge’s' }) // his phone hasn't heard of the move
  at('20:00')
  await exchange(anna, ben)
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
  for (const [a, b] of [[gorge, ben], [ben, anna], [gorge, anna]]) await exchange(a, b)

  await expectSame(ben, anna, gorge)
  expect(await gorge.decks.get(deck)).toMatchObject({ player: (await anna.getOwn())!.me, label: 'Finn’s', bracket: 2 })
  await edit(anna, deck, { label: 'Tide' })
  await exchange(anna, gorge)
  expect((await gorge.decks.get(deck))?.label).toBe('Tide')
  await expect(edit(gorge, deck, { bracket: 1 })).rejects.toThrow('Only the owner')
})

it('keeps a finished game final, except for how it was won and its description', async () => {
  const { ben, ids } = await group()
  const decks = [await create(ben, 'decks', { player: ids.ben, commander: 'A' }), await create(ben, 'decks', { player: ids.anna, commander: 'B' })]
  const entered = aGame([ids.ben, decks[0]], [ids.anna, decks[1]])
  const game = await create(ben, 'games', entered)
  for (const values of [{ result: { ...entered.result, winners: [1] } }, { turns: 3 }, { playedAt: 1 }, { deletedAt: 1 }]) {
    await expect(edit(ben, game, values as object)).rejects.toThrow('final')
  }
  expect((await ben.games.get(game))?.result).toEqual(entered.result)
})

it('brings Gorge up to date after months with one exchange', async () => {
  const { ben, anna, gorge, ids } = await group()
  at('20:00', '2027-06-01')
  const regent = await create(ben, 'decks', { player: ids.ben, commander: 'Cog Regent' })
  const tide = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await exchange(ben, anna)
  for (let count = 0; count < 5; count++) await create(ben, 'games', aGame([ids.ben, regent], [ids.anna, tide]))
  await exchange(ben, anna)
  expect((await send(anna, gorge)).added).toEqual({ players: 0, decks: 2, games: 5, group: 0 })
  await expectSame(anna, gorge)
})
