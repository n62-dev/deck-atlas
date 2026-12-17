import { expect, test, type Page } from '@playwright/test'
import { openSettingsTopic, openTab } from './phones.js'
import { openStart, seatEveryone, startGame } from './helpers.js'
import { fakeScryfall, preferences } from './table-art.js'

test.use({ serviceWorkers: 'block' })

const pictures = (page: Page) => page.locator('.table .art img.loaded')

test('art is off at first: the tiles stay plain and Scryfall is never asked', async ({ page }) => {
  const asked = await fakeScryfall(page)
  await startGame(page, 4)
  await expect(page.locator('.table .seat')).toHaveCount(4)
  await page.waitForTimeout(300)
  await expect(page.locator('.table .art')).toHaveCount(0)
  expect(asked).toEqual([])
})

test('switched on in Settings: every tile shows its commander, looked up in one request and kept for the next game', async ({ page }) => {
  const asked = await fakeScryfall(page)
  await openStart(page, 4)
  await openSettingsTopic(page, 'Display')
  const art = page.getByRole('switch', { name: 'Commander art' })
  await expect(art).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByText('Turn off burn-in protection to show art.')).toBeHidden()
  await art.click()
  await expect(art).toHaveAttribute('aria-checked', 'true')

  await openTab(page, 'Battlefield')
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(pictures(page)).toHaveCount(4)
  expect(asked).toEqual([['commander 1', 'commander 2', 'commander 3', 'commander 4']])
  for (let i = 0; i < 4; i++) await expect(page.locator(`[data-player-id="${i}"]`)).toHaveClass(/has-art/)

  // The artist is in the player's window, as Scryfall asks.
  await page.getByRole('button', { name: 'Commander damage, poison and counters for Player 2' }).click()
  await expect(page.getByRole('dialog', { name: 'Player 2' })).toContainText('Art by Artist of commander 2')

  // A reload asks nothing: the phone kept what it found, and the browser the pictures.
  await page.reload()
  await expect(pictures(page)).toHaveCount(4)
  expect(asked).toHaveLength(1)
})

