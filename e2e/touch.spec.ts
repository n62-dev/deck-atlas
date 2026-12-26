import { expect, test, type Page } from '@playwright/test'
import { openStart, pickByHand, seatEveryone, startGame, startWith } from './helpers.js'

/*
 * A finger that stays down longer than a moment is a hold, which counts in fives (src/ui/press.ts). So that a slow computer doesn't turn the
 * taps here into holds, the page's clock stands still while fingers are down, and only goes on where a test moves it.
 */
// Overlapping fingers go wrong now and then, not always: a second try would hide it (build-10).
test.describe.configure({ retries: 0 })

const START = new Date('2026-12-18T20:00:00')
const STILL = new Date('2026-12-18T21:00:00')

test('several fingers at once count once each, and a hold stops when lifted', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await page.clock.pauseAt(STILL)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 3, id }
  }
  const one = await finger("Decrease Player 1's life", 1)
  const two = await finger("Decrease Player 2's life", 2)
  const three = await finger("Increase Player 2's life", 3)
  const client = await page.context().newCDPSession(page)
  // touchStart takes every finger that is down, touchEnd the ones being lifted.
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints })

  // Two fingers on one player and one on the other, lifted in a different order.
  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await expect(life(1)).toHaveText('39')
  await expect(life(0)).toHaveText('40')
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await expect(life(0)).toHaveText('39')
  await expect(life(1)).toHaveText('40')

  // A hold counts 5 a step, slowly (COUNT_HOLD in src/ui/press.ts: the first step after 0.5 s, then one every 0.6 s), while other fingers
  // tap elsewhere and re-render the table.
  await touch('touchStart', [one])
  await touch('touchStart', [one, three])
  await touch('touchEnd', [three])
  await expect(life(1)).toHaveText('41')
  await page.clock.runFor(450)
  await expect(life(0)).toHaveText('39')
  await page.clock.runFor(100)
  await expect(life(0)).toHaveText('34')
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await touch('touchEnd', [three])
  await expect(life(1)).toHaveText('41')
  await page.clock.runFor(500)
  await expect(life(0)).toHaveText('34')
  await page.clock.runFor(100)
  await expect(life(0)).toHaveText('29')
  await touch('touchEnd', [one])
  await page.clock.runFor(1_500)
  await expect(life(0)).toHaveText('29')
})

// The iPhone's engine too (tests-9): Playwright can't touch WebKit with several fingers, so the pointer events a browser makes of them are sent by hand, each finger with its own id.
test('several fingers at once, as pointer events: each counts once, a hold stops when lifted or cancelled', async ({ page }) => {
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await page.clock.pauseAt(STILL)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const button = (name: string) => page.getByRole('button', { name })
  const send = (name: string, type: string, pointerId: number) =>
    button(name).dispatchEvent(type, { pointerId, pointerType: 'touch', isPrimary: pointerId === 11, button: type === 'pointerdown' || type === 'pointerup' ? 0 : -1, bubbles: true })
  const [one, two, three] = ["Decrease Player 1's life", "Decrease Player 2's life", "Increase Player 2's life"]

  // Three fingers down together, lifted in another order.
  await send(one, 'pointerdown', 11)
  await send(two, 'pointerdown', 12)
  await send(three, 'pointerdown', 13)
  await send(two, 'pointerup', 12)
  await expect(life(1)).toHaveText('39')
  await expect(life(0)).toHaveText('40')
  await send(three, 'pointerup', 13)
  await send(one, 'pointerup', 11)
  await expect(life(0)).toHaveText('39')
  await expect(life(1)).toHaveText('40')

  // A hold beside a tap; lifted, it stops.
  await send(one, 'pointerdown', 11)
  await send(three, 'pointerdown', 13)
  await send(three, 'pointerup', 13)
  await page.clock.runFor(550)
  await expect(life(0)).toHaveText('34')
  await send(one, 'pointerup', 11)
  await page.clock.runFor(2_000)
  await expect(life(0)).toHaveText('34')
  await expect(life(1)).toHaveText('41')

  // The system takes the touch over, as iOS does for its own gestures: the hold stops and the other finger's tap still counts.
  await send(one, 'pointerdown', 11)
  await send(two, 'pointerdown', 12)
  await page.clock.runFor(550)
  await expect(life(0)).toHaveText('29')
  await send(one, 'pointercancel', 11)
  await page.clock.runFor(2_000)
  await expect(life(0)).toHaveText('29')
  await send(two, 'pointercancel', 12)
})

