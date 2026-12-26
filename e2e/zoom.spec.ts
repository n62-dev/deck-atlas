import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { expectApart, expectFits, fitProblems, gameOn, homeBoxes, layoutProblems, resize, SIZES, unreachable, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { chooseGame, drawFirstAs, openStart, passTurn, pick, pickByHand, seatEveryone, startGame, startingLife, startWith } from './helpers.js'
import { openGroupRow, openTab, openTopic, phone, test } from './phones.js'
import { fakeScryfall, preferences } from './table-art.js'

/*
 * Chrome's own zoom, which a friend who needs bigger text uses (ZOOM_150 and ZOOM_200 in fit.ts; Norman, et-13 and et-17): at 150 % everything
 * is usable, at 200 % everything can be read (the life totals show) and every button can be reached, if need be by scrolling its window.
 */

test.use({ serviceWorkers: 'block' })

/** Names cut to fewer than about two letters: what shows of each is at least 1.8 em wide, or all of it. */
function cutNames(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll(names =>
    names.filter(name => name.clientWidth < Math.min(name.scrollWidth, 1.8 * parseFloat(getComputedStyle(name).fontSize))).map(name => name.textContent!)
  )
}

/** The − and + of the tiles whose middle lies under something else, such as the small field. */
const coveredSigns = (page: Page) => page.locator('.table .half span').evaluateAll(signs => signs.filter(sign => {
  const r = sign.getBoundingClientRect()
  return !sign.parentElement!.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
}).map(sign => sign.parentElement!.getAttribute('aria-label')))

/** The labels in the player window, of the counters and of the places in its table, that are cut short. */
const cutLabels = (page: Page) => page.locator('.pw .body small').evaluateAll(labels => labels.filter(label => label.scrollWidth > label.clientWidth).map(label => label.textContent))

/** A made-up plane with a long text and a counter, for Planechase's window. */
const PLANE = {
  id: 'test-plane', name: 'Realm of Many Words', type_line: 'Plane — Somewhere', artist: 'Some Artist', set: 'opca',
  image_uris: { normal: 'https://cards.scryfall.io/normal/front/a/b/test.jpg' },
  oracle_text: 'When you planeswalk to Realm of Many Words or at the beginning of your upkeep, put a word counter on Realm of Many Words, then you gain life equal to the number of word counters on it.\nWhen Realm of Many Words has ten or more word counters on it, planeswalk.\nWhenever chaos ensues, put a word counter on Realm of Many Words, then draw cards equal to the number of word counters on it.',
}

const NORMAL = { width: 412, height: 783 }

/** Where the life totals are too small to read. */
const lifeSizes = (page: Page) => page.locator('[data-life-total]').evaluateAll(totals => totals.map(total => parseFloat(getComputedStyle(total).fontSize)))

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players: the table fits at 150 %, and at 200 % shows life and every button`, async ({ page }) => {
    await wideFont(page)
    await pickByHand(page)
    await startGame(page, count)
    const look = async (state: string) => {
      await resize(page, ZOOM_150)
      await expectFits(page, `${count} players at 150 %, ${state}`)
      expect(await cutNames(page, '.table [data-player-name]'), `${count} players at 150 %, ${state}`).toEqual([])
      await resize(page, ZOOM_200)
      expect(Math.min(...(await lifeSizes(page))), `${count} players at 200 %, ${state}`).toBeGreaterThanOrEqual(18)
      // The halves of a tile are − and +: the whole half takes the tap, so its middle may lie under the life total or the small field.
      expect((await unreachable(page, '.table')).filter(problem => !/^(Increase|Decrease) /.test(problem)), `${count} players at 200 %, ${state}`).toEqual([])
      // It fits there too (A2-2, A2-3, et-32; the tiles at the ends, et-37): names of two letters or more, nothing on the life total, − and +
      // not covered, no orb on a small field.
      await expectFits(page, `${count} players at 200 %, ${state}`)
      expect(await cutNames(page, '.table [data-player-name]'), `${count} players at 200 %, ${state}`).toEqual([])
      expect(await coveredSigns(page), `${count} players at 200 %, ${state}`).toEqual([])
      await resize(page, { width: 412, height: 783 })
    }
    await look('nobody chosen yet')
    await pick(page, 0)
    if (count > 2) {
      await look('who is second')
      await pick(page, 1)
    }
    await look('game on')
    for (let turn = 1; turn < count; turn++) {
      await passTurn(page)
      await look(`seat ${turn}'s turn`)
    }
  })
}

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players with 120 life at 150 % and 200 %: three digits keep clear of − and + (et-37)`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, count)
    await startingLife(page, 120)
    await expect(page.locator('[data-life-total]').first()).toHaveText('120')
    for (const [zoom, size] of [['150 %', ZOOM_150], ['200 %', ZOOM_200]] as const) {
      await resize(page, size)
      await expectFits(page, `${count} players with 120 life at ${zoom}`)
      expect(await coveredSigns(page), `${count} players with 120 life at ${zoom}`).toEqual([])
    }
  })
}

for (const count of [3, 4, 5, 6]) {
  test(`${count} players with turn order balance at 150 % and 200 %: the table fits with scry and mana, whoever goes first (et-33, et-38)`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, count)
    for (let first = 0; first < count; first++) {
      await gameOn(page, first, 'clockwise', true)
      for (const [zoom, size] of [['150 %', ZOOM_150], ['200 %', ZOOM_200]] as const) {
        await resize(page, size)
        // Everything fits, scry and mana too (et-38: at 200 % they are half their size beside the slim bar and at the ends), and the names
        // keep two letters or more.
        expect(await fitProblems(page), `${count} players at ${zoom}, seat ${first} first`).toEqual([])
        expect(await cutNames(page, '.table [data-player-name]'), `${count} players at ${zoom}, seat ${first} first`).toEqual([])
        await resize(page, NORMAL)
      }
    }
  })
}

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players: a long plane's name stays on the big button at every phone size, 150 % and 200 %, every turn (R2-1, R2-3, et-38)`, async ({ page }) => {
    await wideFont(page)
    await pickByHand(page)
    await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { has_more: false, data: [PLANE] } }))
    await openStart(page, count)
    await seatEveryone(page, count)
    await page.getByRole('button', { name: 'Planechase' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-planes') !== null)).toBe(true)
    await page.getByRole('button', { name: 'Start game' }).click()
    await startWith(page, 0)
    await expect(page.locator('.table .middle .plane')).toHaveText(PLANE.name)
    for (let turn = 0; turn < count; turn++) {
      for (const size of [...SIZES, ZOOM_150, ZOOM_200]) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${size.width}x${size.height}, turn ${turn + 1}`)
      }
      await passTurn(page)
    }
  })
}

test.describe('with commander art', () => {
  test.use(preferences({ oled: false, commanderArt: true }))
  for (const count of [2, 3, 4, 5, 6]) {
    test(`${count} players: the table fits at 150 % and 200 % with the artist's line, whoever goes first (et-38)`, async ({ page }) => {
      await wideFont(page)
      await fakeScryfall(page)
      await startGame(page, count)
      for (let first = 0; first < count; first++) {
        await gameOn(page, first, 'clockwise', false)
        await expect(page.locator('.table .seat .artist')).toHaveCount(count)
        for (const [zoom, size] of [['150 %', ZOOM_150], ['200 %', ZOOM_200]] as const) {
          await resize(page, size)
          await expectFits(page, `${count} players with art at ${zoom}, seat ${first} first`)
          await resize(page, NORMAL)
        }
      }
    })
  }
})

