import { expect, type Page } from '@playwright/test'
import { join, openGroup, phone, startGroup, test } from './phones.js'

/* Two phones in real browsers: the unit tests run on an imitation of IndexedDB. */

async function savedFile(page: Page): Promise<string> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Send a file' }).click()
  expect((await download).suggestedFilename()).toMatch(/^deck-atlas-\d{4}-\d\d-\d\d\.txt$/)
  return (await download).path()
}

test('Ben starts a group, Anna joins with the key and his file, and both are in it', async ({ browser }) => {
  const ben = await phone(browser)
  const key = await startGroup(ben, 'Ben')

  const anna = await phone(browser)
  await join(anna, key.slice(1))
  await expect(anna.getByRole('alert')).toContainText('mistyped')
  await join(anna, key)
  // She can't add herself before she has the group's data, or there might be two of her.
  await expect(anna.getByRole('heading', { name: 'Pick your alias' })).toBeVisible()
  await expect(anna.getByText('Get the group’s data first')).toBeVisible()
  await expect(anna.getByRole('button', { name: '+ New alias' })).toBeHidden()

  // The picker asks for what the app saves (a .txt file), so Chrome on Android doesn't offer the camera first.
  await expect(anna.getByLabel('File to open')).toHaveAttribute('accept', '.txt,text/plain')
  await anna.getByLabel('File to open').setInputFiles(await savedFile(ben))
  await expect(anna.getByRole('status')).toHaveText('New: 1 player, the group’s name.')
  await anna.getByRole('button', { name: 'Ben', exact: true }).click()
  await expect(anna.getByRole('dialog')).toContainText('Ben already uses another phone')
  await anna.getByRole('button', { name: 'Cancel' }).click()
  await anna.getByRole('button', { name: '+ New alias' }).click()
  const nameField = anna.getByRole('textbox', { name: 'New alias' })
  await expect(nameField).toBeFocused()
  await nameField.fill('ben')
  await expect(anna.getByRole('button', { name: 'Add', exact: true })).toBeDisabled()
  await nameField.fill('Anna')
  await anna.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(anna.getByRole('heading', { name: 'Alias: Anna' })).toBeVisible()

  const fromAnna = await savedFile(anna)
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('New: 1 player.')
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('Nothing new.')

  await anna.reload()
  await openGroup(anna)
  await expect(anna.getByRole('heading', { name: 'Alias: Anna' })).toBeVisible()
  await anna.getByRole('button', { name: 'Leave the group' }).click()
  await expect(anna.getByRole('dialog')).toContainText('No decks or games on this phone.')
  await anna.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(anna.getByRole('textbox', { name: 'Join your group' })).toBeVisible()
})

test('Ben on a new phone takes his name with "That’s me"', async ({ browser }) => {
  const ben = await phone(browser)
  const key = await startGroup(ben, 'Ben')
  const newPhone = await phone(browser)
  await join(newPhone, key)
  await newPhone.getByLabel('File to open').setInputFiles(await savedFile(ben))
  await newPhone.getByRole('button', { name: 'Ben', exact: true }).click()
  await expect(newPhone.getByRole('dialog')).toContainText('Ben already uses another phone')
  await newPhone.getByRole('button', { name: 'That’s me' }).click()
  await expect(newPhone.getByRole('heading', { name: 'Alias: Ben' })).toBeVisible()
  await expect(newPhone.getByText('Couldn’t save')).toBeHidden()
})

test('refuses a file from another group', async ({ browser }) => {
  const [ben, stranger] = [await phone(browser), await phone(browser)]
  for (const page of [ben, stranger]) await startGroup(page, 'Ben')
  await ben.getByLabel('File to open').setInputFiles(await savedFile(stranger))
  await expect(ben.getByRole('alert')).toHaveText('This file is from another group.')
})

test('says so when something could not be saved', async ({ browser }) => {
  const ben = await phone(browser)
  await ben.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException('The phone is full', 'QuotaExceededError')
    }
  })
  await ben.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await ben.getByRole('button', { name: 'Next', exact: true }).click()
  await ben.getByRole('textbox', { name: 'Your name' }).fill('Ben')
  await ben.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(ben.getByRole('alert')).toContainText('Couldn’t save')
})
