import { expect, test, type Page } from '@playwright/test'
import { resize, wideFont } from './fit.js'
import { openStart, passTurn, pickByHand, seatEveryone, startWith } from './helpers.js'
import { openSettingsTopic } from './phones.js'

/*
 * Planechase at the table (et-29): the window with the plane's text, the die and Planeswalk, facing whoever's turn it is; "Show card" in
 * the same window; the plane's name under End turn; Settings › Battlefield › Planechase. Scryfall is never reached: it answers with made-up
 * cards here, or not at all.
 */

test.use({ serviceWorkers: 'block' })

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const card = (name: string, type: string, text: string, set = 'opca') => ({
  object: 'card', id: `test-${name.replace(/\W/g, '-')}`, name, type_line: type, oracle_text: text, artist: 'Some Artist', set,
  image_uris: { normal: `https://cards.scryfall.io/normal/front/a/b/${name.replace(/\W/g, '-')}.jpg?1` },
})
/** Made-up cards: two planes and a phenomenon from the Anthology, and a plane only in March of the Machine. */
const CARDS = [
  card('Alpha Realm', 'Plane — Somewhere', 'When you planeswalk to Alpha Realm, each player draws a card.\nCreatures get +1/+1.\nWhenever chaos ensues, add {R}{G}.'),
  card('Odd Event', 'Phenomenon', 'When you encounter Odd Event, each player gains 2 life. (Then planeswalk away from this phenomenon.)'),
  card('Beta Expanse', 'Plane — Elsewhere', 'At the beginning of your upkeep, put a scroll counter on Beta Expanse.\nWhenever chaos ensues, remove all scroll counters from Beta Expanse.'),
  card('Gamma Shore', 'Plane — Nowhere', 'Lands tap for any colour.', 'moc'),
]

/**
 * Scryfall's answers: the cards and their pictures, or nothing (`online` false). The die and the deck's shuffle use `Math.random`, which
 * the test sets (`setRandom`): 0.999 keeps the order and rolls blank, 0.01 rolls chaos, 0.2 planeswalk.
 */
async function scryfall(page: Page, online = true, cards = CARDS) {
  await page.addInitScript(() => {
    ;(window as unknown as { random: number }).random = 0.999
    Math.random = () => (window as unknown as { random: number }).random
  })
  if (!online) return
  await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { object: 'list', has_more: false, data: cards } }))
  await page.route('https://cards.scryfall.io/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }))
}
const setRandom = (page: Page, value: number) => page.evaluate(value => ((window as unknown as { random: number }).random = value), value)

/** A game of `count` with Planechase, seat 0 first. */
async function planechaseGame(page: Page, count = 4, online = true) {
  await pickByHand(page)
  await openStart(page, count)
  await seatEveryone(page, count)
  await page.getByRole('button', { name: 'Planechase' }).click()
  // Switched on, it asks Scryfall for the cards (never as the game starts).
  if (online) await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-planes') !== null)).toBe(true)
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  await expect(page.locator('[data-player-id="0"]')).toHaveClass(/turn/)
}

const window_ = (page: Page) => page.getByRole('dialog', { name: 'Planechase' })
const die = (page: Page) => window_(page).getByRole('button', { name: /^Roll the planar die/ })
/** The window's turn and the big button's words' turn, which face the active player. */
const turnOf = (page: Page) => page.locator('.pc').evaluate(box => box.style.getPropertyValue('--turn'))
const faceOf = (page: Page) => page.locator('.table .middle').evaluate(button => button.style.getPropertyValue('--face'))
/** After a roll or a planeswalk, taps on it do nothing for 0.6 s (a bounce). */
const settle = (page: Page) => page.waitForTimeout(600)

