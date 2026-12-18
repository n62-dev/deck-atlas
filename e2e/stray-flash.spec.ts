import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStart, seatEveryone, startGame } from './helpers.js'
import { openSettingsTopic, openTab } from './phones.js'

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
