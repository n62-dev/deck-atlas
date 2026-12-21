import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records, type Mix } from './atlas-group.js'
import { clearFilters, pickFilter } from './filters.js'
import { expectNoPageOverflow } from './helpers.js'
import { phone, test } from './phones.js'

/* The triangle map in Atlas, with a made-up group put straight into the phone's database. */

const showMap = (page: Page) => page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
const dots = (page: Page) => page.locator('.deck-map .dot')
const names = (page: Page) => page.locator('.deck-map .name')
const card = (page: Page) => page.getByRole('group', { name: 'Chosen deck' })
const which = (page: Page) => page.getByRole('group', { name: 'Select' })
/** The decks offered in "Select", without its ×. */
const offered = (page: Page) => which(page).locator('button.row')
/** The greyed example card in the chosen deck's place, before a tap (et-40). */
const hint = (page: Page) => page.locator('.card-place .example')
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })

/** The middle of the dot of these decks ("decks/3"), on the screen. */
async function dotOf(page: Page, decks: string) {
  const box = (await page.locator(`.deck-map .dot[data-decks="${decks}"] circle:not(.halo)`).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const tapAt = (page: Page, { x, y }: { x: number; y: number }) => page.touchscreen.tap(x, y)

/** Where the page is scrolled to: the window, and Atlas's own scrolling. */
const scrolled = (page: Page) => page.evaluate(() => [scrollX, scrollY, document.querySelector('.atlas .list')!.scrollTop])

const withLink = FRIDAY.map(record => (record.id === 'decks/0' ? { ...record, deckUrl: 'https://moxfield.com/decks/example' } : record))

test('the map shows what the search and filters found, with names only then; a greyed example card until a tap, and no line for decks without a style', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await showMap(page)
  await expect(dots(page)).toHaveCount(7)
  await expect(page.locator('.found-decks')).toHaveCount(0)
  // The decks without a style are only in the list's "Other" (et-40).
  await expect(page.getByText(/not on the map/)).toHaveCount(0)
  await expect(names(page)).toHaveCount(0)
  // The example card shows what a tap brings: an empty square and two grey lines, greyed out.
  await expect(hint(page)).toBeVisible()
  await expect(hint(page).locator('b')).toHaveText('Commander name')
  await expect(hint(page).locator('small')).toHaveText('Owner · Style')
  await expect(hint(page).locator('.art')).toBeVisible()
  expect(Number(await hint(page).evaluate(card => getComputedStyle(card).opacity))).toBeLessThan(1)
  await expect(page.getByText('Tap a dot', { exact: true })).toHaveCount(0)
  await expectNoPageOverflow(page)

  await pickFilter(page, 'Player', 'Wren')
  await expect(page.locator('.deck-map .dot.faded')).toHaveCount(5)
  await expect(names(page)).toHaveText(['Atraxa', 'Krenko'])

  await clearFilters(page)
  await expect(names(page)).toHaveCount(0)
  await expect(page.locator('.deck-map .dot.faded')).toHaveCount(0)
  // The list shows the same search.
  await pickFilter(page, 'Style', 'Control')
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'List' }).click()
  await expect(page.locator('.deck:visible b')).toHaveText(['Kess'])
})

