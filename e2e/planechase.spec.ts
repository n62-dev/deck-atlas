import { expect, test, type Page } from '@playwright/test'
import { openStart, passTurn, seatEveryone } from './helpers.js'
import { openSettingsTopic } from './phones.js'

/*
 * Planechase at the table (et-29): the window with the plane's text, the die and Planeswalk, facing whoever's turn it is; "Read the card" in
 * the same window; the plane's name under End turn; Settings › Battlefield › Planechase. Scryfall is never reached: it answers with made-up
 * cards here, or not at all.
 */

test.use({ serviceWorkers: 'block' })

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const card = (name: string, type: string, text: string, set = 'opca') => ({
  object: 'card', id: `test-${name.replace(/\W/g, '-')}`, name, type_line: type, oracle_text: text, artist: 'Some Artist', set,
  image_uris: { normal: `https://cards.scryfall.io/normal/front/a/b/${name.replace(/\W/g, '-')}.jpg?1` },
})
/** Made-up cards: two planes and a phenomenon from the Anthology, and a plane only in March of the Machine. */
const CARDS = [
  card('Alpha Realm', 'Plane — Somewhere', 'When you planeswalk to Alpha Realm, each player draws a card.\nCreatures get +1/+1.\nWhenever chaos ensues, add {R}{G}.'),
  card('Odd Event', 'Phenomenon', 'When you encounter Odd Event, each player gains 2 life. (Then planeswalk away from this phenomenon.)'),
  card('Beta Expanse', 'Plane — Elsewhere', 'At the beginning of your upkeep, put a scroll counter on Beta Expanse.\nWhenever chaos ensues, remove all scroll counters from Beta Expanse.'),
  card('Gamma Shore', 'Plane — Nowhere', 'Lands tap for any colour.', 'moc'),
]

/**
 * Scryfall's answers: the cards and their pictures, or nothing (`online` false). The die and the deck's shuffle use `Math.random`, which
 * the test sets (`setRandom`): 0.999 keeps the order and rolls blank, 0.01 rolls chaos, 0.2 planeswalk.
 */
async function scryfall(page: Page, online = true) {
  await page.addInitScript(() => {
    ;(window as unknown as { random: number }).random = 0.999
    Math.random = () => (window as unknown as { random: number }).random
  })
  if (!online) return
  await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { object: 'list', has_more: false, data: CARDS } }))
  await page.route('https://cards.scryfall.io/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }))
}
const setRandom = (page: Page, value: number) => page.evaluate(value => ((window as unknown as { random: number }).random = value), value)

/** A game of `count` with Planechase, seat 0 first. */
async function planechaseGame(page: Page, count = 4, online = true) {
  await openStart(page, count)
  await seatEveryone(page, count)
  await page.getByRole('button', { name: 'Planechase' }).click()
  // Switched on, it asks Scryfall for the cards (never as the game starts).
  if (online) await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-planes') !== null)).toBe(true)
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.locator('[data-player-id="0"] .name').click()
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
}

const window_ = (page: Page) => page.getByRole('dialog', { name: 'Planechase' })
const die = (page: Page) => window_(page).getByRole('button', { name: /^Roll the planar die/ })
/** The window's turn and the big button's words' turn, which face the active player. */
const turnOf = (page: Page) => page.locator('.pc').evaluate(box => box.style.getPropertyValue('--turn'))
const faceOf = (page: Page) => page.locator('.table .middle').evaluate(button => button.style.getPropertyValue('--face'))
/** After a roll or a planeswalk, taps on it do nothing for 0.6 s (a bounce). */
const settle = (page: Page) => page.waitForTimeout(600)

