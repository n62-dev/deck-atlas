import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { FakeRelay } from './fake-relay.js'
import { filterButton, filterChip, filterWindow } from './filters.js'
import { addGroup, expectAlias, join, leaveGroup, openGroup, openGroupRow, openTab, phone, startGroup, test } from './phones.js'
import { chooseGame, discardGame, seat } from './helpers.js'

/*
 * Several groups on one phone (et-28): a database per group, the first group's `deck-atlas` as it always was. Made-up groups and names only:
 * Friday table, Tuesday pod; Wren, Tobin, Isolde, Sorrel.
 */

test.use({ serviceWorkers: 'block' })

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const rows = (page: Page) => page.getByRole('list', { name: 'Your groups' }).getByRole('button')
const row = (page: Page, name: string) => rows(page).filter({ hasText: name })
const nameAtHome = (page: Page) => page.locator('header').getByText(/Friday table|Tuesday pod/)

/** The databases of this app on the phone, by name. */
const databases = (page: Page) =>
  page.evaluate(async () => (await indexedDB.databases()).map(database => database.name!).filter(name => name.startsWith('deck-atlas')).sort())

/** How many records of each kind a database holds, read beside the app, and its `own` row. */
const contents = (page: Page, name: string) =>
  page.evaluate(async name => {
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const read = (store: string, how: 'count' | 'getAll') =>
      new Promise<unknown>(resolve => {
        const request = idb.transaction(store).objectStore(store)[how]()
        request.onsuccess = () => resolve(request.result)
      })
    const result = {
      version: idb.version, players: await read('players', 'count'), decks: await read('decks', 'count'), games: await read('games', 'count'),
      own: await read('own', 'getAll'), group: await read('group', 'getAll'),
    }
    idb.close()
    return result
  }, name)

/** On home: the way back first, if an area is open. */
async function home(page: Page) {
  const wayBack = page.getByRole('button', { name: /^Back to the atlas/ })
  if (await wayBack.isVisible()) await wayBack.click()
  await expect(heading(page, 'Deck Atlas')).toBeVisible()
}

/** Atlas's decks, by their short names. */
async function decksInAtlas(page: Page) {
  await openTab(page, 'Atlas')
  await expect(heading(page, 'Atlas')).toBeVisible()
  return page.locator('.deck')
}

/** What the app keeps in `localStorage` beside the database, by key. */
const kept = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])))

