import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { gameOn } from './fit.js'
import { openStart, pick, pickByHand, rolls, seat } from './helpers.js'
import { openGroupRow, openTab, openTopic, phone, test } from './phones.js'

/*
 * Every tap target is at least 48 by 48 css px (Norman, et-12; "Tap areas" in docs/battlefield-design.md): the 48 px round each control's
 * middle take taps for it and for nothing else. Measured with the browser's own hit test, so an invisible larger tap area counts, and a
 * neighbour whose tap area covers part of it makes it fail. The walk opens the main screens and measures every button, link, switch and
 * chip on them.
 */

/** The allowed exceptions, as where they are and why. */
const EXCEPTIONS = {
  '.seat .who button': 'a game’s player and deck are two to a row of 64 px, so each has half of it',
  // The tiles of the middle row with 5 and 6 players, and those above and below it with two buttons in their corners.
  '.table.slim :is(.left, .right):is(.two-bonuses, :not(.column-left, .column-right)) .bonus':
    'scry, mana, "Can\'t lose" and "Still in" (drawn 38 px) stand between the bar and an orb; tap areas grown away from them would take taps meant for the life total',
}

const MIN = 48

// Measured in Chromium only: the tap areas are the same CSS in WebKit, but this counts whole pixels as Chromium's hit test takes them
// (Math.floor below), and WebKit can't run on Norman's computer to tune it.
test.skip(({ browserName }) => browserName !== 'chromium', 'Measured in Chromium')

