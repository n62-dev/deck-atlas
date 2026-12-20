import { expect, it } from 'vitest'
import { Gate } from './gate'
import { MINUTE, SIZES } from './limits'

const heard = new Set(['ben'])
const from = (userId: string, byteLength = 100, peerId = `${userId}-1`) => ({ peerId, userId, byteLength })

it('lets in a phone that is heard, and refuses anyone else without keeping anything about them', () => {
  const gate = new Gate(userId => heard.has(userId))
  expect(gate.allow('hello', from('ben'))).toBe(true)
  for (let round = 0; round < 10_000; round++) expect(gate.allow('edits', from('xena', 10 ** 9, `xena-${round}`))).toBe(false)
  // Not blocked either: a phone that is added to the list later is let in without having to reconnect.
  expect(gate.isBlocked('xena-1')).toBe(false)
  expect(gate.allow('hello', from('xena', 100, 'xena-1'))).toBe(false)
})

it('blocks a heard phone for the connection when a message is over the limit of its action, or the action is not one of ours', () => {
  const gate = new Gate(() => true)
  expect(gate.allow('hello', from('ben', SIZES.hello))).toBe(true)
  expect(gate.allow('hello', from('ben', SIZES.hello + 1))).toBe(false)
  expect(gate.isBlocked('ben-1')).toBe(true)
  expect(gate.allow('hello', from('ben', 10))).toBe(false)
  // Another phone, and the same one after it connects again (a new peer id), are not blocked.
  expect(gate.allow('hello', from('cleo'))).toBe(true)
  gate.forget('ben-1')
  expect(gate.allow('hello', from('ben'))).toBe(true)
  expect(gate.allow('mystery', from('dan'))).toBe(false)
  expect(gate.isBlocked('dan-1')).toBe(true)
})

it('blocks a phone that sends more messages or bytes in a minute than it may, and starts counting again the next minute', () => {
  let now = 0
  const gate = new Gate(() => true, SIZES, { messages: 3, bytes: 1000, edits: 100 }, () => now)
  for (let at = 0; at < 3; at++) expect(gate.allow('hello', from('ben'))).toBe(true)
  now = MINUTE - 1
  expect(gate.allow('hello', from('ben'))).toBe(false)
  expect(gate.isBlocked('ben-1')).toBe(true)
  gate.forget('ben-1')
  now = 2 * MINUTE
  expect(gate.allow('hello', from('ben'))).toBe(true)
  expect(gate.allow('edits', from('ben', 1000))).toBe(false)
  now = 4 * MINUTE
  gate.forget('ben-1')
  expect(gate.allow('hello', from('ben'))).toBe(true)
})

it('counts the edits a phone sends and blocks it over the rate', () => {
  const gate = new Gate(() => true, SIZES, { messages: 100, bytes: 10 ** 9, edits: 120 })
  expect([gate.charge('ben-1', 50), gate.charge('ben-1', 50), gate.charge('ben-1', 50)]).toEqual([true, true, false])
  expect(gate.isBlocked('ben-1')).toBe(true)
  expect(gate.charge('ben-1', 1)).toBe(false)
})
