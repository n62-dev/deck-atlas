import { expect, test, type Page } from '@playwright/test'
import { resize, unreachable, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { action, openStart, seatEveryone, startGame } from './helpers.js'
import { openTab } from './phones.js'

const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const field = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /^Commander damage, poison and counters/ })
const dialogOf = (page: Page, name: string) => page.getByRole('dialog', { name })
const number = (page: Page, name: RegExp | string) => page.getByRole('button', { name })
const close = (page: Page) => page.getByRole('button', { name: 'Close' }).click()

/** Holds the mouse on a button until it has been held long enough. */
async function hold(page: Page, name: RegExp | string) {
  const box = (await number(page, name).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
}

test('a tap on an opponent adds commander damage and lowers life, and Undo takes it back', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 0).click()
  const dialog = dialogOf(page, 'Player 1')
  await expect(dialog).toBeVisible()

  await number(page, /^Commander damage from Player 2,/).click()
  await number(page, /^Commander damage from Player 2,/).click()
  await number(page, /^Commander damage from Player 3,/).click()
  await expect(number(page, /^Commander damage from Player 2, 2$/)).toBeVisible()
  await close(page)
  await expect(dialog).toBeHidden()
  await expect(life(page, 0)).toHaveText('37')
  await expect(field(page, 0)).toContainText('2')

  // Two quick taps are one change for Undo.
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByText('Player 1: +1 commander damage from Player 3').first()).toBeVisible()
  const undo = page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Undo/ })
  await undo.click()
  await expect(life(page, 0)).toHaveText('38')
  await undo.click()
  await expect(life(page, 0)).toHaveText('40')
})

test('holding a number opens the correction, which can go down but not below 0', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 1).click()
  await number(page, /^Poison,/).click()
  await hold(page, /^Poison,/)
  const value = page.locator('[data-panel-value]')
  await expect(dialogOf(page, 'Player 2').getByRole('heading', { name: 'Poison' })).toBeVisible()
  await expect(value).toHaveText('1')

  await number(page, 'More').click()
  await expect(value).toHaveText('2')
  await number(page, 'Less').click()
  await number(page, 'Less').click()
  await number(page, 'Less').click()
  await expect(value).toHaveText('0')
  await number(page, 'More').click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(number(page, /^Poison, 1$/)).toBeVisible()
  await close(page)
  await expect(field(page, 1)).toContainText('1')
})

test('Speed and Ring stop at 4, show on the tile, and holding Ring lists what it does so far', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 0).click()
  for (let i = 0; i < 5; i++) await number(page, /^Speed,/).click()
  await expect(number(page, 'Speed, 4')).toBeVisible()
  for (let i = 0; i < 2; i++) await number(page, /^Ring,/).click()
  await hold(page, /^Ring,/)
  await expect(page.locator('.pw .steps li')).toHaveCount(4)
  await expect(page.locator('.pw .steps .has')).toHaveText(['Legendary; can’t be blocked by greater power', 'Attacks: draw, then discard'])
  await number(page, 'More').click()
  await expect(page.locator('.pw .steps .has')).toHaveCount(3)
  for (const size of [{ width: 360, height: 620 }, ZOOM_150, ZOOM_200, { width: 800, height: 360 }, { width: 393, height: 727 }]) {
    await resize(page, size)
    expect(await unreachable(page, '.pw'), `${size.width}x${size.height}`).toEqual([])
  }
  await number(page, 'Done').click()
  await close(page)
  await expect(tile(page, 0).locator('.marks.count span')).toHaveText(['4', '3'])
  await page.reload()
  await expect(tile(page, 0).locator('.marks.count span')).toHaveText(['4', '3'])
})

