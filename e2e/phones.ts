import { test as base, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test'

/** The phones the running test has opened. */
const opened = new Set<BrowserContext>()

/**
 * Playwright's `test`, for the files that open phones: it closes them when the test ends. Playwright closes only the page it gives a test;
 * phones left open stay in the browser, and every later test traces them too (and photographs them when it fails), which made WebKit in CI
 * slower test by test until a test ran out of time.
 */
export const test = base.extend<{ closePhones: void }>({
  closePhones: [
    // Playwright reads the fixtures a fixture needs from this pattern; this one needs none.
    async ({}, use) => {
      await use()
      await Promise.all([...opened].map(context => context.close()))
      opened.clear()
    },
    { auto: true },
  ],
})

/** A browser context for a phone, closed when the test ends. */
export async function phoneContext(browser: Browser, options: BrowserContextOptions = {}): Promise<BrowserContext> {
  const context = await browser.newContext(options)
  opened.add(context)
  return context
}

/**
 * A phone with Settings' first page open, where the "+" joins or starts a group (et-28). It finds no others, unless `relays` answers for the public ones. It can't reach Scryfall, unless a test
 * answers for it with `page.route`, which goes before the context's routes. Without the service worker: once it controls the page (after
 * a reload), WebKit sends the page's requests past Playwright's routes, to the real Scryfall.
 */
export async function phone(
  browser: Browser,
  relays = (context: BrowserContext) => context.routeWebSocket(/^wss:/, () => {})
): Promise<Page> {
  const context = await phoneContext(browser, { acceptDownloads: true, serviceWorkers: 'block' })
  await relays(context)
  await context.route(/^https:\/\/(api|cards)\.scryfall\.(com|io)\//, route => route.abort('internetdisconnected'))
  const page = await context.newPage()
  // Without a share menu the file is downloaded, which a test can catch.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await openSettings(page)
  return page
}

/**
 * Opens an area as a person would: home with the device at the bottom edge, then the area's portal there; Battlefield, the device's core,
 * through the window for a new game. With the tab bar on (a setting), its tab.
 */
export async function openTab(page: Page, name: string) {
  const tabs = page.getByRole('navigation', { name: 'Main' })
  if (await tabs.isVisible()) return tabs.getByRole('button', { name }).click()
  const wayBack = page.getByRole('button', { name: /^Back to the atlas/ })
  if (await wayBack.isVisible()) await wayBack.click()
  await page.getByRole('button', { name, exact: true }).click()
  const toTable = page.getByRole('button', { name: 'Enter', exact: true })
  if (name === 'Battlefield' && (await toTable.isVisible())) await toTable.click()
}

/** The app from its start, then Settings, and one of its topics if given. */
export async function openSettings(page: Page, topic?: string) {
  await page.goto('/')
  await openTab(page, 'Settings')
  if (topic) await openTopic(page, topic)
}

/** One of Settings' topics (Battlefield, Display, About), from Settings' first page. */
export async function openTopic(page: Page, name: string) {
  await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name, exact: true }).click()
}

/** On Settings' Battlefield page: "Type of game ›", then the mode by its label in the list, which goes back to Battlefield. */
export async function pickGameType(page: Page, label: string) {
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await page.getByRole('list', { name: 'Types of game' }).getByRole('button', { name: label }).click()
  await expect(page.getByRole('button', { name: /^Type of game/ })).toContainText(label)
}

/** Settings from the screen that is open, then one of its topics. */
export async function openSettingsTopic(page: Page, name: string) {
  await openTab(page, 'Settings')
  await openTopic(page, name)
}

/** The open group's row on Settings' first page: one tap to its page (et-26). With several groups it is the one with the ✓ (et-28). */
export async function openGroupRow(page: Page) {
  await page.getByRole('list', { name: 'Your groups' }).getByRole('button').filter({ hasNotText: /Switch|After the game/ }).click()
}

/** Settings, then the group's page. */
export async function openGroup(page: Page) {
  await openTab(page, 'Settings')
  await openGroupRow(page)
}

