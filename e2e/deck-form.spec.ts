import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { filterButton, filterChip, showButton } from './filters.js'
import { expectNoPageOverflow, mockScryfall } from './helpers.js'
import { openGroup, openTab, phone, startGroup, test } from './phones.js'

/* Adding and changing a deck in Atlas. The phone's own player is Mira, who owns no deck in the made-up group. */

const form = (page: Page) => page.getByRole('region', { name: /^(New deck|Change the deck)$/ })
const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const commander = (page: Page) => form(page).getByRole('textbox', { name: 'Commander', exact: true })
const shortName = (page: Page) => form(page).getByRole('textbox', { name: 'Deck name', exact: true })
const link = (page: Page) => form(page).getByRole('textbox', { name: 'Link', exact: true })
const description = (page: Page) => form(page).getByRole('textbox', { name: 'Description', exact: true })
const chip = (page: Page, group: string, name: string) => form(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
/** Whose deck: the name right of the title, the switch beside it, and its list (et-40). */
const ownerName = (page: Page) => form(page).locator('.whose .name')
const whose = (page: Page) => form(page).getByRole('button', { name: 'Whose deck is it?' })
const owners = (page: Page) => form(page).getByRole('group', { name: 'Owners' })
async function pickOwner(page: Page, name: string) {
  await whose(page).click()
  await owners(page).getByRole('button', { name, exact: true }).click()
}
const addButton = (page: Page) => form(page).getByRole('button', { name: 'Add the deck' })
const message = (page: Page) => page.locator('.message')
const unstyled = (page: Page) => page.locator('details.unstyled')
const openDeck = (page: Page, name: string) => page.locator('.deck', { hasText: name }).first().click()
/** Scryfall can't be reached, as on a phone without a connection: a typed name is enough. */
const offline = (page: Page) => page.route('https://api.scryfall.com/**', route => route.abort('internetdisconnected'))

test('a deck is added with commander, short name, bracket and link, as the phone owner’s own', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await expect(form(page).getByRole('heading', { name: 'New deck' })).toBeVisible()
  await expect(commander(page)).toBeFocused()
  // Add with nothing filled in says what is missing, marks the field and gives it the keyboard (et-16).
  await addButton(page).click()
  await expect(form(page).locator('.problem')).toHaveText('Name the commander')
  await expect(commander(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(commander(page)).toBeFocused()

  await commander(page).fill('Krenko, Tin Street Kingpin')
  await expect(form(page).getByText('Name the commander')).toBeHidden()
  await expect(commander(page)).not.toHaveAttribute('aria-invalid')
  await expect(form(page).getByRole('alert').filter({ hasText: 'Scryfall is unavailable' })).toBeVisible()
  await expect(shortName(page)).toHaveValue('Krenko')
  await chip(page, 'Bracket', '3').click()
  await link(page).fill('moxfield.com/decks/krenko')
  await expectNoPageOverflow(page)
  await addButton(page).click()

  await expect(form(page)).toBeHidden()
  await expect(message(page)).toHaveText('Added Krenko')
  await expect(page.getByText('10 decks')).toBeVisible()
  // It has no style yet, so it waits in the folded group.
  await unstyled(page).locator('summary').click()
  const row = unstyled(page).locator('.deck', { hasText: 'Mira' })
  await expect(row).toContainText('Krenko')
  await expect(row).toContainText('Mira · No style yet · B3')
  await row.click()
  await expect(deckPage(page)).toContainText('Krenko, Tin Street Kingpin')
  await expect(deckPage(page)).toContainText('Mira’s deck · Bracket 3')
  await expect(deckPage(page).getByRole('link', { name: 'Deck list ↗' })).toHaveAttribute('href', 'https://moxfield.com/decks/krenko')
})

test('Scryfall suggests commanders, and a second one that fits; the short name follows until it is typed over', async ({ browser }) => {
  const page = await phone(browser)
  await mockScryfall(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('wilson')
  await form(page).getByRole('button', { name: /Wilson, Refined Grizzly/ }).click()
  await expect(shortName(page)).toHaveValue('Wilson')
  await form(page).getByRole('button', { name: '+ Second commander' }).click()
  await form(page).getByRole('textbox', { name: 'Second commander' }).fill('agent')
  await form(page).getByRole('button', { name: 'Agent of the Shadow Thieves' }).click()
  await expect(shortName(page)).toHaveValue('Wilson + Agent of the Shadow Thieves')
  await shortName(page).fill('Bear Agent')
  await commander(page).fill('Wilson')
  await expect(shortName(page)).toHaveValue('Bear Agent')
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Bear Agent')
})

test('the same owner and commander offers the deck that exists, and "add it anyway" makes a second one', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await expect(owners(page)).toBeHidden()
  await pickOwner(page, 'Wren')
  await commander(page).fill('  krenko, MOB boss ')

  const box = form(page).getByRole('status')
  await expect(box).toContainText('Wren already has this deck.')
  await expect(addButton(page)).toBeHidden()
  // Another owner may have the same commander.
  await pickOwner(page, 'Tobin')
  await expect(box).toBeHidden()
  await expect(addButton(page)).toBeVisible()
  await pickOwner(page, 'Wren')
  await box.getByRole('button', { name: 'Add anyway' }).click()
  await expect(box).toBeHidden()
  await expect(addButton(page)).toBeEnabled()

  // Or the one that exists is opened, to be filled in.
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: '+ Deck' }).click()
  await pickOwner(page, 'Wren')
  await commander(page).fill('Krenko, Mob Boss')
  await form(page).getByRole('button', { name: 'Open Wren’s Krenko' }).click()
  await expect(form(page)).toBeHidden()
  await expect(deckPage(page)).toContainText('Wren’s deck · Bracket 3')
  // Back goes to the list, not to the form.
  await page.goBack()
  await expect(deckPage(page)).toBeHidden()
  await expect(page.getByText('9 decks')).toBeVisible()

  // The phone owner's own deck.
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('Lathril, Blade of the Elves')
  await addButton(page).click()
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('lathril, blade of the elves')
  await expect(form(page).getByRole('status')).toContainText('You already have this deck.')
  await expect(form(page).getByRole('button', { name: 'Open your Lathril' })).toBeVisible()
})

