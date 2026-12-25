import { expect, test, type Page } from '@playwright/test'
import { gameOn } from './fit.js'
import { action, chooseGame, knockOut, openStart, pick, pickByHand, savedGamesAfterDone, seatEveryone, startGame } from './helpers.js'
import { preferences } from './table-art.js'

/* "Can't lose" (a switch in the player window's Actions, a blue shield on the tile) and "Still in" (the answer at a limit); Norman, 2026-12-24. */

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const field = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /^Commander damage, poison and counters/ })
const shield = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: "Can't lose" })
const stillIn = (page: Page, seat: number) => tile(page, seat).locator('.bonus.still')
const dialog = (page: Page) => page.getByRole('dialog')
const lose = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /^Decrease/ })
/** The question's buttons ignore taps for a moment. */
async function answer(page: Page, seat: number, words: 'Out' | 'Still in') {
  await page.waitForTimeout(700)
  await tile(page, seat).locator('.ask').getByRole('button', { name: words, exact: true }).click()
}
async function undo(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await dialog(page).getByRole('button', { name: /^Undo/ }).click()
  await dialog(page).getByRole('button', { name: 'Close' }).click()
}
const hurt = (seat: number, delta: number) => ({ kind: 'life', seat, delta })

test('"Can\'t lose" at 10: down to −7 nothing asks; off, it asks at once; Out', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [hurt(0, -30)])
  await field(page, 0).click()
  await dialog(page).getByRole('button', { name: 'Actions' }).click()
  await expect(dialog(page).locator('.counters button')).toHaveText(['Set life', '½Halve life', '×2Double life', 'Swap life', 'All lose', 'Proliferate', 'Random', "Can't lose", 'K.O.', 'I win'])
  const toggle = dialog(page).getByRole('button', { name: "Can't lose" })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  // Done goes back to the whole window, as from its other pages.
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(dialog(page).getByRole('button', { name: 'Actions' })).toBeVisible()
  await page.mouse.click(3, 3)
  await expect(dialog(page)).toBeHidden()

  // A square with the shield and no words.
  await expect(shield(page, 0)).toHaveText('')
  const box = (await shield(page, 0).boundingBox())!
  expect(Math.abs(box.width - box.height)).toBeLessThan(1)
  for (let i = 0; i < 17; i++) await lose(page, 0).click()
  await expect(life(page, 0)).toHaveText('−7')
  await expect(tile(page, 0).getByText(/Out or still in/)).toHaveCount(0)
  await page.reload()
  await expect(life(page, 0)).toHaveText('−7')

  // The shield opens Actions, where a stray tap has done nothing yet; Done goes back to the table.
  await shield(page, 0).click()
  await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(shield(page, 0)).toBeVisible()
  await shield(page, 0).click()
  await toggle.click()
  await expect(dialog(page).getByText('−7 life. Out or still in')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tile(page, 0).getByText('−7 life. Out or still in')).toBeVisible()
  await expect(shield(page, 0)).toHaveCount(0)

  // Undo switches it on again.
  await undo(page)
  await expect(shield(page, 0)).toBeVisible()
  await expect(life(page, 0)).toHaveText('−7')
  await shield(page, 0).click()
  await toggle.click()
  await page.keyboard.press('Escape')
  await answer(page, 0, 'Out')
  // The stone and the menu's list say the life there really was (Norman, 2026-12-24); a normal death says 0 life.
  await expect(tile(page, 0).getByRole('group', { name: /out in turn 1, −7 life/ })).toBeVisible()
  await expect(tile(page, 0).getByText('−7 life')).toBeVisible()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(dialog(page).getByText('Player 1 is out, −7 life').first()).toBeVisible()
})

test('back on K.O. and I win goes to Actions, then to the window, then to the table; from the shield, Actions closes', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [{ kind: 'cant-lose', seat: 1, on: true }])
  const actions = dialog(page).getByRole('heading', { name: 'Actions' })
  await field(page, 0).click()
  await dialog(page).getByRole('button', { name: 'Actions' }).click()
  for (const [button, question] of [['K.O.', /went out$/], ['I win', /wins the game/]] as const) {
    await dialog(page).getByRole('button', { name: button }).click()
    await expect(dialog(page).getByRole('heading', { name: question })).toBeVisible()
    await page.goBack()
    await expect(actions).toBeVisible()
  }
  await page.goBack()
  await expect(dialog(page).getByRole('button', { name: 'Actions' })).toBeVisible()
  await page.goBack()
  await expect(dialog(page)).toBeHidden()

  await shield(page, 1).click()
  await dialog(page).getByRole('button', { name: 'K.O.' }).click()
  await page.goBack()
  await expect(actions).toBeVisible()
  await page.goBack()
  await expect(dialog(page)).toBeHidden()
  await expect(shield(page, 1)).toBeVisible()
})

