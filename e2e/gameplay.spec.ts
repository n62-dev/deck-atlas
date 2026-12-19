import { expect, test, type Page } from '@playwright/test'
import { discardGame, openStart, passTurn, seatEveryone, startGame } from './helpers.js'

const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' })

test('life changes, and Undo in the menu takes them back', async ({ page }) => {
  await startGame(page, 4)

  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(life(page, 0)).toHaveText('39')

  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(menu(page).getByText('Player 1: −1 life').first()).toBeVisible()
  await menu(page).getByRole('button', { name: /^Undo/ }).click()
  await expect(life(page, 0)).toHaveText('40')
  await expect(menu(page).getByRole('button', { name: /^Undo/ })).toBeDisabled()
})

test('quick taps show their sum and are one change for Undo', async ({ page }) => {
  await startGame(page, 3)
  const minus = page.getByRole('button', { name: "Decrease Player 2's life" })
  await minus.click()
  await minus.click()
  await minus.click()
  await expect(life(page, 1)).toHaveText('37')
  await expect(minus).toContainText('−3')

  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Undo/ }).click()
  await expect(life(page, 1)).toHaveText('40')
})

test('a running game is restored after a reload, with its undo', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await page.reload()

  await expect(life(page, 0)).toHaveText('39')
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Undo/ }).click()
  await expect(life(page, 0)).toHaveText('40')
})

test('the first player is chosen on a tile, then who is second, and the turn goes round', async ({ page }) => {
  await startGame(page, 4)
  const middle = page.getByRole('button', { name: 'Pick first' })
  await expect(middle).toBeVisible()
  await middle.click()
  await expect(page.getByText('Tap whoever starts')).toBeVisible()

  await page.locator('[data-player-id="1"]').getByRole('button', { name: /starts/ }).click()
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
  // The two neighbours may be second; the one on the other side makes the turns go the other way.
  await expect(page.getByRole('button', { name: /second/ })).toHaveCount(2)
  await page.locator('[data-player-id="0"]').getByRole('button', { name: /second/ }).click()
  await expect(page.getByRole('button', { name: /second/ })).toHaveCount(0)

  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="3"]')).toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="2"]')).toHaveClass(/turn/)
  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="1"]')).toHaveClass(/turn/)
  await expect(page.getByRole('button', { name: 'End turn 2' })).toBeVisible()
})

test('the open menu keeps facing whoever opened it, so Undo takes turns back with taps on the same spot', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: 'Pick first' }).click()
  await page.locator('[data-player-id="1"]').getByRole('button', { name: /starts/ }).click()
  await page.locator('[data-player-id="2"]').getByRole('button', { name: /second/ }).click()
  // Player 2 and 3 sit on the right, player 4 on the left.
  await passTurn(page, 'End turn 1')
  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="3"]')).toHaveClass(/turn/)

  await page.getByRole('button', { name: 'Menu' }).click()
  const undo = menu(page).getByRole('button', { name: /^Undo/ })
  await expect(undo).toContainText('Turn ended')
  const box = (await undo.boundingBox())!
  const spot = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  for (const next of [2, 1]) {
    await page.mouse.click(spot.x, spot.y)
    await expect(page.locator(`[data-player-id="${next}"]`)).toHaveClass(/turn/)
    expect(await undo.boundingBox()).toEqual(box)
  }
  await expect(undo).not.toContainText('Turn ended')

  // Opened again, it faces whoever's turn it is.
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  expect(await undo.boundingBox()).not.toEqual(box)
})

test('0 life asks "Out?", and whoever is out can come back in', async ({ page }) => {
  await startGame(page, 3)
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Start over/ }).click()
  await menu(page).getByRole('button', { name: 'Start over', exact: true }).click()

  const hold = page.getByRole('button', { name: "Decrease Player 1's life" })
  const box = (await hold.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
  await page.mouse.down()
  await expect(page.locator('[data-player-id="0"]').getByText(/Out or still in$/)).toBeVisible({ timeout: 15_000 })
  await page.mouse.up()

  const tile = page.locator('[data-player-id="0"]')
  await expect(tile.getByText('0 life. Out or still in')).toBeVisible()
  // The buttons ignore taps for a moment, because someone may still be tapping.
  await page.waitForTimeout(700)
  await tile.getByRole('button', { name: 'Out', exact: true }).click()
  await expect(tile.getByRole('group', { name: /out in turn 1, 0 life/ })).toBeVisible()

  await tile.getByRole('button', { name: 'Back in' }).click()
  await expect(life(page, 0)).toHaveText('0')
})

test('Start over and Discard ask with Keep playing as the main, focused button', async ({ page }) => {
  await startGame(page, 3)
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  for (const [item, question, button] of [['Start over', 'Start over', 'Start over'], ['Discard game', 'Discard game', 'Discard']]) {
    await page.getByRole('button', { name: 'Menu' }).click()
    await menu(page).getByRole('button', { name: new RegExp(`^${item}`) }).click()
    await expect(menu(page).getByRole('heading', { name: question })).toBeVisible()
    const keep = menu(page).getByRole('button', { name: 'Keep playing' })
    await expect(keep).toBeFocused()
    await expect(keep).toHaveClass(/\bprimary\b/)
    await expect(menu(page).getByRole('button', { name: button, exact: true })).not.toHaveClass(/\bprimary\b/)
    // A hurried Enter keeps the game.
    await page.keyboard.press('Enter')
    await expect(menu(page).getByRole('heading', { name: 'Changes' })).toBeVisible()
    await menu(page).getByRole('button', { name: 'Close' }).click()
    await expect(life(page, 0)).toHaveText('39')
  }
})

