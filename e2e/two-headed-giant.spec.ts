import { expect, test, type Page } from '@playwright/test'
import { chooseGame, knockOut, openStart, savedGames, seatEveryone, settled } from './helpers.js'
import { openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const seatTile = (page: Page, seat: number) => page.locator(`[data-seat="${seat}"]`)
const field = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /^Commander damage, poison and counters/ })
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })
const count = (page: Page, n: number) => page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(n), exact: true })

/** Seats 0 and 3 are team A, on the left; seats 1 and 2 are team B, on the right. */
async function startGiants(page: Page) {
  await openStart(page, 4)
  await chooseGame(page, { type: 'Two-Headed Giant' })
  await seatEveryone(page, 4)
}

test('the start screen: four players in two teams, 60 life, and a whole team goes first', async ({ page }) => {
  await startGiants(page)
  await expect(page.getByRole('button', { name: /^Type of game/ })).toContainText('Two-Headed Giant')
  await expect(page.getByRole('button', { name: /^Starting life 60/ })).toBeVisible()
  await page.getByRole('button', { name: /^Type of game/ }).click()
  for (const n of [2, 3, 5, 6]) await expect(count(page, n)).toBeDisabled()
  await expect(count(page, 4)).toBeEnabled()
  await page.getByRole('button', { name: 'To the table' }).click()
  await expect(seatTile(page, 0)).toContainText('Team A')
  await expect(seatTile(page, 3)).toContainText('Team A')
  await expect(seatTile(page, 1)).toContainText('Team B')
  await expect(seatTile(page, 2)).toContainText('Team B')

  await seatTile(page, 1).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Goes first' }).click()
  await expect(seatTile(page, 1).locator('.pill')).toHaveText('goes first')
  await expect(seatTile(page, 2).locator('.pill')).toHaveText('goes first')
  await expect(page.locator('[data-seat="0"] .pill, [data-seat="3"] .pill')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /is second/ })).toHaveCount(0) // no direction to choose

  // Another type has its own number of players again.
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: 'Free-for-all', exact: true }).click()
  await expect(count(page, 5)).toBeEnabled()
  await page.getByRole('button', { name: 'To the table' }).click()
  await expect(page.getByRole('button', { name: /^Starting life 40/ })).toBeVisible()
})