test('a deck for someone new adds them too; a name that is in the list must be chosen there', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('Yuriko, the Tiger’s Shadow')
  await pickOwner(page, '+ Someone new')
  const name = form(page).getByRole('textbox', { name: 'Their name' })
  await expect(ownerName(page)).toHaveText('Someone new')
  await addButton(page).click()
  await expect(form(page).locator('.problem')).toHaveText('Type their name')
  await expect(name).toBeFocused()
  await name.fill('wren')
  await expect(form(page).locator('.problem')).toHaveText('Already in the list')
  await addButton(page).click()
  await expect(name).toBeFocused()
  await expect(form(page)).toBeVisible()
  await name.fill('Odette')
  await expect(ownerName(page)).toHaveText('Odette')
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Yuriko')
  await filterButton(page).click()
  await expect(filterChip(page, 'Player', 'Odette')).toBeVisible()
})

test('on a phone that hasn’t said who it is, Add without an owner says so and shows the owners', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  // As before an alias is picked: Settings has no way back there (et-26), so straight in the phone's database.
  await page.evaluate(async () => {
    const idb = await new Promise<IDBDatabase>(resolve => (indexedDB.open('deck-atlas').onsuccess = event => resolve((event.target as IDBOpenDBRequest).result)))
    const writing = idb.transaction('own', 'readwrite')
    const own = writing.objectStore('own')
    own.get('own').onsuccess = event => own.put({ ...(event.target as IDBRequest).result, me: null, answer: null })
    await new Promise(resolve => (writing.oncomplete = resolve))
    idb.close()
  })
  await page.reload()
  await openGroup(page)
  await expect(page.getByRole('heading', { name: 'Pick your alias' })).toBeVisible()
  await openTab(page, 'Atlas')
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('Yuriko, the Tiger’s Shadow')
  await addButton(page).click()
  await expect(form(page).locator('.problem')).toHaveText('Pick an owner')
  await expect(ownerName(page)).toHaveText('Whose?')
  // The list of owners opens by itself.
  await expect(owners(page)).toBeInViewport()
  await owners(page).getByRole('button', { name: 'Tobin', exact: true }).click()
  await expect(ownerName(page)).toHaveText('Tobin')
  await expect(form(page).locator('.problem')).toHaveCount(0)
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Yuriko')
})