test('"Still in" at 0: life counts on below 0 and nothing asks until the button is tapped; above 0 it goes, back at 0 it asks again', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [hurt(1, -39)])
  await lose(page, 1).click()
  await expect(tile(page, 1).getByText('0 life. Out or still in')).toBeVisible()
  await answer(page, 1, 'Still in')
  await expect(stillIn(page, 1)).toHaveText('Still in')
  for (let i = 0; i < 4; i++) await lose(page, 1).click()
  await expect(life(page, 1)).toHaveText('−4')
  await page.reload()
  await expect(life(page, 1)).toHaveText('−4')

  // Asked again by a tap; "Still in" closes it, and nothing new is in the list of changes.
  await stillIn(page, 1).click()
  await expect(tile(page, 1).getByText('−4 life. Out or still in')).toBeVisible()
  await answer(page, 1, 'Still in')
  await expect(life(page, 1)).toHaveText('−4')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(dialog(page).getByText('Player 2 is still in')).toHaveCount(1)
  await dialog(page).getByRole('button', { name: 'Close' }).click()

  // The other limits still ask, each once.
  await field(page, 1).click()
  for (let i = 0; i < 10; i++) await dialog(page).getByRole('button', { name: /^Poison,/ }).click()
  await expect(dialog(page).getByText('10 poison. Out or still in')).toBeVisible()
  await page.waitForTimeout(700)
  await dialog(page).getByRole('button', { name: 'Still in' }).click()
  await dialog(page).getByRole('button', { name: /^Poison,/ }).click()
  await expect(dialog(page).getByText(/Out or still in/)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'Close' }).click()
  await undo(page)
  await undo(page)
  await undo(page)

  for (let i = 0; i < 5; i++) await tile(page, 1).getByRole('button', { name: /^Increase/ }).click()
  await expect(life(page, 1)).toHaveText('1')
  await expect(stillIn(page, 1)).toHaveCount(0)
  await lose(page, 1).click()
  await expect(tile(page, 1).getByText('0 life. Out or still in')).toBeVisible()
  await answer(page, 1, 'Still in')
  await stillIn(page, 1).click()
  await answer(page, 1, 'Out')
  await expect(tile(page, 1).getByRole('group', { name: /out in turn 1, 0 life/ })).toBeVisible()
})

test('with both only the shield shows, the last one in wins below 0, and the saved game has neither', async ({ page }) => {
  await startGame(page, 3)
  await gameOn(page, 0, 'clockwise', false, [hurt(0, -40), { kind: 'still-in', seat: 0 }, hurt(0, -7), { kind: 'cant-lose', seat: 0, on: true }])
  await expect(shield(page, 0)).toBeVisible()
  await expect(stillIn(page, 0)).toHaveCount(0)
  await knockOut(page, 1, 'Gave up')
  await knockOut(page, 2, 'Gave up')
  const end = page.getByRole('region', { name: 'End of the game' })
  await expect(end.getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await expect(end.getByRole('listitem').first()).toContainText('−7 life left')
  await end.getByRole('button', { name: 'Back to game' }).click()
  await expect(life(page, 0)).toHaveText('−7')
  await expect(shield(page, 0)).toBeVisible()
  await field(page, 0).click()
  await action(page, 'I win')
  await dialog(page).getByRole('button', { name: 'Yes, I won' }).click()
  await end.getByRole('button', { name: 'Done', exact: true }).click()
  const [game] = await savedGamesAfterDone(page)
  expect(game.result.winners).toEqual([0])
  expect(game.timeline.map((entry: { kind: string }) => entry.kind)).toEqual(['first', 'first', 'life', 'life', 'knock-out'])
})

test('Two-Headed Giant: both tiles show it, and either player may tap', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 4)
  await chooseGame(page, { type: 'Two-Headed Giant' })
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await pick(page, 0)
  await field(page, 0).click()
  await dialog(page).getByRole('button', { name: 'Actions' }).click()
  await expect(dialog(page).locator('.counters button').last()).toHaveText('We win')
  await dialog(page).getByRole('button', { name: "Can't lose" }).click()
  await dialog(page).getByRole('button', { name: 'Close' }).click()
  for (const seat of [0, 3]) await expect(shield(page, seat)).toBeVisible()
  for (const seat of [1, 2]) await expect(shield(page, seat)).toHaveCount(0)
  // The teammate turns it off.
  await shield(page, 3).click()
  await dialog(page).getByRole('button', { name: "Can't lose" }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  for (const seat of [0, 3]) await expect(shield(page, seat)).toHaveCount(0)

  // 15 poison, answered by one, and asked again on the other's tile only.
  await field(page, 1).click()
  for (let i = 0; i < 15; i++) await dialog(page).getByRole('button', { name: /^Poison/ }).click()
  await dialog(page).getByRole('button', { name: 'Close' }).click()
  await answer(page, 2, 'Still in')
  for (const seat of [1, 2]) await expect(stillIn(page, seat)).toBeVisible()
  await stillIn(page, 1).click()
  await expect(tile(page, 1).getByText('15 poison. Out or still in')).toBeVisible()
  await expect(tile(page, 2).getByText(/Out or still in/)).toHaveCount(0)
})

