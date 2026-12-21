import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { resize, ZOOM_200 } from './fit.js'
import { openGroup, openGroupRow, openTab, phone, test } from './phones.js'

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

/** Whether anything that takes taps on Settings' page lies under the way back, scrolled to the top and to the end. */
const underWayBack = (page: Page) =>
  page.evaluate(() => {
    const orb = document.querySelector('.way')!.getBoundingClientRect()
    const scroller = document.querySelector('.settings-scroller')!
    const found: string[] = []
    for (const top of [0, scroller.scrollHeight]) {
      scroller.scrollTop = top
      for (const control of scroller.querySelectorAll('button, input, a')) {
        const box = control.getBoundingClientRect()
        // Only the part that shows: where the scroller cuts a control off, its hidden rest lies under nothing (WebKit's fonts put the
        // shown key's edge right there).
        const bottom = Math.min(box.bottom, scroller.getBoundingClientRect().bottom)
        if (box.width && bottom > box.top && bottom > orb.top && box.left < orb.right && box.right > orb.left) found.push(control.textContent!.trim())
      }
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

test('sideways, the group’s page runs the whole height and scrolls; at its end nothing lies under the way back (E1-3)', async ({ browser }) => {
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
