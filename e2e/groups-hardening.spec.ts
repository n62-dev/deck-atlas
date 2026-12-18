import { expect, type Page } from '@playwright/test'
import { addGroup, leaveGroup, openGroup, openTab, phone, startGroup, test } from './phones.js'

/*
 * Several groups, hardened from the night tester's findings (E4, et-35). Made-up groups and names only: Friday table, Tuesday pod; Wren,
 * Tobin, Sorrel.
 */

test.use({ serviceWorkers: 'block' })

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const rows = (page: Page) => page.getByRole('list', { name: 'Your groups' }).getByRole('button')
const row = (page: Page, name: string) => rows(page).filter({ hasText: name })
const nameAtHome = (page: Page) => page.locator('header').getByText(/Friday table|Tuesday pod/)

/** The databases of this app on the phone, by name. */
const databases = (page: Page) =>
  page.evaluate(async () => (await indexedDB.databases()).map(database => database.name!).filter(name => name.startsWith('deck-atlas')).sort())

test('Start acts once, however fast it is tapped; a database a start left empty goes at the next start (E4-1)', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  // An empty database as a start that didn't finish leaves it: no `own` row, nothing else.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('deck-atlas-00000000000000ab', 30)
        request.onupgradeneeded = () => {
          for (const store of ['players', 'decks', 'games', 'own', 'group']) request.result.createObjectStore(store, { keyPath: 'id' })
        }
        request.onsuccess = () => (request.result.close(), resolve())
        request.onerror = () => reject(request.error)
      })
  )
  expect(await databases(page)).toEqual(['deck-atlas', 'deck-atlas-00000000000000ab'])

  await addGroup(page, 'Start a new group')
  await page.getByRole('textbox', { name: 'The group’s name' }).fill('Tuesday pod')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('textbox', { name: 'Your name' }).fill('Sorrel')
  // Five taps before the page can change: each would make a group with a key of its own.
  await page.getByRole('button', { name: 'Start', exact: true }).evaluate(start => {
    for (let tap = 0; tap < 5; tap++) (start as HTMLButtonElement).click()
  })
  await expect(heading(page, 'Tuesday pod is ready')).toBeVisible()
  await expect(async () => expect(await databases(page)).toEqual(['deck-atlas', expect.stringMatching(/^deck-atlas-[0-9a-f]{16}$/)])).toPass()
  await openTab(page, 'Settings')
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, 'Friday table')).toContainText('Switch')
})

test('a join link with a broken key opens joining and says so, on a phone in a group or in none (E4-2)', async ({ browser }) => {
  const page = await phone(browser)
  const key = (await startGroup(page, 'Wren')).replaceAll(' ', '')
  const field = page.getByRole('textbox', { name: 'The group’s key' })
  const problem = page.getByRole('alert').filter({ hasText: 'Key incomplete or mistyped' })

  // One letter changed, on a phone in a group.
  const typo = key.slice(0, -1) + (key.endsWith('0') ? '1' : '0')
  await page.goto('about:blank')
  await page.goto(`/#join=${typo}`)
  await expect(heading(page, 'Join a group')).toBeVisible()
  await expect(field).toHaveValue(typo)
  await expect(problem).toBeVisible()
  expect(await databases(page)).toEqual(['deck-atlas'])

  // Cut short, on a phone in none.
  const fresh = await phone(browser)
  await fresh.goto('about:blank')
  await fresh.goto(`/#join=${key.slice(0, 20)}`)
  await expect(heading(fresh, 'Join a group')).toBeVisible()
  await expect(fresh.getByRole('alert').filter({ hasText: 'Key incomplete or mistyped' })).toBeVisible()
  // Mended, it joins.
  await fresh.getByRole('textbox', { name: 'The group’s key' }).fill(key)
  await fresh.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(fresh.getByText('Get the group’s data first')).toBeVisible()
})

test('a window still in the old group follows when another window opens another one or leaves it, so it never shares it (E4-3)', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  const tuesdayKey = await startGroup(page, 'Wren', 'Tuesday pod')
  await openTab(page, 'Settings')
  await row(page, 'Friday table').click()
  await expect(row(page, 'Friday table').getByLabel('Open')).toBeVisible()

  /** Whether the window has started anew since `mark`: then it shares only the group it opened then. */
  const mark = () => page.evaluate(() => ((window as unknown as { before: boolean }).before = true))
  const startedAnew = () =>
    expect.poll(() => page.evaluate(() => !(window as unknown as { before?: boolean }).before).catch(() => false)).toBe(true)

  // The camera opens Tuesday pod's link in a new tab: the old one starts anew with Tuesday pod.
  await mark()
  const camera = await page.context().newPage()
  await camera.goto(`/#join=${tuesdayKey.replaceAll(' ', '')}`)
  await expect(heading(camera, 'Tuesday pod')).toBeVisible()
  await startedAnew()
  await expect(nameAtHome(page)).toHaveText('Tuesday pod')

  // Tuesday pod left there, then Friday table, the last: the old window follows each time.
  await mark()
  await leaveGroup(camera, 'Tuesday pod')
  await startedAnew()
  await expect(nameAtHome(page)).toHaveText('Friday table')
  await openGroup(camera)
  await mark()
  await leaveGroup(camera, 'Friday table')
  await expect(rows(camera)).toHaveCount(0)
  await startedAnew()
  await openTab(page, 'Settings')
  await expect(page.getByRole('list', { name: 'Your groups' })).toContainText('No group yet')
  expect(await databases(page)).toEqual(['deck-atlas'])
})

test('after a switch the group rows are there from the start, not only once they are read (E4-6)', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await startGroup(page, 'Tobin', 'Tuesday pod')
  // The rows on Settings' first page as it first appears.
  await page.addInitScript(() => {
    const seen = window as unknown as { firstRows?: number }
    new MutationObserver(() => {
      const list = document.querySelector('ul[aria-label="Your groups"]')
      if (list && seen.firstRows === undefined) seen.firstRows = list.querySelectorAll('button').length
    }).observe(document, { childList: true, subtree: true })
  })
  await openTab(page, 'Settings')
  await row(page, 'Friday table').click()
  await expect(row(page, 'Friday table').getByLabel('Open')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { firstRows?: number }).firstRows)).toBe(2)
  await expect(row(page, 'Tuesday pod')).toContainText('Switch')
})

test('the field of Start a new group and of Type a key is ready after a finger’s tap on the menu (E4-7)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'The mouse events after a finger’s tap that took the focus are Chrome’s (Android)')
  const page = await phone(browser)
  for (const [item, field] of [['Start a new group', 'The group’s name'], ['Type a key', 'The group’s key'], ['Start a new group', 'The group’s name']]) {
    await page.getByRole('button', { name: 'Add a group' }).tap()
    await page.getByRole('menuitem', { name: item }).tap()
    await expect(page.getByRole('textbox', { name: field })).toBeFocused()
    await page.waitForTimeout(300)
    await expect(page.getByRole('textbox', { name: field })).toBeFocused()
    await page.goBack()
    await expect(heading(page, 'Settings')).toBeVisible()
  }
})
