import { expect, type Page } from '@playwright/test'
import { FakeRelay } from './fake-relay.js'
import { addGroup, expectAlias, join, leaveGroup, nameInList, newAlias, openGroup, phone, startGroup, test } from './phones.js'

/* The group's name: starting a group in two steps, the name at home, renaming it, and a rename reaching another phone. */

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: typeof name === 'string' })
/** The name under "Deck Atlas" at home. */
async function nameAtHome(page: Page) {
  await page.getByRole('button', { name: /^Back to the atlas/ }).click()
  await expect(heading(page, 'Deck Atlas')).toBeVisible()
  return page.locator('header p')
}
/** What the phone's database holds: the group's names and the players' names. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('deck-atlas')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const all = (table: string) =>
      new Promise<{ name: string }[]>(resolve => {
        const request = idb.transaction(table).objectStore(table).getAll()
        request.onsuccess = () => resolve(request.result)
      })
    const [groups, players] = [await all('group'), await all('players')]
    idb.close()
    return { groups: groups.map(group => group.name), players: players.map(player => player.name) }
  })

test('a group starts with its name, then yours; home shows the name, and Rename changes it', async ({ browser }) => {
  const page = await phone(browser)
  await addGroup(page, 'Start a new group')
  await expect(heading(page, 'Start a new group')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'The group’s name' })).toBeFocused()
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await expect(next).toBeDisabled()
  // As the group's page and Settings' pages (et-34): the field and the main button across the page, in the app's blue, a hint between.
  await expect(page.getByText('Everyone in the group sees it. It can be renamed later.')).toBeVisible()
  const width = async (locator: ReturnType<Page['getByRole']>) => (await locator.boundingBox())!.width
  expect(Math.abs((await width(next)) - (await width(page.getByRole('textbox', { name: 'The group’s name' }))))).toBeLessThan(1)
  expect(await next.evaluate(button => getComputedStyle(button).backgroundColor)).toBe('rgb(134, 208, 238)')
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
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  // Ready, on the group's page: invite the others with the key, and add decks.
  await expect(heading(page, 'Friday table is ready')).toBeVisible()
  await expectAlias(page, 'Wren')
  await expect(page.locator('code')).toBeHidden()
  await page.getByRole('button', { name: 'Invite the others' }).click()
  await expect(page.locator('code')).toBeInViewport()
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible()
  await page.getByRole('button', { name: 'Add your decks' }).click()
  await expect(heading(page, 'New deck')).toBeVisible()
  // Wren's own, unless it is switched to someone else (et-40).
  await expect(page.locator('.atlas-deck-form .whose .name')).toHaveText('Wren')
  await expect(page.getByRole('button', { name: 'Whose deck is it?' })).toBeVisible()

  await expect(await nameAtHome(page)).toHaveText('Friday table')
  expect(await stored(page)).toEqual({ groups: ['Friday table'], players: ['Wren'] })

  // Rename, with Cancel first.
  await openGroup(page)
  await expect(heading(page, 'Friday table')).toBeVisible()
  await page.getByRole('button', { name: 'Rename' }).click()
  const field = page.getByRole('textbox', { name: 'The group’s name' })
  await expect(field).toHaveValue('Friday table')
  await expect(field).toBeFocused()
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

  // It stays after a reload, and leaving takes it away with the rest. The name is typed letter for letter; an iPhone turns ' into ’ by
  // itself, which counts as the same.
  await page.reload()
  await expect(page.locator('header p')).toHaveText("Tobin's pod")
  await openGroup(page)
  await leaveGroup(page, 'Tobin’s pod')
  // The app starts anew on Settings' first page, in no group.
  await expect(page.getByText('Tap + Group to join or start one')).toBeVisible()
  await expect(await nameAtHome(page)).toBeHidden()
})

test('a phone that joins gets the name with the data, and a rename there reaches the first phone', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const relays = relay.serve.bind(relay)

  const wren = await phone(browser, relays)
  const key = await startGroup(wren, 'Wren')
  const tobin = await phone(browser, relays)
  await join(tobin, key)
  await expect(heading(tobin, 'Friday table')).toBeVisible({ timeout: 20_000 })
  await nameInList(tobin, 'Wren').waitFor()
  await newAlias(tobin, 'Tobin')
  await expectAlias(tobin, 'Tobin')
  await expect(await nameAtHome(tobin)).toHaveText('Friday table')

  await openGroup(tobin)
  await tobin.getByRole('button', { name: 'Rename' }).click()
  await tobin.getByRole('textbox', { name: 'The group’s name' }).fill('Tuesday pod')
  await tobin.getByRole('button', { name: 'Save' }).click()
  await expect(heading(wren, 'Tuesday pod is ready')).toBeVisible({ timeout: 20_000 })
  await expect(await nameAtHome(wren)).toHaveText('Tuesday pod')
})

test('Next and Start pressed with several fingers at once start one group with one player', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  /** A finger rests on the page while another taps the button, then taps it again quickly. Two fingers down may be no tap. */
  async function pressTwice(name: string) {
    const resting = { x: 20, y: 600, id: 1 }
    const press = await finger(name, 2)
    await touch('touchStart', [resting])
    await touch('touchStart', [resting, press])
    await touch('touchEnd', [press])
    await touch('touchEnd', [resting])
    await touch('touchStart', [{ ...press, id: 3 }])
    await touch('touchEnd', [{ ...press, id: 3 }])
    await page.waitForTimeout(300)
  }

  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('Friday table')
  await pressTwice('Next')
  await expect(heading(page, 'Friday table')).toBeVisible()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Wren')
  await pressTwice('Start')
  // The second tap may land on what replaced Start.
  if (await heading(page, 'New deck').isVisible()) await openGroup(page)
  await expectAlias(page, 'Wren')
  await expect(page.getByText('Couldn’t save')).toBeHidden()
  expect(await stored(page)).toEqual({ groups: ['Friday table'], players: ['Wren'] })
})
