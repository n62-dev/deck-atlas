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
 * A phone with Settings' Groups open, where a group is joined or started. It finds no others, unless `relays` answers for the public ones. It can't reach Scryfall, unless a test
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
  await openSettings(page, 'Groups')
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
  const toTable = page.getByRole('button', { name: 'To the table' })
  if (name === 'Battlefield' && (await toTable.isVisible())) await toTable.click()
}

/** The app from its start, then Settings, and one of its topics if given. */
export async function openSettings(page: Page, topic?: string) {
  await page.goto('/')
  await openTab(page, 'Settings')
  if (topic) await openTopic(page, topic)
}

/** One of Settings' topics (Groups, Battlefield, Display, About), from the list Settings opens on. */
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

/** Settings, Groups, then the group's page. */
export async function openGroup(page: Page) {
  await openTab(page, 'Settings')
  await openTopic(page, 'Groups')
  await page.getByRole('list', { name: 'Your groups' }).getByRole('button').click()
}

/** From Settings' list of topics to Groups, if Groups isn't open yet. */
async function toGroups(page: Page) {
  const topics = page.getByRole('list', { name: 'Topics' })
  await expect(topics.or(page.getByRole('heading', { name: 'Groups', exact: true }))).toBeVisible()
  if (await topics.isVisible()) await openTopic(page, 'Groups')
}

/** Picks a new alias on the group's page, one not in the group yet. */
export async function newAlias(page: Page, name: string) {
  await page.getByRole('button', { name: '+ New alias' }).click()
  await page.getByRole('textbox', { name: 'New alias' }).fill(name)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

/** Starts a group in Settings' Groups, the made-up "Friday table" unless another name is given, and returns its key. */
export async function startGroup(page: Page, name: string, groupName = 'Friday table'): Promise<string> {
  await toGroups(page)
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(groupName)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Alias: ${name}` })).toBeVisible()
  await page.getByText('Show the key').click()
  return (await page.locator('code').textContent())!
}

/** Joins a group in Settings' Groups; the group's page follows. */
export async function join(page: Page, key: string) {
  await toGroups(page)
  await page.getByRole('textbox', { name: 'Join your group' }).fill(key)
  await page.getByRole('button', { name: 'Join' }).click()
}
