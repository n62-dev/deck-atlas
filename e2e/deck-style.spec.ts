import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { phone, test } from './phones.js'

/* Entering a deck's style in Atlas, and the small map. The phone's own player is Mira, who owns no deck in the made-up group. */

const form = (page: Page) => page.getByRole('region', { name: /^(New deck|Change the deck)$/ })
const style = (page: Page) => page.getByRole('region', { name: 'Style' })
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const more = (page: Page, archetype: string) => style(page).getByRole('button', { name: `More ${archetype}` })
const less = (page: Page, archetype: string) => style(page).getByRole('button', { name: `Less ${archetype}` })
const share = (page: Page, archetype: string) => style(page).getByRole('status', { name: archetype, exact: true })
/** The page's one button (et-40): grey with what is left, blue "Set" once all 100 are given. */
const use = (page: Page) => style(page).getByRole('button', { name: /^(Set|\d+ left)$/ })
const left = use
const clear = (page: Page) => style(page).getByRole('button', { name: 'Clear', exact: true })
const background = (page: Page) => use(page).evaluate(button => getComputedStyle(button).backgroundColor)
const offline = (page: Page) => page.route('https://api.scryfall.com/**', route => route.abort('internetdisconnected'))

test('a new deck gets a style: 100 points in steps of 5, the dot hollow until all are given', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await form(page).getByRole('textbox', { name: 'Commander', exact: true }).fill('Kraum, Ludevic’s Opus')
  await form(page).getByRole('button', { name: 'Add the style' }).click()

  await expect(style(page).getByRole('heading', { name: 'Style of Kraum' })).toBeVisible()
  // The four archetypes are explained behind the "?"; a tap beside the panel closes it.
  await style(page).getByRole('button', { name: 'About the style' }).click()
  await expect(page.getByRole('dialog', { name: 'About the style' })).toContainText('Aggro wins by attacking.')
  await page.mouse.click(5, 5)
  await expect(page.getByRole('dialog', { name: 'About the style' })).toBeHidden()
  // One button, grey and not tappable while points are left, with the number on it.
  await expect(left(page)).toHaveText('100 left')
  await expect(use(page)).toBeDisabled()
  const grey = await background(page)
  await expect(style(page).getByText(/Leave the style empty|Use this style/)).toHaveCount(0)
  await expect(less(page, 'aggro')).toBeDisabled()
  await expect(style(page).locator('.dot')).toHaveCount(0)

  for (const archetype of ['aggro', 'aggro', 'aggro', 'combo']) await more(page, archetype).click()
  await expect(left(page)).toHaveText('80 left')
  await expect(share(page, 'Aggro')).toHaveText('15')
  await expect(use(page)).toBeDisabled()
  await expect(style(page).locator('.dot')).toHaveClass(/hollow/)

  for (let i = 0; i < 16; i++) await more(page, 'midrange').click()
  // All 100 given: the usual blue "Set".
  await expect(use(page)).toHaveText('Set')
  await expect(use(page)).toBeEnabled()
  expect(await background(page)).not.toBe(grey)
  await expect(more(page, 'aggro')).toBeDisabled()
  await less(page, 'midrange').click()
  await expect(use(page)).toHaveText('5 left')
  await expect(use(page)).toBeDisabled()
  expect(await background(page)).toBe(grey)
  await more(page, 'midrange').click()
  await expect(style(page).locator('.dot')).not.toHaveClass(/hollow/)
  await expectNoPageOverflow(page)
  await use(page).click()

  await expect(style(page)).toBeHidden()
  await expect(form(page).getByRole('button', { name: 'Change the style: Midrange' })).toContainText('aggro 15 · combo 5 · midrange 80')
  await form(page).getByRole('button', { name: 'Add the deck' }).click()
  await expect(page.locator('.message')).toHaveText('Added Kraum')
  // With a style it is in the list, not in the folded group.
  await expect(page.locator('ul.decks').first().locator('.deck', { hasText: 'Kraum' })).toContainText('Mira · Midrange')
})

