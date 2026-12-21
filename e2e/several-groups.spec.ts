import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, expectMe, joinGroup, leaveGroup, openGroup, openGroupRow, openTab, phone, startGroup, test } from './phones.js'

/*
 * Several groups on one phone (et-28): a database per group, switching starts the app anew with the other open (`Groups.svelte`, `switchTo`).
 * Made-up groups and names only: Friday table, Tuesday pod; Wren, Sorrel.
 */

test.use({ serviceWorkers: 'block' })

const rows = (page: Page) => page.getByRole('list', { name: 'Your groups' }).getByRole('button')
const heading = (page: Page, name: string) => page.getByRole('heading', { name: new RegExp(`^${name}( is ready)?$`) })
/** The databases of the groups on the phone, by name. */
const databases = (page: Page) => page.evaluate(async () => (await indexedDB.databases()).map(database => database.name!).filter(name => name.startsWith('deck-atlas-members-')).sort())
/** How many sets of keys the phone holds: one for each group it is in. */
const keySets = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('deck-atlas-keys')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const count = open.result.transaction('keys').objectStore('keys').count()
          count.onerror = () => reject(count.error)
          count.onsuccess = () => (open.result.close(), resolve(count.result))
        }
      })
  )

test('a second group opens beside the first; the rows switch between them, each keeps its own name for you; leaving one leaves the other', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren', 'Friday table')
  await startGroup(page, 'Sorrel', 'Tuesday pod')
  // The new group is the open one: its page, you as Sorrel there.
  await expect(heading(page, 'Tuesday pod')).toBeVisible()
  await expectMe(page, 'Sorrel')
  expect(await databases(page)).toHaveLength(2)

  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(rows(page)).toHaveCount(2)
  await expect(rows(page).filter({ hasText: 'Tuesday pod' })).toContainText('You are Sorrel')
  await expect(rows(page).filter({ hasText: 'Friday table' })).toContainText('You are Wren')
  await expect(rows(page).filter({ hasText: 'Friday table' })).toContainText('Switch')

  // A tap on the other starts the app anew with it open.
  await rows(page).filter({ hasText: 'Friday table' }).click()
  await expect(rows(page).filter({ hasText: 'Friday table' })).not.toContainText('Switch')
  await openGroupRow(page)
  await expect(heading(page, 'Friday table')).toBeVisible()
  await expectMe(page, 'Wren')

  // Leaving the open group keeps the other, which opens.
  await leaveGroup(page, 'Friday table')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Tuesday pod')
  expect(await databases(page)).toHaveLength(1)
  await openGroup(page)
  await expectMe(page, 'Sorrel')

  // The "+" still offers both ways in.
  await openTab(page, 'Settings')
  await addGroup(page, 'Join a group')
  await expect(page.getByRole('heading', { name: 'Join a group' })).toBeVisible()
})

test('a phone joins a second group by the two codes while its first is open, with keys of their own for it, and each group keeps knowing it as itself', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const [wren, ben] = [await phone(browser, relay.serve.bind(relay)), await phone(browser, relay.serve.bind(relay))]
  await startGroup(wren, 'Wren', 'Tuesday pod')
  await startGroup(ben, 'Ben', 'Friday table')
  expect(await keySets(ben)).toBe(1)
  // Ben's first group is open, and on the line, while he joins Wren's.
  await joinGroup(wren, ben, 'Ben')
  await expect(heading(ben, 'Tuesday pod')).toBeVisible()
  await expectMe(ben, 'Ben')
  expect(await databases(ben)).toHaveLength(2)
  expect(await keySets(ben)).toBe(2)
  // The first group still knows him as the one who started it.
  await ben.getByRole('button', { name: 'Back', exact: true }).click()
  await rows(ben).filter({ hasText: 'Friday table' }).click()
  await openGroupRow(ben)
  await expect(heading(ben, 'Friday table')).toBeVisible()
  await expectMe(ben, 'Ben')
  await expect(ben.locator('.person', { has: ben.locator('.tag', { hasText: /^you$/ }) }).locator('.tag.admin')).toBeVisible()
  await expect(ben.getByText('You are the admin.')).toHaveCount(0)
})
