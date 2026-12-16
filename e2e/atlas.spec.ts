import { expect, test, type Page } from '@playwright/test'
import { expectNoPageOverflow } from './helpers.js'
import { openTab, phone, startGroup } from './phones.js'

/* Atlas's list of decks, with a made-up group put straight into the phone's database. */

type Mix = [aggro: number, control: number, combo: number, midrange: number]
const mix = (shares: Mix | null) => shares && { aggro: shares[0], control: shares[1], combo: shares[2], midrange: shares[3] }

/** Players by name, decks as [owner, commander, short name, style, bracket, second commander], games as "player:deck number" with the winner. */
function records(players: string[], decks: [string, string, string, Mix | null, number | null, string?][], games: [string[], number][]) {
  const player = (name: string) => `players/${name.toLowerCase()}`
  const fresh = { deletedAt: null, mergedInto: null, edits: {} }
  return [
    ...players.map(name => ({ id: player(name), name, createdAt: 0, usesApp: false, ...fresh })),
    ...decks.map(([owner, commander, label, shares, bracket, secondCommander = ''], index) => ({
      id: `decks/${index}`, player: player(owner), commander, secondCommander, label, mix: mix(shares), bracket, deckUrl: '', ...fresh,
    })),
    ...games.map(([seats, winner], index) => ({
      id: `games/${index}`, playedAt: Date.UTC(2026, 10, 1 + index), note: '', winningMove: '', winningMoveType: null, endedAt: null, turns: null,
      startingLife: null, planechase: null, turnOrderBalance: null, timeline: null, deletedAt: null, edits: {},
      result: {
        type: 'free-for-all', firstSeat: null, direction: null, winners: [winner],
        seats: seats.map((seat, side) => ({ player: `players/${seat.split(':')[0]}`, deck: `decks/${seat.split(':')[1]}`, side })),
      },
    })),
  ]
}

const FRIDAY = records(
  ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Fenn'],
  [
    ['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3],
    ['Wren', 'Atraxa, Praetors’ Voice', 'Atraxa', [0, 30, 20, 50], 4],
    ['Tobin', 'Atraxa, Praetors’ Voice', 'Atraxa', [10, 20, 20, 50], 3],
    ['Tobin', 'Kess, Dissident Mage', 'Kess', [0, 60, 30, 10], 4],
    ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', [5, 15, 40, 40], 4],
    ['Isolde', 'Edgar Markov', 'Edgar', [70, 0, 0, 30], 3],
    ['Caspian', 'Thrasios, Triton Hero', 'Thrasios + Tymna', [0, 20, 70, 10], 4, 'Tymna the Weaver'],
    ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null],
    ['Wren', 'Lathril, Blade of the Elves', 'Lathril', null, 2],
  ],
  [
    [['wren:0', 'tobin:3', 'isolde:4', 'caspian:6'], 0],
    [['wren:0', 'tobin:3', 'isolde:4'], 2],
    [['wren:1', 'tobin:2', 'isolde:5', 'fenn:7'], 3],
    // Tobin plays Wren's Krenko and wins: that counts for him, not for the deck.
    [['tobin:0', 'wren:1', 'isolde:4'], 0],
  ]
)

/** A phone in a group with these players, decks and games. Its own player, Mira, owns no deck. */
async function groupWith(page: Page, records: { id: string }[]) {
  await startGroup(page, 'Mira')
  await page.evaluate(async records => {
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('deck-atlas')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const kinds = ['players', 'decks', 'games']
    const writing = idb.transaction(kinds, 'readwrite')
    for (const record of records) writing.objectStore(record.id.split('/')[0]).put(record)
    await new Promise(resolve => (writing.oncomplete = resolve))
    idb.close()
  }, records)
  // Dexie keeps what it read before and doesn't see changes made beside it.
  await page.reload()
  await openTab(page, 'Atlas')
}

const rows = (page: Page) => page.locator('.page > .decks > .deck')
const names = (page: Page) => page.locator('.deck:visible b')
const unstyled = (page: Page) => page.locator('details.unstyled')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search decks, players and styles' })
const chip = (page: Page, row: 'Player' | 'Style', name: string) => page.getByRole('group', { name: row }).getByRole('button', { name, exact: true })
const found = (page: Page) => page.locator('.found')

test('every deck with owner, style, bracket and record; those without a style folded at the end', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await expect(page.getByText('9 decks')).toBeVisible()
  await expect(rows(page)).toHaveCount(7)
  await expect(names(page)).toHaveText(['Atraxa', 'Atraxa', 'Edgar', 'Kess', 'Korvold', 'Krenko', 'Thrasios + Tymna'])
  await expect(unstyled(page)).not.toHaveAttribute('open')
  await expect(unstyled(page).locator('summary')).toHaveText('No style yet 2')

  const krenko = page.locator('.deck', { hasText: 'Krenko' })
  await expect(krenko).toContainText('Wren · Aggro · B3')
  // Wren won one of two games with it; Tobin's win with it is his own.
  await expect(krenko.locator('.record')).toHaveText('1 of 2')
  await expect(page.locator('.deck', { hasText: 'Korvold' })).toContainText('Isolde · Combo / Midrange · B4')
  await expect(page.locator('.deck', { hasText: 'Thrasios' }).locator('.record')).toHaveText('0 of 1')
  await expect(krenko.locator('.bar i')).toHaveCount(2)

  await unstyled(page).locator('summary').click()
  const lathril = page.locator('.deck', { hasText: 'Lathril' })
  await expect(lathril).toContainText('Wren · No style yet · B2')
  await expect(lathril.locator('.record')).toHaveText('No games')
  await expect(lathril.locator('.bar')).toHaveCount(0)
  await expectNoPageOverflow(page)
})

