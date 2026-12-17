import { afterEach, expect, it, vi } from 'vitest'
import { mayEdit, usesApp } from '../core/permission'
import type { Database } from './database'
import { create, edit } from './edit'
import { changeMe, chooseMe, forgetMe, joinGroup, readGroup } from './group'
import { aPhone, at, exchange, expectSame, group, send } from './test-phones'

/* "Uses the app" is kept per phone: each answer to "Who are you?" is an entry of the player, and "That's not me" takes back only this phone's. */

afterEach(() => vi.useRealTimers())

async function mayEditOn(db: Database, id: string) {
  const record = (await db.decks.get(id)) ?? (await db.players.get(id))
  return mayEdit(record!, (await db.getOwn())?.me ?? null, await db.players.toArray())
}

const usesAppOn = async (db: Database, player: string) => usesApp(player, await db.players.toArray())

it('keeps Anna’s decks hers when Ben taps her name by mistake before her answer reached his phone, and takes it back', async () => {
  const first = aPhone()
  await joinGroup(first, 'key')
  at('18:00')
  const anna = await create(first, 'players', { name: 'Anna' })
  await create(first, 'players', { name: 'Ben' })
  const [annas, bens] = [aPhone(), aPhone()]
  for (const phone of [annas, bens]) {
    await joinGroup(phone, 'key')
    await send(first, phone)
  }
  at('18:01')
  await chooseMe(annas, anna)
  const deck = await create(annas, 'decks', { player: anna, commander: 'Tide' })
  at('18:02')
  // His phone hasn't heard of hers, so it doesn't ask first.
  await chooseMe(bens, anna)
  await exchange(annas, bens)
  at('18:03')
  await forgetMe(bens)
  await exchange(annas, bens)

  await expectSame(annas, bens)
  expect(await usesAppOn(bens, anna)).toBe(true)
  expect((await annas.getOwn())?.me).toBe(anna)
  expect(await mayEditOn(bens, deck)).toBe(false)
  await expect(edit(bens, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
})

it('keeps Anna using the app when her old phone says "That’s not me" before it heard of her new one', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await exchange(anna, ben)
  const second = aPhone()
  await joinGroup(second, 'key')
  await send(ben, second)
  at('19:00')
  await chooseMe(second, ids.anna)
  at('19:30')
  await forgetMe(anna)
  await exchange(anna, second)
  await exchange(second, ben)

  await expectSame(ben, anna, second)
  expect(await usesAppOn(ben, ids.anna)).toBe(true)
  expect(await mayEditOn(ben, deck)).toBe(false)
  expect(await mayEditOn(second, deck)).toBe(true)
})

it('gives a guest back to everyone once both phones that answered with him took it back', async () => {
  const { ben, anna } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  const deck = await create(ben, 'decks', { player: guest, commander: 'Ember' })
  const [x, y] = [aPhone(), aPhone()]
  for (const phone of [x, y]) await joinGroup(phone, 'key')
  await send(ben, x)
  at('19:00')
  await chooseMe(x, guest)
  await send(x, y)
  at('19:10')
  // Asked first, since x's answer is there, and confirmed anyway.
  expect((await readGroup(y))?.otherPhones.get(guest)).toBe(1)
  await chooseMe(y, guest)
  await exchange(x, y)
  expect(await usesAppOn(ben, guest)).toBe(false) // Ben's phone hasn't heard of either yet
  await send(x, ben)
  expect(await mayEditOn(ben, deck)).toBe(false)

  at('19:20')
  await forgetMe(x)
  await forgetMe(y)
  await exchange(x, y)
  for (const phone of [x, y]) await exchange(phone, ben)
  await exchange(ben, anna)
  await expectSame(ben, anna, x, y)
  expect(await usesAppOn(anna, guest)).toBe(false)
  await edit(ben, deck, { bracket: 2 })

  // Finn installs the app after all, on one of these phones.
  await chooseMe(y, guest)
  await exchange(y, ben)
  expect(await usesAppOn(ben, guest)).toBe(true)
  await expect(edit(ben, deck, { bracket: 3 })).rejects.toThrow('Only the owner')
})

it('lets a phone take back its answer and give it again', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  await forgetMe(anna)
  await chooseMe(anna, ids.anna)
  await exchange(anna, ben)
  expect(Object.values((await ben.players.get(ids.anna))!.phones).sort()).toEqual([false, true])
  await expect(edit(ben, deck, { bracket: 5 })).rejects.toThrow('Only the owner')
})

it('keeps Anna’s decks hers when she is merged into a second “Anna” that someone added, and the other way round', async () => {
  const { ben, anna, ids } = await group()
  const deck = await create(anna, 'decks', { player: ids.anna, commander: 'Tide' })
  const twin = await create(ben, 'players', { name: 'Anna' })
  const twinsDeck = await create(ben, 'decks', { player: twin, commander: 'Ember' })
  await exchange(anna, ben)
  await edit(anna, ids.anna, { mergedInto: twin })
  await exchange(anna, ben)

  expect((await readGroup(anna))?.me?.id).toBe(twin)
  expect((await readGroup(ben))?.otherPhones.get(twin)).toBe(1)
  for (const id of [deck, twinsDeck]) {
    expect(await mayEditOn(anna, id)).toBe(true)
    expect(await mayEditOn(ben, id)).toBe(false)
  }
  await edit(anna, deck, { bracket: 3 })

  // The other way round, which is what someone would rather do.
  const { ben: ben2, anna: anna2, ids: ids2 } = await group()
  const second = await create(ben2, 'players', { name: 'Anna' })
  const secondsDeck = await create(ben2, 'decks', { player: second, commander: 'Ember' })
  await edit(ben2, second, { mergedInto: ids2.anna })
  await exchange(ben2, anna2)
  expect(await mayEditOn(ben2, secondsDeck)).toBe(false)
  expect(await mayEditOn(anna2, secondsDeck)).toBe(true)
})

it('changes the alias in one step, to a player or someone new, and counts only the other phones a name is picked on', async () => {
  const { ben, anna, ids } = await group()
  // Anna's own phone doesn't count for her; Ben's sees hers.
  expect((await readGroup(anna))?.otherPhones.has(ids.anna)).toBe(false)
  expect((await readGroup(ben))?.otherPhones.get(ids.anna)).toBe(1)

  await changeMe(anna, { player: ids.ben })
  expect((await readGroup(anna))?.me?.id).toBe(ids.ben)
  expect((await readGroup(anna))?.otherPhones.get(ids.ben)).toBe(1)
  expect((await readGroup(anna))?.otherPhones.has(ids.anna)).toBe(false)
  await exchange(anna, ben)
  expect(await usesAppOn(ben, ids.anna)).toBe(false)

  await changeMe(anna, { name: 'Sorrel' })
  expect((await readGroup(anna))?.me?.name).toBe('Sorrel')
  // Ben's name is left to Ben's own phone.
  expect((await readGroup(anna))?.otherPhones.get(ids.ben)).toBe(1)
})