/** Settings' "+" and one of its menu's items: Join a group, Start a new group. From any screen but a game. */
export async function addGroup(page: Page, item: 'Join a group' | 'Start a new group') {
  const plus = page.getByRole('button', { name: 'Add a group' })
  if (!(await plus.isVisible())) await openTab(page, 'Settings')
  await plus.click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** The name shown after "You are" on the group's page. */
export async function expectMe(page: Page, name: string) {
  await expect(page.locator('.settings-row', { hasText: 'You are' })).toContainText(name)
}

/** On the group's page: Leave the group, the group's name typed, Leave. */
export async function leaveGroup(page: Page, groupName: string) {
  await page.getByRole('button', { name: 'Leave the group' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill(groupName)
  await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click()
}

/** A starting file for `startGroup`: what the moving script makes (docs/members-design.md section 7), with the player this phone is. */
export interface Starting {
  file: object
  /** The name of a player in the file that this phone is; absent: a new player with the name given to `startGroup`. */
  me?: string
}

/**
 * Starts a group from Settings' "+", the made-up "Friday table" unless another name is given, without a passkey (the passkey is a test of its own, passkey.spec.ts), and
 * leaves the recovery code behind: returns it. On a phone in a group the app starts anew with the new one open, on its page.
 */
export async function startGroup(page: Page, name: string, groupName = 'Friday table', starting?: Starting): Promise<string> {
  await addGroup(page, 'Start a new group')
  if (starting) {
    await page.locator('input[type=file]').setInputFiles({ name: 'start.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(starting.file)) })
    await expect(page.getByText(/^Starting file: \d+ players/)).toBeVisible()
  }
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(groupName)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  if (starting?.me) await page.getByLabel('Who are you in the file?').selectOption({ label: starting.me })
  else await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await page.getByRole('button', { name: 'Start without a passkey' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Start without one' }).click()
  const code = (await page.getByRole('status').locator('strong').textContent())!
  await page.getByLabel('Paste or type the whole code').fill(code)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expectMe(page, starting?.me ?? name)
  return code
}
/**
 * `newcomer` joins `admin`'s group by the two codes, as text (docs/members-design.md section 4): the admin's "Add a device" and the newcomer's "Join a group" show a code
 * each, each takes the other's, the check codes are compared, the newcomer says yes and the admin says whose device it is. Both phones need the same fake relay. The newcomer ends
 * on the group's page as `player`: a player of the group that the admin picks, or a new one if the name isn't in the list. `check` is called with the check code of each side.
 */
export async function joinGroup(admin: Page, newcomer: Page, player: string, deviceName = `${player}’s phone`): Promise<string> {
  await openGroup(admin)
  await admin.getByRole('button', { name: 'Add a device' }).first().click()
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await admin.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await admin.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await admin.getByRole('button', { name: 'Continue' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Continue' }).click()
  const check = (await admin.getByRole('status').locator('strong').first().textContent())!
  await expect(newcomer.getByRole('status').locator('strong').first()).toHaveText(check)
  await newcomer.getByRole('button', { name: /^Join / }).click({ timeout: 30_000 })
  const known = admin.getByLabel('Whose device is it?').locator('option', { hasText: player })
  await expect(admin.getByLabel('A name for the device')).toBeVisible({ timeout: 30_000 })
  if (await known.count()) await admin.getByLabel('Whose device is it?').selectOption({ label: player })
  else await admin.getByLabel('Or a new player').fill(player)
  await admin.getByLabel('A name for the device').fill(deviceName)
  await admin.getByRole('button', { name: 'Add the device' }).click()
  await expect(admin.getByText('The device is in the group.')).toBeVisible({ timeout: 30_000 })
  await admin.getByRole('button', { name: 'OK', exact: true }).click()
  // Its player's record comes over the line after the group page opens.
  await expect(newcomer.locator('.settings-row', { hasText: 'You are' })).toContainText(player, { timeout: 30_000 })
  return check
}
