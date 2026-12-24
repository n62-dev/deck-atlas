import { expect, type Page } from '@playwright/test'
import { FRIDAY, startingFile } from './atlas-group.js'
import { FakeRelay } from './fake-relay.js'
import { savedGames } from './helpers.js'
import { addGroup, closeAdminWelcome, joinGroup, openAddDevice, openGroup, openTab, phone, startGroup, test } from './phones.js'

/* The admin panel (docs/members-design.md sections 1, 4, 5; M6b): who sees it, devices, Fresh start, hand over, the recovery code and the admin's rights over games. Made-up data only. */

const panel = (page: Page) => page.getByRole('button', { name: 'Admin', exact: true })
const row = (page: Page, name: string | RegExp) => page.locator('.settings-row').filter({ hasText: name })
async function openPanel(page: Page) {
  await openGroup(page)
  await panel(page).click()
  await expect(page.getByRole('heading', { name: 'Admin', exact: true })).toBeVisible()
}
/** Backs out of the admin panel's pages to the group's page. */
async function backToGroupPage(page: Page) {
  for (let step = 0; step < 4 && !(await page.getByRole('heading', { name: 'Send or open a file' }).isVisible()); step++) {
    await page.getByRole('button', { name: 'Back', exact: true }).last().click()
    // The group's page loads a moment after Back: wait for it before deciding to go back once more.
    await page.getByRole('heading', { name: 'Send or open a file' }).waitFor({ timeout: 2000 }).catch(() => {})
  }
  await expect(page.getByRole('heading', { name: 'Send or open a file' })).toBeVisible()
}
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

/** Wren starts a group (no passkey), with Friday's games if asked, and Tobin's device joins it over the fake relay. */
async function twoPhones(browser: Parameters<Parameters<typeof test>[2]>[0]['browser'], games = false) {
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  const code = await (games ? startGroup(wren, 'Wren', 'Friday table', { file: startingFile(FRIDAY, 'Wren'), me: 'Wren' }) : startGroup(wren, 'Wren'))
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  return { wren, tobin, code, relay }
}

test('only the admin sees the panel; with no passkey it says so in red and offers one; a member sees only the way to take over', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const { wren, tobin } = await twoPhones(browser)
  await openPanel(wren)
  await expect(wren.getByText('Admin actions: no passkey')).toBeVisible()
  await expect(wren.getByRole('button', { name: 'Add a passkey' })).toBeVisible()
  for (const name of ['Guide', 'Add a device', 'Devices', 'Passkeys', 'Deleted games', 'Fresh start', 'Hand over', 'Recovery code']) await expect(row(wren, name)).toBeVisible()
  await expect(row(wren, 'Devices')).toContainText('2 devices')
  await expect(row(wren, 'Passkeys')).toContainText('none')

  await openGroup(tobin)
  await expect(panel(tobin)).toHaveCount(0)
  await tobin.getByRole('button', { name: 'Admin recovery' }).click()
  await expect(tobin.locator('.adm-row')).toHaveText([/Paste the recovery code/, /Keep the new code/, /Remove the lost phone/])
  await expect(tobin.getByLabel('Recovery code')).toBeVisible()
  await expect(tobin.getByRole('button', { name: 'Add a device' })).toHaveCount(0)
})

test('the "+" at the end of People’s heading is the admin’s only, opens Add a device, and its OK and Back come back to the group’s page', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  const plus = (page: Page) => page.locator('button.kit-icon[aria-label="Add a device"]')
  // A member has no "+"; the admin's panel keeps its row.
  await openGroup(tobin)
  await expect(tobin.getByRole('list', { name: 'People' })).toBeVisible()
  await expect(plus(tobin)).toHaveCount(0)
  await openGroup(wren)
  await expect(plus(wren)).toBeVisible()
  await wren.screenshot({ path: '/tmp/claude-1000/s/600918373512/scratchpad/steps-group-plus.png' })
  // Back from Add a device comes back to the group's page.
  await plus(wren).click()
  await expect(wren.getByRole('heading', { name: 'Add a device' })).toBeVisible()
  await wren.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(wren.getByRole('list', { name: 'People' })).toBeVisible()
  // A whole adding from the "+": OK at the end comes back to the group's page, with its result as a toast.
  const mira = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, mira, 'Mira', { plus: true })
  // Back on the group's page the result was a toast, and it goes: no box stays.
  await expect(wren.getByText('Mira was added')).toHaveCount(0, { timeout: 10_000 })
  await expect(wren.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(3)
})

