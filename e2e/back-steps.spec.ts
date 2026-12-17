import { expect, test, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { discardGame, openStart, startGame } from './helpers.js'
import { openTab, openTopic, startGroup } from './phones.js'

/* Back outside Chrome (Safari's swipe back, Firefox): one history entry per screen, overlay and card, so Safari's swipe shows the screen
   one comes back to (et-24). Chromium takes this way too once its CloseWatcher is gone; WebKit takes it anyway. */

test.use({ serviceWorkers: 'block' })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => delete (window as { CloseWatcher?: unknown }).CloseWatcher)
  // Nobody to connect to, and no Scryfall.
  await page.routeWebSocket(/^wss:/, () => {})
  await page.route(/^https:\/\/(api|cards)\.scryfall\.(com|io)\//, route => route.abort('internetdisconnected'))
})

/** Something else before the app in the history, to see that the app was left. */
const BEFORE = '/icons/icon.svg'

const exitHint = (page: Page) => page.getByRole('status').filter({ hasText: 'Press back again to exit' })
const home = (page: Page) => page.getByRole('heading', { name: 'Deck Atlas' })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const form = (page: Page) => page.getByRole('region', { name: /^(New deck|Change the deck)$/ })

/** The app's entry in the history: one more for each level. Counted from the entry it started on, which after a reload is one of the load before. */
const level = (page: Page) => page.evaluate(() => (history.state as { level?: number } | null)?.level ?? 0)
/** Entries in the history, those in front of the current one included, minus its level: the same whenever no entry lies in front. */
const entriesBelowLevels = (page: Page) => page.evaluate(() => history.length - ((history.state as { level?: number } | null)?.level ?? 0))

/** Settings' Groups, where a group is joined or started. */
async function openGroups(page: Page) {
  await page.goto('/')
  await openTab(page, 'Settings')
  await openTopic(page, 'Groups')
}

/** Expects the history `count` levels above `from` (an entry read before), with a step back by the browser first if `back`. */
async function levelIs(page: Page, from: number, count: number, back = false) {
  if (back) await page.goBack()
  await expect.poll(() => level(page)).toBe(from + count)
}

test('Norman\'s case: the battlefield, Discard, home, Chronicle; back lands on home, with an entry per level', async ({ page }) => {
  await page.goto(BEFORE)
  await startGame(page, 3)
  // In a game the table is home.
  const home0 = await level(page)
  await discardGame(page)
  // The start table lies above the window for a new game, which lies above home.
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await levelIs(page, home0, 2)
  const below = await entriesBelowLevels(page)

  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(home(page)).toBeVisible()
  await levelIs(page, home0, 0)
  await openTab(page, 'Chronicle')
  await expect(heading(page, 'Chronicle')).toBeVisible()
  await levelIs(page, home0, 1)
  // One entry for each level: home's and Chronicle's.
  expect(await entriesBelowLevels(page)).toBe(below)

  await levelIs(page, home0, 0, true)
  await expect(home(page)).toBeVisible()
  await expect(heading(page, 'Chronicle')).toBeHidden()
  await expect(exitHint(page)).toBeHidden()
  await page.goBack()
  await expect(exitHint(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${BEFORE}$`))
})

test('an overlay is a level: back closes it, and so does Escape', async ({ page }) => {
  await openStart(page, 3)
  const table = await level(page)
  const sheet = page.getByRole('dialog', { name: 'Who sits here?' })
  await page.locator('[data-seat="0"]').click()
  await expect(sheet).toBeVisible()
  await levelIs(page, table, 1)

  await levelIs(page, table, 0, true)
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()

  await page.locator('[data-seat="0"]').click()
  await levelIs(page, table, 1)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await levelIs(page, table, 0)
  await levelIs(page, table, -1, true)
  await expect(page.getByRole('dialog', { name: 'New game' })).toBeVisible()
  await levelIs(page, table, -2, true)
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
})

test('a deck\'s page and its form: one step each, by back and by their own buttons', async ({ page }) => {
  await openGroups(page)
  await groupWith(page, FRIDAY)
  await expect(heading(page, 'Atlas')).toBeVisible()
  const atlas = await level(page)
  await page.locator('.deck', { hasText: 'Krenko' }).first().click()
  await expect(deckPage(page)).toBeVisible()
  await levelIs(page, atlas, 1)
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await expect(form(page)).toBeVisible()
  await levelIs(page, atlas, 2)

  await levelIs(page, atlas, 1, true)
  await expect(form(page)).toBeHidden()
  await expect(deckPage(page)).toBeVisible()
  await levelIs(page, atlas, 0, true)
  await expect(deckPage(page)).toBeHidden()
  await expect(heading(page, 'Atlas')).toBeVisible()

  // The pages' own Back: the history follows, and that is no press.
  await page.locator('.deck', { hasText: 'Krenko' }).first().click()
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await levelIs(page, atlas, 2)
  await form(page).getByRole('button', { name: 'Deck', exact: true }).click()
  await expect(deckPage(page)).toBeVisible()
  await levelIs(page, atlas, 1)
  await deckPage(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(heading(page, 'Atlas')).toBeVisible()
  await levelIs(page, atlas, 0)

  // From deep inside straight home: the history steps back as far.
  await page.locator('.deck', { hasText: 'Krenko' }).first().click()
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await levelIs(page, atlas, 2)
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(home(page)).toBeVisible()
  await levelIs(page, atlas, -1)
  await page.goBack()
  await expect(exitHint(page)).toBeVisible()
  await expect(home(page)).toBeVisible()
})

test('Settings › Groups › the group: one step each, and its "‹ Groups" and "‹ Settings" step the history back', async ({ page }) => {
  await openGroups(page)
  await startGroup(page, 'Wren')
  await expect(heading(page, 'Friday table is ready')).toBeVisible()
  const group = await level(page)

  await levelIs(page, group, -1, true)
  await expect(heading(page, 'Groups')).toBeVisible()
  await levelIs(page, group, -2, true)
  await expect(page.getByRole('list', { name: 'Topics' })).toBeVisible()

  await openTopic(page, 'Groups')
  await page.getByRole('list', { name: 'Your groups' }).getByRole('button', { name: 'Friday table' }).click()
  await levelIs(page, group, 0)
  await page.getByRole('button', { name: 'Groups', exact: true }).click()
  await expect(heading(page, 'Groups')).toBeVisible()
  await levelIs(page, group, -1)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Topics' })).toBeVisible()
  await levelIs(page, group, -2)

  await levelIs(page, group, -3, true)
  await expect(home(page)).toBeVisible()
  await expect(exitHint(page)).toBeHidden()
  await page.goBack()
  await expect(exitHint(page)).toBeVisible()
})

test('a join link never comes back into the history', async ({ page }) => {
  await page.goto('/#join=not-a-key')
  await expect(page).not.toHaveURL(/#/)
  await openTab(page, 'Settings')
  await openTab(page, 'Atlas')
  await levelIs(page, 0, 1, true)
  await expect(home(page)).toBeVisible()
  await expect(page).not.toHaveURL(/#/)
  await page.goBack()
  await expect(exitHint(page)).toBeVisible()
  await expect(page).not.toHaveURL(/#/)
})
