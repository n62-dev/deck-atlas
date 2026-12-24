import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, expectMe, joinGroup, leaveGroup, openAddDevice, openGroup, phone, startGroup, test } from './phones.js'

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

test('a server is added by text with the check code, has a label, and shows as an icon with a dot, not a person', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const pi = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, pi, 'unused', { server: 'hall' })
  await openGroup(wren)
  await expect(wren.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(1)
  // It is online as soon as the two are in the group's room; a tap says what it is.
  await wren.getByRole('button', { name: 'hall, a server, online' }).click({ timeout: 30_000 })
  await expect(wren.getByRole('dialog', { name: 'hall, a server, online' })).toContainText('keeps the data in sync')
})

test('check codes that differ stop both sides, and nothing is added', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  await openAddDevice(wren)
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await wren.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await wren.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await wren.getByRole('button', { name: 'Show the check code' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  // Both show "Waiting for the other device…" until both are in the room and the nonces are through, then the code.
  for (const page of [wren, newcomer]) await expect(page.getByRole('status').locator('strong')).toHaveText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/, { timeout: 30_000 })
  await wren.getByRole('button', { name: 'Does not match' }).click()
  await expect(wren.getByText('The check codes differ.')).toBeVisible()
  // The admin's side said so: the new device is told, and doesn't wait.
  await expect(newcomer.getByText('The admin stopped.')).toBeVisible({ timeout: 30_000 })
  // It was not necessarily a mismatch (a plain Cancel stops too), so the screen doesn’t say the codes differ.
  await expect(newcomer.getByText('The check codes differ.')).toHaveCount(0)
  await newcomer.getByRole('button', { name: 'Start again' }).click()
  await expect(newcomer.getByRole('button', { name: 'Show the check code' })).toBeVisible()
  // A garbled code is no code.
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill('hello')
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  await expect(newcomer.getByText('That isn’t a code.')).toBeVisible()
})

test('a player who left and scans in again: the admin removes the old entry in the same step, and one device is left', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  // Tobin leaves the group (his keys go with it) and scans in again: a second entry for the same player, unless the admin removes the old one.
  await openGroup(tobin)
  await leaveGroup(tobin, 'Friday table')
  await openGroup(wren)
  await joinGroup(wren, tobin, 'Tobin', { removeOld: true })
  await expectMe(tobin, 'Tobin')
  // The panel lists the admin's device and Tobin's new one only: the old entry is off the list (and in the Removed fold).
  await wren.getByRole('button', { name: 'Admin', exact: true }).click()
  await expect(wren.getByRole('button', { name: /^Devices/ })).toContainText('2 devices', { timeout: 30_000 })
  await wren.getByRole('button', { name: /^Devices/ }).click()
  await wren.locator('summary', { hasText: 'Removed' }).click()
  await expect(wren.getByText(/^Tobin, removed /)).toBeVisible()
  for (let page = 0; page < 2; page++) await wren.getByRole('button', { name: 'Back', exact: true }).last().click()
  await expect(wren.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveText([/Tobin/, /Wren/])
  // The group's page names no removed device, to anyone.
  await expect(wren.locator('summary', { hasText: 'Removed' })).toHaveCount(0)
  await expect(tobin.getByRole('list', { name: 'People' })).toBeVisible()
  await expect(tobin.locator('summary', { hasText: 'Removed' })).toHaveCount(0)
})

test('the new device’s first wait has a Cancel back to the start, and a double tap on "Show the check code" starts one joining', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const admin = await phone(browser, relay.serve.bind(relay))
  await startGroup(admin, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  await openAddDevice(admin)
  await addGroup(newcomer, 'Join a group')
  const adminCode = await admin.getByRole('textbox', { name: 'Your code' }).inputValue()
  // The admin's code is pasted and the check code asked for, but the admin never takes this phone's code: this phone waits (phone check A4).
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).dblclick()
  await expect(newcomer.getByText('Waiting for the admin’s device…')).toBeVisible()
  await expect(newcomer.getByText('Waiting for the other device…')).toHaveCount(0)
  await newcomer.getByRole('button', { name: 'Cancel' }).click()
  await expect(newcomer.getByRole('button', { name: 'Show the check code' })).toBeVisible()
})

