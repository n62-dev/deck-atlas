import type { Page } from '@playwright/test'

/* Commander art on the tiles, for art.spec.ts and table-fit.spec.ts: Scryfall faked, and the art switch. */

/** A picture of 1 pixel, for every art crop. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

/** Scryfall, faked: it knows every commander of the test decks ("Commander 1" and so on, and "Partner One"), painted by "Artist of …". */
export async function fakeScryfall(page: Page) {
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
  await page.route('https://cards.scryfall.io/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }))
  return asked
}

/** For `test.use`: these preferences on the phone from the start, like `{ oled: false, commanderArt: true }`; "What's new" is seen, as in playwright.config.ts. */
export const preferences = (values: object) => ({
  storageState: {
    cookies: [],
    origins: [{ origin: 'http://127.0.0.1:4174', localStorage: [{ name: 'deck-atlas-preferences', value: JSON.stringify(values) }, { name: 'deck-atlas-news-seen', value: '9999-12-31' }] }],
  },
})