test('teams share life and poison, take their turn together, go out together and are saved as sides', async ({ page }) => {
  await startGiants(page)
  await seatTile(page, 1).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Goes first' }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()

  // Life is the team's, whoever taps.
  for (const seat of [0, 3, 1, 2]) await expect(life(page, seat)).toHaveText('60')
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await page.getByRole('button', { name: "Decrease Player 4's life" }).click()
  for (const seat of [0, 3]) await expect(life(page, seat)).toHaveText('58')
  for (const seat of [1, 2]) await expect(life(page, seat)).toHaveText('60')

  // Poison is shared too, and the limit is 15. Commander damage counts as the team's total (Settings' default), and the life it takes is the team's.
  await field(page, 1).click()
  await page.getByRole('button', { name: /^Poison/ }).click()
  await page.getByRole('button', { name: /Commander damage from Player 1/ }).click()
  await page.getByRole('button', { name: /Commander damage from Player 4/ }).click()
  await expect(life(page, 1)).toHaveText('58')
  await expect(life(page, 2)).toHaveText('58')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(tile(page, 2).locator('.poison')).toContainText('1')
  await expect(tile(page, 1).locator('.poison')).toContainText('1')
  await expect(tile(page, 0).locator('.poison')).toContainText('0')
  // A teammate isn't an opponent: no commander damage to hand out to them.
  await field(page, 2).click()
  await expect(page.getByRole('dialog').getByText(/same team/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Commander damage from Player 1 to the team, 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()

  // Both players of the team have the turn, and the turn counts up when the other team has had theirs.
  await expect(tile(page, 1)).toHaveClass(/turn/)
  await expect(tile(page, 2)).toHaveClass(/turn/)
  await expect(tile(page, 0)).not.toHaveClass(/turn/)
  await page.getByRole('button', { name: 'End turn 1' }).click()
  await expect(tile(page, 0)).toHaveClass(/turn/)
  await expect(tile(page, 3)).toHaveClass(/turn/)
  await expect(tile(page, 1)).not.toHaveClass(/turn/)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await page.getByRole('button', { name: 'End turn 1' }).click()
  await expect(page.getByRole('button', { name: 'End turn 2' })).toBeVisible()

  // One of them going out is both going out, and the other team wins.
  await knockOut(page, 1, 'Gave up')
  await expect(end(page).getByRole('heading', { name: 'Player 1 and Player 4 win' })).toBeVisible()
  const places = end(page).getByRole('listitem')
  await expect(places).toHaveCount(2)
  await expect(places.nth(0)).toContainText('1st Player 1 + Player 4')
  await expect(places.nth(1)).toContainText('2nd Player 2 + Player 3')
  await end(page).getByRole('button', { name: 'Done', exact: true }).click()

  const [game] = await savedGames(page)
  expect(game).toMatchObject({ startingLife: 60, turnOrderBalance: false, bonuses: null, commanderDamage: 'team' })
  expect(game.result).toMatchObject({ type: 'two-headed-giant', winners: [0], firstSeat: 1, direction: 'clockwise' })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([0, 1, 1, 0])
  expect(game.timeline.filter((entry: { kind: string }) => entry.kind === 'knock-out')).toHaveLength(1)
})

test('the light on the team whose turn it is reaches twice as far as on a single player', async ({ page }) => {
  await startGiants(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await tile(page, 0).locator('.name').click()
  await expect(tile(page, 3)).toHaveClass(/turn/)
  await settled(page)
  /** The halo on a tile: how bright it is, and where it ends, in % of the way from the big button to the tile's far corner. */
  const halo = (seat: number) => tile(page, seat).evaluate(el => {
    const style = getComputedStyle(el, '::before')
    return { opacity: Number(style.opacity), reach: Number(style.backgroundImage.match(/([\d.]+)%\)$/)![1]) }
  })
  // On a single player it ends 82% of the way (table.css).
  for (const seat of [0, 3]) {
    expect((await halo(seat)).opacity).toBe(1)
    expect((await halo(seat)).reach).toBeGreaterThanOrEqual(2 * 82)
  }
  for (const seat of [1, 2]) expect((await halo(seat)).opacity).toBe(0)
})

test('15 poison asks "Out?" on both tiles of the team, and a team can win by saying so', async ({ page }) => {
  await startGiants(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await tile(page, 0).getByRole('button', { name: /starts/ }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible() // no question about who is second

  await field(page, 2).click()
  const poison = page.getByRole('button', { name: /^Poison/ })
  for (let i = 0; i < 14; i++) await poison.click()
  await expect(page.getByText(/Out\?/)).toHaveCount(0)
  await poison.click()
  await expect(page.getByRole('dialog').getByText('15 poison. Out?')).toBeVisible()
  await page.waitForTimeout(700) // the question ignores taps for a moment
  await page.getByRole('dialog').getByRole('button', { name: 'Still in' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(tile(page, 1).getByText('15 poison. Out?')).toHaveCount(0)

  // "We win" in the window of either player ends the game for the team.
  await field(page, 3).click()
  await page.getByRole('button', { name: 'We win' }).click()
  await expect(page.getByText('Player 1 + Player 4 win the game?')).toBeVisible()
  await page.getByRole('button', { name: 'Yes, we won' }).click()
  await expect(end(page).getByRole('heading', { name: 'Player 1 and Player 4 win' })).toBeVisible()
  // Change result: the teams are one choice each; both is a draw.
  await end(page).getByRole('button', { name: 'Change result' }).click()
  await end(page).getByRole('button', { name: 'Player 2 + Player 3' }).click()
  await expect(end(page).getByRole('heading', { name: 'Draw' })).toBeVisible()
})

test('Settings keeps its own starting life and commander damage for Two-Headed Giant', async ({ page }) => {
  await openStart(page, 4)
  await openTab(page, 'Settings')
  await page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: 'Two-Headed Giant' }).click()
  const lifeField = page.getByRole('spinbutton', { name: 'Starting life' })
  await expect(lifeField).toHaveValue('60')
  await lifeField.fill('30')
  const damage = page.getByRole('group', { name: 'Commander damage' })
  await expect(damage.getByRole('button', { name: 'Team total' })).toHaveAttribute('aria-pressed', 'true')
  await damage.getByRole('button', { name: 'Per player' }).click()
  // Free-for-all keeps its own life, and has no choice for commander damage.
  await page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: 'Free-for-all' }).click()
  await expect(lifeField).toHaveValue('40')
  await expect(page.getByRole('group', { name: 'Commander damage' })).toHaveCount(0)
  await page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: 'Two-Headed Giant' }).click()
  await expect(lifeField).toHaveValue('30')

  await openTab(page, 'Battlefield')
  await expect(page.getByRole('button', { name: /^Starting life 30/ })).toBeVisible()
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await tile(page, 0).getByRole('button', { name: /starts/ }).click()
  // Per player: what Player 2 took stays theirs, the teammate's window shows none of it.
  await field(page, 1).click()
  await page.getByRole('button', { name: /^Commander damage from Player 1/ }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await field(page, 2).click()
  await expect(page.getByRole('button', { name: 'Commander damage from Player 1, 0' })).toBeVisible()
})
