import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { openTab, phone, test } from './phones.js'

/*
 * A sideways swipe between Chronicle's Players, Decks and Games (et-48), with fingers sent through the Chromium debugging protocol: WebKit
 * has no way to move a finger in Playwright, so these run in Chromium only.
 */

test.skip(({ browserName }) => browserName !== 'chromium', 'Moving fingers needs the Chromium debugging protocol')

type Finger = { x: number; y: number; id: number }

async function inChronicle(page: Page) {
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
}

const pressed = (page: Page) => page.getByRole('group', { name: 'Show' }).locator('[aria-pressed=true]')
const slider = (page: Page) => page.locator('.chronicle .top + div')
/** Where the view stands. Polled: Chromium hands a finger's last move on at the next frame, which a slow computer may not have drawn yet. */
const shift = (page: Page) => slider(page).evaluate(element => element.style.transform)
/** Until the view has slid in (or back): a swipe meanwhile is ignored. */
const settled = (page: Page) => expect.poll(() => slider(page).evaluate(element => element.getAnimations().length)).toBe(0)

/** Fingers down in the middle of the screen, over the list. `move` slides them all by (dx, dy) in small steps. */
async function fingers(page: Page) {
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const box = (await page.locator('.ranking').boundingBox())!
  const at = (id: number, dx = 0): Finger => ({ x: box.x + box.width / 2 + dx, y: box.y + box.height * 0.6, id })
  const move = async (down: Finger[], dx: number, dy = 0) => {
    for (let step = 1; step <= 10; step++) await touch('touchMove', down.map(finger => ({ ...finger, x: finger.x + (dx * step) / 10, y: finger.y + (dy * step) / 10 })))
    return down.map(finger => ({ ...finger, x: finger.x + dx, y: finger.y + dy }))
  }
  /** One finger across by `dx` and lifted. */
  const swipe = async (dx: number) => {
    const down = [at(1, -dx / 2)]
    await touch('touchStart', down)
    await touch('touchEnd', await move(down, dx))
    await settled(page)
  }
  return { touch, at, move, swipe }
}

test('a swipe each way follows the finger and lands on the next view; past Players and Games it gives way a little and snaps back', async ({ browser }) => {
  const page = await phone(browser)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await inChronicle(page)
  await expect(pressed(page)).toHaveText('Players')
  const { touch, at, move, swipe } = await fingers(page)

  // Halfway the view stands where the finger took it; lifted, the next one slides in.
  const down = [at(1, 60)]
  await touch('touchStart', down)
  const moved = await move(down, -120)
  await expect.poll(() => shift(page)).toBe('translateX(-120px)')
  await touch('touchEnd', moved)
  await expect(pressed(page)).toHaveText('Decks')
  await expect(page.locator('.rank', { hasText: 'Krenko' })).toBeVisible()
  await settled(page)
  await expect.poll(() => shift(page)).toBe('')

  await swipe(-160)
  await expect(pressed(page)).toHaveText('Games')
  await swipe(160)
  await expect(pressed(page)).toHaveText('Decks')
  await swipe(160)
  await expect(pressed(page)).toHaveText('Players')

  // Past Players: a quarter of the way, then back.
  const before = [at(1, -80)]
  await touch('touchStart', before)
  const past = await move(before, 160)
  await expect.poll(() => shift(page)).toBe('translateX(40px)')
  await touch('touchEnd', past)
  await settled(page)
  await expect(pressed(page)).toHaveText('Players')
  await expect.poll(() => shift(page)).toBe('')

  // Past Games, the same.
  await swipe(-160)
  await swipe(-160)
  await expect(pressed(page)).toHaveText('Games')
  await swipe(-160)
  await settled(page)
  await expect(pressed(page)).toHaveText('Games')
  // A swipe opens nothing under the finger; a tap still does.
  const night = page.locator('.night-head').first()
  await expect(night).toHaveAttribute('aria-expanded', 'false')
  await night.click()
  await expect(night).toHaveAttribute('aria-expanded', 'true')
})