test('a tap picks the dot within 24 pixels, close ones ask "Select", and the card opens the deck page', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, withLink)
  await showMap(page)

  // Not quite on it: 24 pixels around count.
  const kess = await dotOf(page, 'decks/3')
  await tapAt(page, { x: kess.x + 10, y: kess.y + 10 })
  await expect(card(page)).toContainText('Kess')
  await expect(card(page)).toContainText('Kess, Dissident Mage')
  await expect(card(page)).toContainText('Tobin · Control · B4')
  await expect(names(page)).toHaveText(['Kess'])
  await expect(card(page).getByRole('link')).toHaveCount(0)

  // Nothing near: nothing changes (Norman, 2026-12-18); the card's × lets go of the deck.
  const map = (await page.locator('.deck-map').boundingBox())!
  await tapAt(page, { x: map.x + 6, y: map.y + 6 })
  await expect(card(page)).toContainText('Kess')
  await card(page).getByRole('button', { name: 'Close' }).tap()
  await expect(hint(page)).toBeVisible()
  await expect(names(page)).toHaveCount(0)

  // Krenko and Edgar lie close together.
  await tapAt(page, await dotOf(page, 'decks/0'))
  await expect(offered(page)).toHaveText([/Edgar\s*Isolde · Aggro/, /Krenko\s*Wren · Aggro/])
  await which(page).getByRole('button', { name: /Krenko/ }).click()
  await expect(card(page)).toContainText('Wren · Aggro · B3')
  await expect(card(page).getByRole('link', { name: 'Deck list' })).toHaveAttribute('href', 'https://moxfield.com/decks/example')

  await card(page).getByRole('button', { name: /Krenko/ }).click()
  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await expect(card(page)).toContainText('Krenko')
  await expect(dots(page)).toHaveCount(7)
})

test('the card names a deck once when its name is its commander, with owner and style below', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Wren'], [['Wren', 'Zurgo Bellstriker', 'Zurgo Bellstriker', [60, 0, 0, 40], null]], []))
  await showMap(page)
  await tapAt(page, await dotOf(page, 'decks/0'))
  await expect(card(page).locator('.what > *')).toHaveText(['Zurgo Bellstriker', 'Wren · Aggro'])
})

test('decks on exactly the same spot are one bigger dot with their number', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Wren', 'Tobin'], [
    ['Wren', 'Krenko, Mob Boss', '', [50, 20, 10, 20], 3],
    ['Tobin', 'Edgar Markov', '', [50, 20, 10, 20], 3],
    // Another way to the same spot: midrange pulls like a third on each corner.
    ['Tobin', 'Kess, Dissident Mage', '', [40, 10, 0, 50], 3],
    ['Wren', 'Atraxa, Praetors’ Voice', '', [0, 10, 70, 20], 3],
  ], []))
  await showMap(page)
  await expect(dots(page)).toHaveCount(2)
  await expect(page.locator('.deck-map .count')).toHaveText('3')
  await pickFilter(page, 'Player', 'Tobin')
  await expect(names(page)).toHaveText(['3 decks'])
  // By name: Edgar, Kess, Krenko.
  await tapAt(page, await dotOf(page, 'decks/1 decks/2 decks/0'))
  await expect(offered(page)).toHaveCount(3)
})

/** 60 decks, spread out, so that the map is crowded. */
function many() {
  const players = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn']
  const decks = Array.from({ length: 60 }, (_, index): [string, string, string, Mix | null, number | null] => {
    const [aggro, control, combo] = [(index * 37) % 40, (index * 53) % 30, (index * 11) % 30]
    return [players[index % 6], `Commander ${index + 1}, the Long-Named`, '', index % 7 === 6 ? null : [aggro, control, combo, 100 - aggro - control - combo], 3]
  })
  return records(players, decks, [])
}

