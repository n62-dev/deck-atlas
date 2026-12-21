import { expect, it } from 'vitest'
import { binGame, deleteGameForGood, readBinnedGames, restoreGame } from './game-admin'
import { create, edit, NotOwner } from './edit'
import { exchange, expectSame, group, aGame } from './test-phones'

/** The admin's rights over games (docs/members-design.md section 1): bin, restore, delete for good; nobody else's device may, and the replay would not count it. */

async function aTable() {
  const g = await group()
  const deck = await create(g.ben, 'decks', { player: g.ids.ben, commander: 'Tide' })
  const other = await create(g.ben, 'decks', { player: g.ids.ben, commander: 'Ash' })
  const game = await create(g.ben, 'games', aGame([g.ids.ben, deck], [g.ids.ben, other]))
  await exchange(g.ben, g.anna)
  return { ...g, game }
}

it('lets the admin bin a game, bring it back and delete it for good, on every phone', async () => {
  const { ben, anna, game } = await aTable()
  await binGame(ben, game)
  await exchange(ben, anna)
  expect((await anna.games.get(game))!.deletedAt).not.toBeNull()
  expect((await readBinnedGames(anna)).map(({ id, result }) => [id, result])).toEqual([[game, 'Ben won']])
  await restoreGame(ben, game)
  await exchange(ben, anna)
  expect((await anna.games.get(game))!.deletedAt).toBeNull()
  expect(await readBinnedGames(anna)).toEqual([])
  await binGame(ben, game)
  await deleteGameForGood(ben, game)
  await exchange(ben, anna)
  const gone = (await anna.games.get(game))!
  expect([typeof gone.goneAt, gone.deletedAt !== null]).toEqual(['number', true])
  // Nothing counts on it after that, and it is no longer in the bin.
  await expect(restoreGame(ben, game)).rejects.toThrow('deleted for good')
  expect(await readBinnedGames(ben)).toEqual([])
  await expectSame(ben, anna)
})

it('refuses a member’s device, and the replay would not count the edit either', async () => {
  const { ben, anna, game } = await aTable()
  for (const act of [binGame, restoreGame, deleteGameForGood]) await expect(act(anna, game)).rejects.toBeInstanceOf(NotOwner)
  // The others keep the note and the winning move.
  await edit(anna, game, { note: 'Great game' })
  await exchange(anna, ben)
  expect((await ben.games.get(game))!.note).toBe('Great game')
  expect((await ben.games.get(game))!.deletedAt).toBeNull()
})
