import { expect, it } from 'vitest'
import { readDeckList } from './deck-list'
import { startGroup } from './group'
import { addDeck, addPlayer } from './seating'
import { aPhone } from './test-phones'

it('lists a deck added at the table with its owner, and without games yet', async () => {
  const phone = aPhone()
  expect(await readDeckList(phone)).toEqual([])

  await startGroup(phone, 'key', 'Ben')
  const guest = await addPlayer(phone, 'Gorge')
  await addDeck(phone, guest, 'Edgar Markov', '')

  const [listed] = await readDeckList(phone)
  expect(listed).toMatchObject({ owner: guest, ownerName: 'Gorge', games: 0, wins: 0, deck: { commander: 'Edgar Markov', mix: null } })
})
