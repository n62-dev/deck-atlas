import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

/** A phone with Settings open. It finds no others, unless `relays` answers for the public ones. */
export async function phone(
  browser: Browser,
  relays = (context: BrowserContext) => context.routeWebSocket(/^wss:/, () => {})
): Promise<Page> {
  const context = await browser.newContext({ acceptDownloads: true })
  await relays(context)
  const page = await context.newPage()
  // Without a share menu the file is downloaded, which a test can catch.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await openSettings(page)
  return page
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
}

export async function openSettings(page: Page) {
  await page.goto('/')
  await openTab(page, 'Settings')
}

/** Starts a group and returns its key. */
export async function startGroup(page: Page, name: string): Promise<string> {
  await page.getByRole('textbox', { name: 'Or start a new group' }).fill(name)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('heading', { name: `You are ${name}` })).toBeVisible()
  await page.getByText('Show the key').click()
  return (await page.locator('code').textContent())!
}

export async function join(page: Page, key: string) {
  await page.getByRole('textbox', { name: 'Join your group' }).fill(key)
  await page.getByRole('button', { name: 'Join' }).click()
}