test('the window shows the plane, rolls the die at its cost, planeswalks and goes back, facing whoever’s turn it is', async ({ page }) => {
  await scryfall(page)
  await planechaseGame(page)
  // O3: the plane under End turn.
  await expect(page.getByRole('button', { name: /^End turn/ })).toContainText('Alpha Realm')

  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(window_(page)).toContainText('Creatures get +1/+1.')
  expect(await turnOf(page)).toBe(await faceOf(page))
  // Mana as our own letter tokens.
  await expect(window_(page).locator('.token').filter({ hasText: 'R' })).toBeVisible()

  await expect(die(page)).toHaveAccessibleName('Roll the planar die, free')
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled blank')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 1')
  await settle(page)
  await setRandom(page, 0.01)
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled chaos')
  await expect(window_(page).locator('p.marked')).toHaveAttribute('data-part', 'chaos')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 2')
  await settle(page)

  // Planeswalk: to the phenomenon, and back.
  await window_(page).getByRole('button', { name: 'Planeswalk' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Odd Event' })).toBeVisible()
  await expect(window_(page)).toContainText('do what it says, then go on to the next plane')
  await window_(page).getByRole('button', { name: 'Back to Alpha Realm' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 2')
  await window_(page).getByRole('button', { name: 'Planeswalk' }).click()
  await settle(page)
  await window_(page).getByRole('button', { name: 'Done: next plane' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Beta Expanse' })).toBeVisible()
  // The arriving line is marked just after a planeswalk; Beta Expanse has none, but it counts its scroll counters.
  await window_(page).getByRole('button', { name: /scroll counters/ }).click()
  await expect(window_(page).getByRole('button', { name: /scroll counter/ })).toHaveText('1scroll counter')

  // The arrows turn it to another side.
  const before = await turnOf(page)
  await window_(page).getByRole('button', { name: 'Turn to another side' }).click()
  expect(await turnOf(page)).not.toBe(before)

  // End turn starts the die again from free, and the window opens facing the next player.
  await window_(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: /^End turn/ })).toContainText('Beta Expanse')
  await passTurn(page)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, free')
  expect(await turnOf(page)).toBe(await faceOf(page))

  // A reload keeps the deck with the running game.
  await page.reload()
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Beta Expanse' })).toBeVisible()
  await expect(window_(page).getByRole('button', { name: /scroll counter/ })).toHaveText('1scroll counter')
})

test('"Show card" fills the same window with the picture; a tap on it or beside it goes back to the text', async ({ page }) => {
  await scryfall(page)
  await planechaseGame(page)
  await page.getByRole('button', { name: 'Planechase' }).click()
  const box = (await page.locator('.pc').boundingBox())!
  await window_(page).getByRole('button', { name: 'Show card' }).click()
  await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
  await expect(window_(page)).toContainText('Art by Some Artist, from Scryfall')
  expect(await page.locator('.pc').boundingBox()).toEqual(box)
  await window_(page).getByRole('button', { name: 'Back to the text' }).click()
  await expect(die(page)).toBeVisible()
  await window_(page).getByRole('button', { name: 'Show card' }).click()
  await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
  // Beside the window: one layer back, to the text; again: closed.
  await page.mouse.click(4, 4)
  await expect(die(page)).toBeVisible()
  await page.mouse.click(4, 4)
  await expect(window_(page)).toBeHidden()
  // The picture was kept on this phone.
  expect(await page.evaluate(async () => (await (await caches.open('deck-atlas-planes')).keys()).length)).toBe(1)
})

/** A plane with a long text, which doesn't fit the window, after Alpha Realm's three short lines. */
const LONG = card('Long Expanse', 'Plane — Elsewhere', Array.from({ length: 8 }, (_, i) =>
  `At the beginning of upkeep ${i + 1}, each player puts a scroll counter on each creature they control, then draws a card for each creature with three or more.`).join('\n'))

for (const count of [2, 4]) {
  test(`the window keeps its size for a short plane, a long one and Show card; Show card is under the text (et-39, et-46, ${count} players)`, async ({ page }) => {
    await scryfall(page, true, [CARDS[0], LONG])
    await planechaseGame(page, count)
    await page.getByRole('button', { name: 'Planechase' }).click()
    await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
    const box = (await page.locator('.pc').boundingBox())!
    // Measured in the window's own frame (offsets), which it turns as a whole: standing (2 players) or on a long side (4).
    const layout = () => page.locator('.pc').evaluate(pc => {
      const [text, show, body, actions] = ['.text', '.show', '.body', '.actions'].map(selector => pc.querySelector<HTMLElement>(selector)!)
      const side = pc.classList.contains('side')
      const buttons = [...actions.querySelectorAll('button')].map(button => [button.textContent!.trim(), button.offsetLeft, button.offsetTop])
      // The room left under the text's box and Show card: to the window's end beside the buttons, or to the buttons under it.
      const free = (side ? body.offsetTop + body.offsetHeight : actions.offsetTop) - (show.offsetTop + show.offsetHeight)
      // Show card right under the text's box, at its start.
      const under = [show.offsetTop - (text.offsetTop + text.offsetHeight), show.offsetLeft - text.offsetLeft]
      return { side, free, under, scrolls: text.scrollHeight > text.clientHeight + 1, buttons }
    })
    // A short text: its box ends with it, the window stays as it is.
    const short = await layout()
    expect(short.free).toBeGreaterThan(40)
    expect(short.scrolls).toBe(false)
    expect(short.side).toBe(count === 4)
    expect(short.under).toEqual([4, 0])
    // Roll and Planeswalk in one row, standing; in one column, on a long side.
    expect(short.buttons.map(([words]) => words)).toEqual(['Roll · free', 'Planeswalk'])
    for (const [, left, top] of short.buttons) short.side ? expect(left).toBe(short.buttons[0][1]) : expect(top).toBe(short.buttons[0][2])

    await window_(page).getByRole('button', { name: 'Show card' }).click()
    await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
    expect(await page.locator('.pc').boundingBox()).toEqual(box)
    // A tap on the picture's empty room goes one layer back, to the text.
    const picture = (await window_(page).getByRole('button', { name: 'Back to the text' }).boundingBox())!
    const image = (await page.locator('.pc img').boundingBox())!
    expect(Math.max(image.x - picture.x, image.y - picture.y)).toBeGreaterThan(8)
    if (image.y - picture.y > 8) await page.mouse.click(picture.x + picture.width / 2, picture.y + 4)
    else await page.mouse.click(picture.x + 4, picture.y + picture.height / 2)
    await expect(die(page)).toBeVisible()

    await window_(page).getByRole('button', { name: 'Planeswalk' }).click()
    await expect(window_(page).getByRole('heading', { name: 'Long Expanse' })).toBeVisible()
    expect(await page.locator('.pc').boundingBox()).toEqual(box)
    // A long text fills the room there is and scrolls; the buttons stay where they were.
    const long = await layout()
    expect(long.free).toBeLessThanOrEqual(10)
    expect(long.under).toEqual([4, 0])
    expect(long.scrolls).toBe(true)
    expect(long.buttons).toEqual(short.buttons)
  })
}

test('offline with nothing kept: the window says so, and the die still rolls', async ({ page }) => {
  await scryfall(page, false)
  await planechaseGame(page, 4, false)
  await expect(page.getByRole('button', { name: /^End turn/ })).toHaveText(/End turn$/)
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page)).toContainText('No plane cards on this phone')
  await expect(window_(page).getByRole('button', { name: 'Planeswalk' })).toHaveCount(0)
  await die(page).click()
  await expect(window_(page).getByRole('status')).toHaveText('Rolled blank')
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 1')
})

test('Settings › Battlefield › Planechase: the sets, Download planes, Remove pictures, Refresh', async ({ page }) => {
  await scryfall(page)
  await openStart(page, 2)
  await openSettingsTopic(page, 'Battlefield')
  await page.getByRole('button', { name: 'Planechase Anthology' }).click()
  await expect(page.getByRole('heading', { name: 'Planechase', level: 2 })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Planechase Anthology' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('3 cards · 0 pictures kept')).toBeVisible()
  await expect(page.getByText(/^Fetched today/)).toBeVisible()

  await page.getByRole('button', { name: 'Download planes' }).click()
  await expect(page.getByText(/3 cards · all pictures kept/)).toBeVisible()
  await page.getByRole('button', { name: 'Remove pictures' }).click()
  await expect(page.getByText('3 cards · 0 pictures kept')).toBeVisible()

  await page.getByRole('switch', { name: 'March of the Machine Commander' }).click()
  await expect(page.getByText('4 cards · 0 pictures kept')).toBeVisible()
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(page.getByRole('button', { name: 'Refresh' })).toBeEnabled()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Planechase/ })).toContainText('2 sets')
})

