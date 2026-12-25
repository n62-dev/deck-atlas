import { expect, type Locator, type Page } from '@playwright/test'
import { groupWith, records } from './atlas-group.js'
import { FakeRelay } from './fake-relay.js'
import { chooseGame, drawnOnTop, expectNoPageOverflow, knockOut, playersWithDecks, savedGames, seat } from './helpers.js'
import { chosenFilters, filterButton, filterWindow, pickFilter } from './filters.js'
import { expectOnline, joinGroup, openTab, phone, startGroup, test } from './phones.js'

/* Chronicle's Games: the list by night, a game's page, changing the winning move and the note, and the way back. A made-up group. */

/** The phone's own clock, as the app reads it. */
const at = (year: number, month: number, day: number, hour: number, minute = 0) => new Date(year, month - 1, day, hour, minute).getTime()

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
      [['wren:0', 'tobin:2', 'isolde:3'], 0],
      [['wren:0', 'tobin:2', 'isolde:3', 'caspian:4'], 1],
      [['wren:0', 'fenn:6'], 0],
      // A live game after midnight: Tobin plays Wren's Lathril.
      [['caspian:4', 'fenn:6', 'wren:1', 'tobin:5'], 0],
      // From the old page, with a winning move.
      [['tobin:2', 'isolde:3', 'fenn:6'], 1],
      // New Year's Eve after midnight, and a night in the new year.
      [['wren:0', 'tobin:2', 'isolde:3'], 2],
      [['wren:0', 'tobin:2', 'isolde:3'], 1],
    ]
  )
  type Game = { playedAt: number; endedAt: number | null; turns: number | null; startingLife: number | null; winningMove: string; timeline: object[] | null
    result: { type: string; winners: number[]; seats: { side: number }[] } }
  const games = made.filter(record => record.id.startsWith('games/')) as unknown as Game[]
  const played = [at(2026, 12, 11, 20), at(2026, 12, 11, 21, 45), at(2026, 12, 11, 23, 10), at(2026, 12, 12, 0, 20), at(2026, 12, 3, 20), at(2027, 1, 1, 0, 30), at(2027, 1, 8, 20)]
  games.forEach((game, index) => (game.playedAt = played[index]))
  games[1].result.type = 'two-headed-giant'
  games[1].result.seats.forEach((seat, index) => (seat.side = index < 2 ? 0 : 1))
  games[2].result.winners = [0, 1]
  const start = games[3].playedAt
  Object.assign(games[3], {
    endedAt: start + 101 * 60_000, turns: 2, startingLife: 40,
    timeline: [
      { at: start, kind: 'first', seat: 0, direction: 'clockwise' },
      ...Array.from({ length: 4 }, (_, i) => ({ at: start + 1 + i, kind: 'next-turn' })),
      { at: start + 10, kind: 'knock-out', seat: 3, how: 'commander-damage' },
      { at: start + 11, kind: 'knock-out', seat: 1, how: 'gave-up' },
      { at: start + 12, kind: 'knock-out', seat: 2, how: 'life' },
    ],
  })
  games[4].winningMove = 'Exsanguinate for 14'
  return made
})()

const nights = (page: Page) => page.locator('.night-head')
const lines = (page: Page) => page.locator('.night-games .game')
const gamePage = (page: Page) => page.getByRole('region', { name: 'Game' })
const playerPage = (page: Page) => page.getByRole('region', { name: 'Player' })
const back = (region: Locator) => region.getByRole('button', { name: 'Back', exact: true })
/** Every element's text with its spaces made single. */
const texts = (list: Locator) => list.evaluateAll(all => all.map(one => (one as HTMLElement).innerText.replace(/\s+/g, ' ').trim()))

async function inGames(page: Page) {
  await groupWith(page, group)
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
}

