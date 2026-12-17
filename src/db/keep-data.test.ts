import { beforeEach, expect, it, vi } from 'vitest'

/** A browser that keeps the data once it said yes, and says `answer` when asked. */
function aBrowser(answer: boolean, kept = false) {
  return {
    asked: 0,
    persisted: async () => kept,
    async persist() {
      this.asked++
      kept ||= answer
      return answer
    },
  }
}

// Each test is a new start of the app.
let keepData: typeof import('./keep-data').keepData
let isKept: typeof import('./keep-data').isKept
beforeEach(async () => {
  vi.resetModules()
  ;({ keepData, isKept } = await import('./keep-data'))
})

it('asks once while the app runs, and gives the answer', async () => {
  const browser = aBrowser(false)
  expect(await keepData(browser)).toBe(false)
  expect(await keepData(browser)).toBe(false)
  expect(browser.asked).toBe(1)
  expect(await isKept(browser)).toBe(false)
})

it('asks again at the next start, and not at all once the browser keeps the data', async () => {
  const browser = aBrowser(true)
  expect(await keepData(browser)).toBe(true)
  vi.resetModules()
  ;({ keepData } = await import('./keep-data'))
  expect(await keepData(browser)).toBe(true)
  expect(browser.asked).toBe(1)
  expect(await isKept(browser)).toBe(true)
})

it('says nothing where the browser has no storage protection or fails', async () => {
  expect(await keepData({})).toBeNull()
  expect(await isKept({})).toBeNull()
  expect(await isKept({ persisted: () => Promise.reject(new Error('no')) })).toBeNull()
  expect(await keepData({ persisted: async () => false, persist: () => Promise.reject(new Error('no')) })).toBe(false)
})
