import { expect, type Page } from '@playwright/test'
import { addGroup, expectAlias, join, nameInList, openGroup, phone, pickAlias, startGroup, test } from './phones.js'

/* Two phones in real browsers: the unit tests run on an imitation of IndexedDB. */

async function savedFile(page: Page): Promise<string> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Send a file' }).click()
  // Named after the group, so files of several groups can be told apart.
  expect((await download).suggestedFilename()).toMatch(/^deck-atlas-friday-table-\d{4}-\d\d-\d\d\.txt$/)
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

  // Open a file is right there, under Pick your alias (the first of the two). The picker asks for what the app saves (a .txt file), so
  // Chrome on Android doesn't offer the camera first.
  const open = anna.getByLabel('File to open').first()
  await expect(open).toHaveAttribute('accept', '.txt,text/plain')
  await open.setInputFiles(await savedFile(ben))
  // What it says stays where it was opened, in view, with the names under it.
  await expect(anna.getByRole('status')).toHaveText('New: 1 player, the group’s name.')
  await expect(anna.getByRole('status')).toBeInViewport()
  await expect(nameInList(anna, 'Ben')).toContainText('on 1 other phone')
  await pickAlias(anna, 'Ben')
  await expect(anna.getByRole('dialog')).toContainText('Ben already uses another phone')
  await anna.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await anna.getByRole('button', { name: '+ New alias' }).click()
  const nameField = anna.getByRole('textbox', { name: 'New alias' })
  await expect(nameField).toBeFocused()
  await nameField.fill('ben')
  await expect(anna.getByRole('button', { name: 'Add', exact: true })).toBeDisabled()
  await nameField.fill('Anna')
  await anna.getByRole('button', { name: 'Add', exact: true }).click()
  await expectAlias(anna, 'Anna')

  const fromAnna = await savedFile(anna)
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('New: 1 player.')
  await ben.getByLabel('File to open').setInputFiles(fromAnna)
  await expect(ben.getByRole('status')).toHaveText('Nothing new.')

  await anna.reload()
  await openGroup(anna)
  await expectAlias(anna, 'Anna')
  // Leaving asks for the group's name, shown in the dialog, typed letter for letter (Norman): capitals count, only spaces at the ends don't.
  // Leave waits until it matches, and Enter leaves then.
  await anna.getByRole('button', { name: 'Leave the group' }).click()
  const dialog = anna.getByRole('dialog')
  const field = dialog.getByRole('textbox')
  const leave = dialog.getByRole('button', { name: 'Leave', exact: true })
  await expect(dialog).toContainText('No decks or games on this phone.')
  await expect(dialog.locator('code')).toHaveText('Friday table')
  await expect(field).toBeFocused()
  for (const [attribute, value] of [['autocapitalize', 'off'], ['autocorrect', 'off'], ['spellcheck', 'false'], ['autocomplete', 'off']]) {
    await expect(field).toHaveAttribute(attribute, value)
  }
  await expect(leave).toBeDisabled()
  for (const wrong of ['Friday', 'friday table', 'Friday Table']) {
    await field.fill(wrong)
    await expect(leave).toBeDisabled()
    await field.press('Enter')
    await expect(dialog).toBeVisible()
  }
  await field.fill(' Friday table ')
  await expect(leave).toBeEnabled()
  await field.press('Enter')
  // The app starts anew in no group: Settings' first page, with only the placeholder for one (et-28).
  await expect(anna.getByText('Tap + Group to join or start one')).toBeVisible()
})

test('Ben on a new phone takes his name with "That’s me"', async ({ browser }) => {
  const ben = await phone(browser)
  const key = await startGroup(ben, 'Ben')
  const newPhone = await phone(browser)
  await join(newPhone, key)
  await newPhone.getByLabel('File to open').first().setInputFiles(await savedFile(ben))
  await pickAlias(newPhone, 'Ben')
  await expect(newPhone.getByRole('dialog')).toContainText('Ben already uses another phone')
  await newPhone.getByRole('button', { name: 'Yes, that’s me' }).click()
  await expectAlias(newPhone, 'Ben')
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
  await addGroup(ben, 'Start a new group')
  await ben.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await ben.getByRole('button', { name: 'Next', exact: true }).click()
  await ben.getByRole('textbox', { name: 'Your name' }).fill('Ben')
  await ben.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(ben.getByRole('alert')).toContainText('Couldn’t save')
})