test('changing a deck: a new commander keeps it and its games; back goes to its page, then to the list', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await openDeck(page, 'Krenko')
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await expect(form(page).getByRole('heading', { name: 'Change the deck' })).toBeVisible()
  await expect(commander(page)).toHaveValue('Krenko, Mob Boss')
  await expect(shortName(page)).toHaveValue('Krenko')
  await expect(chip(page, 'Bracket', '3')).toHaveAttribute('aria-pressed', 'true')
  // It opens with its owner beside the title, not with the list (et-40).
  await expect(ownerName(page)).toHaveText('Wren')
  await expect(owners(page)).toBeHidden()
  // Android's back button leaves the form without saving.
  await commander(page).fill('Krenko, Tin Street Kingpin')
  await page.goBack()
  await expect(form(page)).toBeHidden()
  await expect(deckPage(page)).toContainText('Krenko, Mob Boss')

  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await commander(page).fill('Krenko, Tin Street Kingpin')
  // The short name was typed by someone, so it stays.
  await expect(shortName(page)).toHaveValue('Krenko')
  await chip(page, 'Bracket', '3').click()
  await link(page).fill('not a link')
  await expect(form(page).locator('.problem')).toHaveText('Not a web address')
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(link(page)).toBeFocused()
  await expect(link(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(form(page)).toBeVisible()
  await link(page).fill('')
  await form(page).getByRole('button', { name: 'Save' }).click()

  await expect(form(page)).toBeHidden()
  await expect(message(page)).toHaveText('Saved')
  await expect(deckPage(page)).toContainText('Krenko, Tin Street Kingpin')
  await expect(deckPage(page)).not.toContainText('Bracket')
  await expect(deckPage(page).locator('.record')).toHaveText(/1 of 2\s*games/)
  await page.goBack()
  await expect(deckPage(page)).toBeHidden()
  await expect(page.locator('.deck', { hasText: 'Krenko' })).toContainText('Wren · Aggro')
})

test('deleting a deck asks first, takes it out of the list, and its games still count', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openDeck(page, 'Edgar')
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  await expect(form(page)).toContainText('Delete this deck?')
  await form(page).getByRole('button', { name: 'Keep it' }).click()
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  await form(page).getByRole('button', { name: 'Delete', exact: true }).click()

  await expect(form(page)).toBeHidden()
  await expect(deckPage(page)).toBeHidden()
  await expect(message(page)).toHaveText('Deleted')
  await expect(page.getByText('8 decks')).toBeVisible()
  await expect(page.locator('.found-decks > .decks .deck', { hasText: 'Edgar' })).toHaveCount(0)
  // It waits in "Deleted decks" (e2e/deleted-decks.spec.ts).
  await expect(page.locator('details.deleted .deck', { hasText: 'Edgar' })).toHaveCount(1)
  // Fenn won that game with Yuriko against Edgar; it still counts.
  await unstyled(page).locator('summary').click()
  await expect(page.locator('.deck', { hasText: 'Yuriko' }).locator('.record')).toHaveText('1 of 1')
})

