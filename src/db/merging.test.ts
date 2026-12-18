import { afterEach, expect, it, vi } from 'vitest'
import { standings } from '../core/standings'
import { readDeckForm } from './deck-form'
import { readDeckPage } from './deck-list'
import { create, edit } from './edit'
import { mergeInto, readCandidates, readMergePair, readPossibleTwins } from './merging'
import { readGames, readPlayerPage } from './standings'
import { joinGroup } from './group'
import { everything, receive } from './receive'
import { aGame, aPhone, at, exchange, expectSame, group, send } from './test-phones'

/* Merging on one phone, and what the others see. The rules are tested in src/core/merging.test.ts. */

afterEach(() => vi.useRealTimers())

/** Anna's phone was away: Ben's added a second "Anna" and a game with her, and Fenn, a guest, with his Gale twice. */
async function twins() {
  const phones = await group()
  const { ben, anna, ids } = phones
  at('18:00')
  const guest = await create(ben, 'players', { name: 'Fenn' })
  const tide = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  const second = await create(ben, 'players', { name: 'Anna' })
  const secondsDeck = await create(ben, 'decks', { player: second, commander: 'Ember' })
  const bensDeck = await create(ben, 'decks', { player: ids.ben, commander: 'Moth' })
  const guestsGale = await create(ben, 'decks', { player: guest, commander: 'Gale' })
  const guestsCopy = await create(ben, 'decks', { player: guest, commander: 'gale' })
  at('20:00')
  await create(ben, 'games', aGame([second, secondsDeck], [ids.ben, bensDeck]))
  await exchange(ben, anna)
  return { ...phones, guest, tide, second, secondsDeck, bensDeck, guestsGale, guestsCopy }
}

it('mentions the two Annas and Fenn’s two Gales, and merges the second Anna into Anna on any phone', async () => {
  const { ben, anna, ids, second, guestsGale, guestsCopy } = await twins()
  expect(await readPossibleTwins(ben)).toEqual([[ids.anna, second].sort(), [guestsGale, guestsCopy].sort()])
  expect((await readMergePair(ben, second, ids.anna)).stays).toBe(ids.anna)
  expect((await readCandidates(ben, second)).others[0].side.id).toBe(ids.anna)

  at('21:00')
  await mergeInto(ben, second, ids.anna)
  await exchange(ben, anna)
  await expectSame(ben, anna)

  // The merged pair counts as one on both phones: one row in the ranking, with the second Anna's game.
  for (const phone of [ben, anna]) {
    const rows = standings(await readGames(phone), 'players', {})
    expect([...rows.ranked, ...rows.few].filter(row => row.name === 'Anna').map(row => row.games)).toEqual([1])
    expect((await readPlayerPage(phone, second))?.player.id).toBe(ids.anna)
  }
  expect(await readPossibleTwins(anna)).toEqual([[guestsGale, guestsCopy].sort()])
})

it('reaches a phone that gets it from a file, and the file of that phone carries it on', async () => {
  const { ben, ids, second } = await twins()
  await mergeInto(ben, second, ids.anna)
  const fresh = aPhone()
  await joinGroup(fresh, 'key')
  await receive(fresh, JSON.parse(JSON.stringify(await everything(ben))))
  expect((await fresh.players.get(second))?.mergedInto).toBe(ids.anna)
  const later = aPhone()
  await joinGroup(later, 'key')
  await send(fresh, later)
  expect((await later.players.get(second))?.mergedInto).toBe(ids.anna)
})

it('refuses two who played together, and Anna away on another phone than hers', async () => {
  const { ben, anna, ids, second } = await twins()
  await expect(mergeInto(ben, second, ids.ben)).rejects.toThrow('They played in the same game, so they are two.')
  await expect(mergeInto(ben, ids.anna, second)).rejects.toThrow('Only its owner can merge it away.')
  // Anna herself may.
  await mergeInto(anna, ids.anna, second)
  expect((await anna.players.get(ids.anna))?.mergedInto).toBe(second)
})

it('keeps Anna’s decks hers after the merge, whichever way round (data-6)', async () => {
  const { ben, anna, ids, second, tide, secondsDeck } = await twins()
  await mergeInto(ben, second, ids.anna)
  await exchange(ben, anna)
  for (const deck of [tide, secondsDeck]) expect((await readDeckPage(ben, deck))?.mayChange).toBe(false)
  for (const deck of [tide, secondsDeck]) expect((await readDeckPage(anna, deck))?.mayChange).toBe(true)
})

it('opens the kept deck’s form from the page of a merged deck (screens-2)', async () => {
  const { ben, guestsGale, guestsCopy } = await twins()
  await mergeInto(ben, guestsCopy, guestsGale)
  expect((await readDeckPage(ben, guestsCopy))?.deck.id).toBe(guestsGale)
  expect((await readDeckForm(ben, guestsCopy)).deck?.id).toBe(guestsGale)
  expect(await readPossibleTwins(ben)).toHaveLength(1)
})

it('shows the kept deck’s description, or the other’s while it has none, on every phone, without changing the kept deck (et-40)', async () => {
  const { ben, anna, guestsGale, guestsCopy, tide } = await twins()
  await edit(ben, guestsCopy, { description: 'Flyers and tricks.' })
  const keptBefore = await ben.decks.get(guestsGale)
  await mergeInto(ben, guestsCopy, guestsGale)
  await exchange(ben, anna)
  for (const phone of [ben, anna]) expect((await readDeckPage(phone, guestsGale))?.description).toBe('Flyers and tricks.')
  // Only the merged-away deck was edited.
  expect(await ben.decks.get(guestsGale)).toEqual(keptBefore)

  // Once the kept deck has its own, that one shows.
  await edit(anna, guestsGale, { description: 'Tempo with flyers.' })
  await exchange(anna, ben)
  expect((await readDeckPage(ben, guestsCopy))?.description).toBe('Tempo with flyers.')
  expect((await readDeckPage(ben, tide))?.description).toBe('')
  await expectSame(ben, anna)
})
