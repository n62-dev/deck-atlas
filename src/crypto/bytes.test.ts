import { expect, it } from 'vitest'
import { canonical, fromBase64Url, pack, toBase64Url, unpack, utf8 } from './bytes'

it('writes base64url without padding and reads back exactly that', () => {
  for (const bytes of [[], [0], [255, 254], [1, 2, 3], [251, 255, 191]]) {
    const text = toBase64Url(Uint8Array.from(bytes))
    expect(text).toMatch(/^[A-Za-z0-9_-]*$/)
    expect(Array.from(fromBase64Url(text)!)).toEqual(bytes)
  }
  expect(toBase64Url(Uint8Array.from([251, 255, 191]))).toBe('-_-_')
})

it('refuses text that is not the one spelling of some bytes', () => {
  expect(fromBase64Url('AB=')).toBeNull()
  expect(fromBase64Url('A+B/')).toBeNull()
  expect(fromBase64Url('A')).toBeNull() // no whole number of bytes
  expect(fromBase64Url('AB')).toBeNull() // spare bits that aren't zero: 'AA' is the one spelling
  expect(fromBase64Url('AA')).not.toBeNull()
})

it('writes the suite first and the parts after it, and reads them back', () => {
  const text = pack(7, Uint8Array.from([1, 2, 3]), Uint8Array.from([]), utf8('made up'))
  expect(text).toBe('7.AQID..bWFkZSB1cA')
  const packed = unpack(text, 3)!
  expect(packed.suite).toBe(7)
  expect(packed.parts.map(part => Array.from(part))).toEqual([[1, 2, 3], [], Array.from(utf8('made up'))])
})

it('refuses what is not a suite number and exactly the parts asked for', () => {
  expect(unpack('1.AQID', 2)).toBeNull()
  expect(unpack('1.AQID.AQID', 1)).toBeNull()
  expect(unpack('0.AQID', 1)).toBeNull()
  expect(unpack('01.AQID', 1)).toBeNull()
  expect(unpack('x.AQID', 1)).toBeNull()
  expect(unpack('1.A', 1)).toBeNull()
  expect(unpack(undefined, 1)).toBeNull()
  expect(unpack({ suite: 1 }, 1)).toBeNull()
})

it('writes the same text for the same value, whatever order its fields are in', () => {
  expect(canonical({ b: 1, a: { d: [{ y: 1, x: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[{"x":2,"y":1}]},"b":1}')
  expect(canonical({ a: 1, b: 2 })).toBe(canonical({ b: 2, a: 1 }))
})
