import { expect, test, type Page } from '@playwright/test'
import { chooseGame, expectNoPageOverflow, openStart, seat, seatEveryone, startGame } from './helpers.js'
import { openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, index: number) => page.locator(`[data-seat="${index}"]`)
const startButton = (page: Page) => page.getByRole('button', { name: 'Start game' })
const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)

test('a phone that is in no group is sent to Settings, from one card in Battlefield, Atlas and Chronicle', async ({ page }) => {
  await page.goto('/')
  for (const area of ['Battlefield', 'Atlas', 'Chronicle']) {
    await openTab(page, area)
    await expect(page.getByRole('heading', { name: 'No group yet' })).toBeVisible()
    await expect(page.getByText('To join or start one, tap + Group at the top of Settings.').filter({ visible: true })).toBeVisible()
    // Nothing to add to without a group (et-34).
    await expect(page.getByRole('button', { name: /Add the first deck|\+ Deck|Start a game/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Open Settings' }).click()
    // Settings' first page, where the "+" joins or starts a group (et-28); the card doesn't open its menu, so people learn the "+".
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
    await expect(page.getByText('Tap + Group to join or start one')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add a group' })).toBeInViewport()
    await expect(page.getByRole('menu')).toHaveCount(0)
  }
})

test('every seat needs a player and a deck before the game can start', async ({ page }) => {
  await openStart(page, 4)
  await expect(startButton(page)).toBeDisabled()

  await seat(page, 0, 'Player 1', 'Deck 1')
  await expect(tile(page, 0)).toContainText('Player 1')
  await expect(tile(page, 0)).toContainText('Deck 1')
  await seat(page, 1, 'Player 2', 'Deck 2')
  await seat(page, 2, 'Player 3', 'Deck 3')
  await expect(startButton(page)).toBeDisabled() // the fourth seat is empty
  await chooseGame(page, { players: 3 })
  await expect(startButton(page)).toBeEnabled()

  // Someone new has no deck yet.
  await tile(page, 1).click()
  await page.getByRole('dialog', { name: /Player 2/ }).getByRole('button', { name: 'Change player' }).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: 'Player 4', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(tile(page, 1)).toContainText('Choose a deck')
  await expect(startButton(page)).toBeDisabled()
  await expectNoPageOverflow(page)
})

test('a guest and their new deck are added at the table, and are there for the next game', async ({ page }) => {
  await openStart(page, 3)
  await tile(page, 2).click()
  await page.getByRole('button', { name: '+ Someone new' }).click()
  const name = page.getByRole('textbox', { name: 'Name', exact: true })
  await name.fill('player 2')
  await expect(page.getByRole('alert')).toContainText('Already in the list')
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeDisabled()
  await name.fill('Gorge')
  await page.getByRole('button', { name: 'Add', exact: true }).click()

  // The deck sheet follows by itself. Gorge has no deck yet, so it is a new one.
  await page.getByRole('button', { name: '+ New deck' }).click()
  await page.getByRole('textbox', { name: 'Commander', exact: true }).fill('Edgar Markov')
  await expect(page.getByText('Gorge’s deck.')).toBeVisible()
  await page.getByRole('button', { name: 'Add deck' }).click()
  await expect(tile(page, 2)).toContainText('Gorge')
  await expect(tile(page, 2)).toContainText('Edgar Markov')

  // Somebody else's new deck: ask whose it is. It is Player 2's, borrowed by Player 1.
  await tile(page, 0).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: 'Player 1', exact: true }).click()
  await page.getByRole('button', { name: '+ New deck' }).click()
  await page.getByRole('textbox', { name: 'Commander', exact: true }).fill('Krenko, Mob Boss')
  await page.getByRole('button', { name: 'Someone else’s' }).click()
  await page.getByLabel('Owner').selectOption({ label: 'Player 2' })
  await page.getByRole('button', { name: 'Add deck' }).click()
  await expect(tile(page, 0)).toContainText('Krenko (Player 2’s)')

  // Gorge's deck can be borrowed, but not while Gorge plays it.
  await tile(page, 1).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: 'Player 2', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Edgar Markov/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: /^Edgar Markov/ })).toContainText('played by Gorge')
  await expect(page.getByRole('button', { name: /^Krenko/ })).toContainText('played by Player 1')

  // After a reload, the group has them.
  await page.reload()
  await openTab(page, 'Battlefield')
  await tile(page, 0).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: 'Gorge' }).click()
})

