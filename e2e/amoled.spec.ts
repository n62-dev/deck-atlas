import { expect, test, type Page } from '@playwright/test'
import { expectFits, resize, SIZES, wideFont } from './fit.js'
import { knockOut, openStart, pickByHand, seatEveryone, settled, startWith } from './helpers.js'
import { openSettingsTopic, openTab } from './phones.js'

/* AMOLED mode: the first start's question about burn-in, the setting (Burn-in protection), and the table that is black, hides what nobody needs and wanders. */

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const amoled = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute('data-amoled'))
const protection = (page: Page) => page.getByRole('switch', { name: 'Burn-in protection' })

/** A game of `count` in AMOLED mode, switched on in Settings, on a clock the test moves on; seat 0 goes first. */
async function amoledGame(page: Page, count: number) {
  await pickByHand(page)
  await page.clock.install({ time: new Date('2026-12-18T20:00:00') })
  await openStart(page, count)
  await openSettingsTopic(page, 'Display')
  await protection(page).click()
  await expect(protection(page)).toHaveAttribute('aria-checked', 'true')
  await openTab(page, 'Battlefield')
  await seatEveryone(page, count)
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  await expect(tile(page, 0)).toHaveClass(/turn/)
  expect(await amoled(page)).toBe(true)
  await turned(page)
}

/** The words on the big button have turned to the player whose turn it is. */
const turned = (page: Page) => page.locator('.middle .label').evaluate(label => Promise.all(label.getAnimations().map(turn => turn.finished)))

/** Changes the running game's stored setup and timeline, as after a reload. */
async function changeGame(page: Page, change: { sides?: number[]; life?: number; entries?: object[] }) {
  await page.evaluate(({ sides, life, entries }) => {
    const key = Object.keys(localStorage).find(name => name.endsWith('-running-game'))!
    const game = JSON.parse(localStorage.getItem(key)!)
    if (sides) game.setup.sides = sides
    if (life) game.setup.startingLife = life
    game.timeline.push(...(entries ?? []).map((entry, i) => ({ at: 10 + i, ...entry })))
    localStorage.setItem(key, JSON.stringify(game))
  }, change)
  await page.reload()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
}

/** Everything that may wander, as boxes on the screen. */
const wandering = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('[data-life-total] > span, .table .name, .table .field, .middle .label')].map(el => {
    const r = el.getBoundingClientRect()
    return [Math.round(r.x), Math.round(r.y)]
  }))
/** What is there to tap: the halves for life, the big button and the menu. */
const tapAreas = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('.table .half, .table .strip button')].map(el => {
    const r = el.getBoundingClientRect()
    return [r.x, r.y, r.width, r.height]
  }))

test.describe('the first start', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('asks once whether to protect the screen from burn-in, and Settings can change the answer', async ({ page }) => {
    await page.goto('/')
    const question = page.getByRole('dialog', { name: 'Protect from burn-in' })
    await expect(question).toBeVisible()
    await expect(question.getByRole('button').first()).toHaveText('Yes, or not sure')
    expect(await amoled(page)).toBe(true)
    await question.getByRole('button', { name: 'No', exact: true }).click()
    await expect(question).toBeHidden()
    expect(await amoled(page)).toBe(false)

    await page.reload()
    await expect(page.getByRole('button', { name: 'Battlefield', exact: true })).toBeVisible()
    await expect(question).toBeHidden()
    await openSettingsTopic(page, 'Display')
    await expect(protection(page)).toHaveAttribute('aria-checked', 'false')
    await protection(page).click()
    await expect(protection(page)).toHaveAttribute('aria-checked', 'true')
    expect(await amoled(page)).toBe(true)
  })

  test('closing it without an answer protects the screen', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Protect from burn-in' })).toBeHidden()
    expect(await amoled(page)).toBe(true)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Battlefield', exact: true })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Protect from burn-in' })).toBeHidden()
  })
})

test('never during a game: a game that runs keeps AMOLED mode on until the question is answered after it', async ({ page }) => {
  await amoledGame(page, 3)
  await page.evaluate(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: null })))
  await page.reload()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Protect from burn-in' })).toBeHidden()
  expect(await amoled(page)).toBe(true)
})

