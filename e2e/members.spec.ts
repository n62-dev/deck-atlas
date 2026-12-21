import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, closeAdminWelcome, expectMe, joinGroup, leaveGroup, openGroup, openTab, phone, startGroup, test } from './phones.js'

/* The members version's plain screens (M6a): starting a group, its name, the recovery code, the group moved, joining by the two codes, and a file. */

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: typeof name === 'string' })
/** The name under "Deck Atlas" at home. */
async function nameAtHome(page: Page) {
  const wayBack = page.getByRole('button', { name: /^Back to the atlas/ })
  if (await wayBack.isVisible()) await wayBack.click()
  await expect(heading(page, 'Deck Atlas')).toBeVisible()
  return page.locator('header p')
}
/** The group databases on this phone with their records' names, as stored. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const names = (await indexedDB.databases()).map(({ name }) => name ?? '').filter(name => /^deck-atlas-members-.+/.test(name))
    const result: { databases: number; names: string[] } = { databases: names.length, names: [] }
    for (const name of names) {
      const idb = await new Promise<IDBDatabase>(resolve => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
      })
      const rows = await new Promise<{ name?: string; kind: string }[]>(resolve => {
        const request = idb.transaction('records').objectStore('records').getAll()
        request.onsuccess = () => resolve(request.result)
      })
      idb.close()
      result.names.push(...rows.filter(row => row.kind !== 'games' && row.kind !== 'decks').map(row => `${row.kind}:${row.name}`).sort())
    }
    return result
  })

test('a group starts with its name, then yours, then the passkey; the recovery code is shown once; home shows the name, and Rename changes it', async ({ browser }) => {
  const page = await phone(browser)
  await addGroup(page, 'Start a new group')
  await expect(heading(page, 'Start a new group')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'The group’s name' })).toBeFocused()
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await expect(next).toBeDisabled()
  await expect(page.getByText('Everyone in the group sees it. It can be renamed later.')).toBeVisible()
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('   ')
  await expect(next).toBeDisabled()
  await page.getByRole('textbox', { name: 'The group’s name' }).fill(' Friday table ')
  await next.click()

  // The second step: the group's name as the heading, and your own. Back goes to the name, as it was.
  await expect(heading(page, 'Friday table')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeFocused()
  await page.locator('form').getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'The group’s name' })).toHaveValue(' Friday table ')
  await next.click()
  await expect(page.getByRole('button', { name: 'Set up a passkey on this device' })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Wren')

  // The passkey is the default; without one asks first, with the safe choice focused, and Set up a passkey goes back to the page.
  await page.getByRole('button', { name: 'Start without a passkey' }).click()
  const ask = page.getByRole('dialog', { name: 'Start without a passkey' })
  await expect(ask).toContainText('Your recovery code can undo that.')
  await expect(ask.getByRole('button', { name: 'Set up a passkey', exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(ask.getByRole('button', { name: 'Start without one' })).toBeFocused()
  await ask.getByRole('button', { name: 'Start without one' }).click()

  // The recovery code once, then "Friday table is ready" on the group's page.
  await expect(heading(page, 'Your recovery code')).toBeVisible()
  const code = (await page.getByRole('status').locator('strong').textContent())!
  expect(code).toMatch(/\S{4}/)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  // The code has to be pasted or typed back whole: a wrong one says so, spaces and capitals don't matter.
  const back = page.getByLabel('Paste or type the whole code')
  await back.fill(code.replace(/.$/, code.endsWith('0') ? '1' : '0'))
  await expect(page.getByRole('alert')).toContainText('That is not the code.')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await back.fill(code.toUpperCase().replace(/ /g, '  '))
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(heading(page, 'Friday table is ready')).toBeVisible()
  await expectMe(page, 'Wren')
  await expect(page.getByText(code)).toHaveCount(0)
  // The new admin's window comes once, right after starting; OK closes it, and it doesn't come back with a reload.
  await closeAdminWelcome(page)
  await page.getByRole('button', { name: 'Add your decks' }).click()
  await expect(heading(page, 'New deck')).toBeVisible()
  await expect(page.locator('.atlas-deck-form .whose .name')).toHaveText('Wren')

  await expect(await nameAtHome(page)).toHaveText('Friday table')
  expect(await stored(page)).toEqual({ databases: 1, names: ['group:Friday table', 'players:Wren'] })

  // Rename, with Cancel first.
  await openGroup(page)
  await expect(heading(page, 'Friday table')).toBeVisible()
  await page.getByRole('button', { name: 'Rename' }).click()
  const field = page.getByRole('textbox', { name: 'The group’s name' })
  await expect(field).toHaveValue('Friday table')
  await field.fill('Fridays at Wren’s')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(heading(page, 'Friday table')).toBeVisible()
  await page.getByRole('button', { name: 'Rename' }).click()
  await field.fill('  ')
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled()
  await field.fill(" Tobin's pod ")
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(heading(page, "Tobin's pod")).toBeVisible()
  await expect(await nameAtHome(page)).toHaveText("Tobin's pod")

  // It stays after a reload, and leaving takes it away with the rest.
  await page.reload()
  await expect(page.locator('header p')).toHaveText("Tobin's pod")
  await openGroup(page)
  await leaveGroup(page, 'Tobin’s pod')
  await expect(page.getByText('Tap + Group to join or start one')).toBeVisible()
  await expect(await nameAtHome(page)).toBeHidden()
  expect((await stored(page)).databases).toBe(0)
})

test('a group starts from a starting file: its records are the first, and you say who you are in it', async ({ browser }) => {
  const page = await phone(browser)
  const fields = (name: string) => ({ name, createdAt: 0, deletedAt: null, mergedInto: null })
  const deck = { player: 'players/tobin', commander: 'Atraxa', secondCommander: '', label: 'Atraxa', bracket: null, mix: null, deckUrl: '', deletedAt: null, goneAt: null, mergedInto: null }
  const file = { format: 'deck-atlas-start/1', suite: 1, records: [
    { id: 'players/wren', time: 1, fields: fields('Wren') }, { id: 'players/tobin', time: 1, fields: fields('Tobin') },
    { id: 'decks/atraxa', time: 1, fields: deck },
  ] }
  await startGroup(page, 'Tobin', 'Friday table', { file, me: 'Tobin' })
  await expectMe(page, 'Tobin')
  await openTab(page, 'Atlas')
  await expect(page.locator('.deck', { hasText: 'Atraxa' })).toContainText('Tobin')
  expect(await stored(page)).toEqual({ databases: 1, names: ['group:Friday table', 'players:Tobin', 'players:Wren'] })
})

test('a file that is no starting file is refused, and nothing starts', async ({ browser }) => {
  const page = await phone(browser)
  await addGroup(page, 'Start a new group')
  await page.locator('input[type=file]').setInputFiles({ name: 'start.json', mimeType: 'application/json', buffer: Buffer.from('{"records": []}') })
  await expect(page.getByText('That isn’t a starting file.')).toBeVisible()
  await expect(page.getByText(/^Starting file:/)).toHaveCount(0)
})

test('a phone with a group of the old format says that the group has moved', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.addInitScript(() => {
    // The old format's database, made up: one table `own` with a row. The app only looks, and changes nothing.
    if (localStorage.getItem('made-up')) return
    localStorage.setItem('made-up', '1')
    const request = indexedDB.open('deck-atlas', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('own', { keyPath: 'id' }).put({ id: 'own', key: 'made-up', me: null })
  })
  await page.goto('/')
  await openTab(page, 'Atlas')
  await expect(page.getByRole('heading', { name: 'Your group has moved' })).toBeVisible()
  await openTab(page, 'Settings')
  await expect(page.getByRole('list', { name: 'Your groups' }).getByText('Your group has moved')).toBeVisible()
  await expect(page.getByText('Tap + Group to join or start one')).toHaveCount(0)
  await context.close()
})

test('Next pressed with several fingers at once opens one second step', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  const box = (await page.getByRole('button', { name: 'Next', exact: true }).boundingBox())!
  const press = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 }
  const resting = { x: 20, y: 600, id: 1 }
  // A finger rests while another taps the button, then it is tapped again quickly. Two fingers down may be no tap.
  await touch('touchStart', [resting])
  await touch('touchStart', [resting, press])
  await touch('touchEnd', [press])
  await touch('touchEnd', [resting])
  await touch('touchStart', [{ ...press, id: 3 }])
  await touch('touchEnd', [{ ...press, id: 3 }])
  await page.waitForTimeout(300)
  await expect(heading(page, 'Friday table')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible()
})

test('a phone joins by the two codes and gets the group, and a rename on the admin’s phone reaches it', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const wren = await phone(browser, relays)
  await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relays)
  const check = await joinGroup(wren, tobin, 'Tobin')
  expect(check).toMatch(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){3}$/)
  await expect(heading(tobin, 'Friday table')).toBeVisible({ timeout: 20_000 })
  await expectMe(tobin, 'Tobin')
  await expect(await nameAtHome(tobin)).toHaveText('Friday table')
  // Only the admin renames and adds devices.
  await expect(tobin.getByRole('button', { name: 'Rename' })).toHaveCount(0)
  await expect(tobin.getByRole('button', { name: 'Add a device' })).toHaveCount(0)

  await openGroup(wren)
  await wren.getByRole('button', { name: 'Rename' }).click()
  await wren.getByRole('textbox', { name: 'The group’s name' }).fill('Tuesday pod')
  await wren.getByRole('button', { name: 'Save' }).click()
  await expect(await nameAtHome(tobin)).toHaveText('Tuesday pod', { timeout: 20_000 })
})

test('a file made on one phone opens on it again and changes nothing; another file is turned down in words', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await openGroup(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Send a file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^deck-atlas-friday-table-\d{4}-\d\d-\d\d\.txt$/)
  const path = (await file.path())!
  const picker = page.locator('input[type=file][aria-label="File to open"]')
  await picker.setInputFiles(path)
  await expect(page.getByRole('status').filter({ hasText: 'Nothing new.' })).toBeVisible()
  await picker.setInputFiles({ name: 'other.txt', mimeType: 'text/plain', buffer: Buffer.from('{"hello": 1}') })
  await expect(page.getByRole('alert').filter({ hasText: 'This isn’t a Deck Atlas file.' })).toBeVisible()
})