test.describe('with art switched on', () => {
  test.use(preferences({ oled: false, commanderArt: true }))

  test('partners share the tile, half each; who is out has a plain tile', async ({ page }) => {
    const asked = await fakeScryfall(page)
    await openStart(page, 3)
    await page.evaluate(async () => {
      const idb = await new Promise<IDBDatabase>(resolve => (indexedDB.open('deck-atlas').onsuccess = event => resolve((event.target as IDBOpenDBRequest).result)))
      const decks = idb.transaction('decks', 'readwrite').objectStore('decks')
      const deck = await new Promise<Record<string, unknown>>(resolve => (decks.get('decks/test-1').onsuccess = event => resolve((event.target as IDBRequest).result)))
      await new Promise(resolve => (decks.put({ ...deck, secondCommander: 'Partner One' }).onsuccess = resolve))
      idb.close()
    })
    await page.reload()
    await openTab(page, 'Battlefield')
    await seatEveryone(page, 3)
    await page.getByRole('button', { name: 'Start game' }).click()

    await expect(pictures(page)).toHaveCount(4)
    expect(asked).toEqual([['commander 1', 'partner one', 'commander 2', 'commander 3']])
    const halves = await page.locator('[data-player-id="0"] .art img').evaluateAll(images => images.map(image => image.getBoundingClientRect()))
    const tile = (await page.locator('[data-player-id="0"]').boundingBox())!
    expect(halves).toHaveLength(2)
    // Side by side as the player sees them, so on the screen they split the tile along its length, whichever way it is turned.
    for (const half of halves) expect(Math.abs(half.width * half.height - (tile.width * tile.height) / 2)).toBeLessThan(tile.width * tile.height * 0.03)
    // A tiny line on the tile names both artists, as Scryfall wants them on the same screen as the picture.
    await expect(page.locator('[data-player-id="0"] .artist')).toHaveText('Art by Artist of commander 1 & Artist of partner one')
    await expect(page.locator('[data-player-id="1"] .artist')).toHaveText('Art by Artist of commander 2')

    await page.getByRole('button', { name: 'Commander damage, poison and counters for Player 1' }).click()
    const window = page.getByRole('dialog', { name: 'Player 1' })
    await expect(window).toContainText('Art by Artist of commander 1 and Artist of partner one')
    await window.getByRole('button', { name: 'K.O.' }).click()
    await window.getByRole('button', { name: 'Gave up' }).click()
    await expect(page.locator('[data-player-id="0"] .art')).toHaveCount(0)
    await expect(page.locator('[data-player-id="0"] .artist')).toHaveCount(0)
    await expect(pictures(page)).toHaveCount(2)
  })

  test('several fingers at once on tiles with art count once each: the picture and the artist catch no touches', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
    await fakeScryfall(page)
    await startGame(page, 4)
    await expect(pictures(page)).toHaveCount(4)
    const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
    const finger = async (name: string, id: number) => {
      const box = (await page.getByRole('button', { name }).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 3, id }
    }
    const one = await finger("Decrease Player 1's life", 1)
    const two = await finger("Decrease Player 2's life", 2)
    const three = await finger("Increase Player 2's life", 3)
    // One on Player 3's artist line: it counts for the half of the tile under it.
    const line = (await page.locator('[data-player-id="2"] .artist').boundingBox())!
    const four = { x: line.x + line.width / 2, y: line.y + line.height / 2, id: 4 }
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

    await touch('touchStart', [one])
    await touch('touchStart', [one, two])
    await touch('touchStart', [one, two, three])
    await touch('touchStart', [one, two, three, four])
    await touch('touchEnd', [two])
    await touch('touchEnd', [one])
    await touch('touchEnd', [four])
    await touch('touchEnd', [three])
    await expect(life(0)).toHaveText('39')
    await expect(life(1)).toHaveText('40')
    await expect(life(2)).toHaveText(/^(39|41)$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // A tap on the line alone counts for the half under it, and opens no window.
    const before = Number(await life(3).textContent())
    const fourth = (await page.locator('[data-player-id="3"] .artist').boundingBox())!
    await page.touchscreen.tap(fourth.x + fourth.width / 2, fourth.y + fourth.height / 2)
    await expect(life(3)).not.toHaveText(String(before))
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('6 players: the art lies on the tiles too, under the orbs', async ({ page }) => {
    await fakeScryfall(page)
    await startGame(page, 6)
    await expect(page.locator('.table .seat .art img.loaded')).toHaveCount(6)
    // The artist is on the tile itself, facing its player.
    await expect(page.locator('.table .seat .artist')).toHaveCount(6)
    await expect(page.locator('.table .seat.has-art')).toHaveCount(6)
  })

  test('offline the tiles stay plain at once, without an error; the art comes when the connection does', async ({ page, context }) => {
    const asked = await fakeScryfall(page)
    await openStart(page, 4)
    await seatEveryone(page, 4)
    await context.setOffline(true)
    await page.getByRole('button', { name: 'Start game' }).click()
    await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.locator('.table .art')).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    expect(asked).toEqual([])
    // The game goes on as ever.
    await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
    await expect(page.locator('[data-player-id="0"] [data-life-total]')).toHaveText('39')

    await context.setOffline(false)
    await expect(pictures(page)).toHaveCount(4)
    expect(asked).toHaveLength(1)
  })

  test('a picture that cannot load leaves its tile plain', async ({ page }) => {
    await fakeScryfall(page)
    await page.route('https://cards.scryfall.io/**', route => route.abort('internetdisconnected'))
    await startGame(page, 4)
    await expect(page.locator('.table .art img')).toHaveCount(0)
    await expect(page.locator('.table .art .pictures:has(.loaded)')).toHaveCount(0)
    await expect(page.locator('.table .artist')).toHaveCount(0)
  })
})

test.describe('with art switched on and burn-in protection on', () => {
  test.use(preferences({ oled: true, commanderArt: true }))

  test('AMOLED mode has no art, and Scryfall is never asked', async ({ page }) => {
    const asked = await fakeScryfall(page)
    await startGame(page, 4)
    await expect(page.locator('.table .seat')).toHaveCount(4)
    await page.waitForTimeout(300)
    await expect(page.locator('.table .art')).toHaveCount(0)
    await expect(page.locator('.table .artist')).toHaveCount(0)
    expect(asked).toEqual([])
  })

  test('Settings greys the art switch out with the way to it, and it works again once protection is off', async ({ page }) => {
    await page.goto('/')
    await openSettingsTopic(page, 'Display')
    const art = page.getByRole('switch', { name: 'Commander art' })
    const line = page.getByText('Turn off burn-in protection to show art.')
    await expect(art).toBeDisabled()
    await expect(art).toHaveAttribute('aria-checked', 'false')
    await expect(line).toBeVisible()
    // The "?" beside it still opens.
    await page.getByRole('button', { name: 'About commander art' }).click()
    await expect(page.getByRole('dialog', { name: 'About commander art' })).toContainText('Scryfall')
    await page.mouse.click(5, 5)

    await page.getByRole('switch', { name: 'Burn-in protection' }).click()
    await expect(line).toBeHidden()
    await expect(art).toBeEnabled()
    await expect(art).toHaveAttribute('aria-checked', 'true')
    await art.click()
    await expect(art).toHaveAttribute('aria-checked', 'false')
  })
})
