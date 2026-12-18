import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { openTab, phone, test } from './phones.js'

/* Commander art in Atlas, with Scryfall faked and a made-up group put straight into the phone's database. A test phone can't reach Scryfall
   until a test answers for it. */

test.use({ serviceWorkers: 'block' })

/** A picture of 1 pixel, for every art crop. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

/** Scryfall, faked: it knows every commander, painted by "Artist of …". `pictures: false` lets no picture load. */
async function fakeScryfall(page: Page, { pictures = true } = {}) {
  const asked: string[][] = []
  await page.route('https://api.scryfall.com/**', async route => {
    const names = (route.request().postDataJSON().identifiers as { name: string }[]).map(id => id.name)
    asked.push(names)
    const data = names.map(name => ({
      name,
      artist: `Artist of ${name}`,
      image_uris: { art_crop: `https://cards.scryfall.io/art_crop/front/a/b/${encodeURIComponent(name)}.jpg?1` },
    }))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ object: 'list', not_found: [], data }) })
  })
  await showPictures(page, pictures)
  return asked
}
const showPictures = (page: Page, load: boolean) =>
  page.route('https://cards.scryfall.io/**', route => (load ? route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }) : route.abort()))

/** The phone loses its connection and finds it again, as in airplane mode. */
async function backOnline(page: Page) {
  await page.context().setOffline(true)
  await page.context().setOffline(false)
}

const rows = (page: Page) => page.locator('.found-decks .deck')
const loaded = (where: ReturnType<Page['locator']>) => where.locator('.commander-art img.loaded')
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const card = (page: Page) => page.getByRole('group', { name: 'Chosen deck' })
const showMap = (page: Page) => page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Map' }).click()
/**
 * What the square shows where no picture covers it (et-34): the deck's style colours, softly, over its place's plain grey, and the deck's
 * first letter.
 */
const standIn = (where: ReturnType<Page['locator']>) =>
  where.locator('.commander-art').first().evaluate(art => {
    const [own, place] = [getComputedStyle(art), getComputedStyle(art.parentElement!)]
    const gradient = own.backgroundImage.startsWith('linear-gradient(') ? 'style colours' : own.backgroundImage
    return `${gradient} ${own.backgroundColor} | ${place.backgroundColor} | ${art.querySelector('.letter')?.textContent ?? ''}`
  })
const KRENKO = 'style colours rgba(0, 0, 0, 0) | rgb(74, 79, 87) | K'

async function tapDot(page: Page, decks: string) {
  const box = (await page.locator(`.deck-map .dot[data-decks="${decks}"] circle:not(.halo)`).boundingBox())!
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
}

