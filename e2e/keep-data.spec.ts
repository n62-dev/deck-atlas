import { expect, test, type Page } from '@playwright/test'
import { knockOut, startGame } from './helpers.js'
import { openTab, openTopic } from './phones.js'

test.use({ serviceWorkers: 'block' })

/** Storage protection as a browser gives it (build-7): `kept` at first, then what it answers when asked. `asked` counts the questions. */
async function aBrowser(page: Page, kept: boolean, answer = false) {
  await page.addInitScript(([kept, answer]) => {
    const scope = window as unknown as { asked: number }
    scope.asked = 0
    const storage = {
      persisted: async () => kept,
      persist: async () => {
        scope.asked++
        kept ||= answer
        return answer
      },
    }
    Object.defineProperty(Navigator.prototype, 'storage', { configurable: true, get: () => storage })
  }, [kept, answer])
}
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: number }).asked)

async function openAbout(page: Page) {
  await openTab(page, 'Settings')
  await openTopic(page, 'About')
}

test('asks the browser to keep the data after a game, once while the app runs, and About says the answer', async ({ page }) => {
  await aBrowser(page, false)
  await startGame(page, 2)
  const before = await asked(page)
  await knockOut(page, 1, 'Other')
  await page.getByRole('region', { name: 'End of the game' }).getByRole('button', { name: 'Done', exact: true }).click()
  await expect.poll(() => asked(page)).toBe(before + 1)

  await openAbout(page)
  await expect(page.getByText('The browser may delete the data when the phone runs low on space. Install the app to keep it.')).toBeVisible()
  expect(await asked(page)).toBe(before + 1)
})

test('About says when the phone keeps the data, and asks nothing', async ({ page }) => {
  await aBrowser(page, true)
  await page.goto('/')
  await openAbout(page)
  await expect(page.getByText('This phone keeps the data.')).toBeVisible()
  expect(await asked(page)).toBe(0)
})
