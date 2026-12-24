import { expect, type Page } from '@playwright/test'
import { openGroup, phone, startGroup, test } from './phones.js'

/* The admin's guide (Norman's pick A, 2026-12-25): the cases, their steps, and the way to the panel's pages and back. The recovery page's steps are in admin.spec.ts. */

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const row = (page: Page, name: string) => page.locator('.settings-row').filter({ hasText: name })
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).click()

async function openGuide(page: Page) {
  await startGroup(page, 'Wren')
  await openGroup(page)
  await page.getByRole('button', { name: 'Admin', exact: true }).click()
  await row(page, 'Guide').click()
  await expect(heading(page, 'Guide')).toBeVisible()
}

test('each case of the guide shows its steps, and its buttons open the panel’s pages, from where Back comes back to it', async ({ browser }) => {
  const page = await phone(browser)
  await openGuide(page)
  await expect(page.locator('.settings-row')).toHaveText(['A lost phone', 'Someone leaves', 'Your phone is lost', 'You get a new phone', 'Recovery code lost', 'Something is broken'])

  await row(page, 'A lost phone').click()
  await expect(heading(page, 'A lost phone')).toBeVisible()
  await expect(page.locator('.adm-row')).toHaveText([/1\s*Remove the lost phone/, /2\s*Add the new phone/])
  for (const name of ['Devices', 'Add a device']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(heading(page, name)).toBeVisible()
    await back(page)
    await expect(heading(page, 'A lost phone')).toBeVisible()
  }
  await back(page)
  await expect(heading(page, 'Guide')).toBeVisible()

  // One or the other: no numbers, and Fresh start is no main button.
  await row(page, 'Something is broken').click()
  await expect(page.locator('.adm-row .number')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Fresh start' })).not.toHaveClass(/primary/)
  await back(page)
  await back(page)
  await expect(heading(page, 'Admin')).toBeVisible()
})

test('what was done from the guide shows on its case, once', async ({ browser }) => {
  const page = await phone(browser)
  await openGuide(page)
  await row(page, 'Recovery code lost').click()
  await page.getByRole('button', { name: 'Recovery code', exact: true }).click()
  await page.getByRole('button', { name: 'Make a new code' }).click()
  await page.getByLabel('Paste or type the whole code').fill((await page.getByRole('status').locator('strong').textContent())!)
  await page.getByRole('button', { name: 'Use this code' }).click()
  await expect(heading(page, 'Recovery code lost')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('The new recovery code is in use.')
  await back(page)
  await expect(heading(page, 'Guide')).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('the browser’s own back closes the guide’s pages one by one', async ({ browser, browserName }) => {
  test.skip(browserName === 'chromium', 'Chrome’s back is a CloseWatcher, pressed here with Escape in the next test')
  const page = await phone(browser)
  await openGuide(page)
  await row(page, 'A lost phone').click()
  await page.getByRole('button', { name: 'Devices', exact: true }).click()
  await expect(heading(page, 'Devices')).toBeVisible()
  for (const name of ['A lost phone', 'Guide', 'Admin']) {
    await page.goBack()
    await expect(heading(page, name)).toBeVisible()
  }
})

test('Android’s back closes the guide’s pages one by one', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome has a CloseWatcher')
  const page = await phone(browser)
  await openGuide(page)
  await row(page, 'A lost phone').click()
  await page.getByRole('button', { name: 'Devices', exact: true }).click()
  await expect(heading(page, 'Devices')).toBeVisible()
  for (const name of ['A lost phone', 'Guide', 'Admin']) {
    await page.keyboard.press('Escape')
    await expect(heading(page, name)).toBeVisible()
  }
})
