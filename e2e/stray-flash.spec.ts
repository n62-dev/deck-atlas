import { expect, test, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { openStart, seatEveryone, startGame } from './helpers.js'
import { openSettingsTopic, openTab, phone, test as phoneTest } from './phones.js'

test.use({ serviceWorkers: 'block' })

/*
 * Norman's phone test (et-33): a tap on turn order balance's mana, or on the player window's X over another tile, lit that tile's − or + half
 * for a moment, the grey of a press, though nothing changed. The phone's browser makes what lies under the finger `:active` for a moment
 * after a tap, and the button tapped was gone by then; the halves now light only while a finger is down on them (data-pressed). Touch through
 * the debugging protocol doesn't bring that moment about, so these tests watch every frame for a lit half, and check that a finger on − does
 * light it.
 */

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)

/** From now on, every frame, which halves of the tiles have a background: what lit up, by name. */
async function watchHalves(page: Page) {
  await page.evaluate(() => {
    const lit = new Set<string>()
    Object.assign(window, { lit })
    const look = () => {
      for (const half of document.querySelectorAll<HTMLElement>('.table .half')) {
        if (getComputedStyle(half).backgroundColor !== 'rgba(0, 0, 0, 0)') lit.add(half.getAttribute('aria-label')!)
      }
      requestAnimationFrame(look)
    }
    look()
  })
  return () => page.evaluate(() => [...(window as unknown as { lit: Set<string> }).lit])
}

/** One finger down in the middle of `button`, a moment, and lifted. */
async function touch(page: Page, button: Locator, lift = true) {
  const box = (await button.boundingBox())!
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }] })
  if (!lift) return client
  await page.waitForTimeout(120)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(400)
  return client
}

test('a tap on turn order balance\'s mana or scry lights no half of the tile; a finger on − does, while it is down', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real touch needs the Chromium debugging protocol')
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  await page.getByRole('switch', { name: /^Turn order balance/ }).click()
  await openTab(page, 'Battlefield')
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await tile(page, 1).getByRole('button', { name: /starts/ }).click()
  await tile(page, 2).getByRole('button', { name: /second/ }).click()

  const lit = await watchHalves(page)
  await touch(page, tile(page, 0).getByRole('button', { name: /one mana of any colour/ }))
  await touch(page, tile(page, 3).getByRole('button', { name: /scry \d/ }))
  await expect(page.locator('.bonus')).toHaveCount(0)
  expect(await lit()).toEqual([])
  await expect(page.locator('[data-life-total]')).toHaveText(['40', '40', '40', '40'])

  const client = await touch(page, tile(page, 0).getByRole('button', { name: /^Decrease/ }), false)
  await expect.poll(lit).toEqual(["Decrease Player 1's life"])
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(tile(page, 0).locator('[data-life-total]')).toHaveText('39')
  await expect(tile(page, 0).getByRole('button', { name: /^Decrease/ })).not.toHaveAttribute('data-pressed')
})

test('closing the player window with its X lights nothing on the tile underneath, and changes nothing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real touch needs the Chromium debugging protocol')
  await startGame(page, 4)
  const lit = await watchHalves(page)
  for (const seat of [0, 1, 2, 3]) {
    await tile(page, seat).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
    await touch(page, page.getByRole('dialog').getByRole('button', { name: 'Close' }))
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  expect(await lit()).toEqual([])
  await expect(page.locator('[data-life-total]')).toHaveText(['40', '40', '40', '40'])
})

/**
 * Norman (fb-7): a deck tapped in Chronicle's Decks looked as if its page opened, closed and opened again. Atlas came in with its fade and
 * the deck's page slid in by itself as well, from transparent, so for the first frames Atlas's list showed through it. Every frame from the
 * tap: the deck's pages that were mounted, and the lowest opacity the page had.
 */
async function watchDeckPage(page: Page, tap: Locator) {
  await page.evaluate(() => {
    const seen = new Set<Element>()
    const watched = { mounts: 0, lowest: 1 }
    Object.assign(window, { watched })
    const look = () => {
      const shown = document.querySelector('.deck-page')
      if (shown && !seen.has(shown)) (seen.add(shown), watched.mounts++)
      if (shown) watched.lowest = Math.min(watched.lowest, Number(getComputedStyle(shown).opacity))
      requestAnimationFrame(look)
    }
    look()
  })
  await tap.click()
  await page.waitForTimeout(500)
  return page.evaluate(() => (window as unknown as { watched: { mounts: number; lowest: number } }).watched)
}

phoneTest('a deck opened from Chronicle comes in once, with Atlas, and its list never shows through; from Atlas’s list it slides in', async ({ browser }) => {
  const page = await phone(browser)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Decks' }).click()
  expect(await watchDeckPage(page, page.locator('.rank[data-deck]').first())).toEqual({ mounts: 1, lowest: 1 })
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await openTab(page, 'Atlas')
  // A page opened in the area's first 300 ms comes with the area and only fades with it (App.svelte); a player is slower than that.
  await page.waitForTimeout(400)
  const fromList = await watchDeckPage(page, page.locator('.found-decks .deck').first())
  expect(fromList.mounts).toBe(1)
  expect(fromList.lowest).toBeLessThan(0.5)
})
