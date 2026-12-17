import { expect, type Locator, type Page } from '@playwright/test'
import { groupWith, records } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { openTab, phone, test } from './phones.js'

/* A player's page in Chronicle: the total with the place, table sizes, own and borrowed decks, Against, and the way back. A made-up group. */

const group = (() => {
  const made = records(
    ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Fenn'],
    [
      ['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3],
      ['Wren', 'Atraxa, Praetors’ Voice', 'Atraxa', [0, 30, 20, 50], 4],
      ['Tobin', 'Kess, Dissident Mage', 'Kess', [0, 60, 30, 10], 4],
      ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', [5, 15, 40, 40], 4],
      ['Caspian', 'Thrasios, Triton Hero', 'Thrasios + Tymna', [0, 20, 70, 10], 4, 'Tymna the Weaver'],
      ['Wren', 'Lathril, Blade of the Elves', 'Lathril', null, 2],
      ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null],
    ],
    [
      // Wren wins 3 of 5 at tables of three with Krenko.
      ...Array.from({ length: 5 }, (_, i): [string[], number] => [['wren:0', 'tobin:2', 'isolde:3'], i < 3 ? 0 : i - 2]),
      [['wren:1', 'tobin:2', 'isolde:3', 'caspian:4'], 0],
      // Wren wins with Tobin's Kess, Tobin plays Wren's Krenko.
      [['wren:2', 'tobin:0', 'isolde:3'], 0],
      // Two-Headed Giant, Wren and Tobin against Isolde and Caspian, who win.
      [['wren:0', 'tobin:2', 'isolde:3', 'caspian:4'], 1],
      // A draw, left out everywhere.
      [['wren:0', 'fenn:6'], 0],
    ]
  )
  const games = made.filter(record => record.id.startsWith('games/')) as { result: { type: string; winners: number[]; seats: { side: number }[] } }[]
  games[7].result.type = 'two-headed-giant'
  games[7].result.seats.forEach((seat, index) => (seat.side = index < 2 ? 0 : 1))
  games[8].result.winners = [0, 1]
  return made
})()

const playerPage = (page: Page) => page.getByRole('region', { name: 'Player' })
const rowsAfter = (page: Page, heading: string) => playerPage(page).locator(`h3:text-is("${heading}") + .rows .rank`)
/** Every row as its texts, "name | owner | percentage | record", empty parts left out. */
const texts = (rows: Locator) =>
  rows.evaluateAll(list => list.map(row => [...row.querySelectorAll('b, small, .pct, .rec')].map(part => part.textContent!.trim()).filter(Boolean).join(' | ')))
const vs = (page: Page) => playerPage(page).locator('.vs:not(.head)')
const back = (page: Page) => playerPage(page).getByRole('button', { name: 'Back', exact: true })
const tableChip = (page: Page, name: string) => page.getByRole('group', { name: 'Table size' }).getByRole('button', { name, exact: true })

async function inChronicle(page: Page) {
  await groupWith(page, group)
  await openTab(page, 'Chronicle')
}

test('a player’s page: total and place, table sizes, own and borrowed decks, and Against, always with all games', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  // The chips don't apply to the page.
  await tableChip(page, 'Table of 3').click()
  await page.locator('[data-player="players/wren"]').click()

  await expect(playerPage(page).getByRole('heading', { name: 'Wren' })).toBeVisible()
  await expect(playerPage(page).locator('.total')).toHaveText(/^\s*\d+%\s*at a table of 4 · 5 of 8 games\s*1st\s*place\s*$/)
  await expect.poll(() => texts(rowsAfter(page, 'Table size'))).toEqual(['Table of 2 | 0 of 1', 'Table of 3 | 67% | 4 of 6', 'Table of 4 | 1 of 1'])
  await expect.poll(() => texts(rowsAfter(page, 'Own decks'))).toEqual(['Krenko | 37% | 3 of 6', 'Atraxa | 1 of 1', 'Lathril | No games'])
  await expect.poll(() => texts(rowsAfter(page, 'Borrowed decks'))).toEqual(['Kess | Tobin’s | 1 of 1'])
  // Tobin was Wren's teammate in Two-Headed Giant, which isn't counted; Fenn only drew with Wren.
  await expect(playerPage(page).locator('.vs.head')).toHaveText(/games\s*Wren\s*they/)
  await expect.poll(() => vs(page).evaluateAll(list => list.map(row => [...row.children].map(part => part.textContent).join(' '))))
    .toEqual(['Isolde 8 5 2', 'Tobin 7 5 1', 'Caspian 2 1 1'])
  await expectNoPageOverflow(page)

  // Fewer than 5 games: only the record, and no place.
  await vs(page).filter({ hasText: 'Caspian' }).click()
  await expect(playerPage(page).getByRole('heading', { name: 'Caspian' })).toBeVisible()
  await expect(playerPage(page).locator('.total')).toHaveText(/^\s*1 of 2\s*games won. A place needs 5 games.\s*$/)
  await expect(rowsAfter(page, 'Borrowed decks')).toHaveCount(0)

  // Back goes to the page below, then to the ranking with its chips.
  await back(page).click()
  await expect(playerPage(page).getByRole('heading', { name: 'Wren' })).toBeVisible()
  await back(page).click()
  await expect(playerPage(page)).toHaveCount(0)
  await expect(tableChip(page, 'Table of 3')).toHaveAttribute('aria-pressed', 'true')
})