test('the deck page shows the small map; "Add the style" opens it first, and back returns to the form', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await page.locator('.deck', { hasText: 'Krenko' }).click()
  await expect(deckPage(page).getByRole('img', { name: 'The style on the triangle map' })).toBeVisible()
  await expect(deckPage(page).locator('.dot')).not.toHaveClass(/hollow/)
  await expectNoPageOverflow(page)
  await deckPage(page).getByRole('button', { name: 'Back' }).click()

  // Fenn doesn't use the app, so Mira may add the style of his Yuriko.
  await page.locator('details.unstyled summary').click()
  await page.locator('.deck', { hasText: 'Yuriko' }).click()
  await expect(deckPage(page)).toContainText('No style yet.')
  await deckPage(page).getByRole('button', { name: 'Add the style' }).click()
  await expect(style(page)).toBeVisible()
  await more(page, 'aggro').click()
  // Back leaves the style as it was, and goes to the form.
  await page.goBack()
  await expect(style(page)).toBeHidden()
  await expect(form(page).getByRole('button', { name: 'Add the style' })).toBeVisible()

  await form(page).getByRole('button', { name: 'Add the style' }).click()
  await expect(left(page)).toHaveText('100 left')
  for (let i = 0; i < 10; i++) await more(page, 'aggro').click()
  for (let i = 0; i < 10; i++) await more(page, 'control').click()
  await use(page).click()
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(form(page)).toBeHidden()
  await expect(deckPage(page).locator('.legend')).toContainText('Aggro 50')
  await expect(deckPage(page).locator('.legend')).toContainText('Control 50')
  await expect(deckPage(page).getByRole('img', { name: 'The style on the triangle map' })).toBeVisible()

  // Changed back to no style: Clear, the undo arrow beside the "?", applies at once; the page stays, and Back returns without a style.
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await form(page).getByRole('button', { name: 'Change the style: Aggro / Control' }).click()
  const [help, arrow] = [(await style(page).getByRole('button', { name: 'About the style' }).boundingBox())!, (await clear(page).boundingBox())!]
  expect(arrow.x).toBeGreaterThanOrEqual(help.x + help.width - 1)
  expect(Math.abs(arrow.y - help.y)).toBeLessThan(2)
  await clear(page).click()
  await expect(style(page)).toBeVisible()
  await expect(use(page)).toHaveText('100 left')
  await expect(clear(page)).toBeDisabled()
  await style(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(style(page)).toBeHidden()
  await expect(form(page).getByRole('button', { name: 'Add the style' })).toContainText('Not set')
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(form(page)).toBeHidden()
  await expect(deckPage(page)).toContainText('No style yet.')
})

test('holding + keeps counting, one finger at a time; it stops when lifted, slid off, or at 100', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await form(page).getByRole('button', { name: 'Add the style' }).click()
  const client = await page.context().newCDPSession(page)
  type Finger = { x: number; y: number; id: number }
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (button: ReturnType<Page['locator']>, id: number): Promise<Finger> => {
    const box = (await button.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const value = async (archetype: string) => Number(await share(page, archetype).textContent())

  // One step as the finger goes down, nothing more before half a second.
  const mid = await finger(more(page, 'midrange'), 1)
  await touch('touchStart', [mid])
  await expect(share(page, 'Midrange')).toHaveText('5')
  await page.waitForTimeout(250)
  expect(await value('Midrange')).toBe(5)
  // Then it keeps counting; a second finger on another + counts nothing meanwhile.
  await expect.poll(() => value('Midrange')).toBeGreaterThanOrEqual(15)
  const aggro = await finger(more(page, 'aggro'), 2)
  await touch('touchStart', [mid, aggro])
  await page.waitForTimeout(300)
  await touch('touchEnd', [mid])
  const held = await value('Midrange')
  await touch('touchEnd', [aggro])
  await page.waitForTimeout(600)
  expect(await value('Midrange')).toBe(held)
  expect(await value('Aggro')).toBe(0)

  // Two fingers on two buttons at once: only the first counts.
  const control = await finger(more(page, 'control'), 3)
  const combo = await finger(more(page, 'combo'), 4)
  await touch('touchStart', [control])
  await touch('touchStart', [control, combo])
  await touch('touchEnd', [combo])
  await touch('touchEnd', [control])
  await page.waitForTimeout(600)
  expect(await value('Control')).toBe(5)
  expect(await value('Combo')).toBe(0)
  // The other finger counts again once the first has lifted.
  await touch('touchStart', [combo])
  await touch('touchEnd', [combo])
  await expect(share(page, 'Combo')).toHaveText('5')

  // A finger that slides off stops the count.
  const minus = await finger(less(page, 'midrange'), 5)
  await touch('touchStart', [minus])
  await expect.poll(() => value('Midrange')).toBeLessThanOrEqual(held - 10)
  await touch('touchMove', [{ ...minus, x: minus.x - 120 }])
  const slid = await value('Midrange')
  await page.waitForTimeout(600)
  expect(await value('Midrange')).toBe(slid)
  await touch('touchEnd', [{ ...minus, x: minus.x - 120 }])

  // Held long enough, it stops at 100 given; the next + can't count.
  await touch('touchStart', [{ ...aggro, id: 6 }])
  await expect(left(page)).toHaveText('Set', { timeout: 10_000 })
  await touch('touchEnd', [{ ...aggro, id: 6 }])
  expect((await value('Aggro')) + (await value('Midrange')) + (await value('Control')) + (await value('Combo'))).toBe(100)
  // And a − held to 0 stops there.
  const lessAggro = await finger(less(page, 'aggro'), 7)
  await touch('touchStart', [lessAggro])
  await expect(share(page, 'Aggro')).toHaveText('0', { timeout: 10_000 })
  await touch('touchEnd', [lessAggro])
  // Nothing is stuck: a tap still counts.
  await more(page, 'combo').tap()
  await expect(share(page, 'Combo')).toHaveText('10')
})
