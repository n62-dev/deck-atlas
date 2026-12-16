import { expect, test, type Page } from '@playwright/test'
import { expectFits, SIZES, wideFont } from './fit.js'
import { knockOut, startGame } from './helpers.js'
import { fakeScryfall, preferences } from './table-art.js'

// With commander art, so the line with its artist has to fit as well.
test.use({ serviceWorkers: 'block', ...preferences({ oled: false, commanderArt: true }) })
test.beforeEach(async ({ page }) => {
  await wideFont(page)
  await fakeScryfall(page)
})

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players: nothing is cut off or covered, from a small phone to a big one`, async ({ page }) => {
    await startGame(page, count)
    await expect(page.locator('.table .seat .artist')).toHaveCount(count)
    for (const size of SIZES) {
      await page.setViewportSize(size)
      await page.waitForTimeout(150)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, nobody chosen yet`)
    }
    // Once somebody starts, "starts" goes away from the names.
    await page.locator('[data-player-id="0"] .name').click()
    for (const size of SIZES) {
      await page.setViewportSize(size)
      await page.waitForTimeout(150)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, game on`)
    }
  })
}

test('Two-Headed Giant: the teams, the teammate cells and 60 life fit from a small phone to a big one', async ({ page }) => {
  await startGame(page, 4)
  await page.evaluate(() => {
    const key = 'deck-atlas-running-game'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.sides = [0, 1, 1, 0]
    game.setup.startingLife = 60
    game.timeline = [{ at: 1, kind: 'first', seat: 0, direction: 'clockwise' }]
    localStorage.setItem(key, JSON.stringify(game))
  })
  await page.reload()
  await expect(page.locator('[data-player-id="3"]')).toHaveClass(/turn/)
  await expect(page.locator('.table .seat .artist')).toHaveCount(4)
  for (const size of SIZES) {
    await page.setViewportSize(size)
    await page.waitForTimeout(150)
    await expectFits(page, `Two-Headed Giant at ${size.width}x${size.height}`)
  }
})

/** The game on the table with `first` going first and the turns going `direction`, as after a reload. */
async function gameOn(page: Page, first: number, direction: 'clockwise' | 'counterclockwise', balance: boolean) {
  await page.evaluate(([first, direction, balance]) => {
    const key = 'deck-atlas-running-game'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.turnOrderBalance = balance
    game.timeline = [{ at: 1, kind: 'first', seat: first, direction: 'clockwise' }, { at: 2, kind: 'first', seat: first, direction }]
    localStorage.setItem(key, JSON.stringify(game))
  }, [first, direction, balance] as const)
  await page.reload()
  await expect(page.locator(`[data-player-id="${first}"]`)).toHaveClass(/turn/)
  await expect(page.locator('.table .bonus')).toHaveCount(balance ? (await page.locator('.table .seat').count() === 3 ? 1 : 2) : 0)
}

// Without turn order balance only 5 and 6 players go through every first player: there the arc stands somewhere else for each.
for (const { count, balance } of [3, 4, 5, 6].flatMap(count => (count < 5 ? [true] : [true, false]).map(balance => ({ count, balance })))) {
  test(`${count} players ${balance ? 'with' : 'without'} turn order balance: everything fits, whoever goes first and whichever way`, async ({ page }) => {
    test.slow()
    await startGame(page, count)
    for (const direction of ['clockwise', 'counterclockwise'] as const) {
      for (let first = 0; first < count; first++) {
        await gameOn(page, first, direction, balance)
        for (const size of SIZES) {
          await page.setViewportSize(size)
          await page.waitForTimeout(100)
          await expectFits(page, `${count} players at ${size.width}x${size.height}, seat ${first} first, ${direction}`)
        }
      }
    }
  })
}

for (const count of [2, 5, 6]) {
  test(`${count} players: gravestones, the player window and the menu fit on a small phone`, async ({ page }) => {
    await page.setViewportSize(SIZES[0])
    await startGame(page, count)

    // The window and the menu turn to every side, and stay on the screen.
    const inside = async (selector: string, label: string) => {
      const box = (await page.locator(selector).boundingBox())!
      expect(box.x, label).toBeGreaterThanOrEqual(0)
      expect(box.y, label).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, label).toBeLessThanOrEqual(SIZES[0].width)
      expect(box.y + box.height, label).toBeLessThanOrEqual(SIZES[0].height)
    }
    for (const seat of [0, count - 1]) {
      await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
      await inside('.pw', `the window of seat ${seat}`)
      await page.getByRole('button', { name: 'Close' }).click()
    }
    await page.getByRole('button', { name: 'Menu' }).click()
    for (let turn = 0; turn < count; turn++) {
      await inside('.menu-box', `the menu, turned ${turn} times`)
      await page.getByRole('button', { name: 'Turn to another side' }).click()
    }
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Close' }).click()

    // Everyone but two are out: every gravestone fits its tile and lies under no button.
    for (let seat = 1; seat < count - 1; seat++) await knockOut(page, seat, 'Card effect')
    const found = await page.evaluate(() => {
      const problems: string[] = []
      const buttons = [...document.querySelectorAll('.table .strip button')].map(el => {
        const rect = el.getBoundingClientRect(), corner = getComputedStyle(el).borderTopLeftRadius
        return { rect, radius: Math.min(corner.endsWith('%') ? (rect.width * parseFloat(corner)) / 100 : parseFloat(corner), rect.width / 2, rect.height / 2) }
      })
      for (const gone of document.querySelectorAll('.table .gone')) {
        const tile = gone.closest('.seat')!.getBoundingClientRect()
        for (const part of gone.querySelectorAll('.stone, .stone *, .epitaph > *')) {
          const r = part.getBoundingClientRect()
          if (r.left < tile.left - 1 || r.right > tile.right + 1 || r.top < tile.top - 1 || r.bottom > tile.bottom + 1) problems.push(`${part.className || part.tagName} sticks out`)
          // The stone's own box has rounded corners, so only what stands on it counts.
          if (part.matches('.stone')) continue
          // A line of text that wraps leaves its box wider than the text, so for text the lines themselves count (a wider font showed this on CI).
          const seen = part.matches('strong, p') ? (() => { const range = document.createRange(); range.selectNodeContents(part); return range.getBoundingClientRect() })() : r
          for (const { rect: b, radius } of buttons) {
            const depth = radius - Math.hypot(Math.max(b.left + radius - seen.right, seen.left - (b.right - radius), 0), Math.max(b.top + radius - seen.bottom, seen.top - (b.bottom - radius), 0))
            if (depth > 3) problems.push(`${part.className || part.tagName} is under a button by ${Math.round(depth)}px`)
          }
        }
      }
      return problems
    })
    expect(found).toEqual([])
  })
}