test('with burn-in protection: the plane’s name only while the controls are awake, no picture, and the window closes itself after a minute', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-18T20:00:00') })
  await page.addInitScript(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: true })))
  await scryfall(page)
  await planechaseGame(page)
  const name = page.locator('.table .middle .plane')
  await page.clock.runFor(6000)
  await expect(name).toBeHidden()
  // The first tap only brings the controls back, with the name; the second opens the window.
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(name).toHaveText('Alpha Realm')
  await expect(window_(page)).toBeHidden()
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  await expect(window_(page).getByRole('button', { name: 'Show card' })).toHaveCount(0)
  await page.clock.runFor(50_000)
  await expect(window_(page)).toBeVisible()
  await page.clock.runFor(12_000)
  await expect(window_(page)).toBeHidden()
})

/** Norman's phone and two others (et-46), each also at Chrome's zoom of 150 and 200 %, which makes the page that much smaller. */
const PHONES = [{ width: 412, height: 915 }, { width: 390, height: 844 }, { width: 360, height: 640 }].flatMap(({ width, height }) =>
  [1, 1.5, 2].map(zoom => ({ width: Math.round(width / zoom), height: Math.round(height / zoom), label: `${width}x${height} at ${zoom * 100} %` })))

for (const count of [2, 3, 4, 5, 6]) {
  test(`the die and Planeswalk are tiles alike, neither squeezed nor too big, on every side and phone (et-46, ${count} players)`, async ({ page }) => {
    test.setTimeout(120_000)
    await wideFont(page)
    await scryfall(page)
    await planechaseGame(page, count)
    for (const phone of PHONES) {
      await resize(page, phone)
      await page.getByRole('button', { name: 'Planechase' }).click()
      const sides = new Set<string>()
      for (let turned = 0; turned < 4; turned++) {
        const turn = await turnOf(page)
        if (!sides.has(turn)) {
          sides.add(turn)
          // Measured in the window's own frame, which it turns as a whole; the words in the glyphs' own lines.
          const [roll, walk] = await window_(page).locator('.tile').evaluateAll((tiles: HTMLElement[]) => tiles.map(tile => {
            const words = tile.querySelector('small')!
            return { width: tile.offsetWidth, height: tile.offsetHeight, wide: words.scrollWidth - words.clientWidth,
              lines: Math.round(words.offsetHeight / parseFloat(getComputedStyle(words).lineHeight)), text: words.textContent }
          }))
          const label = `${count} players, ${phone.label}, turned ${turn}`
          expect([roll.text, walk.text], label).toEqual(['Roll · free', 'Planeswalk'])
          expect(walk, label).toMatchObject({ width: roll.width, height: roll.height })
          expect(roll.width, label).toBeGreaterThanOrEqual(104)
          expect(roll.width, label).toBeLessThanOrEqual(144)
          expect(roll.height, label).toBe(96)
          for (const tile of [roll, walk]) {
            expect(tile.wide, label).toBeLessThanOrEqual(0)
            expect(tile.lines, label).toBeLessThanOrEqual(2)
          }
        }
        await window_(page).getByRole('button', { name: 'Turn to another side' }).click()
      }
      await window_(page).getByRole('button', { name: 'Close' }).click()
    }
  })
}

