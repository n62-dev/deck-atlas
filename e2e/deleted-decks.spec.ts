import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, groupWithApps, records } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { phone, test } from './phones.js'

/* "Deleted decks" at the end of Atlas's list, Restore and "Delete for good", with the made-up group. The phone's own player is Mira; "Delete
   for good" is only on her own decks (et-49). */

const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const form = (page: Page) => page.getByRole('region', { name: 'Change the deck' })
const deleted = (page: Page) => page.locator('details.deleted')
const message = (page: Page) => page.locator('.message')
const button = (page: Page, name: string) => deckPage(page).getByRole('button', { name, exact: true })
const openDeck = (page: Page, name: string) => page.locator('.deck', { hasText: name }).first().click()

/** The question "Delete for good" asks: a window, in which the deck's name is typed 1:1 before the red button works. */
const asking = (page: Page) => page.getByRole('dialog')

/** In that window: the name typed (a wrong one first, which leaves the button off), then the red button. */
async function deleteForGood(page: Page, name: string) {
  const red = asking(page).getByRole('button', { name: 'Delete for good', exact: true })
  await expect(red).toBeDisabled()
  await asking(page).getByRole('textbox').fill(`${name} 2`)
  await expect(red).toBeDisabled()
  await asking(page).getByRole('textbox').fill(name)
  await red.click()
}

async function deleteDeck(page: Page, name: string) {
  await openDeck(page, name)
  await button(page, 'Change the deck').click()
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  await form(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(message(page)).toHaveText('Deleted')
}

async function openDeleted(page: Page, name: string) {
  await deleted(page).locator('summary').click()
  await deleted(page).locator('.deck', { hasText: name }).click()
}

test('delete, find it in "Deleted decks", restore, delete again, delete for good', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY, ['decks/5'])
  await expect(deleted(page)).toHaveCount(0)

  await deleteDeck(page, 'Edgar')
  await expect(page.getByText('8 decks')).toBeVisible()
  await expect(deleted(page)).not.toHaveAttribute('open')
  await expect(deleted(page).locator('summary')).toHaveText('Deleted decks 1')
  // At the end of the list, after "No style yet".
  await expect(page.locator('.found-decks > details').last()).toHaveClass(/deleted/)
  await openDeleted(page, 'Edgar')
  await expect(deckPage(page)).toContainText('Deleted. Its games still count.')
  // Isolde played it before it became Mira's: its game is in "Last games".
  await expect(deckPage(page).locator('.row .what b')).toHaveText(['Fenn won', 'All games'])
  await expect(button(page, 'Change the deck')).toHaveCount(0)
  await expectNoPageOverflow(page)

  // Restore asks first, in the same kind of box as "Delete for good".
  await button(page, 'Restore').click()
  await expect(deckPage(page).locator('.confirm')).toHaveText(/Restore deck/)
  await button(page, 'Cancel').click()
  await expect(deckPage(page).locator('.confirm')).toHaveCount(0)
  await expect(deckPage(page)).toContainText('Deleted. Its games still count.')
  await button(page, 'Restore').click()
  await button(page, 'Restore').click()
  await expect(message(page)).toHaveText('Restored')
  await expect(deckPage(page)).not.toContainText('Deleted. Its games still count.')
  await expect(button(page, 'Change the deck')).toBeVisible()
  await expect(button(page, 'Restore')).toHaveCount(0)
  await button(page, 'Back').click()
  await expect(page.getByText('9 decks')).toBeVisible()
  await expect(page.locator('.found-decks > .decks .deck', { hasText: 'Edgar' })).toContainText('Mira · Aggro · B3')
  await expect(deleted(page)).toHaveCount(0)

  await deleteDeck(page, 'Edgar')
  await openDeleted(page, 'Edgar')
  await button(page, 'Delete for good').click()
  await expect(asking(page)).toContainText('Delete deck for good')
  await expect(asking(page)).toContainText('It can’t be restored. Its games still count.')
  await asking(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(button(page, 'Restore')).toBeVisible()
  await button(page, 'Delete for good').click()
  await deleteForGood(page, 'Edgar')

  await expect(deckPage(page)).toBeHidden()
  await expect(message(page)).toHaveText('Deleted for good')
  await expect(deleted(page)).toHaveCount(0)
  await expect(page.locator('.deck', { hasText: 'Edgar' })).toHaveCount(0)
  // Fenn won that game with Yuriko against Edgar; it still counts.
  await page.locator('details.unstyled summary').click()
  await expect(page.locator('.deck', { hasText: 'Yuriko' }).locator('.record')).toHaveText('1 of 1')
})

