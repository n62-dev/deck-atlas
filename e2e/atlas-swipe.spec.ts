import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { phone, test } from './phones.js'

/*
 * Atlas's List and Map by a sideways swipe, both ways, as Chronicle's views (Norman, 2026-12-18). The map takes only taps, so a swipe may
 * start on the triangle, and it never picks a dot. The chosen deck stays until its card's × or leaving the map. Fingers go through the
 * Chromium debugging protocol (WebKit has no way to move one in Playwright), so the swipes run in Chromium only.
 */

const view = (page: Page) => page.getByRole('group', { name: 'View' }).locator('[aria-pressed=true]')
const card = (page: Page) => page.getByRole('group', { name: 'Chosen deck' })
const hint = (page: Page) => page.locator('.card-place .example')

async function dotOf(page: Page, decks: string) {
  const box = (await page.locator(`.deck-map .dot[data-decks="${decks}"] circle:not(.halo)`).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** One finger from (x, y) across by `dx` in small steps, then lifted. */
async function swipeFrom(page: Page, x: number, y: number, dx: number) {
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: number) => client.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: at, y, id: 1 }] })
  await touch('touchStart', x)
  for (let step = 1; step <= 10; step++) await touch('touchMove', x + (dx * step) / 10)
  await touch('touchEnd', x + dx)
}

/** Across the middle of the screen, over the list or the map. */
async function swipe(page: Page, dx: number) {
  const box = (await page.locator('.atlas .list').boundingBox())!
  await swipeFrom(page, box.x + box.width / 2 - dx / 2, box.y + box.height * 0.6, dx)
}

test.describe('swipes', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Moving fingers needs the Chromium debugging protocol')

  test('a swipe goes from List to Map and back; past either end nothing happens', async ({ browser }) => {
    const page = await phone(browser)
    await groupWith(page, FRIDAY)
    await expect(view(page)).toHaveText('List')
    await swipe(page, 150)
    await expect(view(page)).toHaveText('List')
    await swipe(page, -150)
    await expect(view(page)).toHaveText('Map')
    await expect(page.locator('.deck-map')).toBeVisible()
    await swipe(page, -150)
    await expect(view(page)).toHaveText('Map')
    await swipe(page, 150)
    await expect(view(page)).toHaveText('List')
    // A swipe over a row doesn't open its deck.
    await expect(page.getByRole('region', { name: 'Deck', exact: true })).toHaveCount(0)
  })

  test('a swipe that starts on a dot picks nothing and goes to the list, which lets go of the chosen deck', async ({ browser }) => {
    const page = await phone(browser)
    await groupWith(page, FRIDAY)
    await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
    const kess = await dotOf(page, 'decks/3')
    // Towards the end, where there is no view: it snaps back, and the dot it started on isn't picked.
    await swipeFrom(page, kess.x, kess.y, -120)
    await expect(view(page)).toHaveText('Map')
    await expect(hint(page)).toBeVisible()

    // Chromium makes no click of a tap that comes right after fingers sent this way, so the tap is tried until it does.
    await expect(async () => {
      await page.touchscreen.tap(kess.x, kess.y)
      await expect(card(page)).toContainText('Kess', { timeout: 500 })
    }).toPass()
    await swipeFrom(page, kess.x, kess.y, 150)
    await expect(view(page)).toHaveText('List')
    await swipe(page, -150)
    await expect(hint(page)).toBeVisible()
  })
})

test('the chosen deck stays after a tap beside the dots; its × lets go, and so does the switch to List', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const switcher = page.getByRole('group', { name: 'View' })
  await switcher.getByRole('button', { name: 'Map' }).click()
  const kess = await dotOf(page, 'decks/3')
  await page.touchscreen.tap(kess.x, kess.y)
  const map = (await page.locator('.deck-map').boundingBox())!
  await page.touchscreen.tap(map.x + 6, map.y + 6)
  await expect(card(page)).toContainText('Kess')
  const close = card(page).getByRole('button', { name: 'Close' })
  expect(await close.evaluate(button => [(button as HTMLElement).offsetWidth, (button as HTMLElement).offsetHeight])).toEqual([48, 48])
  await close.tap()
  await expect(hint(page)).toBeVisible()

  await page.touchscreen.tap(kess.x, kess.y)
  await expect(card(page)).toContainText('Kess')
  await switcher.getByRole('button', { name: 'List' }).click()
  await switcher.getByRole('button', { name: 'Map' }).click()
  await expect(hint(page)).toBeVisible()
})

test('your own decks have a thin blue ring round their picture, in the list and on the map’s card', async ({ browser }) => {
  const page = await phone(browser)
  // Krenko is this phone's player's; Kess is Tobin's.
  await groupWith(page, FRIDAY, ['decks/0'])
  const ring = (row: string) => page.locator('.deck', { hasText: row }).first().locator('.art').evaluate(art => getComputedStyle(art).boxShadow)
  expect(await ring('Krenko')).toBe('rgb(134, 208, 238) 0px 0px 0px 2px')
  expect(await ring('Kess')).toBe('none')
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
  await page.touchscreen.tap(...Object.values(await dotOf(page, 'decks/3')) as [number, number])
  expect(await card(page).locator('.art').evaluate(art => getComputedStyle(art).boxShadow)).toBe('none')
})