test('online: art in the list, on the deck page with its artist, and on the map’s card, from one request kept for the next start', async ({ browser }) => {
  const page = await phone(browser)
  const asked = await fakeScryfall(page)
  await groupWith(page, FRIDAY)

  // Nine decks, the one with partners two pictures, half each; Atraxa is asked for once.
  await expect(loaded(rows(page))).toHaveCount(10)
  expect(asked).toHaveLength(1)
  expect(asked[0].toSorted()).toEqual([
    'atraxa, praetors’ voice', 'edgar markov', 'kess, dissident mage', 'korvold, fae-cursed king', 'krenko, mob boss', 'lathril, blade of the elves',
    'thrasios, triton hero', 'tymna the weaver', 'yuriko, the tiger’s shadow',
  ])
  const partners = await loaded(rows(page).filter({ hasText: 'Thrasios' })).evaluateAll(images => images.map(image => image.getBoundingClientRect().width))
  expect(partners).toEqual([26, 26])
  // Under the picture, the deck's style and letter; a deck without a style has only its letter on the plain grey.
  expect(await standIn(rows(page).filter({ hasText: 'Krenko' }))).toBe(KRENKO)
  expect(await standIn(rows(page).filter({ hasText: 'Lathril' }))).toBe('none rgba(0, 0, 0, 0) | rgb(74, 79, 87) | L')
  // Small art has no artist: one line at the foot of the list says where it comes from, and the map's card has it too.
  const credit = page.locator('.art-credit')
  await expect(credit).toHaveText(['Art from Scryfall. ™ & © Wizards of the Coast'])
  await expect(page.locator('.found-decks > :last-child')).toHaveClass(/art-credit/)

  await rows(page).filter({ hasText: 'Thrasios' }).click()
  await expect(loaded(deckPage(page))).toHaveCount(2)
  await expect(deckPage(page)).toContainText(
    'Art by Artist of thrasios, triton hero and Artist of tymna the weaver, from Scryfall. ™ & © Wizards of the Coast'
  )
  // The banner is 16:9, about 210 px high on a phone, so the art isn't a thin strip (Norman, fb-7); at most 240 px on a wide screen.
  const banner = (await deckPage(page).locator('.art').boundingBox())!
  expect(banner.height).toBeCloseTo((banner.width * 9) / 16, 0)
  expect(banner.height).toBeGreaterThan(180)
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 1280, height: 800 })
  expect((await deckPage(page).locator('.art').boundingBox())!.height).toBeCloseTo(240, 0)
  await page.setViewportSize(size)
  await deckPage(page).getByRole('button', { name: 'Back' }).click()

  await showMap(page)
  // Krenko and Edgar lie close together: "Select" shows both pictures, and the card the one picked.
  await tapDot(page, 'decks/0')
  const which = page.getByRole('group', { name: 'Select' })
  await expect(loaded(which)).toHaveCount(2)
  await which.getByRole('button', { name: /Krenko/ }).click()
  await expect(loaded(card(page))).toHaveCount(1)
  await expect(page.locator('.card-place .art-credit')).toHaveText('Art from Scryfall. ™ & © Wizards of the Coast')
  expect(asked).toHaveLength(1)

  // Nothing of it is stored with a deck, which is what is shared; the phone keeps it apart.
  const stored = await page.evaluate(async () => {
    const idb = await new Promise<IDBDatabase>(resolve => (indexedDB.open('deck-atlas').onsuccess = event => resolve((event.target as IDBOpenDBRequest).result)))
    const decks = await new Promise<unknown[]>(resolve => (idb.transaction('decks').objectStore('decks').getAll().onsuccess = event => resolve((event.target as IDBRequest).result)))
    idb.close()
    return JSON.stringify(decks)
  })
  expect(stored).not.toMatch(/scryfall|Artist of|color/i)
  expect(await page.evaluate(() => localStorage.getItem('deck-atlas-card-art'))).toContain('Artist of krenko, mob boss')

  // The next start asks nothing.
  await page.reload()
  await openTab(page, 'Atlas')
  await expect(loaded(rows(page))).toHaveCount(10)
  expect(asked).toHaveLength(1)
})

test('offline: the style and letter in the squares, no banner on the deck page; the art once the phone is online again, without a reload', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  expect(await standIn(rows(page).filter({ hasText: 'Krenko' }))).toBe(KRENKO)
  await rows(page).filter({ hasText: 'Krenko' }).click()
  await expect(deckPage(page)).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.locator('.commander-art img')).toHaveCount(0)
  // No big grey block (et-34): the page starts with the deck's names.
  await expect(deckPage(page).locator('.art')).toBeHidden()
  await expect(deckPage(page).getByText('Krenko, Mob Boss')).toBeInViewport()
  await expect(deckPage(page)).not.toContainText('Art by')

  // Airplane mode: the phone knows it is offline and asks nothing. Then the connection comes back.
  await page.context().setOffline(true)
  const asked = await fakeScryfall(page)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForTimeout(300)
  expect(asked).toEqual([])
  await page.context().setOffline(false)

  await expect(loaded(deckPage(page))).toHaveCount(1)
  await expect(deckPage(page).locator('.art')).toBeVisible()
  await expect(deckPage(page)).toContainText('Art by Artist of krenko, mob boss')
  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await expect(loaded(rows(page))).toHaveCount(10)
  // The list asks for the group, the page for its own deck.
  expect(asked.length).toBeLessThanOrEqual(2)
})