for (const count of [2, 4, 6]) {
  test(`${count} players: the player window, the menu, who won, Planechase and the end screen can be used at 150 % and 200 %`, async ({ page }) => {
    await wideFont(page)
    await pickByHand(page)
    await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { has_more: false, data: [PLANE] } }))
    await openStart(page, count)
    await seatEveryone(page, count)
    await page.getByRole('button', { name: 'Planechase' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-planes') !== null)).toBe(true)
    await page.getByRole('button', { name: 'Start game' }).click()
    await startWith(page, 0)
    for (const size of [ZOOM_150, ZOOM_200]) {
      const label = `${count} players at ${size === ZOOM_150 ? 150 : 200} %`
      await resize(page, size)
      for (const seat of [0, count - 1]) {
        await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
        expect(await unreachable(page, '.pw'), `${label}, the window of seat ${seat}`).toEqual([])
        // Its labels are whole (look-5), and where it scrolls, a fade at the end shows that there is more and a finger on a button scrolls it
        // too (et-32).
        expect(await cutLabels(page), `${label}, the window of seat ${seat}`).toEqual([])
        // Close is round, 44 px, and inside the window (et-37: a duel's window at 200 % squeezed it to an oval).
        const [close, window] = await Promise.all([page.locator('.pw').getByRole('button', { name: 'Close' }).boundingBox(), page.locator('.pw').boundingBox()])
        expect([close!.width, close!.height], `${label}, the window of seat ${seat}`).toEqual([44, 44])
        expect(Math.min(close!.x - window!.x, close!.y - window!.y, window!.x + window!.width - close!.x - 44, window!.y + window!.height - close!.y - 44),
          `${label}, the window of seat ${seat}`).toBeGreaterThanOrEqual(0)
        expect(await page.locator('.pw .body').evaluate(body => body.scrollHeight <= body.clientHeight ||
          (getComputedStyle(body, '::after').position === 'sticky' && getComputedStyle(body.querySelector('button')!).touchAction === 'manipulation')),
          `${label}, the window of seat ${seat}`).toBe(true)
        await page.locator('.pw').getByRole('button', { name: 'Close' }).click()
      }
      await page.getByRole('button', { name: 'Menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      expect(await unreachable(page, '.menu-box'), `${label}, the menu`).toEqual([])
      await menu.getByRole('button', { name: 'End game' }).click()
      expect(await unreachable(page, '.menu-box'), `${label}, who won`).toEqual([])
      // A low menu scrolls, also with a finger that slides on a button. A duel's menu isn't low.
      if (size === ZOOM_200 && count > 2) expect(await menu.getByRole('button', { name: 'Keep playing' }).evaluate(button => getComputedStyle(button).touchAction)).toBe('manipulation')
      await menu.getByRole('button', { name: 'Keep playing' }).click()
      await menu.getByRole('button', { name: 'Close' }).click()
      // Planechase's window, with a plane's text (made-up cards), facing a long side and an end.
      await page.getByRole('button', { name: 'Planechase' }).click()
      const planes = page.locator('.pc')
      expect(await unreachable(page, '.pc'), `${label}, Planechase`).toEqual([])
      await planes.getByRole('button', { name: 'Turn to another side' }).click()
      expect(await unreachable(page, '.pc'), `${label}, Planechase turned`).toEqual([])
      await planes.getByRole('button', { name: 'Close' }).click()
      await page.getByRole('button', { name: 'Menu' }).click()
      await menu.getByRole('button', { name: 'End game' }).click()
      await menu.getByRole('button', { name: 'Player 1', exact: true }).click()
      // Until its first taps count (the shield in EndScreen.svelte).
      await expect(page.locator('.end:not(.shield)')).toBeVisible()
      expect(await unreachable(page, '.end'), `${label}, the end screen`).toEqual([])
      await page.getByRole('button', { name: 'Back to game' }).click()
      await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
    }
  })
}

/** The seats' names that lie partly under the round "first?" button or the arrow to the second player: what shows of a name, against the circle. */
const namesUnderTheDraw = (page: Page) => page.evaluate(() => {
  const discs = [...document.querySelectorAll('.start :is(.draw, .arrow)')].map(disc => {
    const r = disc.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }
  })
  return [...document.querySelectorAll('.start .seat .name')].filter(name => {
    const range = document.createRange()
    range.selectNodeContents(name)
    const [a, b] = [range.getBoundingClientRect(), name.getBoundingClientRect()]
    const [left, top, right, bottom] = [Math.max(a.left, b.left), Math.max(a.top, b.top), Math.min(a.right, b.right), Math.min(a.bottom, b.bottom)]
    return discs.some(({ x, y, r }) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) < r - 1)
  }).map(name => name.textContent)
})

