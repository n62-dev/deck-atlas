import { expect, test, type Browser, type Page } from '@playwright/test'

/* Two phones in real browsers: the unit tests run on an imitation of IndexedDB. */

async function phone(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext({ acceptDownloads: true })).newPage()
  // Without a share menu the file is downloaded, which a test can catch.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await openSettings(page)
  return page
}

async function openSettings(page: Page) {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Settings' }).click()
}

async function savedFile(page: Page): Promise<string> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Send a file' }).click()
  expect((await download).suggestedFilename()).toMatch(/^deck-atlas-\d{4}-\d\d-\d\d\.txt$/)
  return (await download).path()
}

test('Ben starts a group, Anna joins with the key and his file, and both are in it', async ({ browser }) => {
  const ben = await phone(browser)
  await ben.getByRole('textbox', { name: 'Or start a new group' }).fill('Ben')
  await ben.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(ben.getByRole('heading', { name: 'You are Ben' })).toBeVisible()
  await ben.getByText('Show the key').click()
  const key = (await ben.locator('code').textContent())!

  const anna = await phone(browser)
  const keyField = anna.getByRole('textbox', { name: 'Join your group' })
  await keyField.fill(key.slice(1))
  await anna.getByRole('button', { name: 'Join' }).click()
  await expect(anna.getByRole('alert')).toContainText('typo')
  await keyField.fill(key)
  await anna.getByRole('button', { name: 'Join' }).click()
  // She can't add herself before she has the group's data, or there might be two of her.
  await expect(anna.getByText('First get your group’s data')).toBeVisible()
  await expect(anna.getByRole('button', { name: 'Add me' })).toBeHidden()

  await anna.getByLabel('File to open').setInputFiles(await savedFile(ben))
  await expect(anna.getByRole('status')).toHaveText('New: 1 player.')
  await anna.getByRole('button', { name: 'Ben', exact: true }).click()
  await expect(anna.getByRole('dialog')).toContainText('Ben already uses the app')
  await anna.getByRole('button', { name: 'Cancel' }).click()
  const nameField = anna.getByRole('textbox', { name: 'Not in the list?' })
  await nameField.fill('ben')
  await expect(anna.getByRole('button', { name: 'Add me' })).toBeDisabled()
  await nameField.fill('Anna')
  await anna.getByRole('button', { name: 'Add me' }).click()
  await expect(anna.getByRole('heading', { name: 'You are Anna' })).toBeVisible()

  const fromAnna = await savedFile(anna)
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('New: 1 player.')
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('Nothing new. You already had everything.')

  await openSettings(anna)
  await expect(anna.getByRole('heading', { name: 'You are Anna' })).toBeVisible()
  await anna.getByRole('button', { name: 'Leave the group' }).click()
  await anna.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(anna.getByRole('textbox', { name: 'Join your group' })).toBeVisible()
})

test('refuses a file from another group', async ({ browser }) => {
  const [ben, stranger] = [await phone(browser), await phone(browser)]
  for (const page of [ben, stranger]) {
    await page.getByRole('textbox', { name: 'Or start a new group' }).fill('Ben')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
  }
  await ben.getByLabel('File to open').setInputFiles(await savedFile(stranger))
  await expect(ben.getByRole('alert')).toHaveText('This file is from another group.')
})