test('"Show card" is a blue link under the text, no button (et-46)', async ({ page }) => {
  await scryfall(page)
  await planechaseGame(page, 2)
  await page.getByRole('button', { name: 'Planechase' }).click()
  const show = window_(page).getByRole('button', { name: 'Show card' })
  await expect(show).toHaveText('Show card')
  const look = await show.evaluate(link => {
    const style = getComputedStyle(link)
    const strong = getComputedStyle(link.closest('.pc')!).getPropertyValue('--strong')
    const probe = document.createElement('i')
    probe.style.color = strong
    link.append(probe)
    const blue = getComputedStyle(probe).color
    probe.remove()
    return { color: style.color === blue, fill: style.backgroundColor, frame: [style.borderStyle, style.boxShadow, style.outlineStyle] }
  })
  expect(look).toEqual({ color: true, fill: 'rgba(0, 0, 0, 0)', frame: ['none', 'none', 'none'] })
  await show.click()
  await expect(page.locator('.pc img[alt="Alpha Realm"]')).toBeVisible()
  await window_(page).getByRole('button', { name: 'Back to the text' }).click()
  await expect(show).toBeVisible()
})

/** What the table shows: every life total, whose turn it is, and the windows open. */
const tableNow = (page: Page) => page.evaluate(() => ({
  lives: [...document.querySelectorAll('[data-life-total]')].map(total => total.textContent),
  turn: document.querySelector('.table [data-player-id].turn')?.getAttribute('data-player-id'),
  dialogs: document.querySelectorAll('[role="dialog"]').length,
}))

