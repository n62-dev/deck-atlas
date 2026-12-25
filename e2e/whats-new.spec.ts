import { expect, type Page } from '@playwright/test'
import { NEWS } from '../src/core/whats-new.js'
import { FRIDAY, groupWith } from './atlas-group.js'
import { FakeRelay } from './fake-relay.js'
import { layoutProblems, resize, unreachable, wideFont, ZOOM_200 } from './fit.js'
import { discardGame, openStart, startGame } from './helpers.js'
import { joinGroup, openSettings, openTab, openTopic, phone, startGroup, test } from './phones.js'

/* "What's new" after an update: a small window, once on each phone, only on home at rest; and its page in Settings › About. */

test.use({ serviceWorkers: 'block' })

const KEY = 'deck-atlas-news-seen'
const SMALL = { width: 360, height: 640 }
const news = (page: Page) => page.getByRole('dialog', { name: 'What’s new' })
const home = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Main' })
const ok = (page: Page) => news(page).getByRole('button', { name: 'OK', exact: true })
const seen = (page: Page) => page.evaluate(key => localStorage.getItem(key), KEY)
/** The window shows the newest entry, the page in About all of them. */
const lines = (admin: boolean, entries = NEWS.slice(0, 1)) => entries.flatMap(entry => entry.lines).filter(line => admin || !line.admin).map(line => line.text + (line.where ?? ''))
const forAdmin = NEWS[0].lines.some(line => line.admin)

/** As a phone that has just taken the update: every test phone counts as one that has seen the news (playwright.config.ts). */
async function update(page: Page) {
  await page.evaluate(key => localStorage.removeItem(key), KEY)
  await page.reload()
}

/** The window had time to come, and didn't: its lines wait only for one read of the database. */
async function staysAway(page: Page) {
  await page.waitForTimeout(500)
  await expect(news(page)).toHaveCount(0)
}

test('comes once on home, is seen when it closes, and not again after a reload', async ({ page }) => {
  await page.goto('/')
  await update(page)
  await expect(news(page)).toBeVisible()
  await expect(ok(page)).toBeFocused()
  // Without a group nobody is the admin.
  await expect(news(page).getByRole('listitem')).toHaveText(lines(false))
  await expect(news(page).getByText('For the admin')).toHaveCount(0)
  // An app closed meanwhile shows it again.
  expect(await seen(page)).toBeNull()
  await page.reload()
  await ok(page).click()
  await expect(news(page)).toBeHidden()
  expect(await seen(page)).toBe(NEWS[0].date)
  await openTab(page, 'Atlas')
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await staysAway(page)
  await page.reload()
  await expect(home(page)).toBeVisible()
  await staysAway(page)
})

test('a tap beside it, Escape and back close it for good, and back then asks at home', async ({ page }) => {
  await page.goto('/')
  for (const close of [() => page.mouse.click(5, 5), () => page.keyboard.press('Escape'), () => page.goBack()]) {
    await update(page)
    await expect(news(page)).toBeVisible()
    // A tap on the window lets the history take an entry for it (back-button.ts).
    await news(page).getByRole('heading', { name: 'What’s new' }).click()
    await close()
    await expect(news(page)).toBeHidden()
    await expect(home(page)).toBeVisible()
    await expect(page.getByText('Press back again to exit')).toBeHidden()
    expect(await seen(page)).toBe(NEWS[0].date)
  }
  await page.goBack()
  await expect(page.getByText('Press back again to exit')).toBeVisible()
  await staysAway(page)
})

test.describe('a phone new to the app', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('gets nothing, not after the burn-in question nor at the next start', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('dialog', { name: 'Protect from burn-in' }).getByRole('button', { name: 'No', exact: true }).click()
    await staysAway(page)
    expect(await seen(page)).toBe(NEWS[0].date)
    await page.reload()
    await expect(home(page)).toBeVisible()
    await staysAway(page)
  })
})

