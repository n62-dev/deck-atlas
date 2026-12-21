import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** Starting the app anew with a page to show (bug hunt J9): with a new version waiting, one reload takes it and keeps what was to be shown. */

const update = vi.hoisted(() => ({ ready: false, install: vi.fn() }))
vi.mock('../../ui/hold-updates', () => ({ takeWaitingUpdate: () => (update.ready ? (update.install(), true) : false) }))
vi.mock('../../db/groups', () => ({ chooseGroup: () => {} }))

const reload = vi.fn()
let stored: string | null

beforeEach(() => {
  stored = null
  reload.mockClear()
  update.install.mockClear()
  vi.stubGlobal('location', { reload })
  vi.stubGlobal('sessionStorage', { getItem: () => stored, setItem: (_: string, value: string) => void (stored = value), removeItem: () => void (stored = null) })
})
afterEach(() => void vi.unstubAllGlobals())

it('reloads once when nothing is waiting, and keeps what the next start shows', async () => {
  update.ready = false
  const { startAnew } = await import('./next-start')
  startAnew({ page: 'group', joined: true, groupName: 'Friday table' })
  expect([reload.mock.calls.length, update.install.mock.calls.length]).toEqual([1, 0])
  expect(JSON.parse(stored!)).toEqual({ page: 'group', joined: true, groupName: 'Friday table' })
})

it('takes the waiting version instead of a plain reload, which would use up what the next start shows', async () => {
  update.ready = true
  const { startAnew } = await import('./next-start')
  startAnew({ page: 'group', joined: true, groupName: 'Friday table' })
  expect([reload.mock.calls.length, update.install.mock.calls.length]).toEqual([0, 1])
  expect(JSON.parse(stored!)).toEqual({ page: 'group', joined: true, groupName: 'Friday table' })
})
