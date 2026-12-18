import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addPlayersWithDecks, chooseGame, knockOut, savedGames, seat } from './helpers.js'
import { join, nameInList, newAlias, openGroup, openTab, phone, startGroup, test } from './phones.js'

// Several phones meet over the (fake) relay, each wait up to 20 s: on a busy machine the whole test passes 30 s.
test.describe.configure({ timeout: 90_000 })

test('phones on the same Wi-Fi share by themselves, also during a game', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const ben = await phone(browser, relays)
  const key = await startGroup(ben, 'Ben')
  // "Searching…" for the first seconds, then this.
  await expect(ben.getByText('Searching…')).toBeVisible()
  await expect(ben.getByText('None found')).toBeVisible({ timeout: 15_000 })
  // Two more players, so that there is a table. Ben is "Player 1" here too.
  await addPlayersWithDecks(ben, 3)
  await openTab(ben, 'Battlefield')
  await chooseGame(ben, { players: 3 })
  for (const [i, player] of ['Ben', 'Player 2', 'Player 3'].entries()) await seat(ben, i, player, `Deck ${i + 1}`)
  await ben.getByRole('button', { name: 'Start game' }).click()
  await ben.getByRole('button', { name: "Decrease Ben's life" }).click()

  // On connecting, both send everything.
  const [anna, gorge] = [await phone(browser, relays), await phone(browser, relays)]
  for (const page of [anna, gorge]) {
    await join(page, key)
    await expect(nameInList(page, 'Ben')).toBeVisible({ timeout: 20_000 })
  }
  await expect(gorge.getByText('Connected to 2 phones')).toBeVisible({ timeout: 20_000 })

  // After that, each change as it is saved.
  await newAlias(anna, 'Anna')
  await expect(nameInList(gorge, 'Anna')).toBeVisible()

  // Ben's game went on undisturbed, and his phone passes on what it got from Anna's.
  await Promise.all([anna.context().close(), gorge.context().close()])
  const dora = await phone(browser, relays)
  await join(dora, key)
  await expect(nameInList(dora, 'Anna')).toBeVisible({ timeout: 20_000 })
  await expect(ben.locator('[data-player-id="0"] [data-life-total]')).toHaveText('39')
  await expect(ben.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
})

test('a second tab of the same phone does not count as a phone', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  // Two phones and a second tab connect, wait, and a phone leaves, which the others notice only after a while: on a busy computer all
  // that took over 30 seconds.
  test.slow()
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const ben = await phone(browser, relays)
  const key = await startGroup(ben, 'Ben')
  const secondTab = await ben.context().newPage()
  await secondTab.goto('/')
  await openGroup(secondTab)

  const anna = await phone(browser, relays)
  await join(anna, key)
  for (const page of [ben, secondTab]) await expect(page.getByText('Connected to 1 phone')).toBeVisible({ timeout: 20_000 })
  await expect(anna.getByText('Connected to 1 phone')).toBeVisible()
  // Time for Ben's tabs to find each other too.
  await anna.waitForTimeout(3000)
  for (const page of [ben, secondTab, anna]) await expect(page.getByText('Connected to 1 phone')).toBeVisible()

  await anna.context().close()
  for (const page of [ben, secondTab]) await expect(page.getByText('None found')).toBeVisible({ timeout: 30_000 })
})

test('a game that is saved with Done reaches the other phone by itself', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const ben = await phone(browser, relays)
  const key = await startGroup(ben, 'Ben')
  await addPlayersWithDecks(ben, 3)
  await openTab(ben, 'Battlefield')
  await chooseGame(ben, { players: 3 })
  for (const [i, player] of ['Ben', 'Player 2', 'Player 3'].entries()) await seat(ben, i, player, `Deck ${i + 1}`)
  await ben.getByRole('button', { name: 'Start game' }).click()

  const anna = await phone(browser, relays)
  await join(anna, key)
  await expect(anna.getByText('Connected to 1 phone')).toBeVisible({ timeout: 20_000 })
  await expect(ben.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()

  // Nothing of the game is on Anna's phone while it is played, and all of it once it is saved.
  await knockOut(ben, 1, 'Other')
  await knockOut(ben, 2, 'Other')
  await ben.waitForTimeout(500)
  expect(await savedGames(anna)).toHaveLength(0)
  await ben.getByRole('button', { name: 'Done', exact: true }).click()
  await expect.poll(async () => (await savedGames(anna)).length, { timeout: 20_000 }).toBe(1)
  expect((await savedGames(anna))[0]).toMatchObject({ result: { winners: [0] } })
})

test('a deck added in Atlas reaches the other phone by itself, and so do its change and its deletion', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const ben = await phone(browser, relays)
  const key = await startGroup(ben, 'Ben')
  const anna = await phone(browser, relays)
  await join(anna, key)
  await expect(anna.getByText('Connected to 1 phone')).toBeVisible({ timeout: 20_000 })
  await ben.route('https://api.scryfall.com/**', route => route.abort('internetdisconnected'))

  await openTab(ben, 'Atlas')
  await ben.getByRole('button', { name: 'Add the first deck' }).click()
  const form = ben.getByRole('region', { name: /^(New deck|Change the deck)$/ })
  await form.getByRole('textbox', { name: 'Commander', exact: true }).fill('Krenko, Mob Boss')
  await form.getByRole('group', { name: 'Bracket' }).getByRole('button', { name: '3' }).click()
  await form.getByRole('button', { name: 'Add the deck' }).click()

  await openTab(anna, 'Atlas')
  const row = anna.locator('.deck', { hasText: 'Krenko' })
  await expect(row).toContainText('Ben · No style yet · B3', { timeout: 20_000 })

  // Ben uses the app, so only he may change his deck. A deck without a style is in the folded group.
  await anna.locator('details.unstyled summary').click()
  await row.click()
  await expect(anna.getByRole('region', { name: 'Deck', exact: true }).getByRole('button', { name: 'Change the deck' })).toHaveCount(0)
  await anna.getByRole('region', { name: 'Deck', exact: true }).getByRole('button', { name: 'Back' }).click()

  await ben.locator('details.unstyled summary').click()
  await ben.locator('.deck', { hasText: 'Krenko' }).click()
  await ben.getByRole('button', { name: 'Change the deck' }).click()
  await form.getByRole('group', { name: 'Bracket' }).getByRole('button', { name: '4' }).click()
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(row).toContainText('Ben · No style yet · B4', { timeout: 20_000 })

  await ben.getByRole('button', { name: 'Change the deck' }).click()
  await form.getByRole('button', { name: 'Delete this deck' }).click()
  await form.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(anna.getByRole('heading', { name: 'No decks yet' })).toBeVisible({ timeout: 20_000 })
})

test('offline, Settings says "No internet" instead of looking for phones, and the usual line comes back by itself', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await expect(page.getByText('None found')).toBeVisible({ timeout: 15_000 })
  await page.context().setOffline(true)
  await expect(page.getByText('No internet')).toBeVisible()
  await expect(page.getByText('None found')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Search again' })).toBeHidden()
  await page.context().setOffline(false)
  await expect(page.getByText('None found')).toBeVisible()
  await expect(page.getByText('No internet')).toBeHidden()
})

test('Search again starts the app anew on the group’s page, not at home', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  const started = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Search again' }).click({ timeout: 15_000 })
  await started
  await expect(page.getByText('Local network')).toBeVisible()
  await expect(page.getByText(/Searching…|None found/)).toBeVisible()
})
