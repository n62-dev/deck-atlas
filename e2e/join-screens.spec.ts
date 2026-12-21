import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, expectMe, joinGroup, openGroup, phone, startGroup, test } from './phones.js'

/* Joining by text and what the admin is asked (docs/members-design.md sections 1 and 4): a second device with labels for both, a server, and check codes that differ. */

test('a second device of the same player: the admin labels both, and the group still shows one person', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  const tablet = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tablet, 'Tobin', { old: 'main', new: 'tablet' })
  await expectMe(tablet, 'Tobin')
  await openGroup(wren)
  await expect(wren.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveText([/Tobin/, /Wren/])
})

test('a server is added by text with the check code, has a label, and shows as a green dot, not a person', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const pi = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, pi, 'unused', { server: 'hall' })
  await openGroup(wren)
  await expect(wren.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(1)
  await expect(wren.locator('.serverline')).toContainText('hall')
})

test('check codes that differ stop both sides, and nothing is added', async ({ browser }) => {
  const wren = await phone(browser)
  await startGroup(wren, 'Wren')
  const newcomer = await phone(browser)
  await openGroup(wren)
  await wren.getByRole('button', { name: 'Add a device' }).first().click()
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await wren.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await wren.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await wren.getByRole('button', { name: 'Show the check code' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  await expect(wren.getByText('Check code')).toBeVisible()
  await wren.getByRole('button', { name: 'Does not match' }).click()
  await expect(wren.getByText('The check codes differ.')).toBeVisible()
  await newcomer.getByRole('button', { name: 'Does not match' }).click()
  await expect(newcomer.getByText('The check codes differ.')).toBeVisible()
  await newcomer.getByRole('button', { name: 'Start again' }).click()
  await expect(newcomer.getByRole('button', { name: 'Show the check code' })).toBeVisible()
  // A garbled code is no code.
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill('hello')
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  await expect(newcomer.getByText('That isn’t a code.')).toBeVisible()
})