for (const count of [2, 4, 6]) {
  test(`${count} players: the start screen can be used at 150 % and 200 %`, async ({ page }) => {
    await wideFont(page)
    await openStart(page, count)
    await seatEveryone(page, count)
    await resize(page, ZOOM_150)
    expect(await unreachable(page, '.start'), 'at 150 %').toEqual([])
    // The type of game and the seats' names aren't cut short, nor under "first?" (A2-4).
    expect(await page.locator('.start .what').evaluate(what => what.scrollWidth <= what.clientWidth)).toBe(true)
    expect(await cutNames(page, '.start .seat .name')).toEqual([])
    expect(await namesUnderTheDraw(page), 'at 150 %').toEqual([])
    await resize(page, ZOOM_200)
    expect(await unreachable(page, '.start'), 'at 200 %').toEqual([])
    // Each seat shows who sits there (A2-1).
    expect(await cutNames(page, '.start .seat .name'), 'at 200 %').toEqual([])
    expect(await namesUnderTheDraw(page), 'at 200 %').toEqual([])
    // The table of the last game (a mark for "same as last game" on each seat) with the first player chosen, which also shows each seat's
    // place in the turn order: the most a seat shows.
    await resize(page, NORMAL)
    await page.getByRole('button', { name: 'Start game' }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'End game' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Player 1', exact: true }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.locator('.start .seat .again')).toHaveCount(count)
    // Both ways round: counterclockwise the arrow once lay over two names (BACKLOG, 2026-12-19).
    for (const way of ['clockwise', 'counterclockwise'] as const) {
      await drawFirstAs(page, 0, way)
      for (const size of [ZOOM_150, ZOOM_200]) {
        await resize(page, size)
        expect(await namesUnderTheDraw(page), `${size.width}x${size.height}, first chosen, ${way}`).toEqual([])
        expect(await unreachable(page, '.start'), `${size.width}x${size.height}, first chosen, ${way}`).toEqual([])
      }
    }
  })
}

for (const count of [3, 4, 5, 6]) {
  test(`${count} players at 200 %: one row on top, and each seat shows its deck, "same as last game" and its place, also with scry and mana (Norman, 2026-12-26)`, async ({ page }) => {
    await wideFont(page)
    await page.addInitScript(() => localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: false, turnOrderBalance: true })))
    await openStart(page, count)
    await seatEveryone(page, count)
    await page.getByRole('button', { name: 'Start game' }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'End game' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Player 1', exact: true }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await resize(page, ZOOM_200)
    expect(new Set(await page.locator('.start .row > *').evaluateAll(boxes => boxes.map(box => box.getBoundingClientRect().y))).size).toBe(1)
    for (const way of ['clockwise', 'counterclockwise'] as const) for (let first = 0; first < count; first++) {
      await drawFirstAs(page, first, way)
      const label = `seat ${first + 1} first, ${way}`
      await expect(page.locator('.start .seat .pill')).toHaveCount(count)
      // Whole inside its tile, and not under the arrow.
      expect(await page.evaluate(() => {
        const arrow = document.querySelector('.start .arrow')!.getBoundingClientRect()
        return [...document.querySelectorAll('.start .seat')].flatMap(seat => {
          const tile = seat.getBoundingClientRect()
          return [...seat.querySelectorAll('.deck, .again svg, .pill')].filter(part => {
            const r = part.getBoundingClientRect()
            const near = Math.hypot(Math.max(r.left - arrow.x - 23, 0, arrow.x + 23 - r.right), Math.max(r.top - arrow.y - 23, 0, arrow.y + 23 - r.bottom)) < 21
            return near || r.left < tile.left || r.right > tile.right || r.top < tile.top || r.bottom > tile.bottom
          }).map(part => `${seat.getAttribute('data-seat')}: ${part.className} ${part.textContent}`)
        })
      }), label).toEqual([])
      expect(await namesUnderTheDraw(page), label).toEqual([])
    }
  })
}