// A real tap, also in WebKit (not through the Chromium debugging protocol): the browser's click comes after the finger lifts.
test('a tap that changes the screen: the click that follows opens nothing under the finger', async ({ page }) => {
  await startGame(page, 4)
  const tap = async (name: string | RegExp) => {
    const box = (await page.getByRole('button', { name, exact: typeof name === 'string' }).boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  // Discard lies over a seat of the start screen it goes back to.
  await tap('Menu')
  await tap(/^Discard game/)
  await tap('Discard')
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** A finger in the middle of a button, and touches sent through the Chromium debugging protocol. */
async function fingers(page: Page) {
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const client = await page.context().newCDPSession(page)
  // touchStart and touchMove take every finger that is down, touchEnd the ones being lifted; touchCancel ends them all.
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', touchPoints: Awaited<ReturnType<typeof finger>>[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints })
  return { finger, touch }
}

test('a hold stops when its finger lifts under a window that another player opened', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await page.clock.pauseAt(STILL)
  const life = page.locator('[data-player-id="0"] [data-life-total]')
  const { finger, touch } = await fingers(page)

  // Player 1 holds their + while Player 2 opens their own window, then the menu. Player 1 lifts over the window.
  let shown = 40
  for (const [opener, window] of [['Commander damage, poison and counters for Player 2', 'Player 2'], ['Menu', 'Menu']]) {
    const hold = await finger("Increase Player 1's life", 1)
    const open = await finger(opener, 2)
    await touch('touchStart', [hold])
    await page.clock.runFor(550)
    shown += 5
    await expect(life).toHaveText(String(shown))
    await touch('touchStart', [hold, open])
    await touch('touchEnd', [open])
    await expect(page.getByRole('dialog', { name: window })).toBeVisible()
    await touch('touchEnd', [hold])
    await page.clock.runFor(2_000)
    await expect(life).toHaveText(String(shown))
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: window })).toBeHidden()
  }
})

test('a hold ends when the browser cancels it, the finger slides off, the app loses focus, or the button goes away', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await page.clock.pauseAt(STILL)
  const life = page.locator('[data-player-id="0"] [data-life-total]')
  const { finger, touch } = await fingers(page)
  const plus = await finger("Increase Player 1's life", 1)
  const minus = await finger("Decrease Player 1's life", 1)
  /** Holds Player 1's + until it has counted once: 5 more. */
  const startHold = async (expected: string) => {
    await touch('touchStart', [plus])
    await page.clock.runFor(550)
    await expect(life).toHaveText(expected)
  }
  const staysAt = async (expected: string) => {
    await page.clock.runFor(2_000)
    await expect(life).toHaveText(expected)
  }

  // The browser takes the touch over. Chromium follows its pointercancel with a pointerleave, which ends a hold too; so first the
  // pointercancel alone, as a browser might send it, then the real one.
  await page.evaluate(() => addEventListener('pointerdown', event => (document.body.dataset.pointer = String(event.pointerId)), { capture: true }))
  await startHold('45')
  await page.getByRole('button', { name: "Increase Player 1's life" }).evaluate(button =>
    button.dispatchEvent(new PointerEvent('pointercancel', { pointerId: Number(document.body.dataset.pointer), bubbles: true })))
  await staysAt('45')
  await touch('touchCancel', [])
  await staysAt('45')
  await startHold('50')
  await touch('touchCancel', [])
  await staysAt('50')

  // The finger slides off onto the −, and is lifted there.
  await startHold('55')
  await touch('touchMove', [minus])
  await staysAt('55')
  await touch('touchEnd', [minus])
  await staysAt('55')

  // The phone switches to another app.
  await startHold('60')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await staysAt('60')
  await touch('touchEnd', [plus])
  await staysAt('60')

  // The correction in the player window closes under a held "More" (another finger taps Done), and the first finger lifts later.
  await page.getByRole('button', { name: 'Commander damage, poison and counters for Player 1' }).click()
  await page.getByRole('button', { name: /^Commander damage from Player 2,/ }).click()
  await expect(life).toHaveText('59')
  const opener = await finger('Commander damage from Player 2, 1', 1)
  await touch('touchStart', [opener])
  await page.clock.runFor(550)
  await touch('touchEnd', [opener])
  await expect(page.getByRole('heading', { name: 'Commander damage from Player 2' })).toBeVisible()
  const more = await finger('More', 1)
  const done = await finger('Done', 2)
  await touch('touchStart', [more])
  await page.clock.runFor(550)
  await expect(life).toHaveText('54')
  await touch('touchStart', [more, done])
  await touch('touchEnd', [done])
  await expect(page.getByRole('heading', { name: 'Commander damage from Player 2' })).toBeHidden()
  await staysAt('54')
  await touch('touchEnd', [more])
  await staysAt('54')
})

