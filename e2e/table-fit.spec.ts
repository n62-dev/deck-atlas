import { expect, test, type Page } from '@playwright/test'
import { expectFits, resize, SIZES, wideFont } from './fit.js'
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
      await resize(page, size)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, nobody chosen yet`)
    }
    // Once somebody starts, "starts" goes away from the names.
    await page.locator('[data-player-id="0"] .name').click()
    for (const size of SIZES) {
      await resize(page, size)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, game on`)
    }
    // The mark for whose turn it is turns to every seat, or jumps there on the slim bar.
    for (let turn = 1; turn < count; turn++) {
      await page.getByRole('button', { name: /^End turn/ }).click()
      await expect(page.locator(`[data-player-id="${turn}"]`)).toHaveClass(/turn/)
      for (const size of SIZES) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${size.width}x${size.height}, seat ${turn}'s turn`)
      }
    }
    // An iPhone keeps the table clear of its status bar and home indicator (env(safe-area-inset-*) in App.svelte), which a test browser has
    // none of: the same room, made by hand. The big button stays where the tiles meet, a few pixels below the middle of the screen.
    await page.locator('main').evaluate(main => (main.style.padding = '47px 0 34px'))
    for (const size of SIZES) {
      await resize(page, size)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, with a home indicator`)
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
    await resize(page, size)
    await expectFits(page, `Two-Headed Giant at ${size.width}x${size.height}`)
  }
  // The other team's turn.
  await page.getByRole('button', { name: /^End turn/ }).click()
  await expect(page.locator('[data-player-id="1"]')).toHaveClass(/turn/)
  for (const size of SIZES) {
    await resize(page, size)
    await expectFits(page, `Two-Headed Giant at ${size.width}x${size.height}, the other team's turn`)
  }
})

/** Turn order balance as Norman's table has it (src/core/game-types.ts), by place in the turn order. */
const BALANCE: Record<number, (string | null)[]> = {
  3: ['malus', 'scry-1', 'mana'],
  4: ['malus', null, 'scry-2', 'mana'],
  5: ['malus', null, 'scry-1', 'scry-2', 'mana'],
  6: ['malus', null, null, 'scry-1', 'scry-2', 'mana'],
}

/** The game on the table with `first` going first and the turns going `direction`, as after a reload. */
async function gameOn(page: Page, first: number, direction: 'clockwise' | 'counterclockwise', balance: boolean) {
  const count = await page.locator('.table .seat').count()
  await page.evaluate(([first, direction, bonuses]) => {
    const key = 'deck-atlas-running-game'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.bonuses = bonuses ?? undefined
    game.timeline = [{ at: 1, kind: 'first', seat: first, direction: 'clockwise' }, { at: 2, kind: 'first', seat: first, direction }]
    localStorage.setItem(key, JSON.stringify(game))
  }, [first, direction, balance ? BALANCE[count] : null] as const)
  await page.reload()
  await expect(page.locator(`[data-player-id="${first}"]`)).toHaveClass(/turn/)
  // Every bonus but the malus is a button; scry 2 is wider than scry 1.
  await expect(page.locator('.table .bonus')).toHaveCount(balance ? BALANCE[count].filter(bonus => bonus && bonus !== 'malus').length : 0)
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
          await resize(page, size)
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

/** Problems with the player window: it keeps room round it, and what is in it stays inside it, inside its own button, and off the others. */
async function windowProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = []
    const card = document.querySelector('.pw')!.getBoundingClientRect()
    const room = Math.min(card.left, card.top, innerWidth - card.right, innerHeight - card.bottom)
    if (room < 19) problems.push(`only ${Math.round(room)}px of room round the window`)
    const inside = (r: DOMRect, box: DOMRect) => r.left >= box.left - 1 && r.top >= box.top - 1 && r.right <= box.right + 1 && r.bottom <= box.bottom + 1
    const buttons = [...document.querySelectorAll('.pw button, .pw .me')]
    for (const button of buttons) {
      const r = button.getBoundingClientRect()
      const name = button.getAttribute('aria-label') ?? button.textContent?.trim()
      if (!inside(r, card)) problems.push(`${name} sticks out of the window`)
      if (Math.min(r.width, r.height) < 40) problems.push(`${name} is only ${Math.round(r.width)}x${Math.round(r.height)}`)
      for (const other of buttons) {
        const o = other.getBoundingClientRect()
        if (other !== button && !button.contains(other) && r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1) problems.push(`${name} overlaps another button`)
      }
      // Numbers and icons whole inside their button; names may be cut short with an ellipsis.
      for (const part of button.querySelectorAll(':scope b, :scope svg')) if (!inside(part.getBoundingClientRect(), r)) problems.push(`${name}: its ${part.tagName} sticks out`)
    }
    for (const part of document.querySelectorAll('.pw h2, .pw h3, .pw .row')) if (!inside(part.getBoundingClientRect(), card)) problems.push(`${part.tagName} sticks out of the window`)
    return problems
  })
}

// A card in the middle with room round it, a tap there closes it: for every seat's side and every number of players, the whole window, the
// correction of one number and the question how someone is out still fit.
for (const { count, giant } of [2, 3, 4, 5, 6].map(count => ({ count, giant: false })).concat({ count: 4, giant: true })) {
  test(`${giant ? 'Two-Headed Giant' : `${count} players`}: the player window fits with room round it, from a small phone to a big one`, async ({ page }) => {
    test.slow()
    await startGame(page, count)
    if (giant) {
      await page.evaluate(() => {
        const key = 'deck-atlas-running-game'
        const game = JSON.parse(localStorage.getItem(key)!)
        game.setup.sides = [0, 1, 1, 0]
        game.setup.startingLife = 60
        localStorage.setItem(key, JSON.stringify(game))
      })
      await page.reload()
    }
    // One seat on each side of the table: left, right and, with an odd number or a duel, the short end (with a duel the top too).
    const sides = await page.locator('.table .seat').evaluateAll(tiles => tiles.map(tile => ['left', 'right', 'bottom', 'top'].find(side => tile.classList.contains(side))))
    const seats = [...new Set(sides)].map(side => sides.indexOf(side))
    for (const size of SIZES) {
      await resize(page, size)
      for (const seat of seats) {
        const label = `seat ${seat} (${sides[seat]}) at ${size.width}x${size.height}`
        await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
        const dialog = page.getByRole('dialog', { name: `Player ${seat + 1}` })
        expect(await windowProblems(page), label).toEqual([])
        await dialog.getByRole('button', { name: /^Poison,/ }).click({ delay: 700 })
        await expect(dialog.getByRole('button', { name: 'More' })).toBeVisible()
        expect(await windowProblems(page), `${label}, correcting poison`).toEqual([])
        await dialog.getByRole('button', { name: 'Done' }).click()
        await dialog.getByRole('button', { name: 'K.O.' }).click()
        expect(await windowProblems(page), `${label}, how out`).toEqual([])
        await dialog.getByRole('button', { name: 'Still in' }).click()
        await dialog.getByRole('button', { name: 'Close' }).click()
        await expect(dialog).toBeHidden()
      }
    }
  })
}
