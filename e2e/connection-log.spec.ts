import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { join, nameInList, phone, startGroup, test } from './phones.js'

/** What the log's one button, Send, puts on the clipboard on a phone without a share menu (a test phone has none), and says so. */
async function copied(page: Page): Promise<string> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => navigator.clipboard.writeText('-'))
  await page.getByRole('button', { name: 'Send the connection log' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'copied it, paste it in a message' })).toBeVisible()
  return page.evaluate(() => navigator.clipboard.readText())
}

test('each phone logs the join, the lists and the records, without key, names or addresses (et-18)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const ben = await phone(browser, relays)
  const key = await startGroup(ben, 'Bartholomew', 'Moonlit Cellar')
  const anna = await phone(browser, relays)
  await join(anna, key)
  await expect(anna.getByText('Connected to 1 phone')).toBeVisible({ timeout: 20_000 })
  await expect(nameInList(anna, 'Bartholomew')).toBeVisible({ timeout: 20_000 })

  for (const page of [ben, anna]) {
    const log = await copied(page)
    expect(log).toMatch(/^\d\d:\d\d:\d\d\.\d{3} start \d{4}-\d\d-\d\d build \w+, tab, online, net [\w-]+, Mozilla/)
    for (const line of [/ join$/m, / relay relay\.primal\.net (connecting|open)$/m, / phone joined \w{4}$/m, / phones 1$/m,
      / list sent \w{4} \d+$/m, / list received \w{4} \d+$/m, / records sent \w{4} total \d+$/m, / ice #\d+ connected, pair \w+\/\w+, offered /m,
      / camera (granted|prompt|denied|unknown)$/m, / ice #\d+ sent [\w -]+.*; got .*; same public v4 (yes|no|unknown)/m]) {
      expect(log).toMatch(line)
    }
    for (const secret of [key, 'Moonlit', 'Bartholomew']) expect(log).not.toContain(secret)
    // No address, IPv4 or IPv6, no port after a colon and no `.local` name: the times and the start line's browser versions aside.
    const events = log.split('\n').slice(1).map(line => line.slice(13))
    for (const event of events) expect(event).not.toMatch(/\d+\.\d+\.\d+\.\d+|[0-9a-f]*:[0-9a-f]*:|:\d|\.local\b/i)
  }
  // Anna's phone got Ben's records; Ben's sent them. One button for the log, no Copy or Clear beside it.
  expect(await copied(anna)).toMatch(/ records received \w{4} \d+$/m)
  await expect(ben.getByText(/^\d+ lines$/)).toBeVisible()
  for (const name of ['Copy', 'Clear']) await expect(ben.getByRole('button', { name, exact: true })).toHaveCount(0)
})
