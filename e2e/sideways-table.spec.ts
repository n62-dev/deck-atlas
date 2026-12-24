import { expect, test, type Page } from '@playwright/test'
import { expectFits, gameOn, resize, unreachable, wideFont } from './fit.js'
import { knockOut, passTurn, pick, pickByHand, startGame, startWith } from './helpers.js'
import { fakeScryfall, preferences } from './table-art.js'

/*
 * The table on a phone turned sideways during a game (et-14; Norman: usable, not designed): the same tiles in the same places, each name
 * whole, each life total readable, everything inside its tile, the player window's buttons at least 48 px, and every field of the end screen
 * within reach. Home and the window for a new game sideways are landscape.spec.ts.
 * 863x304 is a Pixel 7 lying sideways under Chrome's bar, 640x300 a small phone, 783x412 Norman's phone as the package names it.
 */
const SIDEWAYS = [{ width: 863, height: 304 }, { width: 640, height: 300 }, { width: 783, height: 412 }]
const STANDING = { width: 412, height: 783 }
const label = (size: { width: number; height: number }) => `${size.width}x${size.height}`

// With commander art, so the line with its artist has to fit as well.
test.use({ serviceWorkers: 'block', ...preferences({ oled: false, commanderArt: true }) })
test.beforeEach(async ({ page }) => {
  await wideFont(page)
  await fakeScryfall(page)
})

/** Names cut short, and life totals smaller than 28 px. */
function unreadable(page: Page): Promise<string[]> {
  return page.evaluate(() => [
    ...[...document.querySelectorAll<HTMLElement>('.table [data-player-name]')].filter(name => name.clientWidth < name.scrollWidth).map(name => `${name.textContent} is cut`),
    ...[...document.querySelectorAll('.table [data-life-total]')].filter(total => parseFloat(getComputedStyle(total).fontSize) < 28).map(total => `a life total of ${getComputedStyle(total).fontSize}`),
  ])
}

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players sideways: names whole, life readable, everything inside its tile; standing again as before`, async ({ page }) => {
    await pickByHand(page)
    await startGame(page, count)
    const look = async (state: string) => {
      for (const size of SIDEWAYS) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${label(size)}, ${state}`)
        expect(await unreadable(page), `${count} players at ${label(size)}, ${state}`).toEqual([])
      }
      await resize(page, STANDING)
      await expectFits(page, `${count} players standing, ${state}`)
    }
    await look('nobody chosen yet')
    await pick(page, 0)
    await look('who is second')
    if (count > 2) await pick(page, 1)
    for (let turn = 1; turn < count; turn++) {
      await look(`seat ${turn - 1}'s turn`)
      await passTurn(page)
    }
  })
}

