import { expect, it } from 'vitest'
import { addGame, readAddChoices } from './add-game'
import { create, NotOwner } from './edit'
import { exchange, expectSame, group } from './test-phones'

it('lets the admin add a game by hand, on every phone, and no other device; a player’s last deck is offered', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Tide' })
  const guest = await create(ben, 'players', { name: 'Zoe' })
  const other = await create(ben, 'decks', { player: guest, commander: 'Ash' })
  await exchange(ben, anna)
  const game = { day: '2026-12-01', time: '20:00', seats: [{ player: ids.ben, deck, won: false }, { player: guest, deck: other, won: true }], note: '' }
  await expect(addGame(anna, game)).rejects.toBeInstanceOf(NotOwner)
  expect((await readAddChoices(ben)).players.find(({ id }) => id === guest)).toMatchObject({ last: '', owners: [{ name: 'Zoe' }, { name: 'Ben' }] })
  const id = await addGame(ben, game)
  await exchange(ben, anna)
  expect(await anna.games.get(id)).toMatchObject({ result: { type: 'duel', winners: [1] }, timeline: null, turns: null })
  expect((await readAddChoices(ben)).players.find(({ id }) => id === guest)!.last).toBe(other)
  await expectSame(ben, anna)
})
