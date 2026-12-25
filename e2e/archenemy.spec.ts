import { expect, test, type Page } from '@playwright/test'
import { expectFits, resize, SIZES, unreachable, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { chooseGame, drawFirstAs, openStart, passTurn, pick, pickByHand, savedGamesAfterDone, seatEveryone } from './helpers.js'

/*
 * Archenemy (Norman, 2026-12-25; mockups/archenemy.html): one player against all the others, who share 60 life and their turn. The archenemy
 * is drawn on the start screen or picked on the table, and turns up schemes from the orb that is Planechase's in other games. Scryfall is
 * never reached: it answers with made-up schemes here, or not at all.
 */

test.use({ serviceWorkers: 'block' })

const card = (name: string, text: string, ongoing = false) =>
  ({ object: 'card', id: `test-${name.replace(/\W/g, '-')}`, name, type_line: ongoing ? 'Ongoing Scheme' : 'Scheme', oracle_text: text, set: 'dsc' })
const REMINDER = '(An ongoing scheme remains face up until it’s abandoned.)\n'
const CARDS = [
  card('The Vault Is Mine', 'When you set this scheme in motion, draw two cards.'),
  card('My Shadow Grows', `${REMINDER}Creatures you control get +2/+2.\nAt the beginning of your end step, put a doom counter on this scheme.`, true),
  card('You Were Warned', 'When you set this scheme in motion, it deals 4 damage to any target.'),
]

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const orb = (page: Page) => page.getByRole('button', { name: /^Schemes/ })
const schemes = (page: Page) => page.getByRole('dialog', { name: 'Schemes' })
const next = (page: Page) => schemes(page).getByRole('button', { name: /(Next|One more) scheme/ })
/** After a scheme, taps on its button do nothing for 0.6 s (a bounce). */
const settle = (page: Page) => page.waitForTimeout(600)

/** The start screen of an Archenemy game with everyone seated; the deck keeps the order of `CARDS`. */
async function archenemyStart(page: Page, count = 4, online = true) {
  await page.addInitScript(() => (Math.random = () => 0.999))
  if (online) await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { object: 'list', has_more: false, data: CARDS } }))
  await openStart(page, count)
  await chooseGame(page, { type: 'Archenemy' })
  if (online) await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-schemes') !== null)).toBe(true)
  await seatEveryone(page, count)
}