test('End turn: all fingers on it are one press that passes once, and for 0.6 s after a pass a tap does nothing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await pickByHand(page)
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await startWith(page, 0)
  await page.clock.pauseAt(STILL)
  const { finger, touch } = await fingers(page)
  const turn = page.locator('.seat.turn')
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const thumb = await finger('End turn 1', 1)
  const other = { ...thumb, x: thumb.x + 20, id: 2 }
  const minus = await finger("Decrease Player 3's life", 3)
  const plus = await finger("Increase Player 4's life", 4)
  await expect(turn).toHaveAttribute('data-player-id', '0')

  // Two thumbs on End turn while two more fingers count life: one pass, and each life counts once.
  await touch('touchStart', [thumb])
  await touch('touchStart', [thumb, other])
  await touch('touchStart', [thumb, other, minus])
  await touch('touchStart', [thumb, other, minus, plus])
  await touch('touchEnd', [thumb])
  await expect(turn).toHaveAttribute('data-player-id', '1')
  await touch('touchEnd', [minus])
  await touch('touchEnd', [plus])
  await expect(life(2)).toHaveText('39')
  await expect(life(3)).toHaveText('41')
  // The other thumb rests past the 0.6 s: still the same press.
  await page.clock.runFor(1_000)
  await touch('touchEnd', [other])
  await expect(turn).toHaveAttribute('data-player-id', '1')

  // A pass, then a quick second tap 0.4 s later: nothing. A tap after the 0.6 s passes again.
  await touch('touchStart', [thumb])
  await touch('touchEnd', [thumb])
  await expect(turn).toHaveAttribute('data-player-id', '2')
  await page.clock.runFor(400)
  await touch('touchStart', [thumb])
  await touch('touchEnd', [thumb])
  await page.clock.runFor(300)
  await touch('touchStart', [thumb])
  await touch('touchEnd', [thumb])
  await expect(turn).toHaveAttribute('data-player-id', '3')
})