test('a picture that can’t load leaves the style and letter, and no banner or artist on the deck page; it loads once the phone is online again', async ({ browser }) => {
  const page = await phone(browser)
  await fakeScryfall(page, { pictures: false })
  await groupWith(page, records(['Wren'], [['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3]], []))
  const krenko = rows(page).filter({ hasText: 'Krenko' })
  await expect(krenko.locator('.commander-art img')).toHaveCount(0)
  expect(await standIn(krenko)).toBe(KRENKO)
  await krenko.click()
  await expect(deckPage(page).locator('.art')).toBeHidden()
  await expect(deckPage(page)).not.toContainText('Art by')
  await deckPage(page).getByRole('button', { name: 'Back' }).click()

  await showPictures(page, true)
  await backOnline(page)
  await expect(loaded(krenko)).toHaveCount(1)
})

test('several fingers at once on rows and the card with art: at most one deck page, and the next tap works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await fakeScryfall(page)
  await groupWith(page, FRIDAY)
  await expect(loaded(rows(page))).toHaveCount(10)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const onArt = async (where: ReturnType<Page['locator']>, id: number) => {
    const box = (await where.locator('.commander-art').first().boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }

  const fingers = [await onArt(rows(page).filter({ hasText: 'Edgar' }), 1), await onArt(rows(page).filter({ hasText: 'Kess' }), 2)]
  await touch('touchStart', fingers.slice(0, 1))
  await touch('touchStart', fingers)
  await touch('touchEnd', fingers.slice(1))
  await touch('touchEnd', fingers.slice(0, 1))
  await page.waitForTimeout(300)
  expect(await deckPage(page).count()).toBeLessThanOrEqual(1)
  if (await deckPage(page).count()) await deckPage(page).getByRole('button', { name: 'Back' }).tap()
  await expect(deckPage(page)).toHaveCount(0)

  // A tap on the picture opens the deck, as anywhere on the row.
  await rows(page).filter({ hasText: 'Korvold' }).locator('.commander-art').tap()
  await expect(deckPage(page).getByRole('heading', { name: 'Korvold' })).toBeVisible()
  await deckPage(page).getByRole('button', { name: 'Back' }).tap()

  // On the map, a finger on the card's picture and one on the map.
  await showMap(page)
  await tapDot(page, 'decks/3')
  await expect(loaded(card(page))).toHaveCount(1)
  const art = await onArt(card(page), 3)
  const map = (await page.locator('.deck-map').boundingBox())!
  const both = [{ x: map.x + 20, y: map.y + 20, id: 4 }, art]
  await touch('touchStart', both.slice(0, 1))
  await touch('touchStart', both)
  await touch('touchEnd', both.slice(1))
  await touch('touchEnd', both.slice(0, 1))
  await page.waitForTimeout(300)
  expect(await deckPage(page).count()).toBeLessThanOrEqual(1)
  if (await deckPage(page).count()) await deckPage(page).getByRole('button', { name: 'Back' }).tap()
  if (!(await card(page).count())) await tapDot(page, 'decks/3')
  await card(page).locator('.commander-art').tap()
  await expect(deckPage(page).getByRole('heading', { name: 'Kess' })).toBeVisible()
})

test('a commander with two faces, alone or as a partner, shows its front: Scryfall finds it only by a face’s name (et-33)', async ({ browser }) => {
  const page = await phone(browser)
  // As Scryfall answers (checked 2026-12-18): "Urabrask // The Great Work" is not found, "Urabrask" is; the card has its pictures on its faces.
  const asked: string[] = []
  const faces = { urabrask: ['Urabrask', 'The Great Work'], esika: ['Esika, God of the Tree', 'The Prismatic Bridge'] } as const
  await page.route('https://api.scryfall.com/**', async route => {
    const names = (route.request().postDataJSON().identifiers as { name: string }[]).map(id => id.name)
    asked.push(...names)
    const data = Object.values(faces).filter(([front]) => names.includes(front.toLowerCase())).map(([front, back]) => ({
      name: `${front} // ${back}`,
      artist: `Artist of ${front}`,
      card_faces: [front, back].map(face => ({ name: face, artist: `Artist of ${front}`, image_uris: { art_crop: `https://cards.scryfall.io/art_crop/${encodeURIComponent(face)}.jpg` } })),
    }))
    const notFound = names.filter(name => !data.some(card => card.name.toLowerCase().startsWith(name))).map(name => ({ name }))
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ object: 'list', not_found: notFound, data }) })
  })
  await showPictures(page, true)
  await groupWith(page, records(['Wren', 'Tobin'], [
    ['Wren', 'Urabrask // The Great Work', 'Urabrask', null, null],
    ['Tobin', 'Esika, God of the Tree // The Prismatic Bridge', 'Esika + Tymna', null, null, 'Tymna the Weaver'],
  ], []))

  await expect(loaded(rows(page).filter({ hasText: 'Urabrask' }))).toHaveCount(1)
  await expect(loaded(rows(page).filter({ hasText: 'Urabrask' }))).toHaveAttribute('src', /Urabrask\.jpg/)
  // This Scryfall doesn't know Tymna: Esika's front stands alone.
  await expect(loaded(rows(page).filter({ hasText: 'Esika' }))).toHaveAttribute('src', /Esika/)
  expect(asked.toSorted()).toEqual(['esika, god of the tree', 'tymna the weaver', 'urabrask'])
})