for (const [count, size] of [[2, { width: 412, height: 915 }], [4, { width: 412, height: 915 }], [4, { width: 360, height: 640 }], [5, { width: 390, height: 844 }]] as const) {
  test(`a tap on the table beside the window closes it and does nothing there; a tap in its empty room does nothing (et-46, ${count} players, ${size.width}x${size.height})`, async ({ page }) => {
    await page.setViewportSize(size)
    await scryfall(page)
    await planechaseGame(page, count)
    const before = await tableNow(page)
    // Beside each of the window's four edges, on the tiles and the strip; by touch, so that the browser's click follows.
    for (const spot of ['above', 'below', 'left', 'right'] as const) {
      await page.getByRole('button', { name: 'Planechase' }).click()
      const box = (await page.locator('.pc').boundingBox())!
      const x = { above: box.x + box.width / 2, below: box.x + box.width / 2, left: box.x / 2, right: (box.x + box.width + size.width) / 2 }[spot]
      const y = { above: box.y / 2, below: (box.y + box.height + size.height) / 2, left: box.y + box.height / 2, right: box.y + box.height / 2 }[spot]
      await page.touchscreen.tap(x, y)
      await expect(window_(page), spot).toBeHidden()
      // Long enough for a hold or the click after the tap to have done something.
      await page.waitForTimeout(700)
      expect(await tableNow(page), spot).toEqual({ ...before, dialogs: 0 })
    }
    // The window's empty room, between the text and the buttons (standing) or under Show card (on a long side).
    await page.getByRole('button', { name: 'Planechase' }).click()
    const room = await page.locator('.pc').evaluate(pc => {
      const show = pc.querySelector('.show')!.getBoundingClientRect()
      const actions = pc.querySelector('.actions')!.getBoundingClientRect()
      const side = pc.classList.contains('side')
      // Turned a quarter, the window's "down" is the screen's left or right; 30 px past Show card, away from the text.
      const turn = parseFloat(pc.style.getPropertyValue('--turn'))
      if (!side) return { x: (show.left + actions.right) / 2, y: (show.bottom + actions.top) / 2 }
      return { x: turn > 0 ? show.left - 30 : show.right + 30, y: show.top + show.height / 2 }
    })
    await page.touchscreen.tap(room.x, room.y)
    await page.waitForTimeout(700)
    await expect(window_(page)).toBeVisible()
    await expect(die(page)).toHaveAccessibleName('Roll the planar die, free')
    await expect(window_(page).getByRole('heading', { name: 'Alpha Realm' })).toBeVisible()
  })
}

test('two fingers at once on the die or on Planeswalk act once (et-46)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await scryfall(page)
  await planechaseGame(page, 4)
  await page.getByRole('button', { name: 'Planechase' }).click()
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const twoFingers = async (name: RegExp) => {
    const box = (await window_(page).getByRole('button', { name }).boundingBox())!
    const one = { x: box.x + box.width / 2 - 10, y: box.y + box.height / 2 - 10, id: 1 }
    const two = { x: box.x + box.width / 2 + 10, y: box.y + box.height / 2 + 10, id: 2 }
    await touch('touchStart', [one])
    await touch('touchStart', [one, two])
    await touch('touchEnd', [one])
    await touch('touchEnd', [two])
  }
  await twoFingers(/^Roll the planar die/)
  await expect(die(page)).toHaveAccessibleName('Roll the planar die, costs 1')
  await settle(page)
  await twoFingers(/^Planeswalk$/)
  await expect(window_(page).getByRole('heading', { name: 'Odd Event' })).toBeVisible()
  await settle(page)
  await expect(window_(page).getByRole('heading', { name: 'Odd Event' })).toBeVisible()
})