test('commander tax goes up by 2, and a hold on a correction counts in fives', async ({ page }) => {
  await startGame(page, 3)
  await field(page, 2).click()
  await number(page, /^Commander tax,/).click()
  await expect(number(page, /^Commander tax, 2$/)).toBeVisible()
  await hold(page, /^Commander tax,/)
  const more = number(page, 'More')
  const box = (await more.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(1000)
  await page.mouse.up()
  const shown = Number(await page.locator('[data-panel-value]').textContent())
  expect(shown).toBeGreaterThanOrEqual(12)
  expect((shown - 2) % 10).toBe(0)
})

test('monarch and initiative belong to one player at a time, show on the tile and survive a reload', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 0).click()
  await number(page, /^Monarch/).click()
  await number(page, /^Energy,/).click()
  await number(page, /^Energy,/).click()
  await number(page, /^Ascend/).click()
  await close(page)
  await expect(tile(page, 0).locator('.marks.have svg')).toHaveCount(2)
  await expect(tile(page, 0).locator('.marks.count')).toContainText('2')

  await field(page, 1).click()
  await expect(number(page, /^Monarch/)).toContainText('Player 1')
  await number(page, /^Monarch/).click()
  await close(page)
  await expect(tile(page, 0).locator('.marks.have svg')).toHaveCount(1)
  await expect(tile(page, 1).locator('.marks.have svg')).toHaveCount(1)

  await page.reload()
  await expect(tile(page, 1).locator('.marks.have svg')).toHaveCount(1)
  await expect(tile(page, 0).locator('.marks.count')).toContainText('2')
  await field(page, 1).click()
  await expect(number(page, /^Monarch/)).toHaveAttribute('aria-pressed', 'true')
  await close(page)

  // Undo takes back the counters too.
  await page.getByRole('button', { name: 'Menu' }).click()
  const undo = page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Undo/ })
  await undo.click()
  await expect(tile(page, 0).locator('.marks.have svg')).toHaveCount(2)
  await undo.click()
  await undo.click()
  await undo.click()
  await expect(tile(page, 0).locator('.marks.count')).toHaveCount(1)
  await expect(tile(page, 0).locator('.marks.count span')).toHaveCount(0)
})

test('day and night switch with a tap and go away with a hold, shown in the middle button', async ({ page }) => {
  await startGame(page, 4)
  // Small beside the turn, and big behind the words (et-33).
  const middle = page.getByRole('toolbar', { name: 'Game controls' }).locator('.middle svg')
  await expect(middle).toHaveCount(0)
  await field(page, 3).click()
  await number(page, /^Day\/night/).click()
  await close(page)
  await expect(middle).toHaveCount(2)

  await field(page, 3).click()
  await number(page, /^Day$/).click()
  await expect(number(page, /^Night$/)).toBeVisible()
  await hold(page, /^Night$/)
  await expect(number(page, /^Day\/night/)).toBeVisible()
  await close(page)
  await expect(middle).toHaveCount(0)
})

test('10 poison asks "Out?" in the window too, and K.O. asks how', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 2).click()
  await hold(page, /^Poison,/)
  const more = number(page, 'More')
  const box = (await more.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(dialogOf(page, 'Player 3').getByText('10 poison. Out or still in')).toBeVisible({ timeout: 10_000 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  await dialogOf(page, 'Player 3').getByRole('button', { name: 'Still in' }).click()
  await expect(dialogOf(page, 'Player 3').getByText(/Out or still in$/)).toBeHidden()
  await close(page)

  await field(page, 2).click()
  await action(page, 'K.O.')
  await expect(dialogOf(page, 'Player 3').getByRole('button', { name: 'Poison', exact: true })).toBeVisible()
  await dialogOf(page, 'Player 3').getByRole('button', { name: 'Card effect' }).click()
  await expect(dialogOf(page, 'Player 3')).toBeHidden()
  await expect(tile(page, 2).getByRole('group', { name: /out in turn 1, card effect/ })).toBeVisible()
})

test('“How is … out?”: “Still in” comes after the ways out, in their row; on a long side the five fit in one (P12, et-39)', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 })
  await startGame(page, 4)
  await field(page, 0).click()
  await action(page, 'K.O.')
  const row = dialogOf(page, 'Player 1').locator('.row').filter({ hasText: 'Gave up' })
  await expect(row.getByRole('button')).toHaveText(['Gave up', 'Empty library', 'Card effect', 'Other', 'Still in'])
  // Measured in the window's own frame, which is turned. The five fit in one row with the fonts here (545 of 582 px); CI's and WebKit's
  // wider fonts may wrap it, and then "Still in" stays last, on the last line, and the row takes at most two.
  const tops = await row.getByRole('button').evaluateAll(buttons => buttons.map(button => (button as HTMLElement).offsetTop))
  expect(new Set(tops).size).toBeLessThanOrEqual(2)
  expect(tops.at(-1)).toBe(Math.max(...tops))
  await row.getByRole('button', { name: 'Still in' }).click()
  await expect(page.locator('.pw').getByRole('button', { name: 'Actions' })).toBeVisible()
})

