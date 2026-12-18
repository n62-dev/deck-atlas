import { expect, it } from 'vitest'
import { readDeckList, readDeckPage } from './deck-list'
import { startGroup } from './group'
import { addDeck, addPlayer } from './seating'
import { aPhone } from './test-phones'

it('lists a deck added at the table with its owner, and without games yet', async () => {
  const phone = aPhone()
  expect(await readDeckList(phone)).toEqual({ listed: [], deleted: [] })

  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const guest = await addPlayer(phone, 'Gorge')
  await addDeck(phone, guest, 'Edgar Markov', '')

  const { listed: [listed] } = await readDeckList(phone)
  expect(listed).toMatchObject({ owner: guest, ownerName: 'Gorge', games: 0, wins: 0, deck: { commander: 'Edgar Markov', mix: null } })
})

it('shows a deck’s page, with "Change the deck" for whoever this phone belongs to if they may', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const mine = await addDeck(phone, (await phone.getOwn())!.me!, 'Krenko, Mob Boss', '')
  const guests = await addDeck(phone, await addPlayer(phone, 'Gorge'), 'Edgar Markov', '')

  expect(await readDeckPage(phone, mine)).toMatchObject({ ownerName: 'Ben', record: null, lastGames: [], mayChange: true })
  // Gorge doesn't use the app, so everyone looks after his decks.
  expect(await readDeckPage(phone, guests)).toMatchObject({ ownerName: 'Gorge', mayChange: true })
  expect(await readDeckPage(phone, 'nowhere')).toBeNull()
})