test('a tap never moves the page, also on a small phone where the chosen deck’s card stays above the bottom edge', async ({ browser }) => {
  const page = await phone(browser)
  // Low enough that the map (at least 160 px there, et-44) and its card go on below the screen; since the chip rows went (et-45), lower
  // than 480.
  await page.setViewportSize({ width: 360, height: 400 })
  await groupWith(page, many())
  await showMap(page)
  const list = page.locator('.atlas .list')
  const bottom = async () => (await list.boundingBox())!.y + (await list.boundingBox())!.height

  // At the top the map goes on below the screen, and so does "Tap a dot", which doesn't lie over the triangle (et-17).
  expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true)
  const placeBottom = async () => {
    const place = (await page.locator('.card-place').boundingBox())!
    return place.y + place.height
  }
  expect(await placeBottom()).toBeGreaterThan(await bottom())
  const before = await scrolled(page)
  // The highest dot; once chosen, its card stays just above the bottom edge.
  const tops = await Promise.all((await page.locator('.deck-map .dot circle:not(.halo)').all()).map(dot => dot.boundingBox()))
  const top = tops.sort((a, b) => a!.y - b!.y)[0]!
  await tapAt(page, { x: top.x + top.width / 2, y: top.y + top.height / 2 })
  await expect(hint(page)).toBeHidden()
  expect(await placeBottom()).toBeLessThanOrEqual(await bottom())
  expect(await scrolled(page)).toEqual(before)

  // Scrolled down, every dot can be tapped; none of the taps moves the page.
  await list.evaluate(element => (element.scrollTop = element.scrollHeight))
  const end = await scrolled(page)
  expect(end[2]).toBeGreaterThan(0)
  const centers = await Promise.all((await page.locator('.deck-map .dot circle:not(.halo)').all()).slice(0, 12).map(async dot => {
    const box = (await dot.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }))
  for (const center of centers) {
    await tapAt(page, center)
    if (await which(page).isVisible()) await offered(page).first().tap()
    await expect(card(page)).toBeVisible()
    expect(await scrolled(page)).toEqual(end)
  }
  await card(page).getByRole('button', { name: 'Close' }).tap()
  await expect(hint(page)).toBeVisible()
  expect(await scrolled(page)).toEqual(end)
  await expectNoPageOverflow(page)
})

test('several fingers on the map and the card at once: at most one deck page, the page stays, and the next tap works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await showMap(page)
  await tapAt(page, await dotOf(page, 'decks/3'))
  await expect(card(page)).toContainText('Kess')
  const before = await scrolled(page)

  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const open = (await card(page).locator('button.open').boundingBox())!
  const fingers = [
    { ...(await dotOf(page, 'decks/6')), id: 1 },
    { ...(await dotOf(page, 'decks/4')), id: 2 },
    { x: open.x + open.width / 2, y: open.y + open.height / 2, id: 3 },
  ]
  await touch('touchStart', fingers.slice(0, 1))
  await touch('touchStart', fingers.slice(0, 2))
  await touch('touchStart', fingers)
  await touch('touchEnd', fingers.slice(1, 2))
  await touch('touchEnd', fingers.slice(2))
  await touch('touchEnd', fingers.slice(0, 1))
  await page.waitForTimeout(300)
  expect(await deckPage(page).count()).toBeLessThanOrEqual(1)
  if (await deckPage(page).count()) await deckPage(page).getByRole('button', { name: 'Back' }).tap()
  expect(await scrolled(page)).toEqual(before)

  await tapAt(page, await dotOf(page, 'decks/6'))
  await expect(card(page)).toContainText('Thrasios + Tymna')
  expect(await scrolled(page)).toEqual(before)
})

test('on a computer the map and the list sit side by side, pointing links them, and a click shows the card', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('.deck-map')).toBeVisible()
  await expect(page.locator('.found-decks')).toBeVisible()
  await expect(page.getByRole('group', { name: 'View' })).toHaveCount(0)
  // Every dot gets a name where it fits.
  expect(await names(page).count()).toBeGreaterThanOrEqual(5)

  const kessRow = page.locator('.deck', { hasText: 'Kess' }).getByRole('button')
  await kessRow.hover()
  await expect(page.locator('.deck-map .dot.pointed')).toHaveAttribute('data-decks', 'decks/3')
  const thrasios = await dotOf(page, 'decks/6')
  await page.mouse.move(thrasios.x + 5, thrasios.y)
  await expect(page.locator('.deck', { hasText: 'Thrasios' }).getByRole('button')).toHaveClass(/pointed/)
  await expect(kessRow).not.toHaveClass(/pointed/)

  await kessRow.click()
  await expect(deckPage(page)).toHaveCount(0)
  await expect(card(page)).toContainText('Tobin · Control · B4')
  await expect(kessRow).toHaveClass(/chosen/)
  await page.mouse.click(thrasios.x, thrasios.y)
  await expect(card(page)).toContainText('Thrasios + Tymna')
  await card(page).locator('button.open').click()
  await expect(deckPage(page).getByRole('heading', { name: 'Thrasios + Tymna' })).toBeVisible()
  await expectNoPageOverflow(page)
})