test('one tile per night, a night runs until 6 in the morning, a tap opens its games', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  await expect(page.locator('.count')).toHaveText('7 games · 4 nights')
  // The game at 00:30 on New Year's Day belongs to New Year's Eve.
  await expect.poll(() => texts(page.locator('.nights > h3, .night-head'))).toEqual([
    '2027',
    'Fri 8 Jan 1 game · 3 players Wins tonight Tobin 1',
    '2026',
    'Thu 31 Dec 1 game · 3 players Wins tonight Isolde 1',
    'Fri 11 Dec 4 games · 5 players Wins tonight Caspian 2 Isolde 1 Wren 1 Draw 1',
    'Thu 3 Dec 1 game · 3 players Wins tonight Isolde 1',
  ])
  await expect(page.getByRole('group', { name: 'Table size' })).toHaveCount(0)

  await nights(page).nth(2).click()
  await expect(nights(page).nth(2)).toHaveAttribute('aria-expanded', 'true')
  // Who won with which deck, the game's number and time, everyone at the table, the size, and turns and minutes only where the game kept
  // them (the live game after midnight).
  // The art's letters stand in for pictures here, so the seats are read by name.
  await expect.poll(() => texts(lines(page).locator('.what, .nr, .seats .name, .seats .vs, .seat b, .meta'))).toEqual([
    'Wren won with Krenko', 'Game 1 20:00', 'Wren', 'Tobin', 'Isolde', '3 players',
    'Isolde and Caspian won with Korvold + Thrasios + Tymna', 'Game 2 21:45', 'Wren', 'Tobin', 'vs', 'Isolde', 'Caspian', '2 vs 2 · Two-Headed Giant',
    'Draw Wren and Fenn were left, nobody won', 'Game 3 23:10', 'Wren', '=', 'Fenn', '=', '2 players',
    'Caspian won with Thrasios + Tymna', 'Game 4 00:20', 'Caspian', 'Fenn', 'Wren', 'Tobin', '4 players · 2 turns · 1 h 41',
  ])
  await expectNoPageOverflow(page)
  // One night at a time; a second tap closes it.
  await nights(page).nth(3).click()
  await expect(lines(page)).toHaveCount(1)
  await nights(page).nth(3).click()
  await expect(lines(page)).toHaveCount(0)
})

test('the filter: a game shows if it matches every kind chosen, any of the chosen table sizes; a night without one is hidden (fb-9)', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  const shown = () => texts(page.locator('.nights > h3, .night-head'))
  await filterButton(page).click()
  await expect(filterWindow(page).getByRole('heading')).toHaveText(['Filter', 'Player', 'Deck', 'Table size', 'Year'])
  await expect(filterWindow(page).getByRole('group', { name: 'Table size' }).getByRole('button')).toHaveText(['2', '3', '4'])
  await filterWindow(page).getByRole('button', { name: 'Close', exact: true }).click()

  // Krenko's games, the draw too; the night of 3 December had none.
  await pickFilter(page, 'Deck', 'Krenko')
  await expect(chosenFilters(page)).toContainText('5 of 7')
  await expect.poll(shown).toEqual(['2027', 'Fri 8 Jan 1 game · 3 players Wins tonight Tobin 1', '2026', 'Thu 31 Dec 1 game · 3 players Wins tonight Isolde 1', 'Fri 11 Dec 3 games · 5 players Wins tonight Caspian 1 Isolde 1 Wren 1 Draw 1'])
  await pickFilter(page, 'Table size', 'Table of 3')
  await expect.poll(shown).toEqual(['2027', 'Fri 8 Jan 1 game · 3 players Wins tonight Tobin 1', '2026', 'Thu 31 Dec 1 game · 3 players Wins tonight Isolde 1', 'Fri 11 Dec 1 game · 3 players Wins tonight Wren 1'])
  await pickFilter(page, 'Table size', 'Table of 2')
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Krenko', 'Table of 2', 'Table of 3', ''])
  await expect(chosenFilters(page)).toContainText('4 of 7')
  // Two-Headed Giant is a table of 4.
  await pickFilter(page, 'Table size', 'Table of 4')
  await expect(chosenFilters(page)).toContainText('5 of 7')
  await pickFilter(page, 'Year', '2027')
  await expect.poll(shown).toEqual(['Fri 8 Jan 1 game · 3 players Wins tonight Tobin 1'])
  await pickFilter(page, 'Player', 'Fenn')
  await expect(chosenFilters(page)).toContainText('0 of 7')
  await expect(nights(page)).toHaveCount(0)
  await chosenFilters(page).getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(nights(page)).toHaveCount(4)
  await expectNoPageOverflow(page)
})

