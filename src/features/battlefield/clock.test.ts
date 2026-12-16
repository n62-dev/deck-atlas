import { expect, it } from 'vitest'
import { clockText } from './clock'

it('shows minutes and seconds, and hours once there are some', () => {
  expect(clockText(0)).toBe('0:00')
  expect(clockText(7_999)).toBe('0:07')
  expect(clockText(425_000)).toBe('7:05')
  expect(clockText(3_600_000)).toBe('1:00:00')
  expect(clockText(3_729_000)).toBe('1:02:09')
})

it('never shows a negative time, for a phone whose clock was set back', () => {
  expect(clockText(-5_000)).toBe('0:00')
})