/** How many names cover another name or a dot, as drawn. A found or the chosen deck's name may cover faded dots (decks not found); `overFaded` counts those. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const boxes = (selector: string, inset: number) =>
      [...document.querySelectorAll(selector)].map(element => {
        const box = element.getBoundingClientRect()
        // Faded and not lit up as the chosen deck or the one pointed at.
        const faded = !!element.closest('.faded') && !element.closest('.chosen, .pointed')
        return { x: box.x + inset, y: box.y + inset, right: box.right - inset, bottom: box.bottom - inset, faded }
      })
    type Box = ReturnType<typeof boxes>[number]
    const meet = (a: Box, b: Box) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom
    // Glyph boxes are a little taller than the line the names are placed on.
    const labels = boxes('.deck-map .name', 2)
    const marks = boxes('.deck-map .dot circle:not(.halo)', 0.5)
    const mayCover = (label: Box, mark: Box) => !label.faded && mark.faded
    return {
      wrong: labels.filter((label, i) => labels.some((other, j) => i !== j && meet(label, other)) || marks.some(mark => !mayCover(label, mark) && meet(label, mark))).length,
      overFaded: labels.filter(label => marks.some(mark => mayCover(label, mark) && meet(label, mark))).length,
    }
  })

test('a name never covers another name or a dot, on a crowded map on a computer and on a phone', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, many())
  await page.setViewportSize({ width: 1280, height: 800 })
  // The map places its names again after the resize; count them once they are there.
  await expect.poll(() => names(page).count()).toBeGreaterThan(5)
  expect(await overlaps(page)).toEqual({ wrong: 0, overFaded: 0 })
  await page.locator('.found-decks .deck').nth(20).getByRole('button').click()
  await expect(page.locator('.deck-map .dot.chosen')).toHaveCount(1)
  expect(await overlaps(page)).toEqual({ wrong: 0, overFaded: 0 })

  await page.setViewportSize({ width: 393, height: 727 })
  await showMap(page)
  await pickFilter(page, 'Player', 'Wren')
  // Crowded, so only some of Wren's decks find room; their names may lie over the faded dots of the others.
  await expect(names(page).first()).toBeVisible()
  const { wrong, overFaded } = await overlaps(page)
  expect(wrong).toBe(0)
  expect(overFaded).toBeGreaterThan(0)
})

test('a deck just added without a style is not on the map, and its card doesn\u2019t show under it on a phone; one with a style does', async ({ browser }) => {
  const page = await phone(browser)
  await page.route('https://api.scryfall.com/**', route => route.abort('internetdisconnected'))
  await groupWith(page, FRIDAY)
  const form = page.getByRole('region', { name: 'New deck' })
  await page.getByRole('button', { name: '+ Deck' }).click()
  await form.getByRole('textbox', { name: 'Commander', exact: true }).fill('Atla Palani')
  await form.getByRole('button', { name: 'Add the deck' }).click()
  await expect(form).toHaveCount(0)
  await showMap(page)
  await expect(dots(page)).toHaveCount(7)
  // "Tap a dot", not the new deck's card (Norman, 2026-12-21).
  await expect(card(page)).toHaveCount(0)
  await expect(hint(page)).toBeVisible()
  // A tap on a dot still shows its card.
  await tapAt(page, await dotOf(page, 'decks/3'))
  await expect(card(page)).toContainText('Kess')
})

test('the map takes no pinch: an iPhone, which ignores the page\u2019s user-scalable=no, zoomed the page under two fingers there', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await showMap(page)
  await expect(page.locator('.deck-map')).toHaveCSS('touch-action', 'pan-y')
})
