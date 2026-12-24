import { expect, test, type Page } from '@playwright/test'
import { fitProblems, gameOn, resize, SIZES, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { startGame } from './helpers.js'

// "Can't lose" and "Still in" in the corner of scry and mana, on every tile at once, with life below 0: everything fits, at every phone size and Chrome's zoom.
test.use({ serviceWorkers: 'block' })
test.beforeEach(async ({ page }) => wideFont(page))

/** A phone on its side, as in sideways-table.spec.ts. */
const SIDEWAYS = [{ width: 863, height: 304 }, { width: 640, height: 300 }, { width: 783, height: 412 }]

/** Everyone at `life`, below 0: with "Can't lose" on, or at 0 with "Still in". */
const everyone = (count: number, state: 'cant-lose' | 'still-in', life: number): object[] => Array.from({ length: count }, (_, seat) =>
  state === 'cant-lose'
    ? [{ kind: 'cant-lose', seat, on: true }, { kind: 'life', seat, delta: life - 40 }]
    : [{ kind: 'life', seat, delta: -40 }, { kind: 'still-in', seat }, { kind: 'life', seat, delta: life }]).flat()

/** The names cut to fewer than about two letters. */
const cutNames = (page: Page) => page.locator('.table [data-player-name]').evaluateAll(names =>
  names.filter(name => name.clientWidth < Math.min(name.scrollWidth, 1.8 * parseFloat(getComputedStyle(name).fontSize))).map(name => name.textContent!))

for (const count of [2, 3, 4, 5, 6]) {
  for (const state of ['cant-lose', 'still-in'] as const) {
    test(`${count} players, everyone "${state}": the corner button, the name and life below 0 fit`, async ({ page }) => {
      test.slow()
      await startGame(page, count)
      const problems: string[] = []
      const look = async (label: string) => {
        await expect(page.locator('.table .bonus.state')).toHaveCount(count)
        for (const size of [...SIZES, ZOOM_150, ZOOM_200, ...SIDEWAYS]) {
          await resize(page, size)
          const at = `${label} at ${size.width}x${size.height}`
          problems.push(...(await fitProblems(page)).map(problem => `${at}: ${problem}`), ...(await cutNames(page)).map(name => `${at}: ${name} is cut`))
        }
        await resize(page, SIZES[3])
      }
      for (const life of [-7, -12, -107]) {
        await gameOn(page, 0, 'clockwise', false, everyone(count, state, life))
        await look(`${life} life`)
      }
      // Beside scry and mana, whoever has them.
      if (count > 2) {
        for (let first = 0; first < count; first++) {
          await gameOn(page, first, 'clockwise', true, everyone(count, state, -12))
          await look(`turn order balance, seat ${first} first`)
        }
      }
      expect(problems).toEqual([])
    })
  }
}