/** Whether the arrow's middle lies on the line where the tiles of seats `one` and `two` meet (within 1 px), and not elsewhere on the screen. */
const arrowOnBorder = (page: Page, one: number, two: number) => page.evaluate(([one, two]) => {
  const box = (selector: string) => document.querySelector(`.start ${selector}`)!.getBoundingClientRect()
  const [a, b, arrow] = [box(`[data-seat="${one}"]`), box(`[data-seat="${two}"]`), box('.arrow')]
  const [x, y] = [arrow.x + arrow.width / 2, arrow.y + arrow.height / 2]
  const within = (v: number, low: number, high: number) => v >= Math.min(low, high) - 1 && v <= Math.max(low, high) + 1
  // One above the other: between the lower edge of the upper one and the upper edge of the lower one, where both reach across; else side by side.
  return Math.min(a.right, b.right) > Math.max(a.left, b.left)
    ? within(x, Math.max(a.left, b.left), Math.min(a.right, b.right)) && within(y, Math.min(a.bottom, b.bottom), Math.max(a.top, b.top))
    : within(y, Math.max(a.top, b.top), Math.min(a.bottom, b.bottom)) && within(x, Math.min(a.right, b.right), Math.max(a.left, b.left))
}, [one, two])

test('6 players at 150 %: the arrow lies on the line between the first and the second, every way round, clear of the names (OT2-1)', async ({ page }) => {
  await wideFont(page)
  await openStart(page, 6)
  await seatEveryone(page, 6)
  // Norman's phone and a 412 x 915 one, each at 150 %.
  for (const size of [ZOOM_150, { width: 275, height: 560 }]) {
    await resize(page, size)
    for (let first = 0; first < 6; first++) {
      for (const way of ['clockwise', 'counterclockwise'] as const) {
        await drawFirstAs(page, first, way)
        const second = (first + (way === 'clockwise' ? 1 : 5)) % 6
        const label = `${size.width}x${size.height}, seat ${first + 1} first, ${way}`
        await expect.poll(() => arrowOnBorder(page, first, second), label).toBe(true)
        expect(await namesUnderTheDraw(page), label).toEqual([])
      }
    }
  }
})