test('Start over keeps who goes first and the direction; nothing chosen, it asks again', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Start over/ }).click()
  await menu(page).getByRole('button', { name: 'Start over', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pick first' })).toBeVisible()

  // Player 2 starts, Player 1 is second: the turn goes counterclockwise.
  await page.getByRole('button', { name: 'Pick first' }).click()
  await page.locator('[data-player-id="1"]').getByRole('button', { name: /starts/ }).click()
  await page.locator('[data-player-id="0"]').getByRole('button', { name: /second/ }).click()
  await passTurn(page, 'End turn 1')
  await page.getByRole('button', { name: "Decrease Player 3's life" }).click()
  await expect(life(page, 2)).toHaveText('39')

  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Start over/ }).click()
  await menu(page).getByRole('button', { name: 'Start over', exact: true }).click()
  await expect(life(page, 2)).toHaveText('40')
  await expect(page.getByRole('button', { name: 'Pick first' })).toBeHidden()
  await expect(page.locator('[data-player-id="1"]')).toHaveClass(/turn/)
  await expect(page.getByRole('button', { name: /second/ })).toHaveCount(0)
  await passTurn(page, 'End turn 1')
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
  // Undo doesn't take the starter back, as with a starter chosen on the start screen.
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Undo/ }).click()
  await expect(menu(page).getByRole('button', { name: /^Undo/ })).toBeDisabled()
})

test('Start over keeps the players, and Discard goes back to the same table', async ({ page }) => {
  await openStart(page, 3)
  await seatEveryone(page, 3)
  await page.getByRole('button', { name: /^Starting life 40/ }).click()
  await page.getByRole('spinbutton', { name: 'Starting life' }).fill('37')
  await page.getByRole('dialog', { name: 'Starting life' }).getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Start game' }).click()

  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(life(page, 0)).toHaveText('36')
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Start over/ }).click()
  await menu(page).getByRole('button', { name: 'Start over', exact: true }).click()
  await expect(menu(page)).toBeHidden()
  await expect(life(page, 0)).toHaveText('37')
  await expect(page.getByRole('button', { name: "Decrease Player 1's life" })).toBeVisible()

  await discardGame(page)
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled()
  await expect(page.locator('[data-seat="0"]')).toContainText('Player 1')
  await expect(page.locator('[data-seat="0"]')).toContainText('same as last game')
  await expect(page.getByRole('button', { name: /^Starting life 37/ })).toBeVisible()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(life(page, 0)).toHaveText('37')
})

test('life changes are announced for assistive technology', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(page.locator('[data-game-announcement]')).toHaveText('Player 1 lost 1 life. 39 life remaining.')
  // Quick taps in a row are said as the tile sums them up, not only the last one.
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  await expect(page.locator('[data-game-announcement]')).toHaveText('Player 1 lost 3 life. 37 life remaining.')
})

for (const count of [2, 4, 6]) {
  test(`${count} players: the menu's log of changes has the rest of the menu, newest first, and fades out at its end (et-36)`, async ({ page }) => {
    await startGame(page, count)
    await page.locator('[data-player-id="0"] .name').click()
    const second = page.locator('.table .name.may-start').first()
    if (await second.count()) await second.click()
    // More changes than fit: a life lost by each, turn after turn.
    for (let turn = 0; turn < 4; turn++) {
      for (let seat = 1; seat <= count; seat++) await page.getByRole('button', { name: `Decrease Player ${seat}'s life` }).click()
      await passTurn(page)
    }
    await page.getByRole('button', { name: `Decrease Player ${count}'s life` }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    const log = menu(page).locator('.log')
    // Newest first: what Undo takes back is the first line.
    await expect(log.locator('.lines p').first()).toHaveText(`Player ${count}: −1 life`)
    await expect(menu(page).getByRole('button', { name: /^Undo/ })).toContainText(`Player ${count}: −1 life`)
    const [items, list, lines] = await Promise.all(['.items', '.log', '.log .lines'].map(selector => menu(page).locator(selector).evaluate(element => {
      const box = element as HTMLElement
      const style = getComputedStyle(box)
      return { x: box.offsetLeft, y: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight, scrolls: box.scrollHeight > box.clientHeight,
        mask: style.maskImage || style.webkitMaskImage, room: parseFloat(style.paddingBottom) }
    })))
    // The rest of the menu: beside the buttons in a menu turned to a long side, else under them; many lines, not one cut in half.
    if (await page.locator('.menu-box.side').count()) expect(list.x).toBeGreaterThanOrEqual(items.x + items.width)
    else expect(list.y).toBeGreaterThanOrEqual(items.y + items.height)
    expect(lines.height).toBeGreaterThan(180)
    // It scrolls, and fades out at its end; after the last line there is room as deep as the fade, so the end comes out of it.
    expect(lines.scrolls).toBe(true)
    expect(lines.mask).toContain('gradient')
    expect(lines.room).toBe(40)
  })
}
