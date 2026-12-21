import { expect, type Page } from '@playwright/test'
import { addGroup, expectMe, leaveGroup, openGroup, openGroupRow, openTab, phone, startGroup, test } from './phones.js'

/*
 * Several groups on one phone (et-28): a database per group, switching starts the app anew with the other open (`Groups.svelte`, `switchTo`).
 * Made-up groups and names only: Friday table, Tuesday pod; Wren, Sorrel.
 */

test.use({ serviceWorkers: 'block' })

const rows = (page: Page) => page.getByRole('list', { name: 'Your groups' }).getByRole('button')
const heading = (page: Page, name: string) => page.getByRole('heading', { name: new RegExp(`^${name}( is ready)?$`) })
/** The databases of the groups on the phone, by name. */
const databases = (page: Page) => page.evaluate(async () => (await indexedDB.databases()).map(database => database.name!).filter(name => name.startsWith('deck-atlas-members-')).sort())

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