test('the moved group’s database, as the app before several groups built it, opens untouched and complete after the update', async ({ page }) => {
  // A phone as Norman's are: only `deck-atlas`, written as the live app before this version writes it (Dexie's version 3 is IndexedDB's 30:
  // players, decks, games, own, group), with the key, "me", the group's name, players, decks, games; beside it the preferences, the last
  // table and a running game; no open group chosen.
  await page.routeWebSocket(/^wss:/, () => {})
  // A plain page of the app's origin, without the app, to write all that as the app before this version left it.
  await page.route('**/seed.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Seed</title>' }))
  await page.goto('/seed.html')
  const old = records(
    ['Wren', 'Tobin', 'Isolde'],
    [['Wren', 'Krenko, Mob Boss', 'Krenko', null, 3], ['Tobin', 'Kess, Dissident Mage', 'Kess', null, 4], ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', null, 4]],
    [[['wren:0', 'tobin:1', 'isolde:2'], 1], [['wren:0', 'tobin:1'], 0]]
  ).map(record => (record.id === 'players/wren' ? { ...record, phones: { 'answer-1': true } } : record))
  await page.evaluate(async old => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('deck-atlas', 30)
      request.onupgradeneeded = () => {
        for (const store of ['players', 'decks', 'games', 'own', 'group']) request.result.createObjectStore(store, { keyPath: 'id' })
      }
      request.onsuccess = () => {
        const idb = request.result
        const writing = idb.transaction(['players', 'decks', 'games', 'own', 'group'], 'readwrite')
        for (const record of old) writing.objectStore(record.id.split('/')[0]).put(record)
        // Made up, in the key's format: no real group's.
        writing.objectStore('own').put({ id: 'own', key: '5c1e 93a7 0d42 b8f6 2e19 c7a0 64fd 8b35 e2c4', me: 'players/wren', answer: 'answer-1' })
        writing.objectStore('group').put({ id: 'group/this', name: 'Friday table', edits: { name: { time: 1, byOwner: false } } })
        writing.oncomplete = () => (idb.close(), resolve())
      }
      request.onerror = () => reject(request.error)
    })
    const seats = ['wren', 'tobin', 'isolde'].map((player, deck) => ({ player: `players/${player}`, deck: `decks/${deck}` }))
    localStorage.setItem('deck-atlas-preferences', JSON.stringify({ oled: false, startingLife: 30 }))
    localStorage.setItem('deck-atlas-last-table', JSON.stringify({ version: 1, seats, type: 'free-for-all', startingLife: 40, planechase: false }))
    localStorage.setItem('deck-atlas-running-game', JSON.stringify({
      version: 4, type: 'free-for-all', setup: { startingLife: 40, commanders: [1, 1, 1], poisonLimit: 10, commanderDamage: 'player' }, seats,
      planechase: false, timeline: [{ kind: 'first', seat: 0, direction: 'clockwise', at: 1000 }, { kind: 'first', seat: 0, direction: 'clockwise', at: 1000 },
        { kind: 'life', seat: 1, delta: -7, at: 2000 }], startedAt: Date.now(), ending: null,
    }))
  }, old)
  const [database, storage] = [await contents(page, 'deck-atlas'), await kept(page)]
  expect(database).toMatchObject({ version: 30, players: 3, decks: 3, games: 2 })

  /** Nothing moved, was added or changed: one database with the same records, the same storage, no group chosen. */
  async function untouched(game: boolean) {
    expect(await databases(page)).toEqual(['deck-atlas'])
    expect(await contents(page, 'deck-atlas')).toEqual(database)
    const now = await kept(page)
    // The running game's key goes once the game is over.
    if (!game) delete storage['deck-atlas-running-game']
    // A running game saved again carries Planechase's deck (et-29), none in a game without it; everything else stays letter for letter.
    const running = now['deck-atlas-running-game']
    if (running) now['deck-atlas-running-game'] = running.replace(',"planes":null,', ',')
    // What was there stays as it was; the app adds nothing of a group's (only the phone's own, such as the connection log or card art).
    expect(Object.fromEntries(Object.keys(storage).map(key => [key, now[key]]))).toEqual(storage)
    expect(Object.keys(now).filter(key => !(key in storage) && /open-group|running-game|last-table|[0-9a-f]{16}/.test(key))).toEqual([])
  }
  /** The running game on its table, as it was left. */
  async function gameGoesOn() {
    await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
    await expect(page.locator('[data-player-id="1"] [data-life-total]')).toHaveText('33')
    for (const [seat, name] of ['Wren', 'Tobin', 'Isolde'].entries()) await expect(page.locator(`[data-player-id="${seat}"]`)).toContainText(name)
  }
  /** Everything else, with the game over. */
  async function everythingThere() {
    // Home: the group's name, as plain text with one group, and its last game.
    await home(page)
    await expect(nameAtHome(page)).toHaveText('Friday table')
    await expect(page.locator('header').getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Last game, / })).toContainText('Wren won with Krenko')
    // Settings: the one group with your alias, its page; the settings as they were.
    await openTab(page, 'Settings')
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toHaveText(/^Friday table\s*Alias: Wren\s*$/)
    await openGroupRow(page)
    await expectAlias(page, 'Wren')
    await page.getByText('Show the key').click()
    await expect(page.locator('code')).toHaveText('5c1e 93a7 0d42 b8f6 2e19 c7a0 64fd 8b35 e2c4')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: 'Battlefield', exact: true }).click()
    await expect(page.getByRole('spinbutton', { name: 'Starting life' })).toHaveValue('30')
    // Atlas: every deck and player.
    await decksInAtlas(page)
    await expect(page.getByText('3 decks', { exact: true })).toBeVisible()
    await filterButton(page).click()
    for (const name of ['Wren', 'Tobin', 'Isolde']) await expect(filterChip(page, 'Player', name)).toBeVisible()
    await filterWindow(page).getByRole('button', { name: 'Close', exact: true }).click()
    // Chronicle: both games, you among the players.
    await home(page)
    await openTab(page, 'Chronicle')
    await expect(page.getByText('2 games · 2 nights')).toBeVisible()
    // Battlefield: Last table brings the three back.
    await home(page)
    await openTab(page, 'Battlefield')
    for (const [seat, name] of ['Wren', 'Tobin', 'Isolde'].entries()) await expect(page.locator(`[data-seat="${seat}"]`)).toContainText(name)
  }

  // The update: the running game goes on, also after a reload.
  await page.goto('/')
  await gameGoesOn()
  await untouched(true)
  await page.reload()
  await gameGoesOn()
  await untouched(true)

  // Once it is over, everything else is there, also after a reload.
  await discardGame(page)
  await everythingThere()
  await untouched(false)
  await page.reload()
  await everythingThere()
  await untouched(false)
})