test('the Chronicle ranking shows the names at 150 % and 200 %', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
  await expect(page.locator('.rank b').first()).toBeVisible()
  for (const size of [ZOOM_150, ZOOM_200]) {
    await resize(page, size)
    expect(await cutNames(page, '.rank b'), `${size.width}x${size.height}`).toEqual([])
  }
})

/** At 150 % nothing in `scope` is cut or lies on something else; at 200 % every button there can be pressed, and the `names` in it show. */
async function usable(page: Page, scope: string, label: string, names?: string) {
  await resize(page, ZOOM_150)
  expect(await layoutProblems(page, scope), `${label} at 150 %`).toEqual([])
  await resize(page, ZOOM_200)
  expect(await unreachable(page, scope), `${label} at 200 %`).toEqual([])
  if (names) expect(await cutNames(page, `${scope} :is(${names})`), `${label} at 200 %`).toEqual([])
  await resize(page, NORMAL)
}

test('home at 150 % and 200 %: title, portals, their names and the last game on the screen and apart, every button reachable', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(page.locator('.home .last')).toBeVisible()
  for (const size of [ZOOM_150, ZOOM_200]) {
    await resize(page, size)
    // The device is round, so its box may touch the portals' boxes below its sides.
    expectApart((await homeBoxes(page)).filter(box => box.what !== 'the device'), size, `${size.width}x${size.height}`)
    expect(await unreachable(page, '.home'), `${size.width}x${size.height}`).toEqual([])
  }
})

test('the New game window at 100 %, 150 % and 200 %: turn order balance in at most two lines, and the line below it whole (OT2-4)', async ({ page }) => {
  await wideFont(page)
  await openStart(page, 6)
  await chooseGame(page, { players: 6 })
  await page.getByRole('button', { name: /^Type of game/ }).click()
  const window = page.getByRole('dialog', { name: 'New game' })
  for (const size of [NORMAL, ZOOM_150, ZOOM_200]) {
    await resize(page, size)
    const label = `${size.width}x${size.height}`
    await expect(window.locator('.check small'), label).toHaveText('4th scry 1 · 5th scry 2 · 6th 1 mana')
    await expect(window.locator('.check small'), label).toBeInViewport({ ratio: 1 })
    const title = await window.locator('.check span').evaluate(span => {
      const range = document.createRange()
      range.selectNodeContents(span.firstChild!)
      const lines = new Set([...range.getClientRects()].map(line => Math.round(line.top)))
      const small = span.querySelector('small')!
      return { lines: lines.size, whole: small.scrollHeight <= small.clientHeight && small.scrollWidth <= small.clientWidth }
    })
    expect(title.lines, label).toBeLessThanOrEqual(2)
    expect(title.whole, label).toBe(true)
    expect(await unreachable(page, '.new-game'), label).toEqual([])
  }
})