// With 5 and 6 players the big button is a long bar over the inner edges of the tiles, with the menu button above it.
for (const count of [5, 6]) {
  test(`${count} players: End turn and the menu with other fingers down, and the tiles still count next to the bar`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
    await pickByHand(page)
    await page.clock.install({ time: START })
    await startGame(page, count)
    const tile = (id: number) => page.locator(`[data-player-id="${id}"]`)
    const life = (id: number) => tile(id).locator('[data-life-total]')
    await startWith(page, 0)
    await expect(tile(0)).toHaveClass(/turn/)
    await page.clock.pauseAt(STILL)

    const bar = (await page.getByRole('button', { name: /^End turn/ }).boundingBox())!
    expect(bar.height).toBeGreaterThan(bar.width * 3)
    const minus = (await page.getByRole('button', { name: "Decrease Player 3's life" }).boundingBox())!
    const menu = (await page.getByRole('button', { name: 'Menu' }).boundingBox())!
    const middle = (box: { x: number; y: number; width: number; height: number }, id: number) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2, id })
    const life3 = middle(minus, 1)
    // Both ends of the bar belong to it, far from its text.
    const top = { x: bar.x + bar.width / 2, y: bar.y + bar.height * 0.07, id: 2 }
    const bottom = { x: bar.x + bar.width / 2, y: bar.y + bar.height * 0.93, id: 3 }
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: (typeof life3)[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints })

    // A finger rests on a player's minus while another ends the turn, at either end of the bar. End turn ignores taps for 0.6 s after a
    // pass, so the clock moves on in between, with no finger down that it would turn into a hold.
    for (const [end, next] of [[top, 1], [bottom, 2]] as const) {
      await touch('touchStart', [life3])
      await touch('touchStart', [life3, end])
      await touch('touchEnd', [end])
      await expect(tile(next)).toHaveClass(/turn/)
      await touch('touchEnd', [life3])
      await page.clock.runFor(600)
    }
    await expect(life(2)).toHaveText('38')

    // Two fingers on the bar; the one that slides off onto a tile ends nothing.
    await touch('touchStart', [top])
    await touch('touchStart', [top, bottom])
    await touch('touchMove', [top, { ...bottom, x: bar.x + bar.width + 70 }])
    await touch('touchEnd', [{ ...bottom, x: bar.x + bar.width + 70 }])
    await touch('touchEnd', [top])
    await expect(tile(3)).toHaveClass(/turn/)
    await page.clock.runFor(300)
    await expect(tile(3)).toHaveClass(/turn/)

    // Just beside the bar, under the lines of the device, the tile still takes the tap.
    const beside = { x: bar.x + bar.width + 5, y: bar.y + bar.height * 0.3, id: 4 }
    const owner = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.seat')?.getAttribute('data-player-id') ?? null, beside)
    expect(owner).toBe('2')
    const before = Number(await life(2).textContent())
    await touch('touchStart', [beside])
    await touch('touchEnd', [beside])
    await expect.poll(async () => Math.abs(Number(await life(2).textContent()) - before)).toBe(1)

    // The menu opens while another finger is still down, and no turn is ended with it.
    const held = middle(minus, 5)
    const open = middle(menu, 6)
    await touch('touchStart', [held])
    await touch('touchStart', [held, open])
    await touch('touchEnd', [open])
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await expect(tile(3)).toHaveClass(/turn/)
    await touch('touchEnd', [held])
  })
}

test('the orbs round the big button take their tap while other fingers are down: Planechase is off in this game, dice come later, ping counts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await pickByHand(page)
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await startWith(page, 0)
  await page.clock.pauseAt(STILL)
  const { finger, touch } = await fingers(page)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const said = (words: string) => page.locator('.table').getByRole('status').filter({ hasText: words })
  const planechase = page.getByRole('button', { name: 'Planechase' })
  const [minus, plane, dice, ping] = [await finger("Decrease Player 3's life", 1), await finger('Planechase', 2), await finger('Dice', 3), await finger('Ping', 4)]
  // Planechase is set on the start screen; the table can't switch it.
  await expect(planechase).not.toHaveAttribute('aria-pressed')

  // A finger rests on a tile while others tap the orbs, one after the other and two at once.
  await touch('touchStart', [minus])
  await touch('touchStart', [minus, plane])
  await touch('touchEnd', [plane])
  await expect(said('Planechase is off')).toBeVisible()
  await touch('touchStart', [minus, dice])
  await touch('touchStart', [minus, dice, ping])
  await touch('touchEnd', [dice])
  await expect(said('Dice: later')).toBeVisible()
  await touch('touchEnd', [ping])
  for (const id of [1, 2, 3]) await expect(life(id)).toHaveText('39')
  await touch('touchEnd', [minus])
  await expect(life(2)).toHaveText('38')
  for (const id of [1, 3]) await expect(life(id)).toHaveText('39')
  // No turn was ended.
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
})

test('an orb takes a tap at the edge of its larger tap area, and a finger just beyond it changes the life under it, at once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await pickByHand(page)
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await startWith(page, 0)
  await page.clock.pauseAt(STILL)
  const { touch } = await fingers(page)
  const said = (words: string) => page.locator('.table').getByRole('status').filter({ hasText: words })
  // The dice orb is drawn 44 px wide, its tap area is 48 (et-12): 23 px from its middle, across the line it stands on, is still the orb;
  // 28 px is a tile's life.
  const centre = async (name: string | RegExp) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const orb = await centre('Dice'), big = await centre(/^End turn/)
  const length = Math.hypot(orb.x - big.x, orb.y - big.y)
  const across = { x: -(orb.y - big.y) / length, y: (orb.x - big.x) / length }
  const edge = { x: orb.x + across.x * 23, y: orb.y + across.y * 23, id: 1 }
  const beyond = { x: orb.x + across.x * 28, y: orb.y + across.y * 28, id: 2 }
  const half = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'), beyond)
  const [, way, player] = half!.match(/^(Decrease|Increase) Player (\d)'s life$/)!
  const life = page.locator(`[data-player-id="${Number(player) - 1}"] [data-life-total]`)

  await touch('touchStart', [beyond])
  await touch('touchStart', [beyond, edge])
  await touch('touchEnd', [edge])
  await expect(said('Dice: later')).toBeVisible()
  await touch('touchEnd', [beyond])
  await expect(life).toHaveText(way === 'Decrease' ? '39' : '41')
})

