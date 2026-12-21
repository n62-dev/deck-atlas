import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { resize, ZOOM_200 } from './fit.js'
import { FakeRelay } from './fake-relay.js'
import { closeAdminWelcome, joinGroup, openGroup, openGroupRow, openTab, phone, startGroup, test } from './phones.js'

/* The group's page and Settings' first page as Norman picked them (et-26): one tap to the group, one tight page, nothing under the way back. */

/** Whether the document or Settings' page can be scrolled. */
const scrolls = (page: Page) =>
  page.evaluate(() => {
    const scroller = document.querySelector('.settings-scroller')!
    return {
      document: document.scrollingElement!.scrollHeight > innerHeight,
      settings: scroller.scrollHeight > scroller.clientHeight,
    }
  })

/** Whether anything that takes taps on Settings' page lies under the way back, scrolled to its end (at the top the page runs under the orb, as Atlas's pages do). */
const underWayBack = (page: Page) =>
  page.evaluate(() => {
    const orb = document.querySelector('.way')!.getBoundingClientRect()
    const scroller = document.querySelector('.settings-scroller')!
    const found: string[] = []
    scroller.scrollTop = scroller.scrollHeight
    for (const control of scroller.querySelectorAll('button, input, a')) {
      const box = control.getBoundingClientRect()
      // Only the part that shows: where the scroller cuts a control off, its hidden rest lies under nothing (WebKit's fonts put the
      // shown key's edge right there).
      const bottom = Math.min(box.bottom, scroller.getBoundingClientRect().bottom)
      if (box.width && bottom > box.top && bottom > orb.top && box.left < orb.right && box.right > orb.left) found.push(control.textContent!.trim())
    }
    scroller.scrollTop = 0
    return found
  })

test('Settings lists the group first, one tap opens its page, and Settings’ first page doesn’t scroll when it fits; the group’s page, with its people, fits too', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  await expect(page.getByRole('list', { name: 'Your groups' }).getByRole('button')).toHaveText(/^Friday table\s*You are Mira\s*$/)
  await expect(page.getByRole('list', { name: 'Topics' }).getByRole('button')).toHaveText(['Battlefield', 'Display', 'About'])
  expect(await scrolls(page)).toEqual({ document: false, settings: false })

  await openGroupRow(page)
  await expect(page.getByRole('heading', { name: 'Friday table', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible()
  // With its people the page still fits a small phone, as the admin's rows are in the panel (M6b); nothing lies under the way back.
  expect(await scrolls(page)).toEqual({ document: false, settings: false })
  expect(await underWayBack(page)).toEqual([])

  // With the form of "Add a device" open the page is longer, and still nothing lies under the way back.
  await page.getByRole('button', { name: 'Admin', exact: true }).click()
  await page.getByRole('button', { name: 'Add a device' }).click()
  // The screen's heading, not the text field of the code: WebKit shows the QR code first (CI).
  await expect(page.getByRole('heading', { name: 'Add a device' })).toBeVisible()
  expect(await underWayBack(page)).toEqual([])
  await page.reload()
  await openGroup(page)

  await resize(page, ZOOM_200)
  expect(await scrolls(page)).toEqual({ document: false, settings: true })
  expect(await underWayBack(page)).toEqual([])
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  expect((await scrolls(page)).document).toBe(false)
})

test('the group’s page runs the whole height, also sideways; at its end nothing lies under the way back (E1-3)', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  // A Pixel 7 turned sideways under Chrome's bar: the way back's 84 px left the page 220 of 304 px.
  await resize(page, { width: 863, height: 304 })
  await openGroupRow(page)
  await expect(page.getByRole('heading', { name: 'Friday table', exact: true })).toBeVisible()
  const { height, below } = await page.evaluate(() => {
    const scroller = document.querySelector('.settings-scroller')!
    return { height: scroller.clientHeight, below: scroller.parentElement!.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom }
  })
  expect(height).toBeGreaterThan(290)
  expect(below).toBe(0)
  expect(await scrolls(page)).toEqual({ document: false, settings: true })
  // Scrolled to its end, Leave and everything else lie above the orb.
  const under = await page.evaluate(() => {
    const orb = document.querySelector('.way')!.getBoundingClientRect()
    const scroller = document.querySelector('.settings-scroller')!
    scroller.scrollTop = scroller.scrollHeight
    return [...scroller.querySelectorAll('button, input, a')].filter(control => {
      const box = control.getBoundingClientRect()
      return box.width && box.bottom > orb.top && box.left < orb.right && box.right > orb.left
    }).map(control => control.textContent!.trim())
  })
  expect(under).toEqual([])
  await expect(page.getByRole('button', { name: 'Leave the group' })).toBeInViewport()
})

test('a new admin sees the window about the shield once; OK closes it for good, and a member never gets it', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  test.slow()
  const relay = new FakeRelay()
  const wren = await phone(browser, relay.serve.bind(relay))
  await startGroup(wren, 'Wren', 'Friday table', undefined, true)
  // Right after starting the group: the window, with its three lines and one button.
  const welcome = wren.getByRole('dialog', { name: 'You are the admin' })
  await expect(welcome).toBeVisible()
  await expect(welcome).toContainText('The shield at the top opens the admin panel.')
  await expect(welcome).toContainText('There you add and remove devices, and find the recovery code.')
  await expect(welcome).toContainText('Keep the recovery code safe: with it another phone can become the admin if yours is lost.')
  await expect(welcome.getByRole('button')).toHaveText(['OK'])
  await closeAdminWelcome(wren)
  // Not again: not on the page itself, nor after a reload.
  await expect(welcome).toBeHidden()
  await wren.reload()
  await openGroup(wren)
  await expect(wren.getByRole('list', { name: 'People' })).toBeVisible()
  await expect(welcome).toHaveCount(0)
  // A member has no admin panel to be told about.
  const tobin = await phone(browser, relay.serve.bind(relay))
  await joinGroup(wren, tobin, 'Tobin')
  await expect(tobin.getByRole('list', { name: 'People' })).toBeVisible()
  await expect(tobin.getByRole('dialog', { name: 'You are the admin' })).toHaveCount(0)
})

test('the group’s page ends with Send or open a file, Leave the group, and then the connection log; a member sees no Removed fold and no Wi-Fi row', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  await openGroupRow(page)
  const top = (name: string) => page.getByText(name, { exact: true }).evaluate(element => element.getBoundingClientRect().top)
  const [file, leave, log] = [await top('Send or open a file'), await page.getByRole('button', { name: 'Leave the group' }).evaluate(b => b.getBoundingClientRect().top), await top('Connection log')]
  expect(file).toBeLessThan(leave)
  expect(leave).toBeLessThan(log)
  await expect(page.getByText('Wi-Fi', { exact: true })).toHaveCount(0)
  await expect(page.getByText('You are the admin.')).toHaveCount(0)
})