test('the way back: the form runs under it without a band, its buttons stay clear of the orb, the delete question comes into view', async ({ browser }) => {
  // A Pixel 7 in Chrome, with its address bar: there the form was a little longer than the screen and "Add the deck" lay half under the orb.
  const page = await phone(browser)
  await page.setViewportSize({ width: 412, height: 783 })
  await offline(page)
  await groupWith(page, FRIDAY)
  const orb = (await page.getByRole('button', { name: /^Back to the atlas/ }).boundingBox())!
  /** The part of the form that can be seen. */
  const shown = () => form(page).evaluate(el => {
    const box = el.getBoundingClientRect()
    return { top: box.top, bottom: box.top + el.clientTop + el.clientHeight }
  })
  const clear = async (target: Locator) => {
    const box = (await target.boundingBox())!
    const { top, bottom } = await shown()
    expect(box.y).toBeGreaterThanOrEqual(top)
    expect(box.y + box.height).toBeLessThanOrEqual(Math.min(bottom, orb.y))
  }

  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('Muldrotha, the Gravetide')
  await pickOwner(page, 'Isolde')
  // The form runs to the bottom as the other pages, without the opaque band above the way back that Norman saw as a black bar (fb-7); its
  // main button stays above the orb and its halo, scrolled or not, and at its end nothing lies under the orb (et-4).
  expect((await shown()).bottom).toBeGreaterThan(orb.y + orb.height / 2)
  expect(await form(page).evaluate(el => getComputedStyle(el).borderBottomWidth)).toBe('0px')
  for (const at of [0, 0.5, 1]) {
    await form(page).evaluate((el, at) => (el.scrollTop = (el.scrollHeight - el.clientHeight) * at), at)
    expect((await addButton(page).boundingBox())!.y + (await addButton(page).boundingBox())!.height).toBeLessThanOrEqual(orb.y - 16)
  }
  // The orb's corners, outside its disc, are not the way back.
  expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.way'), { x: orb.x + 4, y: orb.y + 4 })).toBe(false)
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Muldrotha')
  expect((await message(page).boundingBox())!.y + (await message(page).boundingBox())!.height).toBeLessThanOrEqual(orb.y)

  await openDeck(page, 'Krenko')
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await form(page).evaluate(el => (el.scrollTop = el.scrollHeight))
  await clear(form(page).getByRole('button', { name: 'Delete this deck' }))
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  // Measured before anything is pressed, as a press would scroll it into view.
  await clear(form(page).getByRole('button', { name: 'Delete', exact: true }))
  await clear(form(page).getByRole('button', { name: 'Keep it' }))
  await form(page).getByRole('button', { name: 'Keep it' }).click()
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(message(page)).toHaveText('Saved')
  expect((await message(page).boundingBox())!.y + (await message(page).boundingBox())!.height).toBeLessThanOrEqual(orb.y)
})

test('an empty group offers to add the first deck', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await startGroup(page, 'Wren')
  await openTab(page, 'Atlas')
  await expect(page.getByRole('button', { name: '+ Deck' })).toBeHidden()
  await page.getByRole('button', { name: 'Add the first deck' }).click()
  await commander(page).fill('Krenko, Mob Boss')
  await addButton(page).click()
  await expect(page.getByText('1 deck', { exact: true })).toBeVisible()
  await expect(page.locator('.deck', { hasText: 'Krenko' })).toContainText('Wren · No style yet')
})

test('the form with long names fits a phone and a computer', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, records(['Bartholomew-Maximilian the Very Patient', 'Wren'], [
    ['Bartholomew-Maximilian the Very Patient', 'Thrasios, Triton Hero of the Very Long Name', 'A short name that is not short at all', [25, 25, 25, 25], 5, 'Tymna the Weaver, Also Long'],
  ], []))
  await openDeck(page, 'A short name')
  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await form(page).getByRole('button', { name: 'Delete this deck' }).click()
  const fits = () => form(page).evaluate(element => element.scrollWidth <= element.clientWidth)
  expect(await fits()).toBe(true)
  await expectNoPageOverflow(page)
  // Back closes the question, then the form, then the deck's page.
  await page.goBack()
  await expect(form(page).getByRole('button', { name: 'Delete this deck' })).toBeVisible()
  await page.goBack()
  await page.goBack()
  await page.getByRole('button', { name: '+ Deck' }).click()
  await pickOwner(page, 'Bartholomew-Maximilian the Very Patient')
  await commander(page).fill('Thrasios, Triton Hero of the Very Long Name')
  await expect(form(page).getByRole('status')).toContainText('Bartholomew-Maximilian the Very Patient already has this deck.')
  expect(await fits()).toBe(true)
  await expectNoPageOverflow(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  expect(await fits()).toBe(true)
  await expectNoPageOverflow(page)
})