test('two groups on one phone stay apart, and switching starts the app anew with the other one', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await expect(await decksInAtlas(page)).toHaveCount(9)
  await home(page)
  await expect(page.getByRole('button', { name: /^Last game, / })).toBeVisible()

  // Tuesday pod from the "+": the app starts anew with it open, on its page.
  await openTab(page, 'Settings')
  const tuesdayKey = await startGroup(page, 'Sorrel', 'Tuesday pod')
  await expect(heading(page, 'Tuesday pod is ready')).toBeVisible()
  expect(await databases(page)).toEqual(['deck-atlas', expect.stringMatching(/^deck-atlas-[0-9a-f]{16}$/)])
  await expect(await decksInAtlas(page)).toHaveCount(0)
  await home(page)
  await expect(nameAtHome(page)).toHaveText('Tuesday pod')
  await expect(page.getByRole('button', { name: /^Last game, / })).toBeHidden()
  await openTab(page, 'Chronicle')
  await expect(page.getByText('Krenko')).toHaveCount(0)

  // Settings lists both: the open one marked, the other offers to switch.
  await openTab(page, 'Settings')
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, 'Tuesday pod')).toContainText('Alias: Sorrel')
  await expect(row(page, 'Tuesday pod').getByLabel('Open')).toBeVisible()
  await expect(row(page, 'Friday table')).toContainText('Alias: Mira')
  await expect(row(page, 'Friday table')).toContainText('Switch')
  // Only the open group's name is bold, not its alias nor the other group's row (fb-7).
  const weight = (where: Locator) => where.evaluate(el => getComputedStyle(el).fontWeight)
  expect(await weight(row(page, 'Tuesday pod').getByText('Tuesday pod', { exact: true }))).toBe('700')
  expect(await weight(row(page, 'Tuesday pod').getByText('Alias: Sorrel'))).toBe('400')
  expect(await weight(row(page, 'Friday table').getByText('Friday table', { exact: true }))).toBe('400')
  await row(page, 'Friday table').click()
  await expect(row(page, 'Friday table').getByLabel('Open')).toBeVisible()
  await expect(row(page, 'Tuesday pod')).toContainText('Switch')
  await expect(await decksInAtlas(page)).toHaveCount(9)

  // Home's name opens the list with two groups.
  await home(page)
  await page.locator('header').getByRole('button', { name: 'Friday table: your groups' }).click()
  await expect(rows(page)).toHaveCount(2)

  // The key of a group the phone has opens it, and says so, also when typed: no second copy.
  await join(page, tuesdayKey)
  await expect(heading(page, 'Tuesday pod')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'already' })).toHaveText('You’re already in Tuesday pod.')
  await join(page, tuesdayKey)
  await expect(page.getByRole('status').filter({ hasText: 'already' })).toHaveText('You’re already in Tuesday pod.')
  expect(await databases(page)).toHaveLength(2)

  // Leaving Tuesday pod: its database goes, Friday table opens, untouched.
  await openGroup(page)
  await leaveGroup(page, 'Tuesday pod')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toHaveText(/^Friday table\s*Alias: Mira\s*$/)
  expect(await databases(page)).toEqual(['deck-atlas'])
  await expect(await decksInAtlas(page)).toHaveCount(9)
  await home(page)
  await expect(page.locator('header').getByRole('button')).toHaveCount(0)
})

test('each group keeps its own last table, and groups switch only between games', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await startGroup(page, 'Sorrel', 'Tuesday pod')
  await openTab(page, 'Settings')
  await row(page, 'Friday table').click()
  await expect(row(page, 'Friday table').getByLabel('Open')).toBeVisible()

  // A second window of the app on Settings; then a game in Friday table.
  const other = await page.context().newPage()
  await other.goto('/')
  await openTab(other, 'Settings')
  await expect(row(other, 'Tuesday pod')).toContainText('Switch')
  await openTab(page, 'Battlefield')
  await chooseGame(page, { players: 3 })
  for (const [i, [player, deck]] of [['Wren', 'Krenko'], ['Tobin', 'Kess'], ['Isolde', 'Korvold']].entries()) await seat(page, i, player, deck)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  const tables = () => page.evaluate(() => Object.keys(localStorage).filter(key => /(last-table|running-game)$/.test(key)).sort())
  expect(await tables()).toEqual(['deck-atlas-last-table', 'deck-atlas-running-game'])

  // There: no "+", and Tuesday pod waits until the game is over.
  await expect(other.getByRole('button', { name: 'Add a group' })).toBeHidden()
  await expect(row(other, 'Tuesday pod')).toContainText('After the game')
  await expect(row(other, 'Tuesday pod')).toBeDisabled()
  await other.close()

  // After it, Tuesday pod opens with its own, empty table: Friday table's last table stays Friday table's.
  await discardGame(page)
  await openTab(page, 'Settings')
  await row(page, 'Tuesday pod').click()
  await expect(row(page, 'Tuesday pod').getByLabel('Open')).toBeVisible()
  await home(page)
  await openTab(page, 'Battlefield')
  await expect(page.locator('[data-seat="0"]')).not.toContainText('Wren')
  expect(await tables()).toEqual(['deck-atlas-last-table'])
})

