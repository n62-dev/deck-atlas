import { expect, it } from 'vitest'
import { pack, unpack, utf8 } from './bytes'
import { newRecoveryCode, openRecoveryKey, sealRecoveryKey } from './recovery'

// Made up: the recovery key, as any bytes.
const KEY = utf8('made-up recovery key')

it('makes a code of 128 random bits in eight groups of four digits, a different one each time', () => {
  const code = newRecoveryCode()
  expect(code).toMatch(/^([0-9a-f]{4} ){7}[0-9a-f]{4}$/)
  expect(newRecoveryCode()).not.toBe(code)
})

it('opens the box with the code, however it was typed', async () => {
  const code = newRecoveryCode()
  const box = await sealRecoveryKey(1, code, KEY)
  expect(box.startsWith('1.')).toBe(true)
  expect(await openRecoveryKey(code, box)).toEqual(KEY)
  expect(await openRecoveryKey(code.toUpperCase().replaceAll(' ', '-'), box)).toEqual(KEY)
  expect(await openRecoveryKey(` ${code.replaceAll(' ', '')} `, box)).toEqual(KEY)
})

it('does not open with a wrong code, one digit off, or something that is no code', async () => {
  const code = newRecoveryCode()
  const box = await sealRecoveryKey(1, code, KEY)
  expect(await openRecoveryKey(newRecoveryCode(), box)).toBeNull()
  expect(await openRecoveryKey(`${code.slice(0, -1)}${code.endsWith('0') ? '1' : '0'}`, box)).toBeNull()
  for (const bad of ['', 'made up', code.slice(0, -5), `${code} 0`]) expect(await openRecoveryKey(bad, box)).toBeNull()
  await expect(sealRecoveryKey(1, 'short', KEY)).rejects.toThrow('Not a recovery code')
})

it('does not open a box that was changed', async () => {
  const code = newRecoveryCode()
  const { suite, parts } = unpack(await sealRecoveryKey(1, code, KEY), 2)!
  for (let part = 0; part < 2; part++) {
    const changed = parts.map(bytes => new Uint8Array(bytes))
    changed[part][0] ^= 1
    expect(await openRecoveryKey(code, pack(suite, ...changed))).toBeNull()
  }
  expect(await openRecoveryKey(code, 'not a box')).toBeNull()
})

it('makes a different box every time', async () => {
  const code = newRecoveryCode()
  expect(await sealRecoveryKey(1, code, KEY)).not.toBe(await sealRecoveryKey(1, code, KEY))
})