// The table at every phone size of table-fit.spec.ts, for 20 minutes of wandering, in which everything goes from one end of its room to the
// other: nothing lies on anything else or under a button.
for (const { count, label, change } of [
  ...[2, 3, 4, 5, 6].map(count => ({ count, label: `${count} players`, change: null })),
  { count: 4, label: 'Two-Headed Giant', change: { sides: [0, 1, 1, 0], life: 60 } },
]) {
  test(`${label}: nothing overlaps while it wanders, quiet and busy, from a small phone to a big one`, async ({ page }) => {
    test.slow()
    await wideFont(page)
    await amoledGame(page, count)
    if (change) await changeGame(page, change)
    for (const busy of [false, true]) {
      if (busy) {
        // Damage from an opponent, poison, "Can't lose", and counters, markers and tax beside the small fields.
        const entries: object[] = [{ kind: 'marker', marker: 'monarch', seat: 1 }, { kind: 'ascend', seat: 0, on: true }, { kind: 'cant-lose', seat: count - 1, on: true }]
        for (let seat = 0; seat < count; seat++) entries.push(
          { kind: 'commander-damage', seat, from: seat % 2 ? seat - 1 : (seat + 1) % count, commander: 0, delta: 12 },
          { kind: 'poison', seat, delta: 3 },
          { kind: 'counter', seat, counter: seat % 2 ? 'treasure' : 'energy', delta: 7 },
          { kind: 'commander-tax', seat, commander: 0, delta: 4 },
        )
        await changeGame(page, { entries })
      }
      for (let minute = 1; minute <= 20; minute++) {
        await page.clock.runFor(61_000)
        for (const size of SIZES) {
          await resize(page, size)
          await expectFits(page, `${label}${busy ? ', busy' : ''} at ${size.width}x${size.height}, after ${minute * 61} seconds`)
        }
      }
    }
  })
}

test('it wanders 1 pixel every 2 seconds, never while a finger is down, and what there is to tap stays in its place', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await amoledGame(page, 4)
  const taps = await tapAreas(page)
  const before = await wandering(page)
  await page.clock.runFor(2_000)
  const after = await wandering(page)
  const steps = before.flatMap((at, i) => [Math.abs(after[i][0] - at[0]), Math.abs(after[i][1] - at[1])])
  expect(Math.max(...steps)).toBeLessThanOrEqual(2)
  expect(steps.some(step => step > 0)).toBe(true)

  // A finger stays on a small field: nothing moves, however long it stays. Lifted, it opens the player window.
  const field = (await tile(page, 2).locator('.field').boundingBox())!
  const finger = { x: field.x + field.width / 2, y: field.y + field.height / 2, id: 1 }
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] })
  const held = await wandering(page)
  await page.clock.runFor(60_000)
  expect(await wandering(page)).toEqual(held)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] })
  await page.getByRole('dialog', { name: 'Player 3' }).getByRole('button', { name: 'Close' }).click()
  await page.clock.runFor(60_000)
  expect(await wandering(page)).not.toEqual(held)
  expect(await tapAreas(page)).toEqual(taps)
})

test('the sum of quick taps stands beside the number and catches no taps', async ({ page }) => {
  await amoledGame(page, 4)
  for (let tries = 0; tries < 40; tries++) {
    await tile(page, 1).getByRole('button', { name: "Increase Player 2's life" }).click({ position: { x: 5, y: 5 } })
    const delta = page.locator('[data-player-id="1"] .delta')
    await expect(delta).toBeVisible()
    const box = (await delta.boundingBox())!
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    // Whatever lies under it takes the tap: the half of the tile, never the sum itself.
    const under = await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y)!
      return { half: hit.matches('.half') ? (hit.classList.contains('plus') ? 'plus' : 'minus') : hit.tagName }
    }, at)
    expect(['plus', 'minus']).toContain(under.half)
    if (under.half === 'minus') {
      const shown = Number(await life(page, 1).textContent())
      await page.mouse.click(at.x, at.y)
      await expect(life(page, 1)).toHaveText(String(shown - 1))
      return
    }
    // The number stood in the other half: let it wander until the sum lies over the minus.
    await page.clock.runFor(120_000)
  }
  throw new Error('the sum never lay over the other half')
})

