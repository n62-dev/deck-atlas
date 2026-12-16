import { expect, test, type Page } from '@playwright/test'
import { knockOut, openStart, savedGames, seatEveryone } from './helpers.js'
import { openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const scry = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /scry 1/ })
const mana = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /one mana of any colour/ })
const balanceSwitch = (page: Page) => page.getByRole('switch', { name: /^Turn order balance/ })
const endTurn = (page: Page) => page.getByRole('button', { name: /^End turn/ })

/** Player 2 goes first, clockwise: Player 2, Player 3, Player 4 (scry), Player 1 (mana). */
async function chooseFirst(page: Page) {
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await tile(page, 1).getByRole('button', { name: /starts/ }).click()
  await tile(page, 2).getByRole('button', { name: /second/ }).click()
}

async function switchOn(page: Page) {
  await openTab(page, 'Settings')
  await balanceSwitch(page).click()
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await openTab(page, 'Battlefield')
}

test('the switch is in Settings and in the type list, off at first, and shows each player what they get', async ({ page }) => {
  await openStart(page, 4)
  await page.getByRole('button', { name: /^Type of game/ }).click()
  const item = page.getByRole('dialog', { name: 'Type of game' }).getByRole('button', { name: /^Turn order balance/ })
  await expect(item).toContainText('off')
  await item.click()
  await expect(item).toContainText('on')
  await page.getByRole('dialog', { name: 'Type of game' }).getByRole('button', { name: 'Close' }).click()

  // Kept for the next games, and the same switch in Settings.
  await page.reload()
  await openTab(page, 'Settings')
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await openTab(page, 'Battlefield')
  await seatEveryone(page, 4)

  // Set the first seat, then the pills say who gets what.
  await page.locator('[data-seat="0"]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Goes first' }).click()
  await expect(page.locator('[data-seat="0"] .pill')).toHaveText('goes first')
  await expect(page.locator('[data-seat="2"] .pill')).toHaveText('3rd · scry 1')
  await expect(page.locator('[data-seat="3"] .pill')).toHaveText('4th · 1 mana')
  await expect(page.locator('[data-seat="1"] .pill')).toHaveText('2nd')

  // Three players: only the scry. A duel: nothing.
  await page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: '3', exact: true }).click()
  await expect(page.locator('[data-seat="2"] .pill')).toHaveText('3rd · scry 1')
  await page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: '2', exact: true }).click()
  await expect(page.locator('.pill', { hasText: /scry|mana/ })).toHaveCount(0)
})

test('scry and mana are used once, can be undone, and the scry goes when that turn has ended', async ({ page }) => {
  await openStart(page, 4)
  await switchOn(page)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()

  // Nothing before somebody was chosen to go first.
  await expect(page.locator('.bonus')).toHaveCount(0)
  await chooseFirst(page)
  await expect(page.locator('.bonus')).toHaveCount(2)
  await expect(scry(page, 3)).toBeVisible()
  await expect(mana(page, 0)).toBeVisible()
  await expect(page.locator('.bonus')).toHaveCount(2)

  // The mana is used up by a tap and comes back with Undo.
  await mana(page, 0).click()
  await expect(mana(page, 0)).toBeHidden()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Undo/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Close' }).click()
  await expect(mana(page, 0)).toBeVisible()

  // The scry is there while it is the first round, also on its own turn, and gone when that turn ends.
  await endTurn(page).click()
  await endTurn(page).click()
  await expect(scry(page, 3)).toBeVisible()
  await expect(scry(page, 3)).toHaveClass(/now/)
  await endTurn(page).click()
  await expect(scry(page, 3)).toBeHidden()
  await expect(mana(page, 0)).toBeVisible() // the mana stays until it is used
})

test('a game with turn order balance records it, and the scry and the mana', async ({ page }) => {
  await openStart(page, 4)
  await switchOn(page)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await chooseFirst(page)
  await scry(page, 3).click()
  await mana(page, 0).click()
  await expect(page.locator('.bonus')).toHaveCount(0)

  // Even after a reload, they stay used.
  await page.reload()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(page.locator('.bonus')).toHaveCount(0)

  for (const seat of [1, 2, 3]) await knockOut(page, seat, 'Gave up')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGames(page)
  expect(game.turnOrderBalance).toBe(true)
  expect(game.timeline.map((entry: { kind: string }) => entry.kind)).toEqual(['first', 'first', 'scry', 'bonus-mana', 'knock-out', 'knock-out', 'knock-out'])
  expect(game.timeline[2]).toMatchObject({ kind: 'scry', seat: 3 })
  expect(game.timeline[3]).toMatchObject({ kind: 'bonus-mana', seat: 0 })
})
