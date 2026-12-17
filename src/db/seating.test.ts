import { expect, it } from 'vitest'
import { mayEdit } from '../core/permission'
import { addDeck, addPlayer, readCommanders, readDeckNames, readDecks, readNames } from './seating'
import { startGroup } from './group'
import { aPhone } from './test-phones'

it('adds a guest and their deck at the table, and lists decks by name without the hidden ones', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const ben = (await phone.getOwn())!.me!
  const guest = await addPlayer(phone, 'Gorge')

  const kept = await addDeck(phone, guest, "Edgar Markov", '')
  await addDeck(phone, ben, 'Thrasios, Triton Hero', 'Tymna the Weaver')
  const merged = await addDeck(phone, ben, 'Edgar Markov', '')
  await phone.decks.update(merged, { mergedInto: kept })
  const gone = await addDeck(phone, ben, 'Old', '')
  await phone.decks.update(gone, { deletedAt: 1 })

  const decks = await readDecks(phone)
  expect(decks.map(deck => deck.label)).toEqual(['Edgar Markov', 'Thrasios + Tymna the Weaver'])
  expect(decks[0]).toMatchObject({ player: guest, commander: 'Edgar Markov', secondCommander: '' })
  expect(decks[1]).toMatchObject({ player: ben, secondCommander: 'Tymna the Weaver' })
})

it('gives a guest and their deck to everyone, until the guest uses the app', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const guest = await addPlayer(phone, 'Gorge')
  const deck = await addDeck(phone, guest, 'Edgar Markov', '')
  const [players, [stored]] = [await phone.players.toArray(), await phone.decks.toArray()]
  expect(mayEdit(stored, (await phone.getOwn())!.me, players)).toBe(true)
  expect(stored.id).toBe(deck)
})

it('finds the names of the players in the seats, after merging too', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const ben = (await phone.getOwn())!.me!
  const twice = await addPlayer(phone, 'Benny')
  await phone.players.update(twice, { mergedInto: ben })
  const seat = (player: string) => ({ player, deck: 'decks/x' })

  expect(await readNames(phone, [seat(ben), seat(twice), seat('players/unknown')])).toEqual(['Ben', 'Ben', ''])
})

it('finds the commanders in the seats by full name, also after the deck was merged, and none for a deck that is gone', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const ben = (await phone.getOwn())!.me!
  const pair = await addDeck(phone, ben, 'Thrasios, Triton Hero', 'Tymna the Weaver')
  const twice = await addDeck(phone, ben, 'Thrasios', 'Tymna')
  await phone.decks.update(twice, { mergedInto: pair })
  const single = await addDeck(phone, ben, "Atraxa, Praetors' Voice", '')
  const seat = (deck: string) => ({ player: ben, deck })

  expect(await readCommanders(phone, [seat(pair), seat(twice), seat(single), seat('decks/unknown')])).toEqual([
    ['Thrasios, Triton Hero', 'Tymna the Weaver'], ['Thrasios, Triton Hero', 'Tymna the Weaver'], ["Atraxa, Praetors' Voice"], [],
  ])
})

it('finds the names of the decks in the seats, also after the deck was merged, and an empty name for a deck that is gone', async () => {
  const phone = aPhone()
  await startGroup(phone, 'key', 'Friday table', 'Ben')
  const ben = (await phone.getOwn())!.me!
  const kept = await addDeck(phone, ben, 'Thrasios, Triton Hero', 'Tymna the Weaver')
  const twice = await addDeck(phone, ben, 'Thrasios', 'Tymna')
  await phone.decks.update(twice, { mergedInto: kept })
  const seat = (deck: string) => ({ player: ben, deck })

  expect(await readDeckNames(phone, [seat(kept), seat(twice), seat('decks/unknown')])).toEqual(['Thrasios + Tymna the Weaver', 'Thrasios + Tymna the Weaver', ''])
})