test('never in a game, at the start table or in the window for a new game; on home after it', async ({ page }) => {
  await startGame(page, 3)
  await update(page)
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await staysAway(page)
  await discardGame(page)
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await staysAway(page)
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'New game' })).toBeVisible()
  await staysAway(page)
  await page.goBack()
  await expect(news(page)).toBeVisible()
  // The admin's phone.
  await expect(news(page).getByRole('listitem')).toHaveText(lines(true))
  await expect(news(page).getByRole('heading', { name: 'For the admin' })).toHaveCount(forAdmin ? 1 : 0)
})

test('with the tab bar it waits until Atlas or Chronicle is opened', async ({ page }) => {
  await openStart(page, 3)
  await openTab(page, 'Settings')
  await openTopic(page, 'Display')
  await page.getByRole('button', { name: 'Bar with 4 tabs' }).click()
  for (const area of ['Atlas', 'Chronicle']) {
    await update(page)
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
    await staysAway(page)
    await tabs(page).getByRole('button', { name: 'Settings' }).click()
    await staysAway(page)
    await tabs(page).getByRole('button', { name: area }).click()
    await expect(news(page)).toBeVisible()
    await page.goBack()
    await expect(news(page)).toBeHidden()
    await expect(page.getByRole('heading', { name: area, exact: true })).toBeVisible()
  }
})

test('not on a joining link', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(key => localStorage.removeItem(key), KEY)
  await page.goto('about:blank')
  await page.goto('/#pair=1.AAAA.BBBB')
  await expect(page.getByRole('heading', { name: 'Join a group' })).toBeVisible()
  await staysAway(page)
})

test('a member of a group gets no lines for the admin, in the window and on the page', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const [wren, tobin] = [await phone(browser, relay.serve.bind(relay)), await phone(browser, relay.serve.bind(relay))]
  await startGroup(wren, 'Wren')
  await joinGroup(wren, tobin, 'Tobin')
  for (const [page, admin] of [[wren, true], [tobin, false]] as const) {
    await update(page)
    await expect(news(page).getByRole('listitem')).toHaveText(lines(admin))
    await ok(page).click()
    await openTab(page, 'Settings')
    await openTopic(page, 'About')
    await page.getByRole('button', { name: 'What’s new' }).click()
    await expect(page.locator('.settings').getByRole('listitem')).toHaveText(lines(admin, NEWS))
  }
})

test('the page in About: back goes to About, then to Settings', async ({ page }) => {
  await openSettings(page, 'About')
  await page.getByRole('button', { name: 'What’s new' }).click()
  await expect(page.getByRole('heading', { name: 'What’s new' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '24 December' })).toBeVisible()
  await expect(page.locator('.settings').getByRole('listitem')).toHaveText(lines(false, NEWS))
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'About' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('list', { name: 'Topics' })).toBeVisible()
})

test('fits at 360 x 640; at 200 % and sideways a long list scrolls and OK stays in view', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await update(page)
  await expect(news(page)).toBeVisible()
  const list = news(page).locator('.lines')
  for (const [size, scrolls] of [[SMALL, false], [ZOOM_200, true], [{ width: 640, height: 304 }, true]] as const) {
    await resize(page, size)
    const label = `${size.width} x ${size.height}`
    // An entry of a few lines fits everywhere.
    if (!scrolls || NEWS[0].lines.length > 4) expect(await list.evaluate(box => box.scrollHeight > box.clientHeight), label).toBe(scrolls)
    await expect(ok(page), label).toBeInViewport({ ratio: 1 })
    expect(await layoutProblems(page, '.news .lines'), label).toEqual([])
    await news(page).getByRole('listitem').last().scrollIntoViewIfNeeded()
    await expect(news(page).getByRole('listitem').last(), label).toBeInViewport({ ratio: 0.95 })
    expect(await unreachable(page, '.news'), label).toEqual([])
  }
  await ok(page).click()
  await expect(news(page)).toBeHidden()
})
