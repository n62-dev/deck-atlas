import { afterEach, expect, it, vi } from 'vitest'
import { deckValues, sameDeck, type DeckForm } from '../core/deck-form'
import { deckRanking, resultsOf } from '../core/ranking'
import type { Database } from './database'
import { readDeckList } from './deck-list'
import { deleteDeck, notSaved, readDeckForm, saveDeck } from './deck-form'
import { create } from './edit'
import { pack, unpack } from '../sync/file'
import { newKey } from '../sync/group-key'
import { readDeckPage } from './deck-list'
import { everything, receive } from './receive'
import { joinGroup } from './group'
import { aGame, aPhone, at, exchange, expectSame, group, send } from './test-phones'

/* Atlas's form for a deck, on the simulated phones of Ben, Anna and Gorge: what it saves reaches the others like everything else. */

afterEach(() => vi.useRealTimers())

const typed = (player: string, rest: Partial<DeckForm> = {}): DeckForm =>
  ({ player, commander: 'Krenko, Mob Boss', secondCommander: '', label: 'Krenko', bracket: null, mix: null, link: '', description: '', ...rest })

async function gamesOf(db: Database, deck: string) {
  const results = resultsOf(await db.games.toArray(), await db.players.toArray(), await db.decks.toArray())
  return deckRanking(results).find(row => row.id === deck)?.games ?? 0
}

it('adds a deck with everything the form asks for, and it arrives on the other phones', async () => {
  const { ben, anna, gorge, ids } = await group()
  const id = await saveDeck(ben, deckValues(typed(ids.ben, { bracket: 3, link: 'moxfield.com/decks/krenko' })), null)
  await exchange(ben, anna)
  await exchange(anna, gorge)
  expect(await gorge.decks.get(id)).toMatchObject({
    player: ids.ben, commander: 'Krenko, Mob Boss', label: 'Krenko', bracket: 3, deckUrl: 'https://moxfield.com/decks/krenko', mix: null,
  })
  expect((await readDeckList(anna)).listed.map(({ deck }) => deck.id)).toEqual([id])
  await expectSame(ben, anna, gorge)
})

