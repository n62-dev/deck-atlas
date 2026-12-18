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

/** Settings' "+" and one of its menu's items: Scan a QR code, Type a key, Start a new group (et-28). From any screen but a game. */
export async function addGroup(page: Page, item: 'Scan a QR code' | 'Type a key' | 'Start a new group') {
  const plus = page.getByRole('button', { name: 'Add a group' })
  if (!(await plus.isVisible())) await openTab(page, 'Settings')
  await plus.click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** The alias shown on the group's page. */
export async function expectAlias(page: Page, name: string) {
  await expect(page.getByRole('group', { name: 'Alias' })).toContainText(name)
}

/** Picks an alias on the group's page from the list of names: the name, then "That’s me". */
export async function pickAlias(page: Page, name: string) {
  await nameInList(page, name).click()
  await page.getByRole('button', { name: 'That’s me', exact: true }).click()
}

/** A name in the alias's list; its button also says "your alias" or "on 1 other phone". */
export const nameInList = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Names' }).getByRole('button').filter({ has: page.getByText(name, { exact: true }) })

/** On the group's page: Leave the group, the group's name typed, Leave. */
export async function leaveGroup(page: Page, groupName: string) {
  await page.getByRole('button', { name: 'Leave the group' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill(groupName)
  await page.getByRole('dialog').getByRole('button', { name: 'Leave', exact: true }).click()
}

/** Picks a new alias on the group's page, one not in the group yet. */
export async function newAlias(page: Page, name: string) {
  await page.getByRole('button', { name: '+ New alias' }).click()
  await page.getByRole('textbox', { name: 'New alias' }).fill(name)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

/**
 * Starts a group from Settings' "+", the made-up "Friday table" unless another name is given, and returns its key. On a phone in a group the
 * app starts anew with the new one open.
 */
export async function startGroup(page: Page, name: string, groupName = 'Friday table'): Promise<string> {
  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(groupName)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expectAlias(page, name)
  await page.getByText('Show the key').click()
  return (await page.locator('code').textContent())!
}

/** Joins a group from Settings' "+", with its key typed; the group's page follows (after a new start, on a phone in a group). */
export async function join(page: Page, key: string) {
  await addGroup(page, 'Type a key')
  await page.getByRole('textbox', { name: 'The group’s key' }).fill(key)
  await page.getByRole('button', { name: 'Join' }).click()
}
