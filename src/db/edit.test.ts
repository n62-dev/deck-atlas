import { afterEach, expect, it, vi } from 'vitest'
import { create, edit } from './edit'
import { everything, receive } from './receive'
import { at, exchange, group, send } from './test-phones'

afterEach(() => vi.useRealTimers())

it('stamps an edit later than what it replaces, also when this phone’s clock is behind', async () => {
  const { ben, anna } = await group()
  at('20:10')
  const guest = await create(ben, 'players', { name: 'Finn' })
  await exchange(ben, anna)
  at('20:00')
  // "Fin" sorts below "Finn", so on equal times it would lose (merge.ts): it wins only by the later stamp.
  await edit(anna, guest, { name: 'Fin' })
  expect((await anna.players.get(guest))?.edits.name.time).toBe(new Date('2026-12-18T20:10').getTime() + 1)
  await exchange(ben, anna)
  expect((await ben.players.get(guest))?.name).toBe('Fin')
})

it('never stamps above the largest time other phones take, also on top of one raised by hand in a file (data-5)', async () => {
  const { ben, anna } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  const file = JSON.parse(JSON.stringify(await everything(ben)))
  file.find((record: { id: string }) => record.id === guest).edits.name.time = Number.MAX_SAFE_INTEGER
  await receive(anna, file)

  await edit(anna, guest, { name: 'Fin' })
  expect((await anna.players.get(guest))?.edits.name.time).toBe(Number.MAX_SAFE_INTEGER)
  expect((await send(anna, ben)).unreadable).toBe(0)
})

it('refuses a value that no phone would take', async () => {
  const { ben, ids } = await group()
  const deck = await create(ben, 'decks', { player: ids.ben, commander: 'Ember' })
  await expect(edit(ben, deck, { bracket: 9 })).rejects.toThrow("decks can't have this bracket.")
  await expect(edit(ben, ids.ben, { name: '' })).rejects.toThrow("players can't have this name.")
  expect(await ben.decks.get(deck)).toMatchObject({ bracket: null })
  expect(await ben.players.get(ids.ben)).toMatchObject({ name: 'Ben' })
})
