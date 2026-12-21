import { liveQuery } from 'dexie'
import { expect, it } from 'vitest'
import { readDeckList } from './deck-list'
import { create } from './edit'
import { readGroup } from './group'
import { aStartedPhone } from './test-phones'

// A screen follows a query with Dexie's `liveQuery`, which loses the reads after an `await` of a plain promise: what the queries read of this phone must not.
it('tells a screen that follows the deck list or the group of a change made on this phone', async () => {
  const ben = await aStartedPhone()
  const [decks, players]: number[][] = [[], []]
  const subs = [
    liveQuery(() => readDeckList(ben)).subscribe(list => decks.push(list.listed.length)),
    liveQuery(() => readGroup(ben)).subscribe(group => players.push(group?.players.length ?? 0)),
  ]
  await new Promise(resolve => setTimeout(resolve, 100))
  await create(ben, 'decks', { player: (await ben.getOwn())!.me!, commander: 'Tide' })
  await create(ben, 'players', { name: 'Anna' })
  await new Promise(resolve => setTimeout(resolve, 300))
  subs.forEach(sub => sub.unsubscribe())
  expect(decks.at(-1)).toBe(1)
  expect(players.at(-1)).toBe(2)
})
