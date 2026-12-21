import { expect, it } from 'vitest'
import { Gate } from './gate'
import { BLOCK, MINUTE, SIZES } from './limits'

const heard = new Set(['ben'])
const from = (userId: string, byteLength = 100, peerId = `${userId}-1`) => ({ peerId, userId, byteLength })

it('lets in a phone that is heard, and refuses anyone else without keeping anything about them', () => {
  const gate = new Gate(userId => heard.has(userId))
  expect(gate.allow('hello', from('ben'))).toBe(true)
  for (let round = 0; round < 10_000; round++) expect(gate.allow('edits', from('xena', 10 ** 9, `xena-${round}`))).toBe(false)
  // Not blocked either: a phone that is added to the list later is let in without having to reconnect.
  expect(gate.isBlocked('xena')).toBe(false)
  expect(gate.allow('hello', from('xena', 100, 'xena-1'))).toBe(false)
})

it('blocks a heard phone when a message is over the limit of its action, or the action is not one of ours', () => {
  const gate = new Gate(() => true)
  expect(gate.allow('hello', from('ben', SIZES.hello))).toBe(true)
  expect(gate.allow('hello', from('ben', SIZES.hello + 1))).toBe(false)
  expect(gate.isBlocked('ben')).toBe(true)
  expect(gate.allow('hello', from('ben', 10))).toBe(false)
  expect(gate.allow('hello', from('cleo'))).toBe(true)
  expect(gate.allow('mystery', from('dan'))).toBe(false)
  expect(gate.isBlocked('dan')).toBe(true)
})

it('keeps a block for 10 minutes over reconnects (a new peer id), then lets the phone in again with a fresh count', () => {
  let now = 0
  const gate = new Gate(() => true, SIZES, { messages: 3, bytes: 1000, edits: 100 }, () => now)
  expect(gate.allow('hello', from('ben', SIZES.hello + 1, 'ben-1'))).toBe(false)
  // It reconnects as another peer: still blocked, and asking again doesn't start the 10 minutes over.
  now = 5 * MINUTE
  expect(gate.allow('hello', from('ben', 10, 'ben-2'))).toBe(false)
  expect(gate.isBlocked('ben')).toBe(true)
  now = BLOCK - 1
  expect(gate.allow('hello', from('ben', 10, 'ben-3'))).toBe(false)
  now = BLOCK
  expect(gate.isBlocked('ben')).toBe(false)
  for (let at = 0; at < 3; at++) expect(gate.allow('hello', from('ben', 10, 'ben-4'))).toBe(true)
  expect(gate.allow('hello', from('ben', 10, 'ben-4'))).toBe(false)
  expect(gate.isBlocked('ben')).toBe(true)
  // Another phone is never held back by it.
  expect(gate.allow('hello', from('cleo'))).toBe(true)
})

it('blocks a phone that sends more messages or bytes in a minute than it may, and starts counting again the next minute', () => {
  let now = 0
  const gate = new Gate(() => true, SIZES, { messages: 3, bytes: 1000, edits: 100 }, () => now)
  for (let at = 0; at < 3; at++) expect(gate.allow('hello', from('ben'))).toBe(true)
  now = MINUTE - 1
  expect(gate.allow('hello', from('ben'))).toBe(false)
  expect(gate.isBlocked('ben')).toBe(true)
  now = MINUTE - 1 + BLOCK
  expect(gate.allow('hello', from('ben'))).toBe(true)
  now += MINUTE
  expect(gate.allow('edits', from('ben', 1001))).toBe(false)
  now += BLOCK
  expect(gate.allow('hello', from('ben'))).toBe(true)
})

it('blocks a phone for 10 minutes when a forged signature is reported, whatever connection it comes on', () => {
  let now = 0
  const gate = new Gate(() => true, SIZES, undefined, () => now)
  gate.block('ben')
  expect(gate.allow('hello', from('ben', 10, 'ben-9'))).toBe(false)
  now = BLOCK
  expect(gate.allow('hello', from('ben', 10, 'ben-9'))).toBe(true)
})

it('counts the edits a phone sends and blocks it over the rate', () => {
  let now = 0
  const gate = new Gate(() => true, SIZES, { messages: 100, bytes: 10 ** 9, edits: 120 }, () => now)
  expect([gate.charge('ben', 50), gate.charge('ben', 50), gate.charge('ben', 50)]).toEqual([true, true, false])
  expect(gate.isBlocked('ben')).toBe(true)
  expect(gate.charge('ben', 1)).toBe(false)
  now = BLOCK
  expect(gate.charge('ben', 50)).toBe(true)
})