test('choosing someone who is seated swaps, and so does dragging one tile onto another', async ({ page }) => {
  await openStart(page, 4)
  await seatEveryone(page, 4)

  await tile(page, 0).click()
  await page.getByRole('dialog', { name: 'Player 1' }).getByRole('button', { name: 'Change player' }).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: /^Player 3/ }).click()
  await expect(tile(page, 0)).toContainText('Player 3')
  await expect(tile(page, 0)).toContainText('Deck 3')
  await expect(tile(page, 2)).toContainText('Player 1')

  const [from, to] = [(await tile(page, 1).boundingBox())!, (await tile(page, 3).boundingBox())!]
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(tile(page, 1)).toContainText('Player 4')
  await expect(tile(page, 3)).toContainText('Player 2')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('the number of players keeps people in their seats', async ({ page }) => {
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await chooseGame(page, { players: 3 })
  await expect(page.locator('.start .seat')).toHaveCount(3)
  await expect(tile(page, 0)).toContainText('Player 1')
  await expect(tile(page, 1)).toContainText('Player 2')
  await expect(tile(page, 2)).toContainText('Player 3') // the one who lost a seat moved to the short end
  await chooseGame(page, { players: 4 })
  await expect(page.locator('.start .seat')).toHaveCount(4)
  await expect(tile(page, 3)).toContainText('+ Player')
})

test('who goes first and which way: chosen here, so the table does not ask again', async ({ page }) => {
  await openStart(page, 4)
  await seatEveryone(page, 4)

  await tile(page, 1).click()
  await page.getByRole('dialog', { name: 'Player 2' }).getByRole('button', { name: 'Goes first' }).click()
  // The direction is rolled with it (Settings: Roll turn direction); the arrow turns it round.
  const reversed = page.getByRole('button', { name: /^Player 1 is second/ })
  if (await reversed.count()) await reversed.click()
  await expect(tile(page, 1).locator('.pill')).toHaveText('1st')
  await expect(tile(page, 2)).toContainText('2nd')
  await expect(tile(page, 0)).toContainText('4th')
  await page.getByRole('button', { name: /Player 3 is second/ }).click()
  await expect(page.getByRole('button', { name: /Player 1 is second/ })).toBeVisible()
  await expect(tile(page, 0)).toContainText('2nd')

  await startButton(page).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(page.locator('.table .pick')).toHaveCount(0)
  await expect(page.locator('[data-player-id="1"]')).toHaveClass(/turn/)
  await page.getByRole('button', { name: 'End turn 1' }).click()
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
})

test('the draw picks a first player and the direction; taken back, Start rolls them without the light', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Draw who goes first' }).click()
  await expect(page.getByText('1st', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /is second/ })).toBeVisible()

  await page.getByRole('button', { name: 'Draw who goes first' }).click()
  await page.getByText('1st', { exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Doesn’t go first' }).click()
  await expect(page.getByText('1st', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /is second/ })).toHaveCount(0)
  await startButton(page).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(page.locator('.table .seat.turn')).toHaveCount(1)
})

test('Clear table empties the seats and Last table brings them back; after a game everyone is still seated', async ({ page }) => {
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await page.getByRole('button', { name: 'Clear table' }).click()
  await expect(page.locator('.start .seat').filter({ hasText: '+ Player' })).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Planechase' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Last table' }).click()
  await expect(tile(page, 3)).toContainText('Player 4')
  await expect(page.getByRole('button', { name: 'Planechase' })).toHaveAttribute('aria-pressed', 'true')

  await startButton(page).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  // Planechase stays on for the whole game: its orb opens the planes' window and can't switch it.
  const planes = page.getByRole('dialog', { name: 'Planechase' })
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(planes).toBeVisible()
  await planes.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Planechase' })).not.toHaveAttribute('aria-pressed')
  // A reload while it runs: the names come from the database, and Planechase is kept with the game.
  await page.reload()
  await expect(page.getByRole('button', { name: "Decrease Player 4's life" })).toBeVisible()
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(planes).toBeVisible()
  await planes.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Discard game/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(tile(page, 3)).toContainText('Player 4')
  await expect(tile(page, 3)).toContainText('same as last game')
  await expect(page.getByRole('button', { name: 'Planechase' })).toHaveAttribute('aria-pressed', 'true')
})

test('the tiles on the start screen fit and face the long sides', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Discard game/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Discard', exact: true }).click()
  await expectNoPageOverflow(page)
  const [first, second] = [(await tile(page, 0).boundingBox())!, (await tile(page, 1).boundingBox())!]
  expect(first.x).toBeLessThan(second.x)
  expect(Math.abs(first.y - second.y)).toBeLessThan(2)
  await expect(life(page, 0)).toBeHidden()
})
