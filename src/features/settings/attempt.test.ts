import { afterEach, expect, it, vi } from 'vitest'
import { DEVICE_STOPPED, NOT_DELIVERED } from '../../db/admin-lock'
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

it('says when the list changed under an admin action, and not for another failure', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const saving = new Attempt()
  await saving.run(() => Promise.reject(new Error('The list changed. Try again.')))
  expect([saving.failed, saving.listChanged]).toEqual([true, true])
  await saving.run(() => Promise.reject(new Error('full')))
  expect([saving.failed, saving.listChanged]).toEqual([true, false])
})

it('says when the new device is on the list but got nothing, and shows nothing when it stopped (the screen says so)', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const saving = new Attempt()
  await saving.run(() => Promise.reject(new Error(NOT_DELIVERED)))
  expect([saving.failed, saving.undelivered]).toEqual([true, true])
  expect(await saving.run(() => Promise.reject(new Error(DEVICE_STOPPED)))).toBe(false)
  expect([saving.failed, saving.undelivered]).toEqual([false, false])
})