test('the window shows the plane, rolls the die at its cost, planeswalks and goes back, facing whoever’s turn it is', async ({ page }) => {
  await scryfall(page)
  await planechaseGame(page)
  // O3: the plane under End turn.
  await expect(page.getByRole('button', { name: /^End turn/ })).toContainText('Alpha Realm')

  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(window_(page)).toContainText('Creatures get +1/+1.')
  expect(await turnOf(page)).toBe(await faceOf(page))
  // Mana as our own letter tokens.
  await expect(window_(page).locator('.token').filter({ hasText: 'R' })).toBeVisible()

  await expect(die(page)).toHaveAccessibleName('Roll the planar die, free')
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled blank')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 1')
  await settle(page)
  await setRandom(page, 0.01)
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled chaos')
  await expect(window_(page).locator('p.marked')).toHaveAttribute('data-part', 'chaos')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 2')
  await settle(page)

  // Planeswalk: to the phenomenon, and back.
  await window_(page).getByRole('button', { name: 'Planeswalk' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Odd Event' })).toBeVisible()
  await expect(window_(page)).toContainText('do what it says, then go on to the next plane')
  await window_(page).getByRole('button', { name: 'Back to Alpha Realm' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 2')
  await window_(page).getByRole('button', { name: 'Planeswalk' }).click()
  await settle(page)
  await window_(page).getByRole('button', { name: 'Done: next plane' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Beta Expanse' })).toBeVisible()
  // The arriving line is marked just after a planeswalk; Beta Expanse has none, but it counts its scroll counters.
  await window_(page).getByRole('button', { name: /scroll counters/ }).click()
  await expect(window_(page).getByRole('button', { name: /scroll counter/ })).toHaveText('1scroll counter')

  // The arrows turn it to another side.
  const before = await turnOf(page)
  await window_(page).getByRole('button', { name: 'Turn to another side' }).click()
  expect(await turnOf(page)).not.toBe(before)

  // End turn starts the die again from free, and the window opens facing the next player.
  await window_(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: /^End turn/ })).toContainText('Beta Expanse')
  await passTurn(page)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, free')
  expect(await turnOf(page)).toBe(await faceOf(page))

  // A reload keeps the deck with the running game.
  await page.reload()
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Beta Expanse' })).toBeVisible()
  await expect(window_(page).getByRole('button', { name: /scroll counter/ })).toHaveText('1scroll counter')
})

test('"Read the card" fills the same window with the picture; a tap on it or beside it goes back to the text', async ({ page }) => {
  await scryfall(page)
  await planechaseGame(page)
  await page.getByRole('button', { name: 'Planechase' }).click()
  const box = (await page.locator('.pc').boundingBox())!
  await window_(page).getByRole('button', { name: 'Read the card' }).click()
  await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
  await expect(window_(page)).toContainText('Art by Some Artist, from Scryfall')
  expect(await page.locator('.pc').boundingBox()).toEqual(box)
  await window_(page).getByRole('button', { name: 'Back to the text' }).click()
  await expect(die(page)).toBeVisible()
  await window_(page).getByRole('button', { name: 'Read the card' }).click()
  await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
  // Beside the window: one layer back, to the text; again: closed.
  await page.mouse.click(4, 4)
  await expect(die(page)).toBeVisible()
  await page.mouse.click(4, 4)
  await expect(window_(page)).toBeHidden()
  // The picture was kept on this phone.
  expect(await page.evaluate(async () => (await (await caches.open('deck-atlas-planes')).keys()).length)).toBe(1)
})

test('offline with nothing kept: the window says so, and the die still rolls', async ({ page }) => {
  await scryfall(page, false)
  await planechaseGame(page, 4, false)
  await expect(page.getByRole('button', { name: /^End turn/ })).toHaveText(/End turn$/)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page)).toContainText('No plane cards on this phone')
  await expect(window_(page).getByRole('button', { name: 'Planeswalk' })).toHaveCount(0)
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled blank')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 1')
})

test('Settings › Battlefield › Planechase: the sets, Download planes, Remove pictures, Refresh', async ({ page }) => {
  await scryfall(page)
  await openStart(page, 2)
  await openSettingsTopic(page, 'Battlefield')
  await page.getByRole('button', { name: 'Planechase Anthology' }).click()
  await expect(page.getByRole('heading', { name: 'Planechase', level: 1 })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Planechase Anthology' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('3 cards · 0 pictures kept')).toBeVisible()
  await expect(page.getByText(/^Fetched today/)).toBeVisible()

  await page.getByRole('button', { name: 'Download planes' }).click()
  await expect(page.getByText(/3 cards · all pictures kept/)).toBeVisible()
  await page.getByRole('button', { name: 'Remove pictures' }).click()
  await expect(page.getByText('3 cards · 0 pictures kept')).toBeVisible()

  await page.getByRole('switch', { name: 'March of the Machine Commander' }).click()
  await expect(page.getByText('4 cards · 0 pictures kept')).toBeVisible()
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(page.getByRole('button', { name: 'Refresh' })).toBeEnabled()
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Planechase/ })).toContainText('2 sets')
})

test('with burn-in protection: the plane’s name only while the controls are awake, no picture, and the window closes itself after a minute', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-18T20:00:00') })
  await page.addInitScript(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: true })))
  await scryfall(page)
  await planechaseGame(page)
  const name = page.locator('.table .middle .plane')
  await page.clock.runFor(6000)
  await expect(name).toBeHidden()
  // The first tap only brings the controls back, with the name; the second opens the window.
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(name).toHaveText('Alpha Realm')
  await expect(window_(page)).toBeHidden()
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(window_(page).getByRole('button', { name: 'Read the card' })).toHaveCount(0)
  await page.clock.runFor(50_000)
  await expect(window_(page)).toBeVisible()
  await page.clock.runFor(12_000)
  await expect(window_(page)).toBeHidden()
})