for (const count of [2, 4, 6]) {
  test(`${count} players: the corner button takes no taps outside itself, and life beside it counts`, async ({ page }) => {
    await startGame(page, count)
    await gameOn(page, 0, 'clockwise', count > 2, Array.from({ length: count }, (_, seat) => ({ kind: 'cant-lose', seat, on: true })))
    // Itself: as drawn, or the 48 px of every tap area where it is drawn smaller; WebKit rounds that up to the next whole pixel.
    const stolen = await page.evaluate(() => {
      const problems: string[] = []
      for (const button of document.querySelectorAll('.table .bonus.state')) {
        const tile = button.closest('.seat')!.getBoundingClientRect(), r = button.getBoundingClientRect()
        for (let x = tile.left; x < tile.right; x += 2) for (let y = tile.top; y < tile.bottom; y += 2) {
          const [across, along] = [Math.abs(x - r.x - r.width / 2), Math.abs(y - r.y - r.height / 2)]
          const hit = button.contains(document.elementFromPoint(x, y))
          if (hit && (across > 26 || along > 26)) problems.push(`takes a tap ${Math.round(across)}, ${Math.round(along)} px from its middle`)
        }
      }
      return problems
    })
    expect(stolen).toEqual([])
    // Right beside it, towards the middle of the tile, is life.
    const [button, whole] = [(await shield(page, 0).boundingBox())!, (await tile(page, 0).boundingBox())!]
    const middle = (box: typeof whole) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
    const [from, to] = [middle(button), middle(whole)]
    const reach = 34 / Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))
    await page.mouse.click(from.x + (to.x - from.x) * reach, from.y + (to.y - from.y) * reach)
    await expect(life(page, 0)).toHaveText(/^(39|41)$/)
    await expect(dialog(page)).toBeHidden()
  })
}

test('several fingers: one on the shield, two on life, each count once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [{ kind: 'cant-lose', seat: 0, on: true }, hurt(0, -40)])
  const at = async (locator: ReturnType<typeof lose>, id: number) => {
    const box = (await locator.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const [one, two, three] = [await at(lose(page, 0).locator('span'), 1), await at(shield(page, 0), 2), await at(lose(page, 1).locator('span'), 3)]
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await touch('touchEnd', [two])
  await expect(life(page, 0)).toHaveText('−1')
  await expect(life(page, 1)).toHaveText('39')
  await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
})

test.describe('with burn-in protection', () => {
  test.use(preferences({ oled: true }))
  test('both hide while the tile sleeps and come back at a touch, which does nothing else; the number stays', async ({ page, browserName }) => {
    await startGame(page, 4)
    await gameOn(page, 0, 'clockwise', false, [{ kind: 'cant-lose', seat: 0, on: true }, hurt(0, -47), hurt(1, -40), { kind: 'still-in', seat: 1 }])
    const buttons = [page.locator('[data-player-id="0"] .bonus.state'), page.locator('[data-player-id="1"] .bonus.state')]
    for (const button of buttons) await expect(button).toBeHidden()
    await expect(life(page, 0)).toBeVisible()
    await expect(life(page, 0)).toHaveText('−7')
    if (browserName !== 'chromium') return // Real touches need the Chromium debugging protocol.
    const client = await page.context().newCDPSession(page)
    for (const [seat, button] of buttons.entries()) {
      const box = await button.evaluate(element => { const r = element.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...box, id: 1 }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...box, id: 1 }] })
      await expect(button).toBeVisible()
      await expect(life(page, seat)).toHaveText(seat === 0 ? '−7' : '0')
      await expect(dialog(page)).toBeHidden()
      await expect(tile(page, seat).getByText(/Out or still in/)).toHaveCount(0)
    }
    // Awake, a tap works.
    await shield(page, 0).click()
    await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
    await dialog(page).getByRole('button', { name: 'Done' }).click()
    await expect(buttons[0]).toBeHidden({ timeout: 8_000 })
  })
})
