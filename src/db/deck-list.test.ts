import { afterEach, expect, it, vi } from 'vitest'
import { findDecks, NO_FILTER } from '../core/deck-list'
import { readStartingFile, STARTING_FORMAT } from '../core/starting-file'
import { signList } from '../crypto/list-accept'
import { bodyOf } from '../crypto/list'
import type { Database } from './database'
import { readDeckList, readDeckPage } from './deck-list'
import { edit } from './edit'
import { freshStart } from './fresh-start'
import { takeList } from './members-store'
import { addDeck, addPlayer } from './seating'
import { startGroup } from './start-group'
import { aPhone, aPhoneInNoGroup, aStartedPhone, at, group, exchange } from './test-phones'

afterEach(() => vi.useRealTimers())

const newestFirst = async (db: Database) => findDecks((await readDeckList(db)).listed, { ...NO_FILTER, sort: 'newest' }).map(({ deck }) => deck.commander)

it('lists a deck added at the table with its owner, and without games yet', async () => {
  expect(await readDeckList(await aPhoneInNoGroup())).toEqual({ listed: [], deleted: [] })
  const phone = await aStartedPhone()
  const guest = await addPlayer(phone, 'Gorge')
  await addDeck(phone, guest, 'Edgar Markov', '')

  const { listed: [listed] } = await readDeckList(phone)
  expect(listed).toMatchObject({ owner: guest, ownerName: 'Gorge', games: 0, wins: 0, deck: { commander: 'Edgar Markov', mix: null } })
})

it('shows a deck’s page, with "Change the deck" for whoever this phone belongs to if they may', async () => {
  const phone = await aStartedPhone()
  const mine = await addDeck(phone, (await phone.getOwn())!.me!, 'Krenko, Mob Boss', '')
  const guests = await addDeck(phone, await addPlayer(phone, 'Gorge'), 'Edgar Markov', '')

  expect(await readDeckPage(phone, mine)).toMatchObject({ ownerName: 'Ben', record: null, lastGames: [], mayChange: true })
  // Gorge doesn't use the app, so everyone looks after his decks.
  expect(await readDeckPage(phone, guests)).toMatchObject({ ownerName: 'Gorge', mayChange: true })
  expect(await readDeckPage(phone, 'nowhere')).toBeNull()
})

it('sorts the newest added deck first, on every phone, also after a later change, a new owner and a Fresh start', async () => {
  const { ben, anna, ids } = await group()
  const guest = await addPlayer(ben, 'Fenn')
  at('13:00')
  const first = await addDeck(ben, ids.ben, 'Atraxa', '')
  at('14:00')
  await addDeck(ben, guest, 'Zur', '')
  at('15:00')
  const last = await addDeck(ben, guest, 'Krenko', '')
  at('16:00')
  await edit<'decks'>(ben, first, { bracket: 3, player: guest })
  await exchange(ben, anna)
  for (const phone of [ben, anna]) expect(await newestFirst(phone)).toEqual(['Krenko', 'Zur', 'Atraxa'])

  at('17:00')
  const start = (await freshStart(ben))!
  expect(await takeList(ben, await signList(start.body, (await ben.phone)!.keys, null))).not.toBeNull()
  await edit<'decks'>(ben, last, { deletedAt: Date.now() })
  await edit<'decks'>(ben, last, { deletedAt: null })
  expect(await newestFirst(ben)).toEqual(['Krenko', 'Zur', 'Atraxa'])
})

it('keeps decks from the move by name, whenever they were changed last, after those added since', async () => {
  at('12:00')
  const deck = (id: string, commander: string, time: number) => ({ id, time, fields: {
    player: 'players/wren', commander, secondCommander: '', label: '', bracket: null, mix: null, deckUrl: '', deletedAt: null, goneAt: null, mergedInto: null } })
  const file = readStartingFile({ format: STARTING_FORMAT, suite: 1, records: [
    { id: 'players/wren', time: 1, fields: { name: 'Wren', createdAt: 0, deletedAt: null, mergedInto: null } },
    deck('decks/a', 'Atraxa', 5), deck('decks/b', 'Edgar', 9), deck('decks/c', 'Krenko', 7),
  ] }, Date.now())!
  const { db } = await startGroup({ phone: await aPhone(), groupName: 'Friday table', myName: 'Wren', origin: 'https://atlas.example', rpId: 'atlas.example', passkeys: [], file, me: 'players/wren' })
  expect(await newestFirst(db)).toEqual(['Atraxa', 'Edgar', 'Krenko'])
  at('13:00')
  await addDeck(db, 'players/wren', 'Zur', '')
  expect(await newestFirst(db)).toEqual(['Zur', 'Atraxa', 'Edgar', 'Krenko'])
})