test('a night’s chevron is › closed and ⌄ open; its games lie inside its tile, the winners’ chips blue with a trophy', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  const night = nights(page).nth(2)
  /** The chevron's turn in degrees: 0 is ›. */
  const turn = (head: Locator) => head.locator('.chevron').evaluate(chevron => {
    const matrix = new DOMMatrix(getComputedStyle(chevron).transform)
    return Math.round((Math.atan2(matrix.b, matrix.a) * 180) / Math.PI)
  })
  expect(await turn(night)).toBe(0)
  await night.click()
  // A quarter turn: › becomes ⌄.
  expect(await turn(night)).toBe(90)
  expect(await turn(nights(page).nth(3))).toBe(0)

  // The night is a tile, its head raised while open; the games inside it on the tile, a line between them.
  const look = (selector: string) => page.locator(selector).first().evaluate(box => getComputedStyle(box).backgroundColor)
  expect(await look('.night.open')).toBe('rgb(33, 36, 41)')
  expect(await look('.night.open .night-head')).toBe('rgb(49, 53, 59)')
  expect(await look('.night-games')).toBe('rgb(58, 62, 69)')
  expect(await look('.night-games .game')).toBe('rgb(33, 36, 41)')
  const tile = (await page.locator('.night.open').boundingBox())!
  for (const game of await lines(page).all()) {
    const box = (await game.boundingBox())!
    expect(Math.abs(box.x - tile.x)).toBeLessThanOrEqual(1)
    expect(box.y + box.height).toBeLessThanOrEqual(tile.y + tile.height + 1)
  }

  // The winners' chips in the one blue with a trophy; who drew with "=".
  const winners = lines(page).first().locator('.seat.chosen')
  await expect(winners.locator('.name')).toHaveText('Wren')
  expect(await winners.evaluate(chip => getComputedStyle(chip).backgroundColor)).toBe('rgb(134, 208, 238)')
  await expect(winners.locator('svg')).toHaveCount(1)
  await expect(lines(page).nth(1).locator('.seat.chosen .name')).toHaveText(['Isolde', 'Caspian'])
  await expect(lines(page).nth(2).locator('.seat b')).toHaveText(['=', '='])
  await expect(lines(page).nth(2).locator('.seat.chosen')).toHaveCount(0)
  await expectNoPageOverflow(page)

  // On a small phone too.
  await page.setViewportSize({ width: 360, height: 640 })
  await expectNoPageOverflow(page)
  const head = (await night.boundingBox())!
  const chevron = (await night.locator('.chevron').boundingBox())!
  expect(chevron.x + chevron.width).toBeLessThanOrEqual(head.x + head.width)
})

test('a game’s page: a live game by place with the turn and the way out, one from the old page winners first, a draw', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  await nights(page).nth(2).click()
  await lines(page).nth(3).click()

  const game = gamePage(page)
  await expect(game.getByRole('heading', { name: 'Fri 11 Dec 2026' })).toBeVisible()
  // Over Chronicle's sticky head, which once covered Back.
  expect(await drawnOnTop(back(game))).toBe(true)
  await expect.poll(() => texts(game.locator('.outcome p'))).toEqual(['Caspian won', 'with Thrasios + Tymna', 'Free-for-all · 4 players · 2 turns · 00:20 to 02:01'])
  await expect(game.locator('h3').first()).toHaveText('Places')
  await expect.poll(() => texts(game.locator('.seat'))).toEqual([
    '1st Caspian Thrasios + Tymna won',
    '2nd Wren Atraxa out on turn 2 0 life',
    '3rd Fenn Yuriko out on turn 2 Gave up',
    '4th Tobin Lathril · Wren’s out on turn 2 Commander damage',
  ])
  await expect(game.locator('h3').nth(1)).toHaveText('Winning move')
  await expect(game.locator('[data-part=move]')).toContainText('None')
  await expectNoPageOverflow(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expectNoPageOverflow(page)
  await page.setViewportSize({ width: 393, height: 727 })

  // From the old page: players and decks, winners first, no places or times; its winning move without a type.
  await back(game).click()
  await nights(page).nth(3).click()
  await lines(page).first().click()
  await expect.poll(() => texts(game.locator('.outcome p'))).toEqual(['Isolde won', 'with Korvold', 'Free-for-all · 3 players'])
  await expect(game.locator('h3').first()).toHaveText('Players')
  await expect.poll(() => texts(game.locator('.seat'))).toEqual(['W Isolde Korvold won', 'L Tobin Kess', 'L Fenn Yuriko'])
  await expect(game.locator('[data-part=move] .text')).toHaveText('Exsanguinate for 14')
  await expect(game.locator('[data-part=move] .tag')).toHaveCount(0)
  await expect(game.locator('[data-part=move]').getByRole('button', { name: 'Change' })).toBeVisible()

  // A draw asks how it ended; Two-Headed Giant names both winners and their decks.
  await back(game).click()
  await nights(page).nth(2).click()
  await lines(page).nth(2).click()
  await expect.poll(() => texts(game.locator('.outcome p'))).toEqual(['Draw', 'between Wren and Fenn', 'Free-for-all · 2 players'])
  await expect.poll(() => texts(game.locator('.seat'))).toEqual(['= Wren Krenko draw', '= Fenn Yuriko draw'])
  await expect(game.locator('h3').nth(1)).toHaveText('How it ended')
  await back(game).click()
  await lines(page).nth(1).click()
  await expect.poll(() => texts(game.locator('.outcome p'))).toEqual(['Isolde and Caspian won', 'with Korvold and Thrasios + Tymna', 'Two-Headed Giant · 4 players'])
})

