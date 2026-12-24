import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, closeAdminWelcome, expectMe, joinGroup, openGroup, openTab, phone, startGroup, test } from './phones.js'

/* The admin's passkeys in the admin panel (docs/members-design.md section 1), with Chromium's virtual authenticator standing in for the security keys. WebKit has none to drive. */

const LOCALHOST = 'http://localhost:4174/'
async function atLocalhost(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: false }))
    localStorage.setItem('deck-atlas-news-seen', '9999-12-31')
  })
  await page.goto(LOCALHOST)
  await openTab(page, 'Settings')
}
/** A security key: not resident (the list holds its credential id), and the lock is verified. */
async function securityKey(page: Page) {
  const client = await page.context().newCDPSession(page)
  await client.send('WebAuthn.enable')
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'usb', hasResidentKey: false, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })
  return { client, authenticatorId }
}
const row = (page: Page, name: string | RegExp) => page.locator('.settings-row').filter({ hasText: name })
async function openPasskeys(page: Page) {
  await openGroup(page)
  await page.getByRole('button', { name: 'Admin', exact: true }).click()
  await row(page, 'Passkeys').click()
}

test('the passkeys are added and removed by name: two at most, a name only once, removing asks for a listed one, the last too, and the red line is back with none', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The virtual authenticator is Chromium’s')
  test.slow()
  const page = await phone(browser)
  await atLocalhost(page)
  const { client, authenticatorId } = await securityKey(page)
  await startGroup(page, 'Wren')
  await openGroup(page)
  await page.getByRole('button', { name: 'Admin', exact: true }).click()
  await expect(page.getByText('Admin actions: no passkey')).toBeVisible()
  await page.getByRole('button', { name: 'Add a passkey' }).click()
  // With none listed, the first is added on the phone's signature alone; the security key is touched once, to make it.
  await page.getByRole('button', { name: 'Add a security key' }).click()
  const [name, add] = [page.getByRole('textbox', { name: 'Name' }), page.getByRole('button', { name: 'Add a security key' })]
  await expect(add).toBeDisabled()
  await name.fill('YubiKey A')
  await add.click()
  await expect(page.getByRole('status')).toContainText('YubiKey A was added.')
  const signed = async () => (await client.send('WebAuthn.getCredentials', { authenticatorId })).credentials.reduce((sum, { signCount }) => sum + signCount, 0)
  const before = await signed()

  // The second needs the first to sign.
  await page.getByRole('button', { name: 'Add a security key' }).click()
  await name.fill('yubikey a ')
  await expect(page.getByText('A key with this name is already listed.')).toBeVisible()
  await expect(add).toBeDisabled()
  await name.fill('YubiKey B')
  await add.click()
  await expect(page.getByRole('status')).toContainText('YubiKey B was added.')
  // The first key signed the list that added the second (it made itself once, and signed once more).
  expect(await signed()).toBeGreaterThan(before + 1)
  await expect(page.getByText('Two passkeys are the most.')).toBeVisible()
  await expect(page.locator('.adm-row')).toHaveCount(2)

  // Remove one, then the last: each asks.
  await page.locator('.adm-row', { hasText: 'YubiKey A' }).getByRole('button', { name: 'Remove' }).click()
  const ask = page.getByRole('dialog', { name: 'Remove YubiKey A' })
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.adm-row')).toHaveCount(2)
  await page.locator('.adm-row', { hasText: 'YubiKey A' }).getByRole('button', { name: 'Remove' }).click()
  await ask.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('YubiKey A was removed.')
  await expect(page.locator('.adm-row')).toHaveCount(1)
  await page.locator('.adm-row').getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('dialog', { name: 'Remove YubiKey B' }).getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('YubiKey B was removed.')
  await expect(page.getByText('Anyone who has this device unlocked')).toBeVisible()

  // Back on the panel: the red line again. The device's own passkey is the other kind, and then it is the only one.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByText('Admin actions: no passkey')).toBeVisible()
  await page.getByRole('button', { name: 'Add a passkey' }).click()
  await page.getByRole('button', { name: 'Add a passkey on this device' }).click()
  await expect(page.getByRole('status')).toContainText('Passkey on this device was added.')
  await expect(page.locator('.adm-row')).toContainText('Passkey on this device')
})

test('a new admin after a handover asks for the security keys by the credential ids in the list', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The virtual authenticator is Chromium’s')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await atLocalhost(wren)
  const key = await securityKey(wren)
  // Wren starts with one security key.
  await addGroup(wren, 'Start a new group')
  await wren.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await wren.getByRole('button', { name: 'Next', exact: true }).click()
  await wren.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await wren.getByRole('button', { name: 'Use security keys instead' }).click()
  await wren.getByRole('textbox', { name: 'Name' }).fill('YubiKey A')
  await wren.getByRole('button', { name: 'Add a security key' }).click()
  await wren.getByRole('button', { name: 'Start', exact: true }).click()
  await wren.getByLabel('Paste or type the whole code').fill((await wren.getByRole('status').locator('strong').textContent())!)
  await wren.getByRole('button', { name: 'Continue' }).click()
  await expectMe(wren, 'Wren')
  await closeAdminWelcome(wren)

  const tobin = await phone(browser, relay.serve.bind(relay))
  await atLocalhost(tobin)
  await joinGroup(wren, tobin, 'Tobin')
  await openGroup(wren)
  await wren.getByRole('button', { name: 'Admin', exact: true }).click()
  await row(wren, 'Hand over').click()
  await wren.getByRole('button', { name: 'Hand over', exact: true }).click()
  await wren.getByRole('dialog', { name: /^Hand over to / }).getByRole('button', { name: 'Hand over', exact: true }).click()
  await expect(tobin.getByRole('button', { name: 'Admin', exact: true })).toBeVisible({ timeout: 30_000 })
  // After a handover the new admin sees the window once.
  await closeAdminWelcome(tobin)

  // Tobin's device holds the same security key (the key moves from one hand to another), and signs with it: removing it from the list asks for it.
  const { credentials } = await key.client.send('WebAuthn.getCredentials', { authenticatorId: key.authenticatorId })
  const other = await securityKey(tobin)
  await other.client.send('WebAuthn.addCredential', { authenticatorId: other.authenticatorId, credential: credentials[0] })
  await openPasskeys(tobin)
  await expect(tobin.locator('.adm-row')).toContainText('YubiKey A')
  await tobin.locator('.adm-row').getByRole('button', { name: 'Remove' }).click()
  await tobin.getByRole('dialog', { name: 'Remove YubiKey A' }).getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(tobin.getByRole('status')).toContainText('YubiKey A was removed.')
  const after = await other.client.send('WebAuthn.getCredentials', { authenticatorId: other.authenticatorId })
  expect(after.credentials[0].signCount).toBeGreaterThan(0)
})