test('several fingers at once in the window count once each', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  await field(page, 0).click()
  const centre = async (name: RegExp | string, id: number) => {
    const box = (await number(page, name).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const one = await centre(/^Commander damage from Player 2,/, 1)
  const two = await centre(/^Energy,/, 2)
  const three = await centre(/^Treasure,/, 3)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await expect(number(page, /^Commander damage from Player 2, 1$/)).toBeVisible()
  await expect(number(page, /^Energy, 1$/)).toBeVisible()
  await expect(number(page, /^Treasure, 1$/)).toBeVisible()

  // One finger holds and opens the correction, while another taps in it; lifting the first one adds nothing.
  await touch('touchStart', [one])
  await expect(dialogOf(page, 'Player 1').getByRole('heading', { name: 'Commander damage from Player 2' })).toBeVisible()
  const more = await centre('More', 4)
  await touch('touchStart', [one, more])
  await touch('touchEnd', [more])
  await touch('touchEnd', [one])
  await page.waitForTimeout(800)
  await expect(page.locator('[data-panel-value]')).toHaveText('2')
  await expect(life(page, 0)).not.toHaveText('40')
})

test('a finger that slides off the window does not close it', async ({ page }) => {
  await startGame(page, 4)
  await field(page, 0).click()
  const box = (await number(page, /^Energy,/).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(3, 3)
  await page.mouse.up()
  await expect(dialogOf(page, 'Player 1')).toBeVisible()
  // A tap beside it closes it.
  await page.mouse.click(3, 3)
  await expect(dialogOf(page, 'Player 1')).toBeHidden()
})

test('a tap on the room round the window closes it and does nothing else, also with another finger on the window', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  const lives = () => page.locator('.table [data-life-total]').allTextContents()
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

  // Every side of the card has room, and beneath it are the tiles: their − and +, which the tap must not reach.
  for (const seat of [0, 1]) {
    await field(page, seat).click()
    const card = (await page.locator('.pw').boundingBox())!
    const { width, height } = page.viewportSize()!
    expect(Math.min(card.x, card.y, width - card.x - card.width, height - card.y - card.height)).toBeGreaterThanOrEqual(19)
    const beside = [{ x: card.x / 2, y: height / 3, id: 1 }, { x: width * 0.75, y: card.y / 2, id: 1 }][seat]
    const under = await page.evaluate(({ x, y }) => {
      const backdrop = document.elementFromPoint(x, y) as HTMLElement
      backdrop.style.pointerEvents = 'none'
      const below = document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label')
      backdrop.style.pointerEvents = ''
      return below
    }, beside)
    expect(under).toMatch(/life$/)
    await touch('touchStart', [beside])
    await touch('touchEnd', [beside])
    await expect(dialogOf(page, `Player ${seat + 1}`)).toBeHidden()
    expect(await lives()).toEqual(['40', '40', '40', '40'])
  }

  // One finger stays on the window's Energy while another taps beside it: it closes, and lifting the first one adds nothing, here or on the tile.
  await field(page, 0).click()
  const energy = (await number(page, /^Energy,/).boundingBox())!
  const held = { x: energy.x + energy.width / 2, y: energy.y + energy.height / 2, id: 2 }
  const beside = { x: 8, y: 8, id: 3 }
  await touch('touchStart', [held])
  await touch('touchStart', [held, beside])
  await touch('touchEnd', [beside])
  await expect(dialogOf(page, 'Player 1')).toBeHidden()
  await touch('touchEnd', [held])
  await page.waitForTimeout(800)
  expect(await lives()).toEqual(['40', '40', '40', '40'])
  await expect(page.locator('[data-player-id="0"] .marks span')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'End turn 1' })).toBeVisible()
})

