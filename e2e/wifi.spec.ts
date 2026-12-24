import { expect } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { chooseGame, knockOut, playersWithDecks, savedGames, seat } from './helpers.js'
import { expectOnline, joinGroup, openGroup, openTab, phone, startGroup, test } from './phones.js'

// Several phones meet over the (fake) relay, each wait up to 20 s: on a busy machine the whole test passes 30 s.
test.describe.configure({ timeout: 90_000 })

test('phones on Wi-Fi share by themselves, also during a game', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const ben = await phone(browser, relays)
  // Two more players, so that there is a table. Ben is the first of them.
  await startGroup(ben, 'Ben', 'Friday table', playersWithDecks(3, 'Ben'))
  // Nothing is said for the first seconds of looking, then that nobody else is online.
  await expect(ben.getByText('Nobody else online')).toHaveCount(0)
  await expect(ben.getByText('Nobody else online')).toBeVisible({ timeout: 15_000 })
  const [anna, gorge] = [await phone(browser, relays), await phone(browser, relays)]
  await joinGroup(ben, anna, 'Anna')
  await joinGroup(ben, gorge, 'Gorge')
  await expectOnline(gorge, 'Ben', 'Anna')
  // While others are online the line is gone.
  await expect(gorge.getByText('Nobody else online')).toHaveCount(0)

  // Anna's phone has Ben's data; his game, started after that, goes on while the others come and go.
  await openTab(ben, 'Battlefield')
  await chooseGame(ben, { players: 3 })
  for (const [i, player] of ['Ben', 'Player 2', 'Player 3'].entries()) await seat(ben, i, player, `Deck ${i + 1}`)
  await ben.getByRole('button', { name: 'Start game' }).click()
  await ben.getByRole('button', { name: "Decrease Ben's life" }).click()
  // Ben's game went on undisturbed.
  await Promise.all([anna.context().close(), gorge.context().close()])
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
  await startGroup(ben, 'Ben')
  const secondTab = await ben.context().newPage()
  await secondTab.goto('/')
  await openGroup(secondTab)

  const anna = await phone(browser, relays)
  await joinGroup(ben, anna, 'Anna')
  for (const page of [ben, secondTab]) await expectOnline(page, 'Anna')
  await expectOnline(anna, 'Ben')
  // Time for Ben's tabs to find each other too.
  await anna.waitForTimeout(3000)
  await expectOnline(ben, 'Anna')
  await expectOnline(secondTab, 'Anna')
  await expectOnline(anna, 'Ben')
  // Ben's other tab is no second phone: Anna sees one person online besides herself.
  await expect(anna.locator('.person .state', { hasText: /^online$/ })).toHaveCount(2)

  await anna.context().close()
  for (const page of [ben, secondTab]) await expect(page.getByText('Nobody else online')).toBeVisible({ timeout: 30_000 })
})

test('a game that is saved with Done reaches the other phone by itself', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const ben = await phone(browser, relays)
  await startGroup(ben, 'Ben', 'Friday table', playersWithDecks(3, 'Ben'))
  const anna = await phone(browser, relays)
  await joinGroup(ben, anna, 'Anna')
  await expectOnline(anna, 'Ben')
  await openTab(ben, 'Battlefield')
  await chooseGame(ben, { players: 3 })
  for (const [i, player] of ['Ben', 'Player 2', 'Player 3'].entries()) await seat(ben, i, player, `Deck ${i + 1}`)
  await ben.getByRole('button', { name: 'Start game' }).click()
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
  await startGroup(ben, 'Ben')
  const anna = await phone(browser, relays)
  await joinGroup(ben, anna, 'Anna')
  await expectOnline(anna, 'Ben')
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

test('offline, the group’s page says "No internet" instead of looking for phones, and the usual line comes back by itself', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await expect(page.getByText('Nobody else online')).toBeVisible({ timeout: 15_000 })
  await page.context().setOffline(true)
  await expect(page.getByText('No internet')).toBeVisible()
  await expect(page.getByText('Nobody else online')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Search again' })).toBeHidden()
  await page.context().setOffline(false)
  await expect(page.getByText('Nobody else online')).toBeVisible()
  await expect(page.getByText('No internet')).toBeHidden()
})

test('Search again starts the app anew on the group’s page, not at home', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  const started = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Search again' }).click({ timeout: 15_000 })
  await started
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible()
  await expect(page.getByText('Nobody else online')).toBeVisible({ timeout: 15_000 })
})

test('a phone that was found but can’t be reached is said so; allowing the camera starts the app anew, and then the usual button is there', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const wren = await phone(browser, relays)
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relays)
  await joinGroup(wren, tobin, 'Tobin')
  await expectOnline(tobin, 'Wren')

  // From the next load on, connections may only go through a relay (TURN) server, and there is none: the phones find each other and never connect. The camera is a made-up one.
  for (const page of [wren, tobin]) {
    await page.addInitScript(() => {
      const Real = RTCPeerConnection
      window.RTCPeerConnection = class extends Real {
        constructor(config?: RTCConfiguration) {
          super({ ...config, iceTransportPolicy: 'relay' })
        }
      }
      const allowed = () => localStorage.getItem('made-up-camera') === '1'
      navigator.permissions.query = async () => ({ state: allowed() ? 'granted' : 'prompt' }) as PermissionStatus
      navigator.mediaDevices.getUserMedia = async () => (localStorage.setItem('made-up-camera', '1'), new MediaStream())
    })
    await page.reload()
  }
  await openGroup(tobin)
  const line = tobin.getByText('Found a phone, but couldn’t connect')
  await expect(line).toBeVisible({ timeout: 45_000 })
  await expect(tobin.getByRole('button', { name: 'Search again' })).toHaveCount(0)
  const started = tobin.waitForEvent('load')
  await tobin.getByRole('button', { name: 'Allow the camera' }).click()
  await started
  await expect(tobin.getByRole('heading', { name: 'People' })).toBeVisible()
  await expect(line).toBeVisible({ timeout: 45_000 })
  await expect(tobin.getByRole('button', { name: 'Allow the camera' })).toHaveCount(0)
  await expect(tobin.getByRole('button', { name: 'Search again' })).toBeVisible()
})
