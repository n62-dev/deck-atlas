import { expect, test, type Page } from '@playwright/test'
import { openStart, passTurn, pick, rolls, seatEveryone } from './helpers.js'
import { openSettingsTopic } from './phones.js'

/*
 * Who goes first and which way (Norman, 2026-12-19): Settings › Battlefield rolls the turn order and the turn direction, both on at first.
 * What isn't rolled is picked on the table: "Pick first player", then "Pick second player", a tap on a big blue name. The blue arrow from
 * the first to the second player shows the direction until the first turn ends.
 */

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const draw = (page: Page) => page.getByRole('button', { name: 'Draw who goes first' })
const arrow = (page: Page) => page.locator('.table .turn-arrow')

async function start(page: Page, count = 4) {
  await openStart(page, count)
  await seatEveryone(page, count)
}

test('Settings: Roll turn order and Roll turn direction, both on at first, kept on this phone', async ({ page }) => {
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  for (const name of ['Roll turn order', 'Roll turn direction']) {
    await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('switch', { name }).click()
    await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'false')
  }
  await page.reload()
  await openSettingsTopic(page, 'Battlefield')
  for (const name of ['Roll turn order', 'Roll turn direction']) await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'false')
})

test('both rolled: without "first?" both are rolled at Start, and the arrow shows the second player until the first turn ends', async ({ page }) => {
  await start(page)
  await expect(draw(page)).toBeVisible()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(page.locator('.table .seat.turn')).toHaveCount(1)
  await expect(page.locator('.table .pick')).toHaveCount(0)
  await expect(page.locator('[data-life-total]')).toHaveCount(4)
  await expect(arrow(page)).toBeVisible()
  // Who is first and second: the arrow lies on the line between their tiles.
  const first = Number(await page.locator('.table .seat.turn').getAttribute('data-player-id'))
  await passTurn(page, 'End turn 1')
  await expect(arrow(page)).toHaveCount(0)
  const second = Number(await page.locator('.table .seat.turn').getAttribute('data-player-id'))
  expect([(first + 1) % 4, (first + 3) % 4]).toContain(second)
})

test('order rolled, direction picked: "first?" draws only who goes first; the table asks who is second, one of the two beside them', async ({ page }) => {
  await rolls(page, { order: true, direction: false })
  await start(page)
  await draw(page).click()
  await expect(page.locator('.start .pill')).toHaveText(['1st'])
  await expect(page.locator('.start .arrow')).toHaveCount(0)
  const first = Number(await page.locator('.start .seat', { has: page.locator('.pill') }).getAttribute('data-seat'))
  await page.getByRole('button', { name: 'Start game' }).click()

  const middle = page.getByRole('button', { name: 'Pick second player' })
  await expect(middle).toBeVisible()
  await expect(page.locator('.table .pick')).toHaveCount(2)
  await expect(tile(page, (first + 1) % 4).locator('.pick')).toBeVisible()
  await expect(tile(page, (first + 3) % 4).locator('.pick')).toBeVisible()
  // Nobody's turn yet, no life to tap, and the big button doesn't end a turn: a tap on it does nothing.
  await expect(page.locator('.table .seat.turn')).toHaveCount(0)
  await expect(page.locator('[data-life-total]')).toHaveCount(0)
  await middle.click()
  await expect(page.getByText('Tap a name')).toHaveCount(0)
  await expect(middle).toBeVisible()

  await pick(page, (first + 3) % 4)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(tile(page, first)).toHaveClass(/turn/)
  await expect(arrow(page)).toBeVisible()
  await passTurn(page, 'End turn 1')
  await expect(tile(page, (first + 3) % 4)).toHaveClass(/turn/)
})

test('order picked, direction rolled: no "first?"; every name is big and blue, a tap makes them first and rolls the direction', async ({ page }) => {
  await rolls(page, { order: false, direction: true })
  await start(page)
  await expect(draw(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Start game' }).click()

  await expect(page.getByRole('button', { name: 'Pick first player' })).toBeVisible()
  await expect(page.locator('.table .pick')).toHaveCount(4)
  await expect(tile(page, 1).locator('.pick')).toHaveCSS('color', 'rgb(134, 208, 238)') // --strong
  await expect(page.locator('[data-life-total]')).toHaveCount(0)
  await pick(page, 1)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(tile(page, 1)).toHaveClass(/turn/)
  await expect(page.locator('.table .pick')).toHaveCount(0)
  await expect(arrow(page)).toBeVisible()

  // Undo takes who starts and the rolled direction back together.
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Undo/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Pick first player' })).toBeVisible()
})

test('both picked: first, then second; End turn waits, so the turn never goes clockwise by itself', async ({ page }) => {
  await rolls(page, { order: false, direction: false })
  await start(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await pick(page, 1)
  await expect(page.getByRole('button', { name: 'Pick second player' })).toBeVisible()
  await page.getByRole('button', { name: 'Pick second player' }).click()
  await pick(page, 0)
  await passTurn(page, 'End turn 1')
  await expect(tile(page, 0)).toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(tile(page, 3)).toHaveClass(/turn/)
})

test('a duel has no second to pick', async ({ page }) => {
  await rolls(page, { order: false, direction: false })
  await start(page, 2)
  await page.getByRole('button', { name: 'Start game' }).click()
  await pick(page, 1)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(arrow(page)).toHaveCount(0)
})

test('several fingers on the names at once pick one player', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await rolls(page, { order: false, direction: false })
  await start(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  const client = await page.context().newCDPSession(page)
  const finger = async (seat: number, id: number) => {
    const box = (await tile(page, seat).locator('.pick').boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints })

  // Two fingers down on Player 1 and Player 2, lifted one after the other: only the first lifted picks; Player 2 isn't also second.
  const [one, two] = [await finger(0, 1), await finger(1, 2)]
  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchEnd', [one])
  await touch('touchEnd', [two])
  await expect(page.getByRole('button', { name: 'Pick second player' })).toBeVisible()
  await expect(page.locator('.table .pick')).toHaveCount(2)

  // Both neighbours at once: one of them is second.
  const [left, right] = [await finger(1, 3), await finger(3, 4)]
  await touch('touchStart', [left])
  await touch('touchStart', [left, right])
  await touch('touchEnd', [right])
  await touch('touchEnd', [left])
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  await expect(tile(page, 0)).toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(tile(page, 3)).toHaveClass(/turn/)
})
