import { expect, it } from 'vitest'
import { FILE, MiB, pack, unpack } from './old-file'
import { newKey, readKey } from './old-key'

const records = [{ id: 'players/1', name: 'Ada' }, { id: 'players/2', name: 'Zoë 🐉' }]

it('brings back what was packed, and shows none of it without the key', async () => {
  const key = await newKey()
  const file = await pack(records, key)
  expect(file).not.toContain('Ada')
  expect(await unpack(file, key)).toEqual(records)
  expect(await pack(records, key)).not.toBe(file)
})

it('handles a file larger than a year of games', async () => {
  const key = await newKey()
  const many = Array.from({ length: 20_000 }, () => ({ id: crypto.randomUUID() }))
  expect(await unpack(await pack(many, key), key)).toEqual(many)
})

it('says what is wrong with a file', async () => {
  const key = await newKey()
  const file = await pack(records, key)
  const altered = (parts: object) => JSON.stringify({ ...JSON.parse(file), ...parts })
  await expect(unpack(file, await newKey())).rejects.toThrow('another group')
  await expect(unpack(altered({ format: 2 }), key)).rejects.toThrow('newer version')
  await expect(unpack(file.slice(0, -20), key)).rejects.toThrow('damaged')
  await expect(unpack(altered({ data: JSON.parse(file).data.replace(/^.{8}/, 'AAAAAAAA') }), key)).rejects.toThrow('damaged')
  await expect(unpack(altered({ iv: undefined }), key)).rejects.toThrow('damaged')
  for (const text of ['', 'hello', '[]', '{"app":"other"}']) await expect(unpack(text, key)).rejects.toThrow('isn’t a Deck Atlas file')
})

it('refuses a file too large, or one that unpacks to too much, before it is all in memory', async () => {
  const key = await newKey()
  const file = await pack(records, key)
  await expect(unpack(file, key, { ...FILE, packed: file.length - 1 })).rejects.toThrow('too large')
  // A few KiB that unpack to 2 MiB, as a gzip bomb would unpack to gigabytes.
  const bomb = await pack([' '.repeat(2 * MiB)], key)
  expect(bomb.length).toBeLessThan(20_000)
  await expect(unpack(bomb, key, { ...FILE, unpacked: MiB })).rejects.toThrow('damaged')
  expect(await unpack(bomb, key)).toHaveLength(1)
})

it('reads a key however it was typed, and notices a typo', async () => {
  const key = await newKey()
  expect(key).toMatch(/^([0-9a-f]{4} ){8}[0-9a-f]{4}$/)
  expect(await readKey(` ${key.toUpperCase().replaceAll(' ', '-')}\n`)).toBe(key)
  expect(await readKey(key.replaceAll(' ', ''))).toBe(key)
  const typo = (key[0] === 'a' ? 'b' : 'a') + key.slice(1)
  for (const wrong of ['', 'hello', key.slice(0, -1), `${key}0`, typo]) expect(await readKey(wrong)).toBeNull()
})