test('in text mode there are no step labels and no Join button; the admin’s Cancel at the player goes back to the start and tells the new device', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const admin = await phone(browser, relay.serve.bind(relay))
  await startGroup(admin, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  await openAddDevice(admin)
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await admin.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await admin.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await admin.getByRole('button', { name: 'Show the check code' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  for (const page of [admin, newcomer]) await expect(page.getByRole('status').locator('strong').first()).toHaveText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/, { timeout: 30_000 })
  for (const page of [admin, newcomer]) await page.getByRole('button', { name: 'Matches', exact: true }).click()
  // The new device goes on by itself, with no Join button; the admin picks the player. No step labels on either.
  await expect(newcomer.getByText('Wren is adding this device…')).toBeVisible({ timeout: 30_000 })
  await expect(newcomer.getByRole('button', { name: /^Join / })).toHaveCount(0)
  await expect(admin.getByRole('group', { name: 'Player' })).toBeVisible({ timeout: 30_000 })
  for (const page of [admin, newcomer]) await expect(page.locator('.step-label')).toHaveCount(0)
  // Cancel goes back to the start of "Add a device" (not out of the screen), and the new device is told.
  await admin.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(admin.getByRole('heading', { name: 'Add a device' })).toBeVisible()
  await expect(admin.getByRole('button', { name: 'Show the check code' })).toBeVisible()
  await expect(newcomer.getByText('The admin stopped.')).toBeVisible({ timeout: 30_000 })
})

test('the new device’s room runs out after ten minutes: it says so and offers to start again (the joining compares equal to the one it made)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const admin = await phone(browser, relay.serve.bind(relay))
  await startGroup(admin, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  // The clock is the new device's own: the room's ten minutes (`EXPIRES`) are fast-forwarded there, and the admin's side is left alone.
  await newcomer.clock.install()
  await openAddDevice(admin)
  await addGroup(newcomer, 'Join a group')
  const adminCode = await admin.getByRole('textbox', { name: 'Your code' }).inputValue()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  await expect(newcomer.getByText('Waiting for the admin’s device…')).toBeVisible()
  await newcomer.clock.fastForward('10:30')
  await expect(newcomer.getByText('That didn’t work.')).toBeVisible()
  await newcomer.getByRole('button', { name: 'Start again' }).click()
  await expect(newcomer.getByRole('button', { name: 'Show the check code' })).toBeVisible()
})

test('a browser that never says whether it has a camera (the Pi’s) still gets to join by text', async ({ browser }) => {
  const relay = new FakeRelay()
  const pi = await phone(browser, relay.serve.bind(relay))
  await pi.addInitScript(() => {
    // On the prototype: WebKit may make the object itself anew, without what was put on it.
    MediaDevices.prototype.enumerateDevices = () => new Promise(() => {})
  })
  await pi.reload()
  await addGroup(pi, 'Join a group')
  await expect(pi.getByRole('heading', { name: 'Join by text' })).toBeVisible({ timeout: 10_000 })
  await expect(pi.getByRole('textbox', { name: 'Your code' })).toHaveValue(/#pair=/)
})

test('a browser that makes pages dark by itself leaves the app’s colours alone, the QR code’s too', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can be told to')
  const relay = new FakeRelay()
  const page = await phone(browser, relay.serve.bind(relay))
  await page.addInitScript(() => {
    navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput' }] as MediaDeviceInfo[]
  })
  await page.reload()
  await addGroup(page, 'Join a group')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Your code as a QR code' })).toBeVisible()
  // The code and the blue button under it; not the way back, whose rings turn.
  const look = () => page.screenshot({ animations: 'disabled', clip: { x: 0, y: 0, width: 360, height: 400 } })
  const before = await look()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true })
  // Two frames, so that the colours are drawn anew.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  expect((await look()).equals(before)).toBe(true)
})

test('the new device says when the connection to the admin dropped, and offers to allow the camera', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const newcomer = await phone(browser, relay.serve.bind(relay))
  await openAddDevice(wren)
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await wren.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await wren.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await wren.getByRole('button', { name: 'Show the check code' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  for (const page of [wren, newcomer]) await page.getByRole('button', { name: 'Matches', exact: true }).click({ timeout: 30_000 })
  await expect(newcomer.getByText('Wren is adding this device…')).toBeVisible({ timeout: 30_000 })
  await wren.context().close()
  await expect(newcomer.getByText('The connection to Wren dropped. Looking again…')).toBeVisible({ timeout: 30_000 })
  await newcomer.getByRole('button', { name: 'Allow the camera' }).click()
  // Asked once: it goes on looking, with a way out.
  await expect(newcomer.getByRole('button', { name: 'Allow the camera' })).toHaveCount(0)
  await expect(newcomer.getByText('The connection to Wren dropped. Looking again…')).toBeVisible()
  await newcomer.getByRole('button', { name: 'Cancel' }).click()
  await expect(newcomer.getByRole('textbox', { name: 'Your code' })).toBeVisible()
})