test('the form pressed with several fingers at once adds one deck, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (locator: ReturnType<Page['locator']>, id: number) => {
    const box = (await locator.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }

  // "+ Deck" and a row at once: two fingers down are no tap, so at most one of them opens.
  const both = [await finger(page.getByRole('button', { name: '+ Deck' }), 1), await finger(page.locator('.deck', { hasText: 'Kess' }), 2)]
  await touch('touchStart', both.slice(0, 1))
  await touch('touchStart', both)
  await touch('touchEnd', both.slice(1))
  await touch('touchEnd', both.slice(0, 1))
  await page.waitForTimeout(300)
  expect((await form(page).count()) + (await deckPage(page).count())).toBeLessThanOrEqual(1)
  if (await deckPage(page).count()) await page.goBack()
  if (!(await form(page).count())) await page.getByRole('button', { name: '+ Deck' }).tap()

  // Two bracket chips at once: at most one is chosen.
  await commander(page).fill('Atla, Palani')
  const brackets = [await finger(chip(page, 'Bracket', '2'), 3), await finger(chip(page, 'Bracket', '4'), 4)]
  await touch('touchStart', brackets.slice(0, 1))
  await touch('touchStart', brackets)
  await touch('touchEnd', brackets.slice(0, 1))
  await touch('touchEnd', brackets.slice(1))
  await page.waitForTimeout(300)
  expect(await form(page).getByRole('group', { name: 'Bracket' }).locator('[aria-pressed=true]').count()).toBeLessThanOrEqual(1)

  // A finger rests on the form while another taps "Add the deck", then taps it again quickly: one deck.
  const resting = { x: 20, y: 300, id: 5 }
  // Below the style's row it may be under the edge of the screen: scrolled to first, as a person would.
  await addButton(page).scrollIntoViewIfNeeded()
  const add = await finger(addButton(page), 6)
  await touch('touchStart', [resting])
  await touch('touchStart', [resting, add])
  await touch('touchEnd', [add])
  await touch('touchEnd', [resting])
  await page.waitForTimeout(300)
  if (await form(page).count()) await addButton(page).tap()
  await expect(message(page)).toHaveText('Added Atla')
  await expect(page.getByText('10 decks')).toBeVisible()
  await filterButton(page).tap()
  await filterChip(page, 'Player', 'Mira').tap()
  await showButton(page).tap()
  await expect(page.locator('.deck:visible b')).toHaveText(['Atla'])
})

test('whose deck: the name beside the title and a switch with a small list of the players and "+ Someone new" (et-40)', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  // The phone's own player, right of the title, with the square switch beside it.
  await expect(ownerName(page)).toHaveText('Mira')
  const [title, name, button] = await Promise.all([form(page).getByRole('heading', { name: 'New deck' }), ownerName(page), whose(page)].map(async l => (await l.boundingBox())!))
  expect(name.x).toBeGreaterThan(title.x + title.width)
  expect(button.x).toBeGreaterThanOrEqual(name.x + name.width)
  expect(button.width).toBe(button.height)
  await expect(form(page).getByText('Someone else’s?')).toHaveCount(0)

  // The list: every player, the owner marked, and "+ Someone new"; below the switch.
  await whose(page).click()
  await expect(whose(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(owners(page).getByRole('button')).toHaveText(['Caspian', 'Fenn', 'Isolde', 'Mira', 'Tobin', 'Wren', '+ Someone new'])
  await expect(owners(page).getByRole('button', { name: 'Mira' })).toHaveAttribute('aria-pressed', 'true')
  expect((await owners(page).boundingBox())!.y).toBeGreaterThanOrEqual(button.y + button.height)
  await owners(page).getByRole('button', { name: 'Tobin' }).click()
  await expect(owners(page)).toBeHidden()
  await expect(ownerName(page)).toHaveText('Tobin')

  // A tap beside the list closes it, and so does back, which leaves the form open.
  await whose(page).click()
  // The tap lands on a clear layer under the list, not on what lies beside it.
  await page.mouse.click(8, 400)
  await expect(owners(page)).toBeHidden()
  await expect(form(page).getByRole('group', { name: 'Bracket' }).locator('[aria-pressed=true]')).toHaveCount(0)
  await whose(page).click()
  await page.goBack()
  await expect(owners(page)).toBeHidden()
  await expect(form(page)).toBeVisible()
  await expect(ownerName(page)).toHaveText('Tobin')

  // Someone new: the name field; a name in the list offers that player instead.
  await pickOwner(page, '+ Someone new')
  const their = form(page).getByRole('textbox', { name: 'Their name' })
  await expect(their).toBeFocused()
  await their.fill('isolde')
  await expect(form(page).getByRole('alert').filter({ hasText: 'Already in the list' })).toBeVisible()
  await form(page).getByRole('button', { name: 'Pick Isolde' }).click()
  await expect(their).toBeHidden()
  await expect(ownerName(page)).toHaveText('Isolde')
  await commander(page).fill('Muldrotha, the Gravetide')
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Muldrotha')
  await expect(page.locator('details.unstyled .deck', { hasText: 'Muldrotha' })).toContainText('Isolde')
})

test('the brackets are circles, as wide as they are high', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  // The drawn circle is the chip without its clear border, which only widens the tap area. Counted once the form has drawn them.
  const chips = form(page).getByRole('group', { name: 'Bracket' }).getByRole('button')
  await expect(chips).toHaveCount(5)
  const sizes = await chips.evaluateAll(chips =>
    chips.map(chip => [chip.clientWidth, chip.clientHeight, getComputedStyle(chip).borderTopLeftRadius]))
  expect(sizes).toHaveLength(5)
  for (const [width, height, radius] of sizes) {
    expect(width).toBe(height)
    expect(parseFloat(radius as string)).toBeGreaterThanOrEqual((height as number) / 2)
  }
})

