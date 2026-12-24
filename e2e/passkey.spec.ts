import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import type { Page } from '@playwright/test'
import { addGroup, closeAdminWelcome, expectMe, joinGroup, openTab, phone, test } from './phones.js'

/** A passkey is made for a host name, which an IP address is not: the page is opened as `localhost`. */
const LOCALHOST = 'http://localhost:4174/'
async function atLocalhost(page: Page) {
  // Another origin starts without the preferences the config gives the first one: no question about burn-in.
  await page.addInitScript(() => {
    localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: false }))
    localStorage.setItem('deck-atlas-news-seen', '9999-12-31')
  })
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
  await wren.getByLabel('Paste or type the whole code').fill((await wren.getByRole('status').locator('strong').textContent())!)
  await wren.getByRole('button', { name: 'Continue' }).click()
  await expectMe(wren, 'Wren')
  await closeAdminWelcome(wren)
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

test('a passkey that is cancelled starts nothing, and the page stays as it was without a failure', async ({ browser, browserName }) => {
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
  // A lock that is refused is a person who said no (`Attempt`, members-5), not a failure: the same page, and nothing was made.
  await expect(page.getByRole('button', { name: 'Set up a passkey on this device' })).toBeEnabled()
  await expect(page.getByText('Couldn’t save. Try again.')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your recovery code' })).toHaveCount(0)
  const databases = await page.evaluate(async () => (await indexedDB.databases()).filter(({ name }) => /^deck-atlas-members-.+/.test(name ?? '')).length)
  expect(databases).toBe(0)
})

test('a group starts with two security keys, each with its name; a name already listed keeps Add off; then no device passkey is listed', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The virtual authenticator is Chromium’s')
  test.slow()
  const page = await phone(browser)
  await atLocalhost(page)
  const client = await page.context().newCDPSession(page)
  await client.send('WebAuthn.enable')
  // A security key is not resident (`residentKey` is discouraged), which is why its credential id goes into the signed list.
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'usb', hasResidentKey: false, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })
  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await page.getByRole('button', { name: 'Use security keys instead' }).click()
  await expect(page.getByRole('heading', { name: 'Security keys' })).toBeVisible()
  const [name, add, start] = [page.getByRole('textbox', { name: 'Name' }), page.getByRole('button', { name: 'Add a security key' }), page.getByRole('button', { name: 'Start', exact: true })]
  await expect(add).toBeDisabled()
  await expect(start).toBeDisabled()
  await name.fill('YubiKey A')
  await add.click()
  await expect(page.locator('.adm-row', { hasText: 'YubiKey A' })).toBeVisible()
  await expect(page.getByText('With one key only, a lost key leaves just the recovery code.')).toBeVisible()
  await name.fill(' yubikey a ')
  await expect(page.getByText('A key with this name is already listed.')).toBeVisible()
  await expect(add).toBeDisabled()
  await name.fill('YubiKey B')
  await add.click()
  // Two are the most: the field goes, and Start is on.
  await expect(name).toHaveCount(0)
  await start.click()
  const code = (await page.getByRole('status').locator('strong').textContent())!
  await page.getByLabel('Paste or type the whole code').fill(code)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expectMe(page, 'Wren')
  const { credentials } = await client.send('WebAuthn.getCredentials', { authenticatorId })
  expect(credentials).toHaveLength(2)

  // The list holds both, with names and credential ids, and no device passkey.
  const listed = await page.evaluate(async () => {
    const name = (await indexedDB.databases()).map(({ name }) => name ?? '').find(name => /^deck-atlas-members-/.test(name))!
    const request = indexedDB.open(name)
    const idb = await new Promise<IDBDatabase>(resolve => (request.onsuccess = () => resolve(request.result)))
    const get = idb.transaction('list').objectStore('list').get('current')
    const row = await new Promise<{ list: { admin: { passkeys: { name: string; id: string }[] } } }>(resolve => (get.onsuccess = () => resolve(get.result)))
    idb.close()
    return row.list.admin.passkeys
  })
  expect(listed.map(({ name }) => name)).toEqual(['YubiKey A', 'YubiKey B'])
  expect(listed.every(({ id }) => id.length > 10)).toBe(true)
})