for (const count of [3, 4, 5, 6]) {
  test(`${count} players sideways with turn order balance: scry and mana fit, whoever goes first`, async ({ page }) => {
    await startGame(page, count)
    for (let first = 0; first < count; first++) {
      await gameOn(page, first, 'clockwise', true)
      for (const size of SIDEWAYS) {
        await resize(page, size)
        await expectFits(page, `${count} players at ${label(size)}, seat ${first} first`)
      }
    }
  })
}

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players sideways: the player window's buttons are 48 px or more and in reach, "Out?" and the gravestone fit`, async ({ page }) => {
    await pickByHand(page)
    await startGame(page, count)
    await startWith(page, 0)
    for (const size of SIDEWAYS) {
      await resize(page, size)
      for (const seat of [0, count - 1]) {
        const at = `${label(size)}, the window of seat ${seat}`
        await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
        // Their own size, as the window is turned to its player.
        const small = await page.locator('.pw .body button').evaluateAll((buttons: HTMLElement[]) =>
          buttons.filter(b => b.offsetWidth < 48 || b.offsetHeight < 48).map(b => `${b.getAttribute('aria-label') ?? b.textContent} ${b.offsetWidth}x${b.offsetHeight}`))
        expect(small, at).toEqual([])
        expect(await unreachable(page, '.pw'), at).toEqual([])
        await page.locator('.pw').getByRole('button', { name: 'Actions' }).click()
        expect(await unreachable(page, '.pw'), `${at}, the actions`).toEqual([])
        await page.locator('.pw').getByRole('button', { name: 'K.O.' }).click()
        expect(await unreachable(page, '.pw'), `${at}, how is the player out`).toEqual([])
        await page.locator('.pw').getByRole('button', { name: 'Close' }).click()
      }
    }

    // A player out and one asked "Out?" at 0 life: every word on the tile, every button in reach.
    await resize(page, SIDEWAYS[0])
    if (count > 2) {
      await knockOut(page, 1, 'Card effect')
      await expect(page.locator('[data-player-id="1"] .gone')).toBeVisible()
    }
    const last = page.locator(`[data-player-id="${count - 1}"]`)
    for (let i = 0; i < 40; i++) await last.getByRole('button', { name: /^Decrease/ }).click()
    await expect(last.getByText(/Out or still in$/)).toBeVisible()
    const cut = await page.locator('.table .seat').evaluateAll(tiles => tiles.flatMap((tile, i) => {
      const box = tile.getBoundingClientRect()
      return [...tile.querySelectorAll('.gone *, .ask *')].filter(element => {
        const r = element.getBoundingClientRect()
        return r.width > 0 && (r.left < box.left - 1 || r.top < box.top - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)
      }).map(element => `seat ${i}: ${element.textContent?.trim()} sticks out`)
    }))
    expect(cut).toEqual([])
    // The halves of a tile are − and +: the whole half takes the tap, so its middle may lie under the life total or the small field.
    expect((await unreachable(page, '.table .seat')).filter(problem => !/^(Increase|Decrease) /.test(problem))).toEqual([])
  })
}

test('sideways, the end screen leaves the form the whole screen, and every field and button can be reached', async ({ page }) => {
  await pickByHand(page)
  await startGame(page, 4)
  await startWith(page, 0)
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'End game' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Player 1', exact: true }).click()
  await expect(page.locator('.end:not(.shield)')).toBeVisible()
  for (const size of SIDEWAYS) {
    await resize(page, size)
    // Back to game and Done come at the end of the page, not over the form.
    await page.locator('.end').evaluate(end => end.scrollTo(0, 0))
    await expect(page.locator('.end footer')).not.toBeInViewport()
    expect(await unreachable(page, '.end'), label(size)).toEqual([])
    const hidden = await page.locator('.end :is(input, textarea)').evaluateAll(fields => fields.filter(field => {
      field.scrollIntoView({ block: 'center' })
      const r = field.getBoundingClientRect()
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== field
    }).map(field => field.getAttribute('placeholder')))
    expect(hidden, label(size)).toEqual([])
  }
  await resize(page, STANDING)
  await expect(page.locator('.end footer')).toBeInViewport()
})

test('sideways, several fingers on several tiles count once each, and a tap on a counter in the window counts once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 6)
  await resize(page, SIDEWAYS[0])
  const client = await page.context().newCDPSession(page)
  type Point = { x: number; y: number; id: number }
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: Point[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (name: string, id: number): Promise<Point> => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const life = (seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
  const one = await finger("Decrease Player 1's life", 1)
  const two = await finger("Increase Player 3's life", 2)
  const three = await finger("Decrease Player 6's life", 3)
  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await expect(life(0)).toHaveText('39')
  await expect(life(2)).toHaveText('41')
  await expect(life(5)).toHaveText('39')

  // The window's buttons let a sliding finger scroll it sideways (with the art's credit in its head it scrolls a little); a tap still counts once.
  await page.locator('[data-player-id="0"]').getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
  await page.getByRole('button', { name: 'Poison, 0' }).scrollIntoViewIfNeeded()
  const poison = await finger('Poison, 0', 4)
  await touch('touchStart', [poison])
  await touch('touchEnd', [poison])
  await expect(page.locator('.pw').getByRole('button', { name: 'Poison, 1' })).toBeVisible()
})