test('only the winning move, its type and the note change; they are kept, and Cancel keeps what was there', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  await nights(page).nth(2).click()
  await lines(page).nth(3).click()
  const game = gamePage(page)
  const move = game.locator('[data-part=move]')
  const note = game.locator('[data-part=note]')

  await move.getByRole('button', { name: 'Add' }).click()
  await expect(move.getByRole('textbox', { name: 'Winning move' })).toBeFocused()
  await move.getByRole('textbox', { name: 'Winning move' }).fill('Thassa’s Oracle with an empty library')
  await move.getByRole('button', { name: 'Combo' }).click()
  await move.getByRole('button', { name: 'Save' }).click()
  await expect(move.locator('.text')).toHaveText('Thassa’s Oracle with an empty library')
  await expect(move.locator('.tag')).toHaveText('Combo')
  await expect(game.getByRole('status')).toHaveText('Saved')

  await note.getByRole('button', { name: 'Add' }).click()
  await note.getByRole('textbox', { name: 'Note' }).fill('Three of us had lethal.')
  await note.getByRole('button', { name: 'Save' }).click()
  await expect(note.locator('.text')).toHaveText('Three of us had lethal.')

  await move.getByRole('button', { name: 'Change' }).click()
  await move.getByRole('textbox', { name: 'Winning move' }).fill('Something else')
  await move.getByRole('button', { name: 'Combo' }).click()
  await move.getByRole('button', { name: 'Cancel' }).click()
  await expect(move.locator('.text')).toHaveText('Thassa’s Oracle with an empty library')

  const saved = (await savedGames(page)).find(stored => stored.id === 'games/3')!
  expect(saved).toMatchObject({ winningMove: 'Thassa’s Oracle with an empty library', winningMoveType: 'combo', note: 'Three of us had lethal.' })
  // Taking the type away again.
  await move.getByRole('button', { name: 'Change' }).click()
  await move.getByRole('button', { name: 'Combo' }).click()
  await move.getByRole('button', { name: 'Save' }).click()
  await expect(move.locator('.tag')).toHaveCount(0)
  await page.reload()
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await nights(page).nth(2).click()
  await lines(page).nth(3).click()
  await expect(move.locator('.text')).toHaveText('Thassa’s Oracle with an empty library')
  await expect(note.locator('.text')).toHaveText('Three of us had lethal.')

  // A longer note opens whole: the field grows with the text it is given, not only with what is typed.
  const field = note.getByRole('textbox', { name: 'Note' })
  await note.getByRole('button', { name: 'Change' }).click()
  const three = (await field.boundingBox())!.height
  await field.fill('One\nTwo\nThree\nFour\nFive\nSix')
  await note.getByRole('button', { name: 'Save' }).click()
  await note.getByRole('button', { name: 'Change' }).click()
  expect((await field.boundingBox())!.height).toBeGreaterThan(three + 40)
  expect(await field.evaluate(box => box.scrollHeight <= box.clientHeight + 1)).toBe(true)
})