test('Devices lists every device, and removing one asks first and leaves the other phones in the group', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const { wren } = await twoPhones(browser)
  await openPanel(wren)
  await row(wren, 'Devices').click()
  await expect(wren.locator('.adm-row')).toHaveCount(2)
  await expect(wren.locator('.adm-row').first()).toContainText('This device')
  // The admin's own device can't be removed.
  await expect(wren.getByRole('button', { name: 'Remove' })).toHaveCount(1)
  await wren.getByRole('button', { name: 'Remove' }).click()
  const ask = wren.getByRole('dialog', { name: /^Remove / })
  await expect(ask).toContainText('Games, decks and players stay.')
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(wren.locator('.adm-row')).toHaveCount(2)
  await wren.getByRole('button', { name: 'Remove' }).click()
  await ask.getByRole('button', { name: 'Remove', exact: true }).click()
  // The box says it once, on the panel, and the count is down.
  await expect(wren.getByRole('status')).toContainText('was removed.')
  await expect(row(wren, 'Devices')).toContainText('1 device')
  // The removed device is not listed any more, and the admin's own is the only one left.
  await row(wren, 'Devices').click()
  await expect(wren.locator('.adm-row')).toHaveCount(1)
  await expect(wren.getByRole('button', { name: 'Remove' })).toHaveCount(0)
})

test('a device the admin removed is told through the door of the old room, shows that it was removed, with its data hidden, and the admin panel’s Devices lists it in the Removed fold by name and date', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  // A group of two: nobody else is away, and the admin's door to the old room is open all the same (30 days after a removal).
  const { wren, tobin } = await twoPhones(browser, true)
  const [last, count] = [tobin.getByRole('button', { name: /^Last game/ }), tobin.getByText(/^\d+ games? · \d+ nights?$/)]
  await tobin.goto('/')
  await expect(last).toBeVisible()
  await openTab(tobin, 'Chronicle')
  await expect(count).toBeVisible()
  await openPanel(wren)
  await row(wren, 'Devices').click()
  await wren.locator('.adm-row').filter({ hasText: 'Tobin' }).getByRole('button', { name: 'Remove' }).click()
  await wren.getByRole('dialog', { name: /^Remove / }).getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(wren.getByRole('status')).toContainText('was removed.')

  // Tobin's phone is still in the old room, which the admin's door joins: it is sent the newest list there, takes it as any phone does and shows the removed screen, with no hand-made list.
  // The removed device: only the notice and its two ways out; its data is hidden, nothing was deleted by itself.
  await openGroup(tobin)
  await expect(tobin.getByRole('heading', { name: 'Wren removed this device' })).toBeVisible({ timeout: 30_000 })
  await expect(tobin.getByRole('button', { name: 'Join again with new keys' })).toBeVisible()
  await expect(tobin.getByRole('button', { name: 'Leave the group' })).toBeVisible()
  await expect(tobin.getByRole('list', { name: 'People' })).toHaveCount(0)
  await openTab(tobin, 'Atlas')
  await expect(tobin.getByRole('heading', { name: 'This device was removed' }).filter({ visible: true })).toBeVisible()
  // Nor does Chronicle count its games, or home name the last one (emulator test, 2026-12-24).
  await openTab(tobin, 'Chronicle')
  await expect(tobin.getByRole('heading', { name: 'This device was removed' }).filter({ visible: true })).toBeVisible()
  await expect(count).toHaveCount(0)
  await tobin.goto('/')
  await expect(tobin.getByRole('heading', { name: 'Deck Atlas' })).toBeVisible()
  await tobin.waitForTimeout(500)
  await expect(last).toHaveCount(0)

  // The admin's group page doesn't name it; the panel's Devices lists it in the Removed fold: its name, and the day.
  await wren.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(wren.getByRole('heading', { name: 'Send or open a file' })).toBeVisible()
  await expect(wren.locator('summary', { hasText: 'Removed' })).toHaveCount(0)
  await panel(wren).click()
  await row(wren, 'Devices').click()
  await expect(wren.getByText(/^Tobin, removed /)).toBeHidden()
  await wren.locator('summary', { hasText: 'Removed' }).click()
  await expect(wren.getByText(/^Tobin, removed \w{3} \d{1,2} \w{3}$/)).toBeVisible()
})

test('a device that was off when the admin removed it is told when it comes back, and still says so after a reload', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const { wren, tobin } = await twoPhones(browser)
  await tobin.goto('about:blank')
  await openPanel(wren)
  await row(wren, 'Devices').click()
  await wren.locator('.adm-row').filter({ hasText: 'Tobin' }).getByRole('button', { name: 'Remove' }).click()
  await wren.getByRole('dialog', { name: /^Remove / }).getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(wren.getByRole('status')).toContainText('was removed.')
  await tobin.goto('/')
  await openGroup(tobin)
  await expect(tobin.getByRole('heading', { name: 'Wren removed this device' })).toBeVisible({ timeout: 30_000 })
  await tobin.goto('/')
  await openGroup(tobin)
  await expect(tobin.getByRole('heading', { name: 'Wren removed this device' })).toBeVisible()
})

