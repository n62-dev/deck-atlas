import { expect, test } from '@playwright/test'
import { mockScryfall, openSetup } from './helpers.js'

test.use({ serviceWorkers: 'block' })

test('commander and Background searches use deterministic Scryfall responses', async ({ page }) => {
  await mockScryfall(page)
  await openSetup(page)

  const primarySearch = page.getByRole('textbox', { name: 'Search for a commander' }).first()
  await primarySearch.fill('wilson')
  await page.getByRole('button', { name: /Wilson, Refined Grizzly/ }).click()
  await expect(primarySearch).toHaveValue('Wilson, Refined Grizzly')

  const backgroundSearch = page.getByRole('textbox', { name: 'Search background (optional)…' })
  await backgroundSearch.fill('agent')
  await page.getByRole('button', { name: 'Agent of the Shadow Thieves' }).click()
  await expect(backgroundSearch).toHaveValue('Agent of the Shadow Thieves')
})

test('Scryfall failures are visible and do not block game setup', async ({ page }) => {
  await page.route('https://api.scryfall.com/**', route =>
    route.fulfill({ status: 429, contentType: 'application/json', body: '{}' })
  )
  await openSetup(page)

  await page.getByRole('textbox', { name: 'Search for a commander' }).first().fill('atraxa')
  await expect(page.getByRole('alert').filter({ hasText: 'Scryfall is unavailable' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled()
})

test('a "Partner with" commander brings its partner along', async ({ page }) => {
  const card = (name: string, other: string) => ({
    name,
    type_line: 'Legendary Creature — Human',
    oracle_text: `Partner with ${other} (When this creature enters, target player may put ${other} into their hand.)`,
    image_uris: { art_crop: `https://cards.scryfall.io/art_crop/front/a/b/${name.toLowerCase()}.jpg` },
  })
  await page.route('https://cards.scryfall.io/**', route => route.abort())
  await page.route('https://api.scryfall.com/cards/search**', route => route.fulfill({ json: { data: [card('Pir', 'Toothy')] } }))
  await page.route('https://api.scryfall.com/cards/named**', route => route.fulfill({ json: card('Toothy', 'Pir') }))
  await openSetup(page)

  const search = page.getByRole('textbox', { name: 'Search for a commander' }).first()
  await search.fill('pir')
  await page.getByRole('button', { name: 'Pir Partner with' }).click()
  await expect(search).toHaveValue('Pir')
  await expect(page.getByText('Partners with Toothy')).toBeVisible()

  await page.getByRole('button', { name: 'Remove partner' }).click()
  await expect(page.getByText('Partners with Toothy')).toBeHidden()
  await expect(search).toHaveValue('Pir')

  await page.getByRole('button', { name: 'Clear commander' }).click()
  await expect(search).toHaveValue('')
})