test('the start screen: 4 to 6 players, 60 life, no Planechase, and the draw picks the archenemy', async ({ page }) => {
  await archenemyStart(page)
  await expect(page.getByRole('button', { name: /^Starting life 60/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Planechase' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Type of game/ }).click()
  const count = (n: number) => page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(n), exact: true })
  for (const n of [2, 3]) await expect(count(n)).toBeDisabled()
  for (const n of [4, 5, 6]) await expect(count(n)).toBeEnabled()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()

  await drawFirstAs(page, 1)
  await expect(page.locator('[data-seat="1"] .pill')).toHaveText('Archenemy')
  await expect(page.locator('.start .pill')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /is second/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(tile(page, 1)).toHaveClass(/turn/)
})

test('a game: the team shares life and turns but not poison, goes out as one, and is saved as 1 vs 3', async ({ page }) => {
  await pickByHand(page)
  await archenemyStart(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('button', { name: 'Pick archenemy' })).toBeVisible()
  await pick(page, 2)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  // The symbol stands before the archenemy's name only.
  await expect(page.locator('.table .name svg')).toHaveCount(1)
  await expect(tile(page, 2).locator('.name svg')).toBeVisible()

  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  for (const seat of [0, 1, 3]) await expect(life(page, seat)).toHaveText('59')
  await expect(life(page, 2)).toHaveText('60')
  // The archenemy pings each of the three, who share their life.
  await page.getByRole('button', { name: 'Ping' }).click()
  for (const seat of [0, 1, 3]) await expect(life(page, seat)).toHaveText('56')

  await passTurn(page, 'End turn 1')
  for (const seat of [0, 1, 3]) await expect(tile(page, seat)).toHaveClass(/turn/)
  await expect(tile(page, 2)).not.toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(page.getByRole('button', { name: 'End turn 2' })).toBeVisible()

  await tile(page, 0).getByRole('button', { name: /^Commander damage, poison/ }).click()
  const poison = page.getByRole('dialog').getByRole('button', { name: /^Poison/ })
  for (let i = 0; i < 10; i++) await poison.click()
  await expect(page.getByRole('dialog').getByText('10 poison. Out or still in')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.table .ask')).toHaveCount(1)
  await expect(tile(page, 1).locator('.poison')).toContainText('0')
  await page.waitForTimeout(600)
  await tile(page, 0).getByRole('button', { name: 'Out', exact: true }).click()

  const end = page.getByRole('region', { name: 'End of the game' })
  await expect(end.getByRole('heading', { name: 'Player 3 wins' })).toBeVisible()
  await expect(end.getByRole('listitem')).toHaveCount(2)
  await expect(end.getByRole('listitem').nth(1)).toContainText('2nd Player 1 + Player 2 + Player 4')
  await end.getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGamesAfterDone(page)
  expect(game).toMatchObject({ startingLife: 60, planechase: false, commanderDamage: 'player' })
  expect(game.result).toMatchObject({ type: 'archenemy', winners: [0], firstSeat: 2 })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([1, 1, 0, 1])
  expect(game).not.toHaveProperty('schemes')
})

test('schemes: one waits each archenemy’s turn, ongoing ones stay until abandoned, and a reload keeps them', async ({ page }) => {
  await pickByHand(page)
  await archenemyStart(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await pick(page, 0)
  await expect(orb(page)).toHaveClass(/lit/)
  await orb(page).click()
  await expect(schemes(page)).toContainText('No scheme yet')
  // Outside the strip, whose buttons are round.
  await expect(page.locator('.strip .pc')).toHaveCount(0)
  await next(page).click()
  await expect(schemes(page).getByRole('heading', { name: 'The Vault Is Mine' })).toBeVisible()
  await schemes(page).getByRole('button', { name: 'Close' }).click()
  await expect(orb(page)).not.toHaveClass(/lit/)

  // The team's turn has none; the archenemy's next one has.
  await passTurn(page)
  await expect(orb(page)).not.toHaveClass(/lit/)
  await passTurn(page)
  await expect(orb(page)).toHaveClass(/lit/)
  await orb(page).click()
  await next(page).click()
  await expect(schemes(page).getByRole('heading', { name: 'My Shadow Grows' })).toBeVisible()
  await expect(schemes(page)).not.toContainText('remains face up')
  await schemes(page).getByRole('button', { name: /doom counters/ }).click()
  await expect(schemes(page).getByRole('button', { name: '1 doom counter' })).toBeVisible()
  await settle(page)
  await next(page).click()
  await expect(schemes(page).getByRole('heading', { name: 'You Were Warned' })).toBeVisible()

  await page.reload()
  await expect(orb(page)).toHaveAccessibleName('Schemes, 1 ongoing')
  await orb(page).click()
  await schemes(page).getByRole('button', { name: 'My Shadow Grows', exact: true }).click()
  await expect(schemes(page).getByRole('button', { name: '1 doom counter' })).toBeVisible()
  await schemes(page).getByRole('button', { name: 'Abandon My Shadow Grows' }).click()
  await expect(schemes(page).getByRole('listitem')).toHaveCount(0)
  await schemes(page).getByRole('button', { name: 'Take back' }).click()
  await expect(schemes(page).getByRole('listitem')).toHaveCount(1)
})

test('without cards on this phone the window says so, and the game goes on', async ({ page }) => {
  await pickByHand(page)
  await page.route('https://api.scryfall.com/**', route => route.abort())
  await archenemyStart(page, 4, false)
  await page.getByRole('button', { name: 'Start game' }).click()
  await pick(page, 0)
  await orb(page).click()
  await expect(schemes(page)).toContainText('No scheme cards on this phone')
  await expect(next(page)).toHaveCount(0)
  await schemes(page).getByRole('button', { name: 'Close' }).click()
  await passTurn(page)
  await expect(tile(page, 1)).toHaveClass(/turn/)
})

for (const count of [4, 5, 6]) {
  test(`${count} players: the table fits from a small phone to a big one, whoever is the archenemy, and the window at strong zoom`, async ({ page }) => {
    test.slow()
    await wideFont(page)
    await pickByHand(page)
    await archenemyStart(page, count)
    await page.getByRole('button', { name: 'Start game' }).click()
    for (let seat = 0; seat < count; seat++) {
      for (const size of SIZES) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${size.width}x${size.height}, nobody chosen yet`)
      }
      await pick(page, seat)
      for (const size of SIZES) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${size.width}x${size.height}, seat ${seat} the archenemy`)
      }
      await passTurn(page)
      for (const size of SIZES) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${size.width}x${size.height}, the team against seat ${seat}`)
      }
      await page.getByRole('button', { name: 'Menu' }).click()
      for (let step = 0; step < 2; step++) await page.getByRole('button', { name: /^Undo/ }).click()
      await page.getByRole('button', { name: 'Close' }).click()
    }
    await pick(page, 0)
    await orb(page).click()
    await next(page).click()
    await settle(page)
    await next(page).click()
    for (const size of [ZOOM_150, ZOOM_200]) {
      await resize(page, size)
      expect(await unreachable(page, '.pc'), `${size.width}x${size.height}`).toEqual([])
    }
  })
}
