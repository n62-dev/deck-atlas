import { expect, test, type Page } from '@playwright/test'
import { chooseGame, knockOut, openStart, passTurn, pickByHand, savedGames, seatEveryone, startWith } from './helpers.js'
import { openSettingsTopic, openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const scry = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /scry \d/ })
const mana = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /one mana of any colour/ })
const balanceSwitch = (page: Page) => page.getByRole('switch', { name: /^Turn order balance/ })

/** Player 2 goes first, clockwise: Player 2, Player 3, Player 4 (scry 2), Player 1 (mana). Picked on the table (`pickByHand`). */
const chooseFirst = (page: Page) => startWith(page, 1)

async function switchOn(page: Page) {
  await openSettingsTopic(page, 'Battlefield')
  await balanceSwitch(page).click()
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await openTab(page, 'Battlefield')
}

test('the switch is in Settings and in the window for a new game, off at first, and shows each player what they get', async ({ page }) => {
  await openStart(page, 4)
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'false')
  await balanceSwitch(page).click()
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'true')
  // What it is, behind the "?" beside it. Escape closes only the panel.
  await page.getByRole('button', { name: 'About turn order balance' }).click()
  await expect(page.getByRole('dialog', { name: 'About turn order balance' })).toContainText('First player draws after turn 1')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'About turn order balance' })).toBeHidden()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()

  // Kept for the next games, and the same switch in Settings.
  await page.reload()
  await openSettingsTopic(page, 'Battlefield')
  await expect(balanceSwitch(page)).toHaveAttribute('aria-checked', 'true')
  await openTab(page, 'Battlefield')
  await seatEveryone(page, 4)

  // Set the first seat (the direction is rolled with it: here clockwise, turned round if need be), then the pills say who gets what.
  await page.locator('[data-seat="0"]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Goes first' }).click()
  const reversed = page.getByRole('button', { name: /^Player 4 is second/ })
  if (await reversed.count()) await reversed.click()
  await expect(page.locator('[data-seat="0"] .pill')).toHaveText('1st')
  await expect(page.locator('[data-seat="2"] .pill')).toHaveText('3rd · scry 2')
  await expect(page.locator('[data-seat="3"] .pill')).toHaveText('4th · 1 mana')
  await expect(page.locator('[data-seat="1"] .pill')).toHaveText('2nd')

  // Three players: the 2nd scries 1, the 3rd has the mana. Six: scry 1, scry 2 and the mana for the last three. A duel: nothing.
  await chooseGame(page, { players: 3 })
  await expect(page.locator('[data-seat="1"] .pill')).toHaveText('2nd · scry 1')
  await expect(page.locator('[data-seat="2"] .pill')).toHaveText('3rd · 1 mana')
  await chooseGame(page, { players: 6 })
  await expect(page.locator('.pill.later')).toHaveText(['2nd', '3rd', '4th · scry 1', '5th · scry 2', '6th · 1 mana'])
  await chooseGame(page, { players: 2 })
  await expect(page.locator('.pill', { hasText: /scry|mana/ })).toHaveCount(0)
})

test('scry and mana are used once, can be undone, and the scry goes when that turn has ended', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 4)
  await switchOn(page)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()

  // Nothing before somebody was chosen to go first.
  await expect(page.locator('.bonus')).toHaveCount(0)
  await chooseFirst(page)
  await expect(page.locator('.bonus')).toHaveCount(2)
  await expect(scry(page, 3)).toHaveText('Scry 2')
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
  await passTurn(page)
  await passTurn(page)
  await expect(scry(page, 3)).toBeVisible()
  await expect(scry(page, 3)).toHaveClass(/now/)
  await passTurn(page)
  await expect(scry(page, 3)).toBeHidden()
  await expect(mana(page, 0)).toBeVisible() // the mana stays until it is used
})

test('a game with turn order balance records it, and the scry and the mana', async ({ page }) => {
  await pickByHand(page)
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
  expect(game).toMatchObject({ turnOrderBalance: true, bonuses: ['malus', null, 'scry-2', 'mana'] })
  expect(game.timeline.map((entry: { kind: string }) => entry.kind)).toEqual(['first', 'first', 'scry', 'bonus-mana', 'knock-out', 'knock-out', 'knock-out'])
  expect(game.timeline[2]).toMatchObject({ kind: 'scry', seat: 3 })
  expect(game.timeline[3]).toMatchObject({ kind: 'bonus-mana', seat: 0 })
})

test('Settings shows how it works behind the "?" beside the switch: Norman\'s table, and the malus only there', async ({ page }) => {
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  const fold = page.getByRole('dialog', { name: 'How turn order balance works' })
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.getByRole('button', { name: 'How turn order balance works' }).click()
  const table = fold.getByRole('table', { name: 'Free-for-all' })
  await expect(table.getByRole('columnheader')).toHaveText(['Turn', '3 players', '4 players', '5 players', '6 players'])
  await expect(table.getByRole('row', { name: /^1st/ }).getByRole('cell')).toHaveText(['malus*', 'malus*', 'malus*', 'malus*'])
  await expect(table.getByRole('row', { name: /^4th/ }).getByRole('cell')).toHaveText(['', '1 mana', 'scry 2', 'scry 1'])
  await expect(fold).toContainText('* Draws 7, plays turn 1, draws the extra card after turn 1 ends.')
})

test('the "?" stands beside the label, so the switch lines up with the switches below it (et-20)', async ({ page }) => {
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  const box = async (name: string | RegExp, role: 'switch' | 'button' = 'switch') => (await page.getByRole(role, { name }).boundingBox())!
  const balance = await box(/^Turn order balance/)
  for (const other of ['Start on the last table', 'Warning colours', 'Game timer']) {
    expect(Math.abs(balance.x + balance.width - ((await box(other)).x + (await box(other)).width))).toBeLessThanOrEqual(1)
  }
  // The switch's knob, not only its tap area, ends where the others' do.
  const knobs = await page.locator('[role="switch"] i').evaluateAll(knobs => knobs.map(knob => Math.round(knob.getBoundingClientRect().right)))
  expect(new Set(knobs).size).toBe(1)
  const help = await box('How turn order balance works', 'button')
  expect(help.x + help.width).toBeLessThan(balance.x)
})