test('Atlas at 150 % and 200 %: the list, the map, a deck’s page, its form and the style', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await usable(page, '.atlas > .list', 'the list', '.deck b')

  // Nothing chosen: the triangle's corner names and the place of the card are apart, also scrolled to the end.
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
  await usable(page, '.atlas > .list', 'the map')
  for (const size of [ZOOM_150, ZOOM_200]) {
    await resize(page, size)
    for (const end of [false, true]) {
      await page.locator('.atlas > .list').evaluate((list, end) => list.scrollTo(0, end ? list.scrollHeight : 0), end)
      const covered = await page.evaluate(() => {
        const card = document.querySelector('.card-place')!.getBoundingClientRect()
        return [...document.querySelectorAll('.deck-map text')].filter(name => {
          const r = name.getBoundingClientRect()
          return r.left < card.right && card.left < r.right && r.top < card.bottom && card.top < r.bottom
        }).map(name => name.textContent)
      })
      expect(covered, `${size.width}x${size.height}, ${end ? 'scrolled to the end' : 'at the top'}`).toEqual([])
    }
  }
  await resize(page, NORMAL)

  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'List' }).click()
  await page.locator('.deck', { hasText: 'Thrasios' }).click()
  await usable(page, '.deck-page', 'a deck’s page', 'h2')
  await page.locator('.deck-page').getByRole('button', { name: 'Change the deck' }).click()
  await usable(page, 'section[aria-label="Change the deck"]', 'its form', 'h2')
  await page.getByRole('region', { name: 'Change the deck' }).getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.locator('.deck-page').getByRole('button', { name: 'Back', exact: true }).click()

  await page.getByRole('button', { name: '+ Deck' }).click()
  await usable(page, 'section[aria-label="New deck"]', 'a new deck', 'h2')
  await page.getByRole('region', { name: 'New deck' }).getByRole('textbox', { name: 'Commander', exact: true }).fill('Kraum, Ludevic’s Opus')
  await page.getByRole('button', { name: 'Add the style' }).click()
  await usable(page, 'section[aria-label="Style"]', 'the style', 'h2, .what b')
})

test('Settings at 150 % and 200 %, each page, also with a "?" open', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  await usable(page, '.settings', 'Settings')
  for (const [topic, help] of [['Battlefield', 'How turn order balance works'], ['Display', 'About burn-in protection'], ['About', ''], ['Group', 'About sharing by file']]) {
    if (topic === 'Group') await openGroupRow(page)
    else await openTopic(page, topic)
    await usable(page, '.settings', `Settings, ${topic}`)
    if (topic === 'Group') {
      await page.getByRole('button', { name: 'Admin', exact: true }).click()
      await usable(page, '.settings', 'Settings, the admin panel')
      await page.getByRole('button', { name: 'Guide' }).click()
      await usable(page, '.settings', 'Settings, the admin’s guide')
      await page.getByRole('button', { name: 'You get a new phone' }).click()
      await usable(page, '.settings', 'Settings, a case of the guide')
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByRole('button', { name: 'Add a device' }).click()
      await usable(page, '.settings', 'Settings, adding a device')
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByRole('button', { name: 'Back', exact: true }).click()
    }
    if (topic === 'Display') {
      await page.getByRole('switch', { name: 'Burn-in protection' }).click()
      await usable(page, '.settings', 'Settings, Display with burn-in protection')
    }
    if (help) {
      await page.getByRole('button', { name: help }).click()
      await usable(page, '.help-panel', help)
      await page.mouse.click(2, 2)
      await expect(page.getByRole('dialog', { name: help })).toBeHidden()
    }
    if (topic === 'Battlefield') {
      await page.getByRole('button', { name: /^Type of game/ }).click()
      await usable(page, '.settings', 'Settings, the types of game')
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByRole('button', { name: /^Planechase/ }).click()
      await usable(page, '.settings', 'Settings, Planechase')
    }
    await openTab(page, 'Settings')
  }
})

test('Chronicle at 150 % and 200 %: the ranking of decks, a player’s page and the games', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
  const show = (name: string) => page.getByRole('group', { name: 'Show' }).getByRole('button', { name }).click()
  await show('Decks')
  await usable(page, '.chronicle .ranking', 'the ranking of decks', '.rank b')
  // The "?" by the ranking (et-42), and "Other" with its rows folded: nobody in FRIDAY has 5 games, so it opened by itself.
  await page.getByRole('button', { name: 'About the win rate' }).click()
  await usable(page, '.help-panel', 'About the win rate')
  await page.mouse.click(2, 2)
  await page.locator('.other summary').click()
  await expect(page.locator('.other')).not.toHaveAttribute('open')
  await usable(page, '.chronicle .ranking', 'the ranking with "Other" folded', '.count, summary')
  await show('Players')
  await page.locator('[data-player="players/wren"]').click()
  await usable(page, 'section[aria-label="Player"]', 'a player’s page', '.rank b, .vs b, h2')
  await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Back', exact: true }).click()
  await show('Games')
  await page.locator('.night-head').first().click()
  await usable(page, '.chronicle .ranking', 'the games', '.night-head b, .game b')
})
