import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import type { Page } from '@playwright/test'
import { addGroup, expectMe, joinGroup, openTab, phone, test } from './phones.js'

/** A passkey is made for a host name, which an IP address is not: the page is opened as `localhost`. */
const LOCALHOST = 'http://localhost:4174/'
async function atLocalhost(page: Page) {
  // Another origin starts without the preferences the config gives the first one: no question about burn-in.
  await page.addInitScript(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: false })))
  await page.goto(LOCALHOST)
  await openTab(page, 'Settings')
}

/* The admin's own passkey (docs/members-design.md section 1), with Chromium's virtual authenticator standing in for the phone's lock. WebKit has none to drive. */

test('a group started with the device’s passkey asks for it to add a device, and the new device accepts the list the passkey signed', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The virtual authenticator is Chromium’s')
  test.slow()
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const wren = await phone(browser, relays)
  await atLocalhost(wren)
  const client = await wren.context().newCDPSession(wren)
  await client.send('WebAuthn.enable')
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })

  await addGroup(wren, 'Start a new group')
  await wren.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await wren.getByRole('button', { name: 'Next', exact: true }).click()
  await wren.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await wren.getByRole('button', { name: 'Set up a passkey on this device' }).click()
  await wren.getByLabel('I wrote it down').check()
  await wren.getByRole('button', { name: 'Continue' }).click()
  await expectMe(wren, 'Wren')
  // The passkey was made once, by the lock.
  const { credentials } = await client.send('WebAuthn.getCredentials', { authenticatorId })
  expect(credentials).toHaveLength(1)

  // Adding a device is an admin action: the list is signed with the passkey, and the new phone checks that signature against the key in the list.
  const tobin = await phone(browser, relays)
  await joinGroup(wren, tobin, 'Tobin')
  await expectMe(tobin, 'Tobin')
  const [{ credentials: used }] = [await client.send('WebAuthn.getCredentials', { authenticatorId })]
  expect(used[0].signCount).toBeGreaterThan(0)
})

test('a passkey that is cancelled starts nothing, and the page says so', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The virtual authenticator is Chromium’s')
  const page = await phone(browser)
  await atLocalhost(page)
  const client = await page.context().newCDPSession(page)
  await client.send('WebAuthn.enable')
  // A lock that is never verified: the browser refuses the request.
  await client.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: false, automaticPresenceSimulation: true },
  })
  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await page.getByRole('button', { name: 'Set up a passkey on this device' }).click()
  await expect(page.getByText('Couldn’t save. Try again.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your recovery code' })).toHaveCount(0)
  const databases = await page.evaluate(async () => (await indexedDB.databases()).filter(({ name }) => /^deck-atlas-members-.+/.test(name ?? '')).length)
  expect(databases).toBe(0)
})