test('Android’s back goes page by page to the ranking; a deck opens in Atlas and back returns to the player’s page', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page)
  await page.locator('[data-player="players/wren"]').click()
  await vs(page).filter({ hasText: 'Isolde' }).click()
  await expect(playerPage(page).getByRole('heading', { name: 'Isolde' })).toBeVisible()

  // A deck: its page in Atlas, and back, by the page's own button and by Android's, comes back here.
  const deckPage = page.getByRole('region', { name: 'Deck' })
  await rowsAfter(page, 'Own decks').filter({ hasText: 'Korvold' }).click()
  await expect(deckPage.getByRole('heading', { name: 'Korvold' })).toBeVisible()
  await deckPage.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(playerPage(page).getByRole('heading', { name: 'Isolde' })).toBeVisible()
  await rowsAfter(page, 'Own decks').filter({ hasText: 'Korvold' }).click()
  await expect(deckPage.getByRole('heading', { name: 'Korvold' })).toBeVisible()
  await page.goBack()
  await expect(playerPage(page).getByRole('heading', { name: 'Isolde' })).toBeVisible()

  await page.goBack()
  await expect(playerPage(page).getByRole('heading', { name: 'Wren' })).toBeVisible()
  await page.goBack()
  await expect(playerPage(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Chronicle' })).toBeVisible()
  // On the ranking back goes home.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Chronicle' })).toHaveCount(0)

  // Leaving Chronicle another way closes its pages.
  await openTab(page, 'Chronicle')
  await page.locator('[data-player="players/tobin"]').click()
  await expect(playerPage(page).getByRole('heading', { name: 'Tobin' })).toBeVisible()
  await openTab(page, 'Chronicle')
  await expect(playerPage(page)).toHaveCount(0)
})

test('player rows and Against pressed with several fingers at once: at most one page each time, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await inChronicle(page)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (target: Locator, id: number) => {
    const box = (await target.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const press = async (fingers: { x: number; y: number; id: number }[]) => {
    for (let down = 1; down <= fingers.length; down++) await touch('touchStart', fingers.slice(0, down))
    for (const lifted of fingers) await touch('touchEnd', [lifted])
    await page.waitForTimeout(300)
  }

  await press([await finger(page.locator('[data-player="players/wren"]'), 1), await finger(page.locator('[data-player="players/tobin"]'), 2)])
  expect(await playerPage(page).count()).toBeLessThanOrEqual(1)
  if (!(await playerPage(page).count())) await page.locator('[data-player="players/wren"]').click()
  await press([await finger(vs(page).nth(0), 1), await finger(vs(page).nth(1), 2), await finger(back(page), 3)])
  // Whatever the fingers did, back leads to the ranking, and a tap there opens a page.
  for (let step = 0; step < 4 && (await playerPage(page).count()); step++) await back(page).click()
  await expect(playerPage(page)).toHaveCount(0)
  await page.locator('[data-player="players/isolde"]').click()
  await expect(playerPage(page).getByRole('heading', { name: 'Isolde' })).toBeVisible()
})