test('the help in a player window opens while another finger is down, and a tap beside its panel closes only the panel', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  await page.getByRole('button', { name: 'Commander damage, poison and counters for Player 1' }).click()
  const window = page.getByRole('dialog', { name: 'Player 1' })
  const help = page.getByRole('dialog', { name: 'How to count' })
  const { finger, touch } = await fingers(page)
  const heading = (await window.getByRole('heading', { name: 'Player 1' }).boundingBox())!
  const rest = { x: heading.x + heading.width / 2, y: heading.y + heading.height / 2, id: 1 }
  const tap = await finger('How to count', 2)

  await touch('touchStart', [rest])
  await touch('touchStart', [rest, tap])
  await touch('touchEnd', [tap])
  await expect(help).toContainText('Hold to correct')
  await touch('touchEnd', [rest])
  await expect(help).toBeVisible()

  // Beside the panel, still on the player's window.
  await help.locator('..').click({ position: { x: 4, y: 4 } })
  await expect(help).toBeHidden()
  await expect(window).toBeVisible()
})

test('Planechase\'s window opens while a finger holds a life total, and takes the die from one finger while others rest on it or beside it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  // No cards on this phone (Scryfall isn't reached): the die works all the same.
  await pickByHand(page)
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  const { finger, touch } = await fingers(page)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const window = page.getByRole('dialog', { name: 'Planechase' })
  const die = window.getByRole('button', { name: /^Roll the planar die/ })

  // Player 2 holds their + while another opens Planechase; the hold stops as the window comes, and lifting over it changes nothing.
  const hold = await finger("Increase Player 2's life", 1)
  const orb = await finger('Planechase', 2)
  await touch('touchStart', [hold])
  await touch('touchStart', [hold, orb])
  await touch('touchEnd', [orb])
  await expect(window).toBeVisible()
  await touch('touchEnd', [hold])
  const held = await life(1).textContent()
  await page.waitForTimeout(700)
  await expect(life(1)).toHaveText(held!)

  // A finger rests on the window's text while another rolls.
  const heading = (await window.getByRole('heading').boundingBox())!
  const rest = { x: heading.x + heading.width / 2, y: heading.y + heading.height / 2, id: 3 }
  const roll = await finger('Roll the planar die', 4)
  await touch('touchStart', [rest])
  await touch('touchStart', [rest, roll])
  await touch('touchEnd', [roll])
  await expect(die).toHaveAccessibleName('Roll the planar die, costs 1')
  await touch('touchEnd', [rest])
  // Two fingers on the die at once are one roll, as on End turn: a roll costs mana.
  await page.waitForTimeout(600)
  const second = { ...roll, x: roll.x + 10, id: 5 }
  await touch('touchStart', [roll])
  await touch('touchStart', [roll, second])
  await touch('touchEnd', [roll])
  await touch('touchEnd', [second])
  await expect(die).toHaveAccessibleName('Roll the planar die, costs 2')

  // A finger down beside the window while another rolls: the roll counts; lifting the one beside closes the window, and no life changed.
  await page.waitForTimeout(600)
  const beside = { x: 6, y: 6, id: 6 }
  await touch('touchStart', [beside])
  await touch('touchStart', [beside, roll])
  await touch('touchEnd', [roll])
  await expect(die).toHaveAccessibleName('Roll the planar die, costs 3')
  await touch('touchEnd', [beside])
  await expect(window).toBeHidden()
  for (const id of [0, 2, 3]) await expect(life(id)).toHaveText('40')
  await expect(life(1)).toHaveText(held!)
})
