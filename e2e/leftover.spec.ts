import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { joinGroup, leaveGroup, matchCodes, openGroup, phone, startGroup, test } from './phones.js'

/* A joining that broke off after the admin's Add leaves a device on the list that never got the group: the admin can see which one it is, and take it off (emulator test, 2026-12-24). */

const devices = (page: Page) => page.getByRole('button', { name: /^Devices/ })

test('a device that never got the group is marked in Devices, and the next joining tells it from the player’s other old device', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.setTimeout(240_000)
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren')
  const first = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, first, 'Tobin')
  await openGroup(first)
  await leaveGroup(first, 'Friday table')

  // Tobin scans in again; his phone goes off right after "Matches", and the admin adds it all the same.
  const killed = await phone(browser, relay.serve.bind(relay))
  await matchCodes(wren, killed)
  await expect(wren.getByRole('group', { name: 'Player' })).toBeVisible({ timeout: 30_000 })
  await killed.context().close()
  await wren.getByRole('group', { name: 'Player' }).getByRole('button', { name: 'Tobin', exact: true }).click()
  await wren.getByRole('button', { name: 'Remove Tobin’s old device', exact: true }).click()
  await wren.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(wren.getByRole('alert')).toContainText('didn’t get the group', { timeout: 120_000 })
  await wren.getByRole('button', { name: 'Back', exact: true }).click()
  await devices(wren).click()
  const marked = wren.locator('.adm-row').filter({ hasText: 'Device · Didn’t get the group' })
  await expect(wren.locator('.adm-row')).toHaveCount(3)
  await expect(marked).toHaveCount(1)
  await expect(marked).toContainText('Tobin')

  // The next joining: the two old devices have names of their own, whole on the narrow screen, and both go.
  await wren.setViewportSize({ width: 360, height: 740 })
  const again = await phone(browser, relay.serve.bind(relay))
  await matchCodes(wren, again)
  await wren.getByRole('group', { name: 'Player' }).getByRole('button', { name: 'Tobin', exact: true }).click({ timeout: 30_000 })
  const old = wren.getByRole('group', { name: 'Old device' }).getByRole('button')
  await expect(old).toHaveText([/^Remove: (added \w{3} \d{1,2} \w{3}|didn’t get the group)$/, /^Remove: (added \w{3} \d{1,2} \w{3}|didn’t get the group)$/])
  expect(new Set(await old.allInnerTexts()).size).toBe(2)
  for (const one of await old.all()) {
    expect(await one.evaluate(button => button.scrollWidth <= button.clientWidth)).toBe(true)
    await one.click()
  }
  await wren.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(wren.getByText('Tobin was added').first()).toBeVisible({ timeout: 30_000 })
  await expect(devices(wren)).toContainText('2 devices', { timeout: 30_000 })
  await devices(wren).click()
  await expect(wren.getByText('Didn’t get the group')).toHaveCount(0)
})
