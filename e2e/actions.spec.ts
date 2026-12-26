import { expect, test, type Page } from '@playwright/test'
import { gameOn, layoutProblems, resize, SIZES, unreachable, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { chooseGame, openStart, pick, pickByHand, seatEveryone, startGame } from './helpers.js'
import { preferences } from './table-art.js'

/* A tap on a player's name opens Actions: set, halve, double and swap life, take out, a random opponent (Norman, 2026-12-25). */

test.use({ serviceWorkers: 'block' })

const lives = (page: Page) => page.locator('[data-life-total]')
const dialog = (page: Page) => page.getByRole('dialog')
const nameOf = (page: Page, seat: number) => page.getByRole('button', { name: `Actions for Player ${seat + 1}`, exact: true })
const button = (page: Page, name: string | RegExp) => dialog(page).getByRole('button', { name, exact: typeof name === 'string' })
async function act(page: Page, seat: number, name: string) {
  await nameOf(page, seat).click()
  await button(page, name).click()
}
async function undo(page: Page, words: string) {
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(button(page, /^Undo/)).toContainText(words)
  await button(page, /^Undo/).click()
  await button(page, 'Close').click()
}
const hurt = (seat: number, delta: number) => ({ kind: 'life', seat, delta })
const shoot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/actions-${name}.png` })
}

test('a tap on the name opens Actions, changes no life, and Done goes back to the table', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false)
  await shoot(page, 'table')
  for (const seat of [0, 1, 2, 3]) {
    await nameOf(page, seat).click()
    await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
    await expect(dialog(page).getByRole('heading', { name: `Player ${seat + 1}` })).toBeVisible()
    if (seat === 0) await shoot(page, 'menu')
    await button(page, 'Done').click()
    await expect(dialog(page)).toBeHidden()
  }
  await expect(lives(page)).toHaveText(['40', '40', '40', '40'])
})

test('set, halve and double: the life on the table, each one Undo', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [hurt(1, -3)])
  await act(page, 1, 'Halve life')
  await expect(dialog(page).locator('.pill')).toHaveText(['Lose 19, 18 left', 'Lose 18, 19 left'])
  await shoot(page, 'halve')
  await button(page, 'Lose 19, 18 left').click()
  await expect(dialog(page)).toBeHidden()
  await expect(lives(page)).toHaveText(['40', '18', '40', '40'])
  await undo(page, 'Player 2: −19 life')
  // Even life has one half: nothing is asked.
  await act(page, 0, 'Halve life')
  await expect(lives(page)).toHaveText(['20', '37', '40', '40'])
  await act(page, 0, 'Double life')
  await act(page, 0, 'Double life')
  await expect(lives(page)).toHaveText(['80', '37', '40', '40'])
  await page.reload()
  await expect(lives(page)).toHaveText(['80', '37', '40', '40'])
  await act(page, 0, 'Set life')
  await button(page, 'Less').click()
  await expect(dialog(page).locator('[data-panel-value]')).toHaveText('79')
  await shoot(page, 'set')
  await button(page, 'Set').click()
  await expect(lives(page)).toHaveText(['79', '37', '40', '40'])
  await act(page, 0, 'Set life')
  await button(page, 'Set to 10').click()
  await expect(lives(page)).toHaveText(['10', '37', '40', '40'])
})

test('swap life: one Undo; who is out is not offered', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [hurt(0, -32), { kind: 'knock-out', seat: 3, how: 'gave-up' }])
  await act(page, 0, 'Swap life')
  await expect(dialog(page).locator('.pill')).toHaveText(['Player 2, 40', 'Player 3, 40'])
  await shoot(page, 'swap')
  await button(page, 'Player 3, 40').click()
  await expect(lives(page)).toHaveText(['40', '40', '8'])
  await undo(page, 'Player 1: +32 life. Player 3: −32 life')
  await expect(lives(page)).toHaveText(['8', '40', '40'])
})

test('Take out: an opponent loses the game by a card effect; Undo brings them back; the last one ends the game', async ({ page }) => {
  await startGame(page, 3)
  await gameOn(page, 0, 'clockwise', false)
  await act(page, 0, 'Take out')
  await expect(dialog(page).locator('.pill')).toHaveText(['Player 2', 'Player 3'])
  await shoot(page, 'target')
  await button(page, 'Player 3').click()
  await expect(dialog(page)).toBeHidden()
  await expect(page.locator('[data-player-id="2"]').getByRole('group', { name: /out in turn 1, card effect/i })).toBeVisible()
  await undo(page, 'Player 3 is out, card effect')
  await expect(lives(page)).toHaveText(['40', '40', '40'])
  for (const seat of [3, 2]) {
    await act(page, 0, 'Take out')
    await button(page, `Player ${seat}`).click()
  }
  await expect(page.getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
})

test('Take out does not offer who can’t lose', async ({ page }) => {
  await startGame(page, 3)
  await gameOn(page, 0, 'clockwise', false, [{ kind: 'cant-lose', seat: 1, on: true }])
  await act(page, 0, 'Take out')
  await expect(dialog(page).locator('.pill')).toHaveText(['Player 3'])
})

test('a random opponent: someone still in, never me, and nothing is counted', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false, [{ kind: 'knock-out', seat: 2, how: 'gave-up' }])
  await act(page, 0, 'Random opponent')
  const seen = new Set<string>()
  for (let i = 0; i < 25; i++) {
    seen.add((await dialog(page).locator('.drawn').textContent())!)
    await button(page, 'Again').click()
  }
  expect([...seen].sort()).toEqual(['Player 2', 'Player 4'])
  await shoot(page, 'random')
  await button(page, 'Done').click()
  await expect(dialog(page)).toBeHidden()
  await expect(lives(page)).toHaveText(['40', '40', '40'])
})

test('Two-Headed Giant: the teams swap; while the table asks who starts, a name opens nothing', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 4)
  await chooseGame(page, { type: 'Two-Headed Giant' })
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(nameOf(page, 0)).toHaveCount(0)
  await pick(page, 0)
  await act(page, 0, 'Halve life')
  await act(page, 0, 'Swap life')
  await expect(dialog(page).locator('.pill')).toHaveText(['Player 2 + Player 3, 60'])
  await dialog(page).locator('.pill').click()
  await expect(lives(page)).toHaveText(['60', '30', '30', '60'])
})

test.describe('with burn-in protection', () => {
  test.use(preferences({ oled: true }))
  test('a tap where a name is hidden only brings it back; the next one opens Actions', async ({ page }) => {
    await startGame(page, 4)
    await gameOn(page, 0, 'clockwise', false)
    const box = (await nameOf(page, 2).boundingBox())!
    const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await tap()
    await expect(page.locator('[data-player-id="2"] .name')).toHaveCSS('opacity', '1')
    await expect(dialog(page)).toHaveCount(0)
    await expect(lives(page)).toHaveText(['40', '40', '40', '40'])
    await tap()
    await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
    // Whoever's turn it is has a name that shows: one tap.
    await button(page, 'Done').click()
    await nameOf(page, 0).tap()
    await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
  })
})

for (const count of [2, 5, 6]) {
  test(`${count} players: Actions and its pages fit at every size, on a long side and at an end`, async ({ page }) => {
    test.setTimeout(120_000)
    await wideFont(page)
    await startGame(page, count)
    await gameOn(page, 0, 'clockwise', false, Array.from({ length: count }, (_, seat) => hurt(seat, 95)))
    const sides = await page.locator('.table .seat').evaluateAll(tiles => tiles.map(tile => ['left', 'right', 'bottom', 'top'].find(side => tile.classList.contains(side))))
    for (const size of [...SIZES, ZOOM_150, ZOOM_200, { width: 800, height: 360 }]) {
      await resize(page, size)
      for (const seat of [...new Set(sides)].map(side => sides.indexOf(side))) {
        const label = (what: string) => `${what}, ${sides[seat]} at ${size.width} × ${size.height}`
        const look = async (what: string) => {
          if (SIZES.includes(size)) expect(await layoutProblems(page, '.pw'), label(what)).toEqual([])
          expect(await unreachable(page, '.pw'), label(what)).toEqual([])
          // Where it scrolls, a finger that slides on a button scrolls too, and presses nothing.
          expect(await page.locator('.pw .body').evaluate(body => body.scrollHeight <= body.clientHeight + 1 ||
            [...body.querySelectorAll('button')].every(one => getComputedStyle(one).touchAction === 'manipulation')), label(what)).toBe(true)
          if (count === 6) await shoot(page, `${what}-${sides[seat]}-${size.width}x${size.height}`)
        }
        await nameOf(page, seat).click()
        await look('Actions')
        for (const name of ['Set life', 'Halve life', 'Swap life', 'Take out', 'Random opponent']) {
          await button(page, name).click()
          await look(name)
          await page.goBack()
          await expect(dialog(page).getByRole('heading', { name: 'Actions' })).toBeVisible()
        }
        await button(page, 'Close').click()
        await expect(dialog(page)).toBeHidden()
      }
    }
  })
}