it('saves the style as one, and a change of it arrives beside another field changed elsewhere', async () => {
  const { ben, anna, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  at('18:00')
  const id = await saveDeck(ben, deckValues(typed(guest, { mix: { aggro: 60, control: 0, combo: 0, midrange: 40 } })), null)
  await exchange(ben, anna)
  at('19:00')
  await saveDeck(anna, deckValues(typed(guest, { mix: { aggro: 50, control: 10, combo: 0, midrange: 40 } })), (await readDeckForm(anna, id)).deck)
  at('20:00')
  await saveDeck(ben, deckValues(typed(guest, { bracket: 4, mix: { aggro: 60, control: 0, combo: 0, midrange: 40 } })), (await readDeckForm(ben, id)).deck)
  await exchange(ben, anna)
  expect(await ben.decks.get(id)).toMatchObject({ bracket: 4, mix: { aggro: 50, control: 10, combo: 0, midrange: 40 } })
  await expectSame(ben, anna)
})

it('finds the deck Anna already has, also when Ben added it for her', async () => {
  const { ben, anna, ids } = await group()
  await saveDeck(ben, deckValues(typed(ids.anna, { commander: 'Tide' })), null)
  await send(ben, anna)
  const { decks, players } = await readDeckForm(anna, null)
  expect(sameDeck(decks, players, ids.anna, 'tide')?.player).toBe(ids.anna)
  expect(sameDeck(decks, players, ids.ben, 'tide')).toBeNull()
})

it('keeps the deck and its games when Ben gives it a new commander, and leaves the fields he didn’t touch', async () => {
  const { ben, anna, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  at('18:00')
  const id = await saveDeck(ben, deckValues(typed(guest, { bracket: 2 })), null)
  await create(ben, 'games', aGame([guest, id], [ids.ben, await saveDeck(ben, deckValues(typed(ids.ben)), null)]))
  await exchange(ben, anna)

  // Finn doesn't use the app, so both look after his deck, each without knowing of the other's change.
  at('19:00')
  const before = (await readDeckForm(anna, id)).deck!
  await saveDeck(anna, deckValues(typed(guest, { bracket: 2, link: 'archidekt.com/decks/1' })), before)
  at('20:00')
  await saveDeck(ben, deckValues(typed(guest, { commander: 'Krenko, Tin Street Kingpin', label: 'Krenko', bracket: 2 })), (await readDeckForm(ben, id)).deck)
  await exchange(ben, anna)

  expect(await anna.decks.get(id)).toMatchObject({ commander: 'Krenko, Tin Street Kingpin', label: 'Krenko', bracket: 2, deckUrl: 'https://archidekt.com/decks/1' })
  expect(await gamesOf(anna, id)).toBe(1)
  await expectSame(ben, anna)
})

it('lets only the owner change or delete a deck of someone who uses the app', async () => {
  const { ben, anna, ids } = await group()
  const id = await saveDeck(anna, deckValues(typed(ids.anna)), null)
  await exchange(anna, ben)
  const before = (await readDeckForm(ben, id)).deck!
  await expect(saveDeck(ben, deckValues(typed(ids.anna, { bracket: 5 })), before)).rejects.toThrow('Only the owner')
  await expect(deleteDeck(ben, id)).rejects.toThrow('Only the owner')
  // The form says whose it is, without "Try again", which would fail every time.
  expect(notSaved(await deleteDeck(ben, id).catch((error: unknown) => error))).toBe('Only Anna can change this deck now.')
  expect(notSaved(new Error('The disk is full.'))).toBe('Not saved. Try again.')
  // Nothing changed is nothing to save.
  await saveDeck(ben, deckValues(typed(ids.anna)), before)
})

it('deletes a deck on every phone, keeps its games, and a phone that was away can’t bring it back', async () => {
  const { ben, anna, gorge, ids } = await group()
  const id = await saveDeck(ben, deckValues(typed(ids.ben)), null)
  const other = await saveDeck(anna, deckValues(typed(ids.anna, { commander: 'Tide' })), null)
  await create(ben, 'games', aGame([ids.ben, id], [ids.anna, other]))
  await exchange(ben, anna)
  await exchange(ben, gorge)

  at('21:00')
  await deleteDeck(ben, id)
  await exchange(ben, anna)
  // Gorge was away with the old version, and passes it on to Anna afterwards.
  await exchange(gorge, anna)
  await exchange(anna, ben)

  for (const db of [ben, anna, gorge]) {
    expect((await db.decks.get(id))?.deletedAt).not.toBeNull()
    expect((await readDeckList(db)).listed.map(({ deck }) => deck.id)).toEqual([other])
    expect(await gamesOf(db, id)).toBe(1)
  }
  const { decks, players } = await readDeckForm(ben, null)
  expect(sameDeck(decks, players, ids.ben, 'Krenko, Mob Boss')).toBeNull()
  await expectSame(ben, anna, gorge)
})

it('saves a description, shares it like the other fields, keeps it in the file, and reads a deck from before it as having none', async () => {
  const { ben, anna } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  at('18:00')
  const id = await saveDeck(ben, deckValues(typed(guest, { description: '  Goblins, then\nmore goblins.  ' })), null)
  expect((await ben.decks.get(id))?.description).toBe('Goblins, then\nmore goblins.')
  await exchange(ben, anna)
  // Finn doesn't use the app: Anna changes the description, Ben the bracket, and both arrive.
  at('19:00')
  await saveDeck(anna, deckValues(typed(guest, { description: 'Goblins.' })), (await readDeckForm(anna, id)).deck)
  at('20:00')
  await saveDeck(ben, deckValues(typed(guest, { bracket: 2, description: 'Goblins, then\nmore goblins.' })), (await readDeckForm(ben, id)).deck)
  await exchange(ben, anna)
  expect(await anna.decks.get(id)).toMatchObject({ bracket: 2, description: 'Goblins.' })
  expect((await readDeckPage(ben, id))?.description).toBe('Goblins.')
  await expectSame(ben, anna)

  // The file, which is also the backup, keeps it.
  const key = await newKey()
  const restored = aPhone()
  await joinGroup(restored, 'key')
  await receive(restored, await unpack(await pack(await everything(ben), key), key))
  expect((await restored.decks.get(id))?.description).toBe('Goblins.')

  // A phone from before et-40 sends its decks without the field: they read as having none, and the field arrives later.
  const older = (await everything(ben)).map(record => {
    if (record.id !== id) return record
    const { description: _, edits: { description: __, ...edits }, ...rest } = record as typeof record & { description: string; edits: Record<string, unknown> }
    return { ...rest, edits }
  })
  const fresh = aPhone()
  await joinGroup(fresh, 'key')
  expect(await receive(fresh, JSON.parse(JSON.stringify(older)))).toMatchObject({ unreadable: 0 })
  expect((await fresh.decks.get(id))?.description).toBe('')
  expect((await readDeckPage(fresh, id))?.description).toBe('')
  await send(ben, fresh)
  expect((await fresh.decks.get(id))?.description).toBe('Goblins.')
})

it('starts the form with whose phone it is and everyone to choose from', async () => {
  const { ben, ids } = await group()
  const form = await readDeckForm(ben, null)
  expect(form.me).toBe(ids.ben)
  expect(form.players.map(player => player.name)).toEqual(['Anna', 'Ben', 'Gorge'])
  expect(form.deck).toBeNull()
  expect((await readDeckForm(aPhone(), null)).me).toBeNull()
})