test('a deck is found by player and by style, with the search, the chips or both', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)

  await search(page).fill('aggro wren')
  await expect(names(page)).toHaveText(['Krenko'])
  await expect(found(page)).toHaveText('1 of 9 decks Clear')

  await search(page).fill('tymna')
  await expect(names(page)).toHaveText(['Thrasios + Tymna'])
  await search(page).fill('')
  await expect(found(page)).toBeHidden()

  await chip(page, 'Player', 'Tobin').click()
  await expect(names(page)).toHaveText(['Atraxa', 'Kess'])
  await expect(found(page)).toHaveText('2 of 9 decks Clear')
  // At most one player: another chip takes its place, the same one again lets go.
  await chip(page, 'Player', 'Isolde').click()
  await expect(chip(page, 'Player', 'Tobin')).toHaveAttribute('aria-pressed', 'false')
  await expect(names(page)).toHaveText(['Edgar', 'Korvold'])

  // Korvold is combo and midrange in equal parts, so both chips find it.
  await chip(page, 'Style', 'Midrange').click()
  await expect(names(page)).toHaveText(['Korvold'])
  await chip(page, 'Style', 'Combo').click()
  await expect(names(page)).toHaveText(['Korvold'])
  await chip(page, 'Player', 'Isolde').click()
  await expect(names(page)).toHaveText(['Korvold', 'Thrasios + Tymna'])

  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(rows(page)).toHaveCount(7)
  await expect(chip(page, 'Style', 'Combo')).toHaveAttribute('aria-pressed', 'false')
  await expect(search(page)).toHaveValue('')
})

test('the folded group opens by itself when it holds all that was found; nothing found offers to clear', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await chip(page, 'Player', 'Fenn').click()
  await expect(rows(page)).toHaveCount(0)
  await expect(unstyled(page)).toHaveAttribute('open')
  await expect(names(page)).toHaveText(['Yuriko'])

  await chip(page, 'Style', 'Aggro').click()
  await expect(page.getByText('No deck matches.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(rows(page)).toHaveCount(7)
  await expect(unstyled(page)).not.toHaveAttribute('open')
})

test('chips pressed with several fingers at once: never more than one of each row, and the next tap works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const finger = async (row: 'Player' | 'Style', name: string, id: number) => {
    const box = (await chip(page, row, name).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const client = await page.context().newCDPSession(page)
  // touchStart takes every finger that is down, touchEnd the ones being lifted.
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pressed = (row: 'Player' | 'Style') => page.getByRole('group', { name: row }).locator('[aria-pressed=true]')

  const fingers = [await finger('Player', 'Wren', 1), await finger('Style', 'Control', 2), await finger('Style', 'Combo', 3)]
  await touch('touchStart', fingers.slice(0, 1))
  await touch('touchStart', fingers.slice(0, 2))
  await touch('touchStart', fingers)
  await touch('touchEnd', fingers.slice(1, 2))
  await touch('touchEnd', fingers.slice(0, 1))
  await touch('touchEnd', fingers.slice(2))
  await page.waitForTimeout(300)
  expect(await pressed('Player').count()).toBeLessThanOrEqual(1)
  expect(await pressed('Style').count()).toBeLessThanOrEqual(1)

  if (await page.locator('.found').isVisible()) await page.getByRole('button', { name: 'Clear', exact: true }).tap()
  await chip(page, 'Player', 'Wren').tap()
  await chip(page, 'Style', 'Aggro').tap()
  await expect(names(page)).toHaveText(['Krenko'])
})

test('an empty group has no decks yet', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await openTab(page, 'Atlas')
  await expect(page.getByRole('heading', { name: 'No decks yet' })).toBeVisible()
  await expect(search(page)).toBeHidden()
})

test('a group of 60 decks: every one listed, the chip rows scroll, nothing sticks out', async ({ browser }) => {
  const players = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn', 'Bartholomew-Maximilian the Very Patient']
  const styles: (Mix | null)[] = [[50, 20, 10, 20], [10, 50, 20, 20], [10, 20, 50, 20], [20, 20, 10, 50], [40, 40, 10, 10], null]
  const decks = Array.from({ length: 60 }, (_, index): [string, string, string, Mix | null, number | null] =>
    [players[index % players.length], `Commander ${index + 1}, the Long-Named`, '', styles[index % styles.length], (index % 5) + 1])
  const page = await phone(browser)
  await groupWith(page, records(players, decks, [[['wren:0', 'tobin:1', 'isolde:2'], 1]]))

  await expect(page.getByText('60 decks')).toBeVisible()
  await expect(rows(page)).toHaveCount(50)
  await expect(unstyled(page).locator('summary')).toHaveText('No style yet 10')
  await chip(page, 'Style', 'Aggro').click()
  // Aggro alone, and the ties of aggro and control.
  await expect(found(page)).toHaveText('20 of 60 decks Clear')
  const last = chip(page, 'Player', 'Wren')
  await last.scrollIntoViewIfNeeded()
  await last.click()
  await expect(found(page)).toHaveText(/ of 60 decks/)
  await expectNoPageOverflow(page)
})
