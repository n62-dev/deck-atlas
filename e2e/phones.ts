import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

/**
 * A phone with Settings open. It finds no others, unless `relays` answers for the public ones. It can't reach Scryfall, unless a test
 * answers for it with `page.route`, which goes before the context's routes. Without the service worker: once it controls the page (after
 * a reload), WebKit sends the page's requests past Playwright's routes, to the real Scryfall.
 */
export async function phone(
  browser: Browser,
  relays = (context: BrowserContext) => context.routeWebSocket(/^wss:/, () => {})
): Promise<Page> {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' })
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
  const toTable = page.getByRole('button', { name: 'To the table' })
  if (name === 'Battlefield' && (await toTable.isVisible())) await toTable.click()
}

export async function openSettings(page: Page) {
  await page.goto('/')
  await openTab(page, 'Settings')
}

/** Starts a group, the made-up "Friday table" unless another name is given, and returns its key. */
export async function startGroup(page: Page, name: string, groupName = 'Friday table'): Promise<string> {
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(groupName)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('heading', { name: `You are ${name}` })).toBeVisible()
  await page.getByText('Show the key').click()
  return (await page.locator('code').textContent())!
}

export async function join(page: Page, key: string) {
  await page.getByRole('textbox', { name: 'Join your group' }).fill(key)
  await page.getByRole('button', { name: 'Join' }).click()
}