test('a card opened for changing comes into view with Save and Cancel above the way back', async ({ browser }) => {
  // A Pixel 7 in Chrome, with its address bar: the card opened at the bottom, its buttons under the orb.
  const page = await phone(browser)
  await page.setViewportSize({ width: 412, height: 783 })
  await inGames(page)
  await nights(page).nth(2).click()
  await lines(page).nth(3).click()
  const orb = (await page.getByRole('button', { name: /^Back to the atlas/ }).boundingBox())!
  for (const part of ['move', 'note']) {
    const card = gamePage(page).locator(`[data-part=${part}]`)
    await card.getByRole('button', { name: 'Add' }).click()
    for (const name of ['Save', 'Cancel']) {
      const box = (await card.getByRole('button', { name }).boundingBox())!
      expect(box.y + box.height, `${part} ${name}`).toBeLessThanOrEqual(orb.y)
    }
    await card.getByRole('button', { name: 'Cancel' }).click()
  }
})

test('names open their pages, and back goes up one screen at a time, also Android’s', async ({ browser }) => {
  const page = await phone(browser)
  await inGames(page)
  await nights(page).nth(2).click()
  await lines(page).nth(3).click()
  const game = gamePage(page)

  // A player's page on top, and back to the game.
  await game.locator('[data-player="players/fenn"]').click()
  await expect(playerPage(page).getByRole('heading', { name: 'Fenn' })).toBeVisible()
  await back(playerPage(page)).click()
  await expect(game.getByRole('heading', { name: 'Fri 11 Dec 2026' })).toBeVisible()

  // A deck's page in Atlas, and back to the game, by the page's own Back and by Android's.
  const deckPage = page.getByRole('region', { name: 'Deck' })
  await game.locator('[data-deck="decks/5"]').click()
  await expect(deckPage.getByRole('heading', { name: 'Lathril' })).toBeVisible()
  await back(deckPage).click()
  await expect(game.getByRole('heading', { name: 'Fri 11 Dec 2026' })).toBeVisible()
  await game.locator('[data-deck="decks/5"]').click()
  await expect(deckPage.getByRole('heading', { name: 'Lathril' })).toBeVisible()
  await page.goBack()
  await expect(game.getByRole('heading', { name: 'Fri 11 Dec 2026' })).toBeVisible()

  // Android's back: the player, the game, the list with its night still open, then home.
  await game.locator('[data-player="players/wren"]').click()
  await expect(playerPage(page).getByRole('heading', { name: 'Wren' })).toBeVisible()
  await page.goBack()
  await expect(game).toBeVisible()
  await expect(playerPage(page)).toHaveCount(0)
  await page.goBack()
  await expect(game).toHaveCount(0)
  await expect(lines(page)).toHaveCount(4)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Chronicle' })).toHaveCount(0)
})

test('nights, games and names pressed with several fingers at once: at most one page, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await inGames(page)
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

  await press([await finger(nights(page).nth(1), 1), await finger(nights(page).nth(2), 2)])
  expect(await page.locator('.night.open').count()).toBeLessThanOrEqual(1)
  if ((await nights(page).nth(2).getAttribute('aria-expanded')) !== 'true') await nights(page).nth(2).click()
  await expect(lines(page)).toHaveCount(4)

  // The lines high on the screen: the way back lies over the lowest.
  await press([await finger(lines(page).nth(0), 1), await finger(lines(page).nth(1), 2)])
  expect(await gamePage(page).count()).toBeLessThanOrEqual(1)
  if (!(await gamePage(page).count())) await lines(page).nth(0).click()
  const game = gamePage(page)
  await expect(game).toBeVisible()
  const names = game.locator('.seat [data-player]')
  await press([await finger(names.nth(0), 1), await finger(names.nth(1), 2), await finger(back(game), 3)])
  // Whatever the fingers did, back leads to the list, and a tap there opens a game.
  const pages = page.locator('.chronicle-page')
  for (let step = 0; step < 4 && (await pages.count()); step++) await back(pages.last()).click()
  await expect(gamePage(page)).toHaveCount(0)
  await lines(page).nth(0).click()
  await expect(game.getByRole('heading', { name: 'Fri 11 Dec 2026' })).toBeVisible()
})