test('several fingers at once: each counts once, End turn works on the first tap, the menu comes back first', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await amoledGame(page, 4)
  // The clock stands still while fingers are down, so that a slow computer doesn't turn a tap into a hold (touch.spec.ts).
  await page.clock.pauseAt(new Date('2026-12-18T21:00:00'))
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 3, id }
  }
  const one = await finger("Decrease Player 1's life", 1)
  const two = await finger("Decrease Player 2's life", 2)
  const three = await finger("Increase Player 2's life", 3)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await expect(life(page, 0)).toHaveText('39')
  await expect(life(page, 1)).toHaveText('40')

  // A finger stays on a tile while another ends the turn, on the first tap, and the symbols beside it come back.
  await page.clock.runFor(6_000)
  const strip = page.getByRole('toolbar', { name: 'Game controls' })
  await expect(strip).not.toHaveClass(/awake/)
  const end = await finger('End turn 1', 4)
  await touch('touchStart', [one])
  await touch('touchStart', [one, end])
  await touch('touchEnd', [end])
  await expect(tile(page, 1)).toHaveClass(/turn/)
  await expect(strip).toHaveClass(/awake/)
  await touch('touchEnd', [one])
  await expect(life(page, 0)).toHaveText('38')

  // Hidden, the menu's first tap only brings it back; the next one opens it.
  await page.clock.runFor(6_000)
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveCSS('opacity', '0')
  const menu = await finger('Menu', 5)
  await touch('touchStart', [one])
  await touch('touchStart', [one, menu])
  await touch('touchEnd', [menu])
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveCSS('opacity', '1')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
  await touch('touchStart', [one, menu])
  await touch('touchEnd', [menu])
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  // The menu opened over the finger that stayed down: lifting it there is no tap.
  await touch('touchEnd', [one])
  await expect(life(page, 0)).toHaveText('38')
})

test('what nobody needs is hidden, and comes back for 5 seconds after a touch; warnings light the border for 5 seconds', async ({ page }) => {
  await amoledGame(page, 4)
  const name = tile(page, 2).locator('.name')
  await expect(name).toHaveCSS('opacity', '0')
  await expect(tile(page, 0).locator('.name')).toHaveCSS('opacity', '1')
  await expect(tile(page, 2).locator('.half span').first()).toHaveCSS('visibility', 'hidden')
  expect(await tile(page, 2).locator('.field').evaluate(el => getComputedStyle(el, '::after').content)).toBe('"•••"')
  await expect(tile(page, 2)).toHaveCSS('background-color', 'rgb(0, 0, 0)')

  // A touch brings the tile's name and its small field back.
  await tile(page, 2).getByRole('button', { name: "Increase Player 3's life" }).click()
  await expect(name).toHaveCSS('opacity', '1')
  await page.clock.runFor(5_500)
  await expect(name).toHaveCSS('opacity', '0')

  // From 15 to 14 life: the border lights up, then only the number keeps the colour.
  await changeGame(page, { entries: [{ kind: 'life', seat: 2, delta: -26 }] })
  await tile(page, 2).getByRole('button', { name: "Decrease Player 3's life" }).click()
  await expect(life(page, 2)).toHaveText('14')
  const glow = tile(page, 2).locator('.glow')
  await expect.poll(async () => Number(await glow.evaluate(el => getComputedStyle(el).opacity))).toBeGreaterThan(0.4)
  await page.clock.runFor(5_500)
  await expect.poll(async () => Number(await glow.evaluate(el => getComputedStyle(el).opacity))).toBe(0)
  await expect(life(page, 2)).toHaveCSS('color', 'rgb(255, 123, 114)')
})

