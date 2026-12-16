import { expect, test, type Page } from '@playwright/test'
import { discardGame, knockOut, openStart, savedGames, seatEveryone, startGame } from './helpers.js'
import { openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-seat="${seat}"]`)
const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })
const typeButton = (page: Page) => page.getByRole('button', { name: /^Type of game/ })
const count = (page: Page, n: number) => page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(n), exact: true })

test('two players are a duel, and the type sheet switches between a duel and a free-for-all', async ({ page }) => {
  await openStart(page, 4)
  await expect(typeButton(page)).toContainText('Free-for-all')
  await count(page, 2).click()
  await expect(typeButton(page)).toContainText('Duel')
  await expect(tile(page, 1)).toBeVisible()
  await expect(tile(page, 2)).toBeHidden()

  await count(page, 5).click()
  await expect(typeButton(page)).toContainText('Free-for-all')
  await expect(tile(page, 4)).toBeVisible()

  await typeButton(page).click()
  await page.getByRole('dialog', { name: 'Type of game' }).getByRole('button', { name: /^Duel/ }).click()
  await expect(typeButton(page)).toContainText('Duel')
  await expect(tile(page, 2)).toBeHidden()
  await typeButton(page).click()
  await page.getByRole('dialog', { name: 'Type of game' }).getByRole('button', { name: /^Free-for-all/ }).click()
  await expect(tile(page, 3)).toBeVisible() // a free-for-all has 4 players unless asked otherwise
  await expect(tile(page, 4)).toBeHidden()
})

test('a duel is played with two tiles, one facing down, and saved as a duel', async ({ page }) => {
  await openStart(page, 2)
  await seatEveryone(page, 2)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()

  const [top, bottom] = await Promise.all([0, 1].map(seat => page.locator(`[data-player-id="${seat}"]`).boundingBox()))
  expect(top!.y).toBeLessThan(bottom!.y)
  expect(top!.width).toBeGreaterThan(300)

  // Seat 1 starts; the turn goes to seat 0 and back, and the turn number counts up when it passes the first player.
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await page.locator('[data-player-id="1"]').getByRole('button', { name: /starts/ }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await page.getByRole('button', { name: 'End turn 1' }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await page.getByRole('button', { name: 'End turn 1' }).click()
  await expect(page.getByRole('button', { name: 'End turn 2' })).toBeVisible()

  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(life(page, 0)).toHaveText('39')
  await page.getByRole('button', { name: "Increase Player 2's life" }).click()
  await expect(life(page, 1)).toHaveText('41')

  // The small field shows the other player, and the window opens for either.
  await page.locator('[data-player-id="0"]').getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
  await page.getByRole('button', { name: /Commander damage from Player 2/ }).click()
  await expect(life(page, 0)).toHaveText('38')
  await page.getByRole('button', { name: 'Close' }).click()

  await knockOut(page, 1, 'Gave up')
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGames(page)
  expect(game.result).toMatchObject({ type: 'duel', winners: [0], firstSeat: 1 })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([0, 1])
})

test('six players play and are saved as a free-for-all, each their own side', async ({ page }) => {
  await startGame(page, 6)
  await expect(page.locator('.table .seat')).toHaveCount(6)
  for (const seat of [1, 2, 3, 4]) await knockOut(page, seat, 'Gave up')
  await knockOut(page, 5, 'Empty library')
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await expect(end(page).getByRole('listitem')).toHaveCount(6)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGames(page)
  expect(game.result).toMatchObject({ type: 'free-for-all', winners: [0] })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([0, 1, 2, 3, 4, 5])
})

test('five players have a tile each, and the last table comes back with its type', async ({ page }) => {
  await startGame(page, 5)
  await expect(page.locator('.table .seat')).toHaveCount(5)
  await discardGame(page)
  await expect(tile(page, 4)).toBeVisible()
  await expect(typeButton(page)).toContainText('Free-for-all')

  // A duel as the last game: the start screen opens on it, "Clear table" goes back to the default, and "Last table" brings the duel back.
  await page.getByRole('button', { name: 'Start game' }).click()
  await discardGame(page)
  await count(page, 2).click() // the first two stay seated
  await page.getByRole('button', { name: 'Start game' }).click()
  await discardGame(page)
  await expect(typeButton(page)).toContainText('Duel')
  await page.getByRole('button', { name: 'Clear table' }).click()
  await expect(typeButton(page)).toContainText('Free-for-all')
  await expect(tile(page, 3)).toBeVisible()
  await page.getByRole('button', { name: 'Last table' }).click()
  await expect(typeButton(page)).toContainText('Duel')
  await expect(tile(page, 2)).toBeHidden()
})

test('Settings picks the type of game and, for a free-for-all, the number of players, for the next table', async ({ page }) => {
  await openStart(page, 4)
  await openTab(page, 'Settings')
  await page.getByRole('group', { name: 'Players' }).getByRole('button', { name: '6', exact: true }).click()
  await openTab(page, 'Battlefield')
  await expect(tile(page, 5)).toBeVisible()

  await openTab(page, 'Settings')
  await page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: 'Duel', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Players' })).toBeHidden() // a duel has two
  await openTab(page, 'Battlefield')
  await expect(typeButton(page)).toContainText('Duel')
  await expect(tile(page, 2)).toBeHidden()

  await page.reload()
  await expect(typeButton(page)).toContainText('Duel')
})