test('the winning move and the note written on one phone reach the other', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const ben = await phone(browser, relays)
  await startGroup(ben, 'Ben', 'Friday table', playersWithDecks(3, 'Ben'))
  const anna = await phone(browser, relays)
  await joinGroup(ben, anna, 'Anna')
  await expectOnline(anna, 'Ben')

  // Ben plays a game and saves it; Anna wasn't at the table, and may still write how it was won.
  await openTab(ben, 'Battlefield')
  await chooseGame(ben, { players: 3 })
  for (const [i, player] of ['Ben', 'Player 2', 'Player 3'].entries()) await seat(ben, i, player, `Deck ${i + 1}`)
  await ben.getByRole('button', { name: 'Start game' }).click()
  await knockOut(ben, 1, 'Gave up')
  await knockOut(ben, 2, 'Other')
  await ben.getByRole('button', { name: 'Done', exact: true }).click()
  await expect.poll(async () => (await savedGames(anna)).length, { timeout: 20_000 }).toBe(1)

  for (const page of [ben, anna]) {
    await openTab(page, 'Chronicle')
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
    await nights(page).first().click()
    await lines(page).first().click()
    await expect(gamePage(page).locator('.outcome .result')).toHaveText('Ben won')
  }
  await expect.poll(() => texts(gamePage(anna).locator('.seat'))).toEqual([
    // Nobody was chosen to go first, so there were no turns.
    '1st Ben Deck 1 won', '2nd Player 3 Deck 3 out on turn 1 Other', '3rd Player 2 Deck 2 out on turn 1 Gave up',
  ])

  const move = (page: Page) => gamePage(page).locator('[data-part=move]')
  const note = (page: Page) => gamePage(page).locator('[data-part=note]')
  await move(anna).getByRole('button', { name: 'Add' }).click()
  await move(anna).getByRole('textbox', { name: 'Winning move' }).fill('Ten goblins')
  await move(anna).getByRole('button', { name: 'Combat damage' }).click()
  await move(anna).getByRole('button', { name: 'Save' }).click()
  await expect(move(ben).locator('.text')).toHaveText('Ten goblins', { timeout: 20_000 })
  await expect(move(ben).locator('.tag')).toHaveText('Combat damage')

  await note(ben).getByRole('button', { name: 'Add' }).click()
  await note(ben).getByRole('textbox', { name: 'Note' }).fill('Close one')
  await note(ben).getByRole('button', { name: 'Save' }).click()
  await expect(note(anna).locator('.text')).toHaveText('Close one', { timeout: 20_000 })
  await expect(move(anna).locator('.text')).toHaveText('Ten goblins')

  // The wrong deck was picked: the admin puts it right, and only the deck changes, on both phones. Anna can't.
  await expect(gamePage(anna).getByRole('button', { name: 'Change decks' })).toHaveCount(0)
  await gamePage(ben).getByRole('button', { name: 'Change decks' }).click()
  const form = gamePage(ben).getByRole('form', { name: 'Change decks' })
  await expect(form.getByLabel('Player 2')).toHaveValue(/^decks\//)
  // One deck can't be at two seats; two players' decks can be swapped.
  await form.getByLabel('Player 2').selectOption({ label: 'Deck 1' })
  await expect(form.getByRole('status')).toHaveText('Two players have the same deck')
  await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled()
  await form.getByLabel('Ben').selectOption({ label: 'Deck 2' })
  await expect(form.getByRole('status')).toHaveCount(0)
  await form.getByRole('button', { name: 'Save' }).click()
  for (const page of [ben, anna]) {
    await expect.poll(() => texts(gamePage(page).locator('.seat')), { timeout: 20_000 }).toEqual([
      '1st Ben Deck 2 · Player 2’s won', '2nd Player 3 Deck 3 out on turn 1 Other', '3rd Player 2 Deck 1 · Ben’s out on turn 1 Gave up',
    ])
    await expect(note(page).locator('.text')).toHaveText('Close one')
  }
})