test('a removed device that was not told scans in with the admin, is refused, says so on its own screen, and joins again with new keys (members-3, members-4)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const { wren, tobin } = await twoPhones(browser)
  // Tobin's device is off at the removal and for the 30 days that the door to the old room is open.
  await tobin.goto('about:blank')
  await openPanel(wren)
  await row(wren, 'Devices').click()
  await wren.locator('.adm-row').filter({ hasText: 'Tobin' }).getByRole('button', { name: 'Remove' }).click()
  await wren.getByRole('dialog', { name: /^Remove / }).getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(wren.getByRole('status')).toContainText('was removed.')
  for (const page of [wren, tobin]) {
    await page.clock.setSystemTime(Date.now() + 31 * 24 * 3600 * 1000)
    await page.goto('/')
  }
  await openGroup(wren)
  // Tobin is not told. His group page looks as before, and he catches up the way a device that was away does.
  await openGroup(tobin)
  await expect(tobin.getByRole('heading', { name: 'Send or open a file' })).toBeVisible()
  await expect(tobin.getByRole('button', { name: 'Join again with new keys' })).toHaveCount(0)
  await openAddDevice(wren)
  await tobin.getByRole('button', { name: 'Scan in with the admin' }).click()
  await expect(tobin.getByRole('heading', { name: 'Scan in with the admin' })).toBeVisible()
  const [adminCode, newCode] = [await wren.getByRole('textbox', { name: 'Your code' }).inputValue(), await tobin.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await wren.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await wren.getByRole('button', { name: 'Show the check code' }).click()
  await tobin.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await tobin.getByRole('button', { name: 'Show the check code' }).click()
  // A removed device gets the check code like any device, and is told only after both said "Matches" (re-review N5).
  for (const page of [wren, tobin]) await page.getByRole('button', { name: 'Matches', exact: true }).click({ timeout: 30_000 })
  // The admin refuses the old keys and says why; the device says it too, and offers new keys.
  await expect(wren.getByRole('alert')).toContainText('It has to join again with new keys', { timeout: 30_000 })
  await expect(tobin.getByRole('alert')).toContainText('The admin removed this device', { timeout: 30_000 })
  await expect(tobin.getByRole('button', { name: /Join Friday table/ })).toHaveCount(0)
  // Joining again leaves the group, after a question, and the app starts anew on the join page.
  await tobin.getByRole('button', { name: 'Join again with new keys' }).click()
  await expect(tobin.getByText('This device leaves the group: its keys and the group’s data on it go. Then scan in with the admin; the data comes back from the others.')).toBeVisible()
  await tobin.getByRole('button', { name: 'Join again', exact: true }).click()
  await expect(tobin.getByRole('textbox', { name: 'Your code' })).toBeVisible({ timeout: 30_000 })
  // With the new keys the admin adds it back.
  await backToGroupPage(wren)
  await joinGroup(wren, tobin, 'Tobin')
})

test('when one person says the check codes differ, the other device is told and stops waiting (members-6, members-7)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relay.serve.bind(relay))
  await openAddDevice(wren)
  await addGroup(tobin, 'Join a group')
  const [adminCode, newCode] = [await wren.getByRole('textbox', { name: 'Your code' }).inputValue(), await tobin.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await wren.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await wren.getByRole('button', { name: 'Show the check code' }).click()
  await tobin.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await tobin.getByRole('button', { name: 'Show the check code' }).click()
  // The check code comes once both devices are in the room and the nonces are through.
  await expect(tobin.getByRole('status').locator('strong')).toHaveText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/, { timeout: 30_000 })
  await tobin.getByRole('button', { name: 'Does not match' }).click()
  await expect(wren.getByRole('alert')).toContainText('The new device stopped', { timeout: 30_000 })
  await expect(tobin.getByRole('alert')).toContainText('The check codes differ')
})

test('a Fresh start from today’s data says that nothing is taken back, then signs it', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const wren = await phone(browser)
  await startGroup(wren, 'Wren')
  await openPanel(wren)
  await row(wren, 'Fresh start').click()
  await wren.getByRole('button', { name: /^Today’s data/ }).click()
  await expect(wren.getByText('Nothing is taken back.')).toBeVisible()
  await expect(wren.locator('.adm-row', { hasText: 'Games taken back' })).toContainText('0')
  await wren.getByRole('button', { name: 'Fresh start', exact: true }).click()
  await expect(wren.getByRole('status')).toContainText('The group starts again from today’s data.')
  await expect(heading(wren, 'Admin')).toBeVisible()
})