// While the controls are awake the big button is its blue orb with its grey ring, the mark on the ring and the light on whoever's turn it is;
// once they sleep only its words are lit.
for (const { label, change, next } of [
  { label: '4 players', change: null, next: [1] },
  { label: 'Two-Headed Giant', change: { sides: [0, 1, 1, 0], life: 60 }, next: [1, 2] },
]) {
  test(`${label}: the big button, its ring, the mark and the light show while the controls are awake, and only its words once they sleep`, async ({ page }) => {
    await amoledGame(page, 4)
    if (change) await changeGame(page, change)
    const strip = page.getByRole('toolbar', { name: 'Game controls' })
    const middle = page.getByRole('button', { name: /^End turn/ })
    const menu = page.getByRole('button', { name: 'Menu' })
    const mark = strip.locator('.turnmark')
    /** The tiles that the light of the big button falls on, and how far it reaches (table.css: 1, or 2 with teams). */
    const lit = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.table .seat')].flatMap(seat => {
      const light = getComputedStyle(seat, '::before')
      return light.display !== 'none' && Number(light.opacity) > 0 ? [[Number(seat.dataset.playerId), light.getPropertyValue('--halo').trim()]] : []
    }))
    /** The tiles with the blue border (Settings › Border on active player, on at first). */
    const bordered = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.table .seat')].flatMap(seat => {
      const border = getComputedStyle(seat, '::after')
      return border.borderTopWidth === '3px' && Number(border.opacity) > 0 ? [[Number(seat.dataset.playerId), border.opacity]] : []
    }))
    const asleep = async () => {
      await expect(strip).not.toHaveClass(/awake/)
      await settled(page)
      await expect(middle).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(middle).toHaveCSS('color', 'rgb(127, 208, 240)') // the words stay, in blue
      await expect(menu).toHaveCSS('opacity', '0')
      await expect(strip.locator('.joins')).toHaveCSS('opacity', '0')
      // No ring, no mark, no light, no border.
      expect(await middle.evaluate(el => getComputedStyle(el).boxShadow)).toMatch(/^(none|rgba\(0, 0, 0, 0\) .*)$/)
      expect(await mark.evaluate(el => getComputedStyle(el).display === 'none' || getComputedStyle(el).opacity === '0')).toBe(true)
      expect(await lit()).toEqual([])
      expect(await bordered()).toEqual([])
    }
    const awake = async (seats: number[]) => {
      await expect(strip).toHaveClass(/awake/)
      await settled(page)
      await expect(middle).toHaveCSS('background-color', 'rgb(134, 208, 238)')
      await expect(menu).toHaveCSS('opacity', '1')
      await expect(strip.locator('.joins')).toHaveCSS('opacity', '1')
      await expect(middle).toHaveCSS('box-shadow', 'rgb(42, 42, 45) 0px 0px 0px 3px')
      await expect(mark).toBeVisible()
      await expect(mark).toHaveCSS('opacity', '1')
      expect(await lit()).toEqual(seats.map(seat => [seat, change ? '2' : '1']))
      expect(await bordered()).toEqual(seats.map(seat => [seat, '1']))
    }
    await asleep()

    // The turn passes: everything shows together, for 5 seconds.
    await middle.click()
    for (const seat of next) await expect(tile(page, seat)).toHaveClass(/turn/)
    await awake(next)
    await page.clock.runFor(5_500)
    await asleep()

    // A tap on the orbs brings them back the same way, and opens nothing.
    await menu.click()
    await awake(next)
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
    await page.clock.runFor(5_500)
    await asleep()
  })
}

test('the arrow to the second player in turn 1 shows when the game starts, then sleeps with the controls and comes back with them', async ({ page }) => {
  await amoledGame(page, 4)
  const [strip, arrow] = [page.getByRole('toolbar', { name: 'Game controls' }), page.locator('.table .turn-arrow')]
  await expect(strip).not.toHaveClass(/awake/)
  await expect(arrow).toHaveCSS('opacity', '1')
  await page.clock.runFor(6_500)
  await expect(arrow).toHaveCSS('opacity', '0')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(strip).toHaveClass(/awake/)
  await expect(arrow).toHaveCSS('opacity', '1')
  await page.clock.runFor(5_500)
  await expect(arrow).toHaveCSS('opacity', '0')
})

test('gravestones, the player window and the end screen work in AMOLED mode', async ({ page }) => {
  await amoledGame(page, 3)
  await knockOut(page, 1, 'Gave up')
  await expect(tile(page, 1).locator('.stone')).toBeVisible()
  await page.clock.runFor(5_500)
  await expect(tile(page, 1).locator('.epitaph')).toHaveCSS('visibility', 'hidden')
  await tile(page, 1).locator('.stone').click()
  await expect(tile(page, 1).getByRole('button', { name: 'Back in' })).toBeVisible()
  await tile(page, 1).getByRole('button', { name: 'Back in' }).click()
  await expect(life(page, 1)).toBeVisible()

  await knockOut(page, 1, 'Gave up')
  await knockOut(page, 2, 'Empty library')
  const end = page.locator('.end')
  await expect(end).toBeVisible()
  await expect(end).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  // Its chips stand out from the black in the raised grey (they were black on black, tester 2026-12-18).
  const chip = end.locator('.kit-chip:not([aria-pressed="true"])').first()
  await expect(chip).toHaveCSS('background-color', 'rgb(27, 27, 29)')
})

test('AMOLED mode off: everything stays in its place, the blue border too', async ({ page }) => {
  await pickByHand(page)
  await page.clock.install({ time: new Date('2026-12-18T20:00:00') })
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  expect(await amoled(page)).toBe(false)
  await turned(page)
  const before = await wandering(page)
  await page.clock.runFor(600_000)
  expect(await wandering(page)).toEqual(before)
  await expect(tile(page, 2).locator('.name')).toHaveCSS('opacity', '1')
  await expect(tile(page, 2).locator('.half span').first()).toHaveCSS('visibility', 'visible')
  expect(await tile(page, 0).evaluate(seat => [getComputedStyle(seat, '::after').borderTopWidth, getComputedStyle(seat, '::after').opacity])).toEqual(['3px', '1'])
})
