import { expect, test, type Page } from '@playwright/test'
import { expectFits, resize, SIZES, wideFont } from './fit.js'
import { chooseGame, drawFirstAs, knockOut, openStart, passTurn, pick, pickByHand, savedGamesAfterDone, seatEveryone, startWith } from './helpers.js'
import { openTab } from './phones.js'

/* Star (5 players, beat the two across) and Emperor (three against three): what is different on the screens; the rules are in winning.test.ts. */

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })

async function startOf(page: Page, type: 'Star' | 'Emperor', count: number) {
  await openStart(page, count)
  await chooseGame(page, { type })
  await seatEveryone(page, count)
}

test('Star: the enemies are ringed, and two neighbours win together, also in the Chronicle', async ({ page }) => {
  await pickByHand(page)
  await startOf(page, 'Star', 5)
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  for (let seat = 0; seat < 5; seat++) await expect(tile(page, seat).locator('.cell.enemy')).toHaveCount(2)
  // With burn-in protection the rings go dark with their cells (2026-12-26).
  const ring = tile(page, 1).locator('.cell.enemy').first()
  await expect(ring).not.toHaveCSS('box-shadow', 'none')
  await page.evaluate(() => document.documentElement.setAttribute('data-amoled', ''))
  await expect(ring).toHaveCSS('box-shadow', 'none')
  await page.evaluate(() => document.documentElement.removeAttribute('data-amoled'))
  await page.getByRole('button', { name: 'Ping' }).click()
  for (const seat of [1, 2, 3, 4]) await expect(life(page, seat)).toHaveText('39')

  await knockOut(page, 2, 'Gave up')
  await expect(tile(page, 0).locator('.cell.enemy.out')).toHaveCount(1)
  await expect(tile(page, 1).locator('.cell.enemy.out')).toHaveCount(0)
  await knockOut(page, 4, 'Gave up')
  await knockOut(page, 3, 'Gave up')
  await expect(end(page).getByRole('heading', { name: 'Player 1 and Player 2 win' })).toBeVisible()
  for (const at of [0, 1]) await expect(end(page).getByRole('listitem').nth(at)).toContainText('1st')
  // Any two who aren't neighbours draw.
  await end(page).getByRole('button', { name: 'Change result' }).click()
  await end(page).getByRole('button', { name: 'Player 2', exact: true }).click()
  await end(page).getByRole('button', { name: 'Player 3', exact: true }).click()
  await expect(end(page).getByRole('heading', { name: 'Draw' })).toBeVisible()
  await end(page).getByRole('button', { name: 'Player 3', exact: true }).click()
  await end(page).getByRole('button', { name: 'Player 2', exact: true }).click()
  await end(page).getByRole('button', { name: 'Done', exact: true }).click()

  const [game] = await savedGamesAfterDone(page)
  expect(game.result).toMatchObject({ type: 'star', winners: [0, 1] })
  await openTab(page, 'Chronicle')
  await page.getByRole('button', { name: 'Games', exact: true }).click()
  const night = page.locator('.night-head').first()
  if ((await night.getAttribute('aria-expanded')) !== 'true') await night.click()
  await expect(page.locator('[data-game]').first()).toContainText('Player 1 and Player 2 won')
  await expect(page.locator('[data-game]').first()).toContainText('5 players · Star')
})

test('Emperor: an emperor goes first, everyone has their own life and turn, and the team falls with its emperor', async ({ page }) => {
  await startOf(page, 'Emperor', 6)
  await expect(page.locator('[data-seat="2"]')).toContainText('Emperor B')
  await expect(page.locator('[data-seat="5"]')).toContainText('Emperor A')
  await expect(page.locator('[data-seat="1"]')).toContainText('Team B')
  await drawFirstAs(page, 5, 'clockwise', 1) // The second of the two emperors.
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(tile(page, 5)).toHaveClass(/turn/)
  await expect(page.locator('.table .seat.turn')).toHaveCount(1)
  await expect(page.locator('.table .name svg')).toHaveCount(2)

  // In reach of emperor 6: generals 2 and 4, next to their own two.
  await page.getByRole('button', { name: 'Ping' }).click()
  await expect(life(page, 1)).toHaveText('39')
  await expect(life(page, 3)).toHaveText('39')
  for (const seat of [0, 2, 4, 5]) await expect(life(page, seat)).toHaveText('40')

  await passTurn(page)
  await expect(tile(page, 0)).toHaveClass(/turn/)
  await knockOut(page, 1, 'Gave up')
  await passTurn(page)
  await expect(tile(page, 2)).toHaveClass(/turn/)
  await knockOut(page, 2, 'Gave up')
  await expect(end(page).getByRole('heading', { name: 'Player 1, Player 5 and Player 6 win' })).toBeVisible()
  await expect(end(page).getByRole('listitem')).toHaveCount(2)
  // Whose life and way out it is: the emperor's.
  await expect(end(page).getByRole('listitem').nth(0)).toContainText('Player 6: 40 life left')
  await expect(end(page).getByRole('listitem').nth(1)).toContainText('Player 3: ')
  await end(page).getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGamesAfterDone(page)
  expect(game.result).toMatchObject({ type: 'emperor', winners: [0], firstSeat: 5, direction: 'clockwise' })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([0, 1, 1, 1, 0, 0])
})

test('Emperor: on the table only the two emperors can be picked to go first, and nobody is asked who is second', async ({ page }) => {
  await pickByHand(page)
  await startOf(page, 'Emperor', 6)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.locator('.table .pick')).toHaveCount(2)
  await pick(page, 2)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await page.reload()
  await expect(tile(page, 2)).toHaveClass(/turn/)
  await expect(page.locator('.table .name svg')).toHaveCount(2)
})

for (const [type, count] of [['Star', 5], ['Emperor', 6]] as const) {
  test(`${type}: the table fits from a small phone to a big one, whoever's turn it is`, async ({ page }) => {
    test.slow()
    await wideFont(page)
    await pickByHand(page)
    await startOf(page, type, count)
    await page.getByRole('button', { name: 'Start game' }).click()
    if (type === 'Star') await startWith(page, 2)
    else await pick(page, 2)
    for (let turn = 0; turn < count; turn++) {
      for (const size of SIZES) {
        await resize(page, size)
        await expectFits(page, `${type} at ${size.width}x${size.height}, turn ${turn}`)
      }
      await passTurn(page)
    }
  })
}