test('a description: added with the deck, shown whole on its page, changed, and emptied (et-40)', async ({ browser }) => {
  const page = await phone(browser)
  await offline(page)
  await groupWith(page, FRIDAY)
  await page.getByRole('button', { name: '+ Deck' }).click()
  await commander(page).fill('Sorrel, the Quiet Root')
  await expect(description(page)).toHaveAttribute('maxlength', '300')
  // Empty, a faint "optional" as the kit's other placeholders (fb-7); it goes once text is typed.
  await expect(description(page)).toHaveAttribute('placeholder', 'optional')
  const faint = (field: Locator) => field.evaluate(el => getComputedStyle(el, '::placeholder').color)
  expect(await faint(description(page))).toBe(await faint(link(page)))
  // Below the link.
  expect((await description(page).boundingBox())!.y).toBeGreaterThan((await link(page).boundingBox())!.y)
  await description(page).fill('  Ramp into big trees.\nThen one huge swing.  ')
  // The field grows with its text, so none of it hides.
  expect(await description(page).evaluate(field => field.scrollHeight <= field.clientHeight + 1)).toBe(true)
  await addButton(page).click()
  await expect(message(page)).toHaveText('Added Sorrel')
  await page.locator('details.unstyled summary').click()
  await openDeck(page, 'Sorrel')
  // Under the owner line, whole and trimmed, with its line break.
  const shown = deckPage(page).locator('.description')
  await expect(shown).toHaveText('Ramp into big trees.\nThen one huge swing.', { useInnerText: true })
  expect((await shown.boundingBox())!.y).toBeGreaterThan((await deckPage(page).locator('.owner').boundingBox())!.y)

  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await expect(description(page)).toHaveValue('Ramp into big trees.\nThen one huge swing.')
  await description(page).fill('Ramp, then trees.')
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(shown).toHaveText('Ramp, then trees.')
  // Not in the list or the search.
  await page.goBack()
  await page.getByRole('searchbox').fill('trees')
  await expect(page.locator('.found-decks .none')).toHaveText('No decks match')
  await page.getByRole('searchbox').fill('sorrel')
  await expect(page.locator('.deck:visible')).toHaveCount(1)
  await expect(page.locator('.deck:visible')).not.toContainText('trees')
  await openDeck(page, 'Sorrel')

  await deckPage(page).getByRole('button', { name: 'Change the deck' }).click()
  await description(page).fill('   ')
  await form(page).getByRole('button', { name: 'Save' }).click()
  await expect(message(page)).toHaveText('Saved')
  await expect(shown).toHaveCount(0)
})
