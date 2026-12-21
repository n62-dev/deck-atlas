import { afterEach, expect, it, vi } from 'vitest'
import { Attempt } from './attempt.svelte'

afterEach(() => vi.restoreAllMocks())

it('remembers a failure until the next try works', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const saving = new Attempt()
  expect(await saving.run(() => Promise.reject(new Error('full')))).toBe(false)
  expect(saving.failed).toBe(true)
  expect(await saving.run(async () => {})).toBe(true)
  expect(saving.failed).toBe(false)
})

it('shows no failure when the person cancels the lock’s sheet', async () => {
  const saving = new Attempt()
  expect(await saving.run(() => Promise.reject(new DOMException('cancelled', 'NotAllowedError')))).toBe(false)
  expect(saving.failed).toBe(false)
})