test('two phones in different groups don’t connect; in the same group they do', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)
  const wren = await phone(browser, relays)
  const fridayKey = await startGroup(wren, 'Wren')
  await startGroup(wren, 'Wren', 'Tuesday pod')
  // Tobin is only in Friday table; Wren has Tuesday pod open.
  const tobin = await phone(browser, relays)
  await join(tobin, fridayKey)
  await expect(tobin.getByText('None found')).toBeVisible({ timeout: 15_000 })
  await expect(tobin.getByText(/Connected to/)).toBeHidden()

  await openTab(wren, 'Settings')
  await row(wren, 'Friday table').click()
  await expect(rows(wren).filter({ hasText: 'Friday table' })).toContainText('Connected to 1 phone', { timeout: 20_000 })
  await expect(tobin.getByText('Connected to 1 phone')).toBeVisible({ timeout: 20_000 })
})

test('a file or a link of another group on the phone says which, and switches to it', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Send a file' }).click()
  const fridayFile = await (await download).path()
  const tuesdayKey = await startGroup(page, 'Wren', 'Tuesday pod')

  // Friday table's file while Tuesday pod is open.
  await page.getByLabel('File to open').last().setInputFiles(fridayFile)
  await expect(page.getByRole('alert')).toHaveText('This file is from Friday table. Switch to it, then open the file again.')
  await page.getByRole('button', { name: 'Switch', exact: true }).click()
  await expect(heading(page, 'Friday table')).toBeVisible()
  await page.getByLabel('File to open').last().setInputFiles(fridayFile)
  await expect(page.getByRole('status').filter({ hasText: 'Nothing new.' })).toBeVisible()

  // Tuesday pod's link from the camera while Friday table is open: it opens, and says so.
  await page.goto('about:blank')
  await page.goto(`/#join=${tuesdayKey.replaceAll(' ', '')}`)
  await expect(heading(page, 'Tuesday pod')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'already' })).toHaveText('You’re already in Tuesday pod.')
  expect(await databases(page)).toHaveLength(2)
})

test('the "+" menu: scan, type or start; Back closes it; no group shows only a placeholder', async ({ browser }) => {
  const page = await phone(browser)
  const placeholder = page.getByRole('list', { name: 'Your groups' }).getByRole('listitem')
  await expect(placeholder).toHaveText(/No group yet\s*Tap \+ Group to join or start one/)
  await expect(placeholder.getByRole('button')).toHaveCount(0)
  const plus = page.getByRole('button', { name: 'Add a group' })
  await plus.click()
  const menu = page.getByRole('menu', { name: 'Add a group' })
  await expect(menu.getByRole('menuitem')).toHaveText(['Scan a QR code', 'Type a key', 'Start a new group'])
  await page.goBack()
  await expect(menu).toBeHidden()
  await expect(heading(page, 'Settings')).toBeVisible()
  await addGroup(page, 'Type a key')
  await expect(heading(page, 'Join a group')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'The group’s key' })).toBeFocused()
  // Where the key comes from, and Join across the page under it (et-34).
  await expect(page.getByText('The key is on any phone in the group: Settings › the group › Show the key.')).toBeVisible()
  const [field, join] = [page.getByRole('textbox', { name: 'The group’s key' }), page.getByRole('button', { name: 'Join', exact: true })]
  expect((await join.boundingBox())!.y).toBeGreaterThan((await field.boundingBox())!.y)
  expect((await join.boundingBox())!.width).toBeGreaterThan(300)
})

test('the "+" and its menu, each pressed while another finger rests on the page, open one menu, then one page', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  /** A finger rests on the page while another taps. */
  async function pressBesideAFinger(target: ReturnType<Page['getByRole']>) {
    const box = (await target.boundingBox())!
    const [resting, press] = [{ x: 20, y: 500, id: 1 }, { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 }]
    await touch('touchStart', [resting])
    await touch('touchStart', [resting, press])
    await touch('touchEnd', [press])
    await touch('touchEnd', [resting])
    await page.waitForTimeout(300)
  }

  await pressBesideAFinger(page.getByRole('button', { name: 'Add a group' }))
  await expect(page.getByRole('menu', { name: 'Add a group' })).toHaveCount(1)
  await pressBesideAFinger(page.getByRole('menuitem', { name: 'Start a new group' }))
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(heading(page, 'Start a new group')).toBeVisible()
})