test('a vertical move scrolls and never switches; each view keeps its own scroll position', async ({ browser }) => {
  const page = await phone(browser)
  await page.setViewportSize({ width: 393, height: 520 })
  await inChronicle(page)
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Decks' }).click()
  const { touch, at, move, swipe } = await fingers(page)
  const scrolled = () => page.locator('.ranking').evaluate(element => element.scrollTop)

  // Up, and a little sideways: mostly vertical.
  const down = [at(1)]
  await touch('touchStart', down)
  await touch('touchEnd', await move(down, -30, -200))
  await expect.poll(scrolled).toBeGreaterThan(50)
  await expect(pressed(page)).toHaveText('Decks')
  await expect.poll(() => shift(page)).toBe('')
  // No deck opened under the finger.
  await expect(page.getByRole('region', { name: 'Deck' })).toHaveCount(0)

  await page.waitForTimeout(500)
  const decks = await scrolled()
  await swipe(-160)
  await expect(pressed(page)).toHaveText('Games')
  await expect.poll(scrolled).toBe(0)
  await swipe(160)
  await expect(pressed(page)).toHaveText('Decks')
  await expect.poll(scrolled).toBe(decks)
})

test('two fingers never switch: a second finger cancels a swipe', async ({ browser }) => {
  const page = await phone(browser)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await inChronicle(page)
  const { touch, at, move } = await fingers(page)

  // Both down, then across together.
  const both = [at(1, 40), at(2, 80)]
  await touch('touchStart', both.slice(0, 1))
  await touch('touchStart', both)
  const across = await move(both, -200)
  await touch('touchEnd', across.slice(1))
  await touch('touchEnd', across.slice(0, 1))
  await expect(pressed(page)).toHaveText('Players')
  await expect.poll(() => shift(page)).toBe('')

  // One finger already sliding; a second comes down: the view goes back, and goes nowhere when they lift.
  const first = [at(1, 80)]
  await touch('touchStart', first)
  const sliding = await move(first, -100)
  await expect.poll(() => shift(page)).toBe('translateX(-100px)')
  const two = [...sliding, at(2, -100)]
  await touch('touchStart', two)
  await settled(page)
  await expect.poll(() => shift(page)).toBe('')
  const further = await move(two, -100)
  await touch('touchEnd', further.slice(1))
  await touch('touchEnd', further.slice(0, 1))
  await expect(pressed(page)).toHaveText('Players')
  // No player's page opened, and the next swipe works.
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0)
  const next = [at(1, 80)]
  await touch('touchStart', next)
  await touch('touchEnd', await move(next, -160))
  await expect(pressed(page)).toHaveText('Decks')
})

test('with Reduce motion a swipe still switches, without the slide', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  const { touch, at, move } = await fingers(page)
  const down = [at(1, 80)]
  await touch('touchStart', down)
  const moved = await move(down, -160)
  await expect.poll(() => shift(page)).toBe('')
  await touch('touchEnd', moved)
  await expect(pressed(page)).toHaveText('Decks')
  expect(await slider(page).evaluate(element => element.getAnimations().length)).toBe(0)
})

test('a move on chips that scroll sideways scrolls them; on chips that fit it swipes', async ({ browser }) => {
  const page = await phone(browser)
  // Two chips scroll on a screen as narrow as Chrome's 200 % of a small phone.
  await page.setViewportSize({ width: 200, height: 640 })
  await inChronicle(page)
  const chips = page.getByRole('group', { name: 'Table size' })
  await expect(chips).toHaveAttribute('data-fade', 'end')
  const { touch } = await fingers(page)
  const box = (await chips.boundingBox())!
  const finger = (dx: number) => [{ x: box.x + box.width / 2 + dx, y: box.y + box.height / 2, id: 1 }]
  await touch('touchStart', finger(60))
  for (let step = 1; step <= 10; step++) await touch('touchMove', finger(60 - step * 12))
  await touch('touchEnd', finger(-60))
  await expect.poll(() => chips.evaluate(row => row.scrollLeft)).toBeGreaterThan(20)
  await expect(pressed(page)).toHaveText('Players')

  await page.setViewportSize({ width: 393, height: 640 })
  await expect(chips).not.toHaveAttribute('data-fade')
  const wide = (await chips.boundingBox())!
  const fit = (dx: number) => [{ x: wide.x + wide.width / 2 + dx, y: wide.y + wide.height / 2, id: 1 }]
  await touch('touchStart', fit(60))
  for (let step = 1; step <= 10; step++) await touch('touchMove', fit(60 - step * 12))
  await touch('touchEnd', fit(-60))
  await expect(pressed(page)).toHaveText('Decks')
})