test('handing over makes the other device the admin, and the old admin takes it back with the recovery code, which is replaced', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const { wren, tobin, code } = await twoPhones(browser)
  await openPanel(wren)
  await row(wren, 'Recovery code').click()
  await expect(wren.getByText('Devices that are away keep accepting the old code until they meet the group.')).toBeVisible()
  await wren.getByRole('button', { name: 'Back', exact: true }).last().click()
  await row(wren, 'Hand over').click()
  await expect(wren.getByText('Devices that are away keep accepting the old admin until they meet the group.')).toBeVisible()
  await wren.getByRole('button', { name: 'Hand over', exact: true }).click()
  const ask = wren.getByRole('dialog', { name: /^Hand over to / })
  await expect(ask).toContainText('becomes the admin and you a member')
  await ask.getByRole('button', { name: 'Hand over', exact: true }).click()
  // Wren is a member now and Tobin the admin, who may rename the group.
  await expect(wren.getByRole('button', { name: 'Admin recovery' })).toBeVisible()
  await expect(panel(tobin)).toBeVisible({ timeout: 30_000 })
  await closeAdminWelcome(tobin)

  // Wren takes the role back with the recovery code: a wrong one is refused, the right one shows a new code, which is pasted back.
  await wren.getByRole('button', { name: 'Admin recovery' }).click()
  // Wren has met the group since its newest list (Tobin is online), so there is no warning; and no security key is listed to drop.
  await expect(wren.getByText('hasn’t met the group since its newest list')).toHaveCount(0)
  const typed = wren.getByLabel('Recovery code')
  await typed.fill('0000 0000 0000 0000 0000 0000 0000 0000')
  await wren.getByRole('button', { name: 'Continue' }).click()
  await expect(wren.getByRole('alert')).toContainText('That is not the recovery code.')
  await typed.fill(code)
  await wren.getByRole('button', { name: 'Continue' }).click()
  const fresh = (await wren.getByRole('status').locator('strong').textContent())!
  expect(fresh).not.toBe(code)
  await expect(wren.getByRole('button', { name: 'Take over' })).toBeDisabled()
  await wren.getByLabel('Paste or type the whole code').fill(fresh)
  await wren.getByRole('button', { name: 'Take over' }).click()
  await expect(wren.getByRole('status')).toContainText('You are the admin now.')
  await expect(row(wren, 'Devices')).toBeVisible()
  // The other phone takes the new term, and is only a member again.
  await expect(tobin.getByRole('button', { name: 'Admin recovery' })).toBeVisible({ timeout: 30_000 })
  await expect(panel(tobin)).toHaveCount(0)
})

test('the admin’s device puts a game in the bin, brings it back and deletes it for good; a member’s page has no such button', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren', 'Friday table', { file: startingFile(FRIDAY, 'Wren'), me: 'Wren' })
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  const [nights, lines] = [(page: Page) => page.locator('.night-head'), (page: Page) => page.locator('.night-games .game')]
  async function openFirstGame(page: Page) {
    await openTab(page, 'Chronicle')
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
    if ((await lines(page).count()) === 0) await nights(page).first().click()
    await lines(page).first().click()
    await expect(page.getByRole('region', { name: 'Game' })).toBeVisible()
  }
  await expect.poll(async () => (await savedGames(tobin)).length, { timeout: 30_000 }).toBeGreaterThan(0)
  await openFirstGame(tobin)
  await expect(tobin.getByRole('button', { name: 'Delete game' })).toHaveCount(0)

  await openFirstGame(wren)
  await wren.getByRole('button', { name: 'Delete game' }).click()
  await wren.getByRole('dialog', { name: 'Delete game' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(wren.getByRole('region', { name: 'Game' })).toHaveCount(0)
  await openPanel(wren)
  await expect(row(wren, 'Deleted games')).toContainText('1')
  await row(wren, 'Deleted games').click()
  await expect(wren.locator('.adm-row')).toHaveCount(1)
  await wren.getByRole('button', { name: 'Restore' }).click()
  await expect(wren.getByRole('status')).toContainText('is back')
  await expect(wren.getByText('No deleted games.')).toBeVisible()
  // Gone again, and now for good.
  await openFirstGame(wren)
  await wren.getByRole('button', { name: 'Delete game' }).click()
  await wren.getByRole('dialog', { name: 'Delete game' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await openPanel(wren)
  await row(wren, 'Deleted games').click()
  await wren.getByRole('button', { name: 'Delete for good' }).click()
  await wren.getByRole('dialog', { name: 'Delete for good' }).getByRole('button', { name: 'Delete for good' }).click()
  await expect(wren.getByRole('status')).toContainText('was deleted for good')
  await expect(wren.getByText('No deleted games.')).toBeVisible()
})
