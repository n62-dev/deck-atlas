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

/** The admin's way to "Add a device" or "Add a server": the group's page, the Admin button, the panel's row. With `plus`, the "+" at the end of People's heading on the group's page. */
export async function openAddDevice(admin: Page, kind: 'device' | 'server' = 'device', plus = false) {
  await openGroup(admin)
  if (plus) return admin.locator('button.kit-icon[aria-label="Add a device"]').click()
  await admin.getByRole('button', { name: 'Admin', exact: true }).click()
  await admin.getByRole('button', { name: kind === 'server' ? 'Add a server' : 'Add a device' }).click()
}

/** From the admin panel back to the group's page. */
export async function leavePanel(admin: Page) {
  // "… was added" is a toast that may show while the adding screen is still closing: the panel comes first.
  await expect(admin.getByRole('heading', { name: 'Admin', exact: true })).toBeVisible({ timeout: 30_000 })
  await admin.getByRole('button', { name: 'Back', exact: true }).last().click()
  await expect(admin.getByRole('heading', { name: 'Send or open a file' })).toBeVisible()
}

/** Settings' "+" and one of its menu's items: Join a group, Start a new group. From any screen but a game. */
export async function addGroup(page: Page, item: 'Join a group' | 'Start a new group') {
  const plus = page.getByRole('button', { name: 'Add a group' })
  if (!(await plus.isVisible())) await openTab(page, 'Settings')
  await plus.click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** The name of this phone's person in the group's list of people. */
export async function expectMe(page: Page, name: string) {
  await expect(page.locator('.person[data-me]')).toContainText(name)
}

/** On the group's page: these people are shown online, so this phone is connected to theirs (they find each other over the fake relay, up to 20 s). */
export async function expectOnline(page: Page, ...names: string[]) {
  for (const name of names) await expect(page.locator('.person', { hasText: name }).locator('.state')).toHaveText('online', { timeout: 20_000 })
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
 * leaves the recovery code behind: returns it. The new admin's window ("You are the admin") is closed with OK, unless `keepWelcome`. On a phone in a group the app starts anew with the new one open, on its page.
 */
export async function startGroup(page: Page, name: string, groupName = 'Friday table', starting?: Starting, keepWelcome = false): Promise<string> {
  await addGroup(page, 'Start a new group')
  if (starting) {
    await page.locator('input[type=file]').setInputFiles({ name: 'start.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(starting.file)) })
    await expect(page.getByText(/^Starting file: \d+ players/)).toBeVisible()
  }
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(groupName)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  if (starting?.me) await page.getByLabel('Who you are in the file').selectOption({ label: starting.me })
  else await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await page.getByRole('button', { name: 'Start without a passkey' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Start without one' }).click()
  const code = (await page.getByRole('status').locator('strong').textContent())!
  await page.getByLabel('Paste or type the whole code').fill(code)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expectMe(page, starting?.me ?? name)
  if (!keepWelcome) await closeAdminWelcome(page)
  return code
}

/** The window a new admin sees once on the group's page: closed with OK, where an admin first opens the group's page. */
export async function closeAdminWelcome(page: Page) {
  const welcome = page.getByRole('dialog', { name: 'You are the admin' })
  await expect(welcome).toBeVisible()
  await welcome.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(welcome).toBeHidden()
}
/** The first half of a joining by text: both show a code and take the other's, and both say the check codes match; the admin is asked for the player next. Returns the check code. */
export async function matchCodes(admin: Page, newcomer: Page, kind: 'device' | 'server' = 'device', plus = false): Promise<string> {
  await openAddDevice(admin, kind, plus)
  await addGroup(newcomer, 'Join a group')
  const [adminCode, newCode] = [await admin.getByRole('textbox', { name: 'Your code' }).inputValue(), await newcomer.getByRole('textbox', { name: 'Your code' }).inputValue()]
  await admin.getByRole('textbox', { name: 'The new device’s code' }).fill(newCode)
  await admin.getByRole('button', { name: 'Show the check code' }).click()
  await newcomer.getByRole('textbox', { name: 'The admin’s code' }).fill(adminCode)
  await newcomer.getByRole('button', { name: 'Show the check code' }).click()
  // The check code needs both devices in the room and the nonces through (review F8): "Waiting for the other device…" until then.
  await expect(admin.getByRole('status').locator('strong').first()).toHaveText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/, { timeout: 30_000 })
  const check = (await admin.getByRole('status').locator('strong').first().textContent())!
  await expect(newcomer.getByRole('status').locator('strong').first()).toHaveText(check, { timeout: 30_000 })
  for (const page of [admin, newcomer]) await page.getByRole('button', { name: 'Matches', exact: true }).click()
  return check
}

/**
 * `newcomer` joins `admin`'s group by the two codes, as text (docs/members-design.md section 4; a test phone has no camera, so both screens offer text): the admin's "Add a device"
 * and the newcomer's "Join a group" show a code each, each takes the other's, the check codes are compared, the newcomer goes on by itself and the admin picks the player. Both phones need
 * the same fake relay. The newcomer ends on the group's page as `player`: a player of the group that the admin picks, or a new one if the name isn't in the list. `labels` fill the
 * label fields the admin is asked for when the player has a device already; `server` adds the newcomer as a server with that label ("Add a server", no player); `removeOld` also takes the player's old device off the list in the same step; `plus` opens "Add a device" from the "+" by People instead of the admin panel (and OK comes back to the group's page).
 */
export async function joinGroup(admin: Page, newcomer: Page, player: string, labels: { old?: string; new?: string; server?: string; removeOld?: boolean; plus?: boolean } = {}): Promise<string> {
  const check = await matchCodes(admin, newcomer, labels.server ? 'server' : 'device', labels.plus)
  // The new device goes on by itself (no Join button) and the admin is asked for the player.
  if (labels.server) {
    await admin.getByLabel('Label', { exact: true }).fill(labels.server)
    await admin.getByRole('button', { name: /^Add( with the lock)?$/ }).click()
    // The screen closes by itself; the panel says what was added.
    await expect(admin.getByText(`${labels.server}, a server, was added`).first()).toBeVisible({ timeout: 30_000 })
    await leavePanel(admin)
    return check
  }
  const known = admin.getByRole('group', { name: 'Player' }).getByRole('button', { name: player, exact: true })
  await expect(admin.getByRole('group', { name: 'Player' })).toBeVisible({ timeout: 30_000 })
  if (await known.count()) await known.click()
  else {
    await admin.getByRole('button', { name: '+ New player' }).click()
    await admin.getByLabel('New player’s name').fill(player)
  }
  if (labels.removeOld) await admin.getByRole('button', { name: /^Remove .+’s old device$/ }).click()
  if (labels.old) await admin.locator('#old-label').fill(labels.old)
  if (labels.new) await admin.getByLabel('Label for the new device').fill(labels.new)
  await admin.getByRole('button', { name: /^Add( with the lock)?$/ }).click()
  // The screen closes by itself: the panel (or the group's page, after "+") says what was added.
  await expect(admin.getByText(`${player} was added`).first()).toBeVisible({ timeout: 30_000 })
  if (labels.plus) await expect(admin.getByRole('heading', { name: 'Send or open a file' })).toBeVisible()
  else await leavePanel(admin)
  // Its player's record comes over the line after the group page opens.
  await expect(newcomer.locator('.person[data-me]')).toContainText(player, { timeout: 30_000 })
  return check
}
