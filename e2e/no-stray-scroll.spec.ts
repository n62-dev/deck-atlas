import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { resize, ZOOM_200 } from './fit.js'
import { phone, test } from './phones.js'

/*
 * The page itself never scrolls (et-27). Norman's Fairphone (Brave) scrolled home a little although everything fit, and the screen opened
 * from there opened scrolled as far, its top out of view: the app was 100dvh tall, and there 100dvh is taller than the window. Each screen
 * scrolls inside itself.
 */

test.use({ serviceWorkers: 'block' })

/** How far the page and the open screen are scrolled, after a swipe down on home's middle and a try from a script. */
async function trySwipe(page: Page) {
  const size = page.viewportSize()!
  // Mobile WebKit has no mouse wheel in Playwright; there the try from a script stands alone.
  if (page.context().browser()!.browserType().name() !== 'webkit') {
    await page.mouse.move(size.width / 2, size.height / 2)
    await page.mouse.wheel(0, 400)
  }
  await page.evaluate(() => scrollTo(0, 400))
  await page.waitForTimeout(200)
}
/** As on a browser whose 100dvh counts its toolbar (Brave on Norman's Fairphone seemed to): the app taller than the window. */
const TALL_DVH = 'main { height: calc(100dvh + 56px) !important }'
const pageScroll = (page: Page) => page.evaluate(() => ({
  y: scrollY,
  height: document.scrollingElement!.scrollHeight - innerHeight,
  width: document.scrollingElement!.scrollWidth - innerWidth,
}))

test('home on a 412 x 915 phone: the page doesn’t scroll, also where 100dvh is taller than the window', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await resize(page, { width: 412, height: 915 })
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(page.locator('.home .last')).toBeVisible()
  // Nothing on home scrolls: the page is as big as the window, and no part of home is a scrolling box with more in it.
  expect(await pageScroll(page)).toEqual({ y: 0, height: 0, width: 0 })
  const scrollers = await page.locator('.home, .home *').evaluateAll(all =>
    all.filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY + getComputedStyle(e).overflowX) && (e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth)).map(e => e.className)
  )
  expect(scrollers).toEqual([])
  await trySwipe(page)
  expect((await pageScroll(page)).y).toBe(0)

  // Also where 100dvh is taller than the window.
  await page.addStyleTag({ content: TALL_DVH })
  await trySwipe(page)
  expect(await pageScroll(page)).toEqual({ y: 0, height: 0, width: 0 })
})

test('at 200 % zoom, with 100dvh taller than the window, a swipe on home scrolls nothing, and each area opens at its top', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await resize(page, ZOOM_200)
  await page.addStyleTag({ content: TALL_DVH })
  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await page.getByRole('button', { name: /^Back to the atlas/ }).click()
    await expect(page.locator('.home')).toBeVisible()
    await trySwipe(page)
    expect((await pageScroll(page)).y, name).toBe(0)
    await page.locator(`.home .portal[aria-label="${name}"]`).click()
    // The area's top is in view: the page isn't scrolled, the area starts at the window's top, and nothing in it is scrolled.
    const area = page.locator('main .area:not([hidden])')
    await expect(area).toBeVisible()
    expect(await pageScroll(page), name).toEqual({ y: 0, height: 0, width: 0 })
    expect(await area.evaluate(a => a.getBoundingClientRect().top), name).toBe(0)
    expect(await area.evaluate(a => [a, ...a.querySelectorAll('*')].filter(e => e.scrollTop > 0).map(e => e.className)), name).toEqual([])
  }
})
