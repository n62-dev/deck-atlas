import { expect, it } from 'vitest'
import { pack, unpack, utf8 } from './bytes'
import { open, seal } from './seal'
import { sign, verify } from './sign'
import { newRecoveryCode, makeRecoveryKeys, openRecoveryKey, openRecoveryKeys, sealRecoveryKey } from './recovery'

// Made up: the recovery key, as any bytes.
const KEY = utf8('made-up recovery key')
const GROUP = 'made-up-group'

it('makes a code of 128 random bits in eight groups of four digits, a different one each time', () => {
  const code = newRecoveryCode()
  expect(code).toMatch(/^([0-9a-f]{4} ){7}[0-9a-f]{4}$/)
  expect(newRecoveryCode()).not.toBe(code)
})

it('opens the box with the code, however it was typed', async () => {
  const code = newRecoveryCode()
  const box = await sealRecoveryKey(1, code, GROUP, KEY)
  expect(box.startsWith('1.')).toBe(true)
  expect(await openRecoveryKey(code, GROUP, box)).toEqual(KEY)
  expect(await openRecoveryKey(code.toUpperCase().replaceAll(' ', '-'), GROUP, box)).toEqual(KEY)
  expect(await openRecoveryKey(` ${code.replaceAll(' ', '')} `, GROUP, box)).toEqual(KEY)
})

it('does not open with a wrong code, one digit off, or something that is no code', async () => {
  const code = newRecoveryCode()
  const box = await sealRecoveryKey(1, code, GROUP, KEY)
  expect(await openRecoveryKey(newRecoveryCode(), GROUP, box)).toBeNull()
  expect(await openRecoveryKey(`${code.slice(0, -1)}${code.endsWith('0') ? '1' : '0'}`, GROUP, box)).toBeNull()
  for (const bad of ['', 'made up', code.slice(0, -5), `${code} 0`]) expect(await openRecoveryKey(bad, GROUP, box)).toBeNull()
  await expect(sealRecoveryKey(1, 'short', GROUP, KEY)).rejects.toThrow('Not a recovery code')
})

it('does not open a box that was changed', async () => {
  const code = newRecoveryCode()
  const { suite, parts } = unpack(await sealRecoveryKey(1, code, GROUP, KEY), 2)!
  for (let part = 0; part < 2; part++) {
    const changed = parts.map(bytes => new Uint8Array(bytes))
    changed[part][0] ^= 1
    expect(await openRecoveryKey(code, GROUP, pack(suite, ...changed))).toBeNull()
  }
  expect(await openRecoveryKey(code, GROUP, 'not a box')).toBeNull()
})

it('makes a different box every time', async () => {
  const code = newRecoveryCode()
  expect(await sealRecoveryKey(1, code, GROUP, KEY)).not.toBe(await sealRecoveryKey(1, code, GROUP, KEY))
})

it('opens only for the group it was made for', async () => {
  const code = newRecoveryCode()
  const box = await sealRecoveryKey(1, code, GROUP, KEY)
  expect(await openRecoveryKey(code, 'another-group', box)).toBeNull()
  expect(await openRecoveryKey(code, '', box)).toBeNull()
})

it('makes recovery keys that the code opens again as keys that sign and open sealed secrets, and that cannot be exported', async () => {
  const code = newRecoveryCode()
  const { keys, box } = await makeRecoveryKeys(1, code, GROUP)
  const opened = (await openRecoveryKeys(code, GROUP, box))!
  expect(opened.suite).toBe(1)
  expect(await verify(keys, 'list', { made: 'up' }, await sign(opened, 'list', { made: 'up' }))).toBe(true)
  expect(await open(opened, await seal(keys, utf8('made-up secret')))).toEqual(utf8('made-up secret'))
  await expect(crypto.subtle.exportKey('jwk', opened.sign.privateKey)).rejects.toThrow()
  expect(await openRecoveryKeys(newRecoveryCode(), GROUP, box)).toBeNull()
  expect(await openRecoveryKeys(code, 'another-group', box)).toBeNull()
  // Sealed bytes that are not keys.
  expect(await openRecoveryKeys(code, GROUP, await sealRecoveryKey(1, code, GROUP, KEY))).toBeNull()
})