/** Every control on the screen that a finger can reach whose middle 48 px don't all tap it, with what they tap instead. */
async function smallTargets(page: Page, screen: string): Promise<string[]> {
  // What a finger meets is what has been painted: wait for two frames, so that ResizeObservers have placed things (the start screen's
  // draw button is placed by one once the hidden Battlefield area is shown; on CI's machines the measure came before it, et-19).
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  const found = await page.evaluate(({ MIN, allowed }) => {
    const controls = [...document.querySelectorAll<HTMLElement>('button, a[href], summary, select, [role="switch"]')]
    const small: string[] = []
    let measured = 0
    for (const control of controls) {
      if (!control.checkVisibility() || control.matches(allowed)) continue
      control.scrollIntoView({ block: 'center', inline: 'center' })
      const r = control.getBoundingClientRect()
      const hits = (x: number, y: number) => {
        const at = document.elementFromPoint(x, y)
        return !!at && control.contains(at)
      }
      // The browser tests whole pixels, and a box that starts half way takes the pixel before.
      const x = Math.floor(r.x + r.width / 2), y = Math.floor(r.y + r.height / 2)
      // Behind a window or off the screen: not on this screen.
      if (!r.width || !hits(x, y)) continue
      measured++
      // A cross and its diagonals, so that a round button of 48 passes; the screen's edge is as good as more tap area.
      const reach = MIN / 2 - 1, slant = Math.round(reach / Math.SQRT2)
      const points = [[0, -reach], [0, reach], [-reach, 0], [reach, 0], [-slant, -slant], [slant, -slant], [-slant, slant], [slant, slant]]
        .map(([dx, dy]) => [x + dx, y + dy])
        .filter(([px, py]) => px >= 0 && py >= 0 && px < innerWidth && py < innerHeight)
      const others = points.filter(([px, py]) => !hits(px, py)).map(([px, py]) => document.elementFromPoint(px, py))
      if (!others.length) continue
      const name = control.getAttribute('aria-label') || control.textContent!.trim().replace(/\s+/g, ' ').slice(0, 40)
      const what = new Set(others.map(other => (other ? [other.tagName.toLowerCase(), ...other.classList].join('.') : 'nothing')))
      small.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}, taps ${[...what].join(', ')}`)
    }
    return measured ? small : ['nothing to tap']
  }, { MIN, allowed: Object.keys(EXCEPTIONS).join(', ') })
  return found.map(line => `${screen}: ${line}`)
}

test('the table: start screen, strip, pills, windows, menu, who won, end screen', async ({ page }) => {
  test.setTimeout(120_000)
  const small: string[] = []
  const look = async (screen: string) => small.push(...(await smallTargets(page, screen)))
  const tile = (seat: number) => page.locator(`[data-player-id="${seat}"]`)
  const menu = page.getByRole('dialog', { name: 'Menu' })
  // Planechase's cards: a made-up plane with a counter and a phenomenon (never the real Scryfall).
  const plane = (name: string, type: string, text: string) => ({ id: name, name, type_line: type, oracle_text: text, artist: 'Some Artist', set: 'opca',
    image_uris: { normal: `https://cards.scryfall.io/normal/front/a/b/${name}.jpg` } })
  // "first?" on the start screen draws who goes first; the table asks who is second.
  await rolls(page, { order: true, direction: false })
  await page.route('https://api.scryfall.com/cards/search?**', route => route.fulfill({ json: { has_more: false, data: [
    plane('Alpha', 'Plane — Somewhere', 'At the beginning of your upkeep, put a scroll counter on Alpha.\nWhenever chaos ensues, add {R}.'),
    plane('Beta', 'Phenomenon', 'When you encounter Beta, each player draws a card.')] } }))
  await openStart(page, 4)
  await look('start screen, empty')
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await look('window for a new game')
  await page.getByRole('switch', { name: /^Turn order balance/ }).click()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  await page.locator('[data-seat="0"]').click()
  await look('who sits here')
  await page.getByRole('dialog').getByRole('button', { name: 'Player 1', exact: true }).click()
  await look('which deck')
  await page.getByRole('dialog').getByRole('button', { name: '+ New deck' }).click()
  await look('a new deck at the table')
  await page.keyboard.press('Escape')
  await page.locator('[data-seat="0"]').click()
  await look('a seat with a player')
  await page.getByRole('dialog').getByRole('button', { name: 'Choose a deck' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Deck 1', exact: true }).click()
  for (let i = 1; i < 4; i++) await seat(page, i, `Player ${i + 1}`, `Deck ${i + 1}`)
  await page.locator('[data-seat="0"]').click()
  await look('a seated seat')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Planechase' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('deck-atlas-planes') !== null)).toBe(true)
  await look('start screen, seated')
  await page.getByRole('button', { name: 'Start game' }).click()
  await look('table, who is second')
  await page.locator('.table .pick').first().click()
  await look('table, playing')
  await tile(0).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
  await look('player window')
  await page.getByRole('dialog').getByRole('button', { name: 'Actions' }).click()
  await look('player window, actions')
  for (const name of ['Set life', 'Swap life', 'Take out', 'Random opponent']) {
    await page.getByRole('dialog').getByRole('button', { name }).click()
    await look(`player window, ${name}`)
    await page.goBack()
  }
  await page.getByRole('dialog').getByRole('button', { name: "Can't lose" }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await look('table, one can\'t lose')
  await tile(0).getByRole('button', { name: "Can't lose" }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'K.O.' }).click()
  await look('player window, out how')
  await page.getByRole('dialog').getByRole('button', { name: 'Gave up', exact: true }).click()
  await look('table, one out')
  await page.getByRole('button', { name: 'Planechase' }).click()
  const planes = page.getByRole('dialog', { name: 'Planechase' })
  await look('planechase')
  await planes.getByRole('button', { name: /^Roll the planar die/ }).click()
  await planes.getByRole('button', { name: 'Turn to another side' }).click()
  await look('planechase, turned')
  await planes.getByRole('button', { name: /scroll counters/ }).click({ delay: 700 })
  await look('planechase, correcting counters')
  await planes.getByRole('button', { name: 'Done' }).click()
  await planes.getByRole('button', { name: 'Show card' }).click()
  await look('planechase, the card')
  await planes.getByRole('button', { name: 'Back to the text' }).click()
  await planes.getByRole('button', { name: 'Planeswalk' }).click()
  await look('planechase, a phenomenon')
  await planes.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await look('menu')
  for (const item of ['Start over', 'Discard game', 'End game']) {
    await menu.getByRole('button', { name: item }).click()
    await look(`menu, ${item}`)
    await menu.getByRole('button', { name: 'Keep playing' }).click()
  }
  await menu.getByRole('button', { name: 'End game' }).click()
  await menu.getByRole('button', { name: 'Player 2', exact: true }).click()
  await expect(page.locator('.end:not(.shield)')).toBeVisible()
  await look('end screen')
  await page.getByRole('button', { name: 'Change result' }).click()
  await look('end screen, change result')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Draw who goes first' }).click()
  await look('start screen, first drawn')
  expect(small).toEqual([])
})

test('the table with 6 players: the slim bar, pills, scry and mana', async ({ page }) => {
  const small: string[] = []
  const look = async (screen: string) => small.push(...(await smallTargets(page, screen)))
  await pickByHand(page)
  await openStart(page, 6)
  await page.getByRole('button', { name: /^Type of game/ }).click()
  // An empty table takes the settings anew when one changes (et-9), so the switch goes first.
  await page.getByRole('switch', { name: /^Turn order balance/ }).click()
  await page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: '6', exact: true }).click()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  for (let i = 0; i < 6; i++) await seat(page, i, `Player ${i + 1}`, `Deck ${i + 1}`)
  await page.getByRole('button', { name: 'Start game' }).click()
  await look('table, who starts')
  await pick(page, 0)
  await look('table, who is second')
  await pick(page, 1)
  await look('table, playing')
  await gameOn(page, 0, 'clockwise', true, Array.from({ length: 6 }, (_, seat) => ({ kind: 'cant-lose', seat, on: true })))
  await look('table, nobody can lose')
  expect(small).toEqual([])
})

test('home, Atlas, Chronicle and Settings', async ({ browser }) => {
  test.setTimeout(120_000)
  const page = await phone(browser)
  const small: string[] = []
  const look = async (screen: string) => small.push(...(await smallTargets(page, screen)))
  await look('settings, no group')
  await groupWith(page, FRIDAY)

  await look('atlas')
  await page.getByRole('button', { name: 'Map' }).click()
  await look('atlas, map')
  await page.getByRole('button', { name: 'List' }).click()
  await page.locator('.deck', { hasText: 'Krenko' }).getByRole('button').first().click()
  await look('deck page')
  await page.getByRole('button', { name: 'Change the deck' }).click()
  await look('deck form')
  await page.getByRole('button', { name: /^Change the style/ }).click()
  await look('style')
  await page.reload()
  await openTab(page, 'Atlas')
  await page.getByRole('button', { name: '+ Deck' }).click()
  await page.getByRole('button', { name: 'Owner' }).click()
  await look('new deck, the list of owners')

  await page.reload()
  await openTab(page, 'Chronicle')
  const show = page.getByRole('group', { name: 'Show' })
  await look('chronicle, players')
  await show.getByRole('button', { name: 'Decks' }).click()
  await look('chronicle, decks')
  await show.getByRole('button', { name: 'Games' }).click()
  await page.locator('.night-head').first().click()
  await look('chronicle, games')
  await page.locator('.night-games .game').first().click()
  await look('a game')
  await page.locator('[data-part=move]').getByRole('button', { name: /^(Change|Add)$/ }).click()
  await look('a game, its winning move')
  await page.getByRole('region', { name: 'Game' }).getByRole('button', { name: 'Back', exact: true }).click()
  await show.getByRole('button', { name: 'Players' }).click()
  await page.locator('[data-player="players/wren"]').click()
  await look('a player')

  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await look('home')
  await openTab(page, 'Settings')
  await look('settings')
  for (const topic of ['Battlefield', 'Display', 'About']) {
    await openTopic(page, topic)
    await look(`settings, ${topic}`)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
  }
  await openTopic(page, 'Battlefield')
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await look('settings, the types of game')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: /^Planechase/ }).click()
  await look('settings, Planechase')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await openTopic(page, 'Display')
  await page.getByRole('switch', { name: 'Burn-in protection' }).click()
  await look('settings, Display with burn-in protection')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await openGroupRow(page)
  await look('settings, the group')
  await page.getByRole('button', { name: 'Rename the group' }).click()
  await look('settings, renaming the group')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Admin', exact: true }).click()
  await look('settings, the admin panel')
  await page.getByRole('button', { name: 'Add a device' }).click()
  await look('settings, adding a device')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Leave the group' }).click()
  await look('settings, leaving')
  expect(small).toEqual([])
})
