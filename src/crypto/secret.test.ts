import { expect, it } from 'vitest'
import { fromBase64Url, utf8 } from './bytes'
import { lock, newGroupSecret, roomOf, SECRET_BYTES, unlock } from './secret'

it('makes 256 random bits, numbered from 1', () => {
  const [one, two] = [newGroupSecret(1), newGroupSecret(1)]
  expect(one.bytes).toHaveLength(SECRET_BYTES)
  expect(one.bytes).not.toEqual(two.bytes)
  for (const bad of [0, -1, 1.5, NaN, 2 ** 60]) expect(() => newGroupSecret(bad)).toThrow(RangeError)
})

it('gives the room a name and password from the secret, the group and the number: any change is another room, and the same input is the same room', async () => {
  const secret = newGroupSecret(1)
  const room = await roomOf(1, secret, 'made-up-group')
  expect(await roomOf(1, secret, 'made-up-group')).toEqual(room)
  expect(fromBase64Url(room.name)).toHaveLength(16)
  expect(fromBase64Url(room.password)).toHaveLength(16)
  expect(room.name).not.toBe(room.password)
  for (const other of [await roomOf(1, newGroupSecret(1), 'made-up-group'), await roomOf(1, secret, 'another-group'), await roomOf(1, { ...secret, number: 2 }, 'made-up-group')]) {
    expect(other.name).not.toBe(room.name)
    expect(other.password).not.toBe(room.password)
  }
})

it('locks bytes so that only the same secret, group, number and purpose open them, and a change to any byte is refused', async () => {
  const secret = newGroupSecret(2)
  const box = await lock(1, secret, 'made-up-group', 'file', utf8('made-up records'))
  expect(box).toMatch(/^1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  expect(new TextDecoder().decode((await unlock(secret, 'made-up-group', 'file', box))!)).toBe('made-up records')
  expect(await lock(1, secret, 'made-up-group', 'file', utf8('made-up records'))).not.toBe(box)
  for (const wrong of [
    await unlock(newGroupSecret(2), 'made-up-group', 'file', box),
    await unlock({ ...secret, number: 3 }, 'made-up-group', 'file', box),
    await unlock(secret, 'another-group', 'file', box),
    await unlock(secret, 'made-up-group', 'message', box),
    await unlock(secret, 'made-up-group', 'file', `${box.slice(0, -2)}AA`),
    await unlock(secret, 'made-up-group', 'file', 'not a box'),
    await unlock(secret, 'made-up-group', 'file', null),
    await unlock(secret, 'made-up-group', 'file', box.replace(/^1/, '1.1')),
  ]) expect(wrong).toBeNull()
})