test('with the "?" open, a tap beside the window closes only the panel, the next one the window; Escape too, one at a time', async ({ page }) => {
  await startGame(page, 4)
  for (const seat of [0, 1]) {
    const name = `Player ${seat + 1}`
    await field(page, seat).click()
    await page.getByRole('button', { name: 'How to count' }).click()
    await expect(dialogOf(page, 'How to count')).toBeVisible()
    // The panel's backdrop covers only the turned window, so this tap lands on the window's.
    await page.mouse.click(3, 3)
    await expect(dialogOf(page, 'How to count')).toBeHidden()
    await expect(dialogOf(page, name)).toBeVisible()
    await page.mouse.click(3, 3)
    await expect(dialogOf(page, name)).toBeHidden()
  }
  await field(page, 0).click()
  await page.getByRole('button', { name: 'How to count' }).click()
  await page.keyboard.press('Escape')
  await expect(dialogOf(page, 'How to count')).toBeHidden()
  await expect(dialogOf(page, 'Player 1')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialogOf(page, 'Player 1')).toBeHidden()
  await expect(life(page, 0)).toHaveText('40')
})

/** A game whose Player 1 plays partners, Thrasios and Tymna, with Player 1 chosen to start. */
async function partnersGame(page: Page, count: number) {
  await openStart(page, count, '/', { 'decks/test-1': { commander: 'Thrasios, Triton Hero', secondCommander: 'Tymna the Weaver' } })
  await page.reload()
  await openTab(page, 'Battlefield')
  await seatEveryone(page, count)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
}

/** Where the cells of the counters lie in the window's own frame (it is turned), and the labels cut short. */
const cells = (page: Page) => page.locator('.pw .counters > *').evaluateAll(all => all.map(cell => {
  const box = cell as HTMLElement
  return { text: box.textContent!.replace(/\s+/g, ' ').trim(), x: box.offsetLeft, y: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight }
}))
/** The cells that aren't as big as the first one; Actions takes the row (its width may round 1 px off). */
async function unequalCells(page: Page): Promise<string[]> {
  const laid = await cells(page)
  const wide = (cell: (typeof laid)[number]) => (cell.text === 'Actions' ? (cell.width + 5) / laid.filter(other => other.y === laid[0].y).length - 5 : cell.width)
  return laid.filter(cell => Math.abs(wide(cell) - laid[0].width) > 1 || cell.height !== laid[0].height).map(cell => `${cell.text} ${cell.width}x${cell.height}`)
}
const cutLabels = (page: Page) => page.locator('.pw .body small').evaluateAll(labels => labels.filter(label => label.scrollWidth > label.clientWidth).map(label => label.textContent))

/**
 * What is wrong with the partners' Tax cell as one cell of two halves (et-37): each number on its own half, "Tax" across the middle, and no line
 * through the cell but between the numbers. In the cell's own frame, which the window turns.
 */