test('a deck without games, deleted for good, asks without its games; the only deck deleted leaves the fold under "No decks yet"', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Wren'], [['Wren', 'Lathril, Blade of the Elves', 'Lathril', [50, 0, 0, 50], 2]], []), ['decks/0'])
  await deleteDeck(page, 'Lathril')
  await expect(page.getByRole('heading', { name: 'No decks yet' })).toBeVisible()
  await openDeleted(page, 'Lathril')
  await button(page, 'Delete for good').click()
  await expect(asking(page).locator('.confirm-line')).toHaveText('It can’t be restored.')
  await deleteForGood(page, 'Lathril')
  await expect(message(page)).toHaveText('Deleted for good')
  await expect(deleted(page)).toHaveCount(0)
})

test('an owner who uses the app: others see their deleted deck without buttons; a guest’s deck everyone may restore, only the admin (this phone) delete for good', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const changed = FRIDAY.map(record => (record.id === 'decks/3' || record.id === 'decks/5' ? { ...record, deletedAt: 1 } : record))
  const page = await groupWithApps(browser, changed, ['players/tobin'])
  await expect(deleted(page).locator('summary')).toHaveText('Deleted decks 2')
  await openDeleted(page, 'Kess')
  await expect(deckPage(page)).toContainText('Tobin’s deck · Bracket 4')
  await expect(deckPage(page)).toContainText('Deleted. Its games still count.')
  // Back, and the record and last games that open Chronicle (fb-9).
  await expect(deckPage(page).getByRole('button').filter({ hasNotText: /won|games/ })).toHaveText(['Back'])
  await button(page, 'Back').click()
  await deleted(page).locator('.deck', { hasText: 'Edgar' }).click()
  await expect(button(page, 'Restore')).toBeVisible()
  // Isolde has no device here, so the admin's phone, this one, may delete it for good, and asks for the name too.
  await expect(deckPage(page)).not.toContainText('can permanently delete it')
  await expectNoPageOverflow(page)
  await button(page, 'Delete for good').click()
  await expect(asking(page)).toContainText('Delete deck for good')
  await asking(page).getByRole('button', { name: 'Cancel' }).click()
  // Restore asks first too.
  await button(page, 'Restore').click()
  await button(page, 'Restore').click()
  await expect(message(page)).toHaveText('Restored')
})

test('Restore and "Delete for good" pressed with several fingers at once: at most one acts, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY.map(record => (record.id === 'decks/5' ? { ...record, deletedAt: 1 } : record)), ['decks/5'])
  await openDeleted(page, 'Edgar')
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (name: string, id: number) => {
    const box = (await button(page, name).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const twoAtOnce = async (one: string, other: string) => {
    const both = [await finger(one, 1), await finger(other, 2)]
    await touch('touchStart', both.slice(0, 1))
    await touch('touchStart', both)
    await touch('touchEnd', both.slice(1))
    await touch('touchEnd', both.slice(0, 1))
    await page.waitForTimeout(300)
  }

  const ask = deckPage(page).locator('.confirm')
  await twoAtOnce('Restore', 'Delete for good')
  // Two fingers down are no tap: nothing asks, or one of the two; nothing is done before it asks.
  expect((await ask.count()) + (await asking(page).count())).toBeLessThanOrEqual(1)
  await expect(button(page, 'Change the deck')).toHaveCount(0)
  if (await asking(page).count()) await asking(page).getByRole('button', { name: 'Cancel' }).tap()
  else if (await ask.count()) await button(page, 'Cancel').tap()

  await button(page, 'Restore').tap()
  await twoAtOnce('Restore', 'Cancel')
  // At most one acts: restored, or back to the buttons, or still asking.
  if (await button(page, 'Change the deck').count()) {
    await button(page, 'Back').tap()
    await expect(page.locator('.found-decks > .decks .deck', { hasText: 'Edgar' })).toBeVisible()
    return
  }
  if (await ask.count()) await button(page, 'Cancel').tap()
  await button(page, 'Delete for good').tap()
  // It asks in a window; the name typed, then the red button.
  await deleteForGood(page, 'Edgar')
  await expect(deckPage(page)).toBeHidden()
  await expect(message(page)).toHaveText('Deleted for good')
  await expect(deleted(page)).toHaveCount(0)
})
