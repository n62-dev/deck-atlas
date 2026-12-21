import { expect, type Page } from '@playwright/test'
import { openTab, phone, test } from './phones.js'

/* The way back on an iPhone (Norman, 2026-12-21): the home indicator's strip is a bar under the page as Android's own, the orb sits on its line
   with a little more than half of it showing, and the strip takes no presses. Chromium fakes the iPhone's inset (34 px at the bottom). */

/** Where the orb and the strip are, and what a press at the strip and just above it would hit. */
const layout = (page: Page) =>
  page.evaluate(() => {
    const orb = document.querySelector('.way')!.getBoundingClientRect()
    const floor = document.querySelector('.floor')!.getBoundingClientRect()
    const x = orb.left + orb.width / 2
    const hit = (y: number) => document.elementFromPoint(x, y)?.closest('.way, .floor')?.className.split(' ')[0] ?? null
    return { shown: (floor.top - orb.top) / orb.height, floor: Math.round(floor.height), atStrip: hit(floor.top + floor.height / 2), above: hit(floor.top - 10) }
  })

test('on an iPhone the orb sits on the home indicator\u2019s strip as on Android\u2019s bar, and the strip takes no presses', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'the inset is faked through Chromium\u2019s devtools')
  const page = await phone(browser)
  await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { bottom: 34 } } as never)
  await page.goto('/')
  await openTab(page, 'Settings')
  await page.waitForTimeout(600)
  const iphone = await layout(page)
  expect(iphone.floor).toBe(34)
  // A little more than half shows, as on Android.
  expect(iphone.shown).toBeGreaterThan(0.5)
  expect(iphone.shown).toBeLessThan(0.6)
  expect([iphone.atStrip, iphone.above]).toEqual(['floor', 'way'])
})

test('without an inset (Android) the strip has no height and the orb is as before', async ({ browser }) => {
  const page = await phone(browser)
  await page.goto('/')
  await openTab(page, 'Settings')
  await page.waitForTimeout(600)
  const android = await layout(page)
  expect(android.floor).toBe(0)
  expect(android.shown).toBeGreaterThan(0.5)
  expect(android.shown).toBeLessThan(0.6)
})