const taxHalves = (page: Page) => page.locator('.pw .counters .pair').evaluate(pair => {
  const problems: string[] = []
  // Offsets inside the cell (the layer that shows the numbers lies over all of it), so the window's turn doesn't matter.
  const middle = (pair as HTMLElement).offsetWidth / 2
  const [first, second] = [...pair.querySelectorAll<HTMLElement>('.value b')]
  const label = pair.querySelector<HTMLElement>('small')!
  if (first.offsetLeft + first.offsetWidth > middle) problems.push('the first number reaches into the second half')
  if (second.offsetLeft < middle) problems.push('the second number reaches into the first half')
  if (Math.abs(label.offsetLeft + label.offsetWidth / 2 - middle) > 1) problems.push('"Tax" is off the middle')
  if ([...pair.querySelectorAll('button')].some(half => getComputedStyle(half).borderLeftWidth !== '0px')) problems.push('a line runs through the cell')
  return problems
})

/** Labels of the counters at 100 %, with one commander, in the wide font of CI, on a big and a small phone (et-37: "Experience" was cut). */
for (const count of [2, 4, 6]) {
  test(`${count} players: the counters' labels are whole at 100 %, on a big and a small phone (et-37)`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, count)
    const sides = await page.locator('.table .seat').evaluateAll(tiles => tiles.map(tile => ['left', 'right', 'bottom', 'top'].find(side => tile.classList.contains(side))))
    const seats = [...new Set(sides)].map(side => sides.indexOf(side))
    for (const size of [{ width: 412, height: 915 }, { width: 390, height: 664 }, { width: 360, height: 620 }]) {
      await resize(page, size)
      for (const seat of seats) {
        await field(page, seat).click()
        await expect(page.locator('.pw')).toBeVisible()
        expect(await cutLabels(page), `seat ${seat} at ${size.width}x${size.height}`).toEqual([])
        await page.locator('.pw').getByRole('button', { name: 'Actions' }).click()
        expect(await cutLabels(page), `seat ${seat} at ${size.width}x${size.height}, the actions`).toEqual([])
        await close(page)
      }
    }
  })
}

for (const count of [2, 4, 6]) {
  test(`${count} players, partners: one Tax cell counts each commander's, and the grid holds as with one commander, at 100, 150 and 200 % (et-36)`, async ({ page }) => {
    await partnersGame(page, count)
    for (const seat of [1, 0]) {
      await field(page, seat).click()
      await expect(page.locator('.pw')).toBeVisible()
      // Laid out as a window with one commander: all cells of a size, and Actions as wide as a row with the gaps of 5 px between them.
      expect(await cells(page)).toHaveLength(13)
      expect(await unequalCells(page)).toEqual([])
      if (seat === 1) await close(page)
    }
    const tax = page.locator('.pw .counters .pair')
    await expect(tax).toHaveCount(1)
    await expect(tax.locator('small')).toHaveText('Tax')
    // Each half counts its partner's tax, Thrasios's first.
    await number(page, /^Commander tax for Thrasios,/).click()
    await expect(number(page, /^Commander tax for Thrasios, 2$/)).toBeVisible()
    await expect(number(page, /^Commander tax for Tymna the Weaver, 0$/)).toBeVisible()
    await expect(tax.locator('b')).toHaveText(['2', '0'])
    await hold(page, /^Commander tax for Tymna the Weaver,/)
    await expect(page.locator('.pw').getByRole('heading', { name: /^Commander tax for Tymna/ })).toBeVisible()
    await page.getByRole('button', { name: 'Done' }).click()
    expect(await cutLabels(page)).toEqual([])
    expect(await taxHalves(page), '100 %').toEqual([])

    for (const [label, size] of [['150 %', ZOOM_150], ['200 %', ZOOM_200]] as const) {
      await resize(page, size)
      expect(await unreachable(page, '.pw'), label).toEqual([])
      expect(await cutLabels(page), label).toEqual([])
      expect(await taxHalves(page), label).toEqual([])
      expect(await unequalCells(page), label).toEqual([])
    }
  })
}
