import { beforeAll, expect, it } from 'vitest'
import { pack, unpack, utf8 } from './bytes'
import { makePhoneKeys, publicKeysOf, type PhoneKeys, type PublicKeys } from './keys'
import { open, seal } from './seal'

// Made up: a group secret, and two phones.
const SECRET = utf8('made-up group secret, 32 bytes!!!').slice(0, 32)
let ada: PhoneKeys, adaPublic: PublicKeys, ben: PhoneKeys, benPublic: PublicKeys

beforeAll(async () => {
  ;[ada, ben] = await Promise.all([makePhoneKeys(1), makePhoneKeys(1)])
  ;[adaPublic, benPublic] = await Promise.all([publicKeysOf(ada), publicKeysOf(ben)])
})

it('seals for one phone and that phone opens it, with the suite first in the box', async () => {
  const box = await seal(adaPublic, SECRET)
  expect(box.startsWith('1.')).toBe(true)
  expect(await open(ada, box)).toEqual(SECRET)
})

it('makes a different box every time', async () => {
  expect(await seal(adaPublic, SECRET)).not.toBe(await seal(adaPublic, SECRET))
})

it('cannot be opened by another phone', async () => {
  expect(await open(ben, await seal(adaPublic, SECRET))).toBeNull()
  expect(await open(ada, await seal(benPublic, SECRET))).toBeNull()
})

it('refuses a box with any part changed', async () => {
  const { suite, parts } = unpack(await seal(adaPublic, SECRET), 3)!
  for (let part = 0; part < 3; part++) {
    const changed = parts.map(bytes => new Uint8Array(bytes))
    changed[part][changed[part].length - 1] ^= 1
    expect(await open(ada, pack(suite, ...changed))).toBeNull()
  }
  expect(await open(ada, pack(suite, parts[0], parts[1], parts[2].slice(0, -1)))).toBeNull()
  expect(await open(ada, pack(suite, parts[0], parts[1]))).toBeNull()
})

it('refuses text that is not a box', async () => {
  for (const bad of ['', '1', '1.AA.AA.AA', 'x', '1.==.==.==']) expect(await open(ada, bad)).toBeNull()
})

it('cannot be moved to another suite or recipient by editing the box', async () => {
  const box = await seal(adaPublic, SECRET)
  expect(await open({ ...ada, suite: 2 }, box)).toBeNull()
  await expect(open(ada, `2${box.slice(1)}`)).rejects.toThrow('update the app')
})

it('seals nothing and a lot', async () => {
  expect(await open(ada, await seal(adaPublic, new Uint8Array(0)))).toEqual(new Uint8Array(0))
  const big = crypto.getRandomValues(new Uint8Array(60_000))
  expect(await open(ada, await seal(adaPublic, big))).toEqual(big)
})
