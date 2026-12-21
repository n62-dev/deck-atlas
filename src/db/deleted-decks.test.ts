import { afterEach, expect, it, vi } from 'vitest'
import { sameDeck } from '../core/deck-form'
import { deckName } from '../core/deck-names'
import { deckRanking, resultsOf } from '../core/ranking'
import type { Database } from './database'
import { readDeckList } from './deck-list'
import { deleteDeck, deleteDeckForGood, readDeckForm, restoreDeck } from './deck-form'
import { create, edit } from './edit'
import { storedEdits, takeEditsChecked } from './members-store'
import { addDevice, aGame, aPhoneInNoGroup, at, exchange, expectSame, group, send } from './test-phones'

/* Restoring a deleted deck and deleting one for good, on the simulated phones of Ben, Anna and Gorge. See "Restoring and deleting for good" in
   docs/data-and-sync.md. */

afterEach(() => vi.useRealTimers())

async function gamesOf(db: Database, deck: string) {
  const results = resultsOf(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
  return deckRanking(results).find(row => row.id === deck)?.games ?? 0
}

const ids = async (db: Database) => {
  const { listed, deleted } = await readDeckList(db)
  return { listed: listed.map(({ deck }) => deck.id), deleted: deleted.map(({ deck }) => deck.id) }
}

/** Finn, a guest without the app, whose deck everyone looks after, on every phone. */
async function guestDeck() {
  const phones = await group()
  const { ben, anna, gorge } = phones
  at('18:00')
  const finn = await create(ben, 'players', { name: 'Finn' })
  const deck = await create(ben, 'decks', { player: finn, commander: 'Krenko, Mob Boss', label: 'Krenko', bracket: 3 })
  await exchange(ben, anna)
  await exchange(ben, gorge)
  return { ...phones, finn, deck }
}

/** Ben's own deck, on every phone. Only he may delete it for good (et-49). */
async function bensDeck() {
  const phones = await group()
  const { ben, anna, gorge, ids } = phones
  at('18:00')
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Krenko, Mob Boss', label: 'Krenko', bracket: 3 })
  await exchange(ben, anna)
  await exchange(ben, gorge)
  return { ...phones, deck }
}

/** A further phone that has everything `from` has, answered with this player: the admin (Ben, `admin`) adds it to the list. */
const anotherPhone = (admin: Database, player: string) => addDevice(admin, player, 'Another phone')

it('brings a deleted deck back on every phone, with its games, into the list and the duplicate check', async () => {
  const { ben, anna, gorge, ids: { ben: benId }, finn, deck } = await guestDeck()
  await create(ben, 'games', aGame([finn, deck], [benId, await create(ben, 'decks', { player: benId, commander: 'Tide' })]))
  at('19:00')
  await deleteDeck(ben, deck)
  await exchange(ben, anna)
  expect((await ids(anna)).deleted).toEqual([deck])

  at('20:00')
  await restoreDeck(anna, deck)
  await exchange(anna, gorge)
  await exchange(gorge, ben)
  for (const db of [ben, anna, gorge]) {
    expect(await ids(db)).toMatchObject({ listed: expect.arrayContaining([deck]), deleted: [] })
    expect(await gamesOf(db, deck)).toBe(1)
  }
  const { decks, players } = await readDeckForm(gorge, null)
  expect(sameDeck(decks, players, finn, 'Krenko, Mob Boss')?.id).toBe(deck)
  await expectSame(ben, anna, gorge)
})

it('lets only the owner restore or delete for good a deck of someone who uses the app', async () => {
  const { ben, anna, ids: { anna: annaId } } = await group()
  const deck = await create(anna, 'decks', { player: annaId, commander: 'Tide' })
  await deleteDeck(anna, deck)
  await exchange(anna, ben)
  await expect(restoreDeck(ben, deck)).rejects.toThrow('Only the owner')
  await expect(deleteDeckForGood(ben, deck)).rejects.toThrow('Only the owner')
  await deleteDeckForGood(anna, deck)
  expect((await anna.decks.get(deck))?.goneAt).not.toBeNull()
})

// A deck whose owner has no device (a guest, a removed friend): the admin's phone alone deletes it for good (Norman, 2026-12-20).
it('lets the admin’s phone delete a guest’s deck for good, nobody else’s', async () => {
  const { ben, anna, gorge, deck } = await guestDeck()
  await deleteDeck(gorge, deck)
  await exchange(gorge, ben)
  await expect(deleteDeckForGood(gorge, deck)).rejects.toThrow('Only the owner')
  await deleteDeckForGood(ben, deck)
  for (const db of [anna, gorge]) await exchange(ben, db)
  for (const db of [ben, anna, gorge]) expect(await db.decks.get(deck)).toMatchObject({ commander: '', goneAt: expect.any(Number) })
  await expectSame(ben, anna, gorge)
})

// Story 2 of docs/owner-gap.md: a phone that hasn't heard that Finn uses the app can't wipe his deck.
it('deletes for good only your own deck: not a guest’s unless you are the admin, also not on a phone that hasn’t heard he uses the app', async () => {
  const { ben, anna, gorge, finn, deck } = await guestDeck()
  await deleteDeck(ben, deck)
  await exchange(ben, gorge)
  await expect(deleteDeckForGood(gorge, deck)).rejects.toThrow('Only the owner')
  // Finn picks his name on a phone of his own; Gorge's phone hasn't heard yet.
  const finnsPhone = await anotherPhone(ben, finn)
  await expect(deleteDeckForGood(gorge, deck)).rejects.toThrow('Only the owner')
  expect((await ids(gorge)).deleted).toEqual([deck])
  // Restore stays as it was: on Gorge's phone everyone may.
  await restoreDeck(gorge, deck)
  await deleteDeck(gorge, deck)

  await deleteDeckForGood(finnsPhone, deck)
  for (const db of [ben, anna, gorge]) await exchange(finnsPhone, db)
  for (const db of [ben, anna, gorge, finnsPhone]) expect(await db.decks.get(deck)).toMatchObject({ commander: '', goneAt: expect.any(Number) })
  await expectSame(ben, anna, gorge, finnsPhone)
})

it('deletes for good only a deleted deck, and changes nothing afterwards', async () => {
  const { ben, deck } = await bensDeck()
  await expect(deleteDeckForGood(ben, deck)).rejects.toThrow('Only a deleted deck')
  await deleteDeck(ben, deck)
  await deleteDeckForGood(ben, deck)
  await expect(restoreDeck(ben, deck)).rejects.toThrow('deleted for good')
  await expect(edit(ben, deck, { label: 'Back' })).rejects.toThrow('deleted for good')
  expect(await ids(ben)).toEqual({ listed: [], deleted: [] })
})

// Ben's two phones: one restores while the other deletes for good, without knowing of each other; whichever was later, it stays deleted for good.
it.each([
  ['restores first', '20:00', '21:00'],
  ['deletes for good first', '21:00', '20:00'],
])('keeps a deck deleted for good when another phone restored it meanwhile: Ben %s', async (_, restoring, forGood) => {
  const { ben, anna, gorge, ids: { ben: benId }, deck } = await bensDeck()
  const bensOther = await anotherPhone(ben, benId)
  await send(bensOther, ben)
  at('19:00')
  await deleteDeck(ben, deck)
  await exchange(ben, bensOther)

  at(restoring)
  await restoreDeck(ben, deck)
  await edit(ben, deck, { label: 'Krenko again' })
  await exchange(ben, anna)
  at(forGood)
  await deleteDeckForGood(bensOther, deck)

  await exchange(bensOther, gorge)
  await exchange(anna, gorge)
  await exchange(ben, gorge)
  await exchange(bensOther, gorge)
  for (const db of [ben, anna, gorge, bensOther]) {
    expect(await ids(db)).toEqual({ listed: [], deleted: [] })
    expect(await db.decks.get(deck)).toMatchObject({ commander: '', label: '', goneAt: expect.any(Number) })
  }
  await expectSame(ben, anna, gorge, bensOther)
})

it('wipes a deck without games, and neither an old backup nor a phone that was away brings it back', async () => {
  const { ben, anna, gorge, ids: { ben: benId }, deck } = await bensDeck()
  const backup = JSON.parse(JSON.stringify(await storedEdits(ben)))
  at('19:00')
  await deleteDeck(ben, deck)
  at('20:00')
  await deleteDeckForGood(ben, deck)
  await exchange(ben, anna)

  expect(await anna.decks.get(deck)).toMatchObject({
    player: benId, commander: '', secondCommander: '', label: '', bracket: null, mix: null, deckUrl: '', description: '', deletedAt: expect.any(Number),
    goneAt: expect.any(Number), mergedInto: null,
  })
  const wiped = await anna.decks.get(deck)
  await takeEditsChecked(anna, backup)
  expect(await anna.decks.get(deck)).toEqual(wiped)
  // Gorge still has it as it was before the delete, and shares later.
  await exchange(gorge, ben)
  await exchange(ben, anna)
  for (const db of [ben, anna, gorge]) expect(await db.decks.get(deck)).toMatchObject({ commander: '', goneAt: expect.any(Number) })
  await expectSame(ben, anna, gorge)
})

it('keeps the name and commanders of a deck with games, which still count', async () => {
  const { ben, anna, ids: { ben: benId, anna: annaId }, deck } = await bensDeck()
  await create(ben, 'games', aGame([benId, deck], [annaId, await create(anna, 'decks', { player: annaId, commander: 'Tide' })]))
  await deleteDeck(ben, deck)
  await deleteDeckForGood(ben, deck)
  await exchange(ben, anna)
  expect(await anna.decks.get(deck)).toMatchObject({ commander: 'Krenko, Mob Boss', label: 'Krenko', bracket: 3, goneAt: expect.any(Number) })
  expect(await gamesOf(anna, deck)).toBe(1)
  expect(await ids(anna)).toMatchObject({ deleted: [] })
})

it('keeps a wiped deck gone when a game with it arrives later from a phone that was away', async () => {
  const { ben, anna, ids: { ben: benId, anna: annaId }, deck } = await bensDeck()
  // Anna recorded a game with it, which hasn't reached Ben's phone; Ben, not knowing, deleted it for good.
  const game = await create(anna, 'games', aGame([benId, deck], [annaId, await create(anna, 'decks', { player: annaId, commander: 'Tide' })]))
  await deleteDeck(ben, deck)
  await deleteDeckForGood(ben, deck)
  await exchange(anna, ben)

  expect(await ben.games.get(game)).toBeDefined()
  expect(await ben.decks.get(deck)).toMatchObject({ commander: '', goneAt: expect.any(Number) })
  expect(deckName((await ben.decks.get(deck))!)).toBe('Deleted deck')
  expect(await gamesOf(ben, deck)).toBe(1)
  await expectSame(ben, anna)
})

it('carries “for good” in the file of a phone that never saw the deck', async () => {
  const { ben, deck } = await bensDeck()
  await deleteDeck(ben, deck)
  await deleteDeckForGood(ben, deck)
  const fresh = await aPhoneInNoGroup()
  await send(ben, fresh)
  expect(await fresh.decks.get(deck)).toMatchObject({ goneAt: expect.any(Number), commander: '' })
})
