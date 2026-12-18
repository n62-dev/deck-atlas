import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { resize, ZOOM_200 } from './fit.js'
import { expectAlias, nameInList, openGroupRow, openTab, phone, pickAlias, test } from './phones.js'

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

test('Settings lists the group first, one tap opens its page, and neither scrolls when it fits; at 200 % the group’s page does', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  await expect(page.getByRole('list', { name: 'Your groups' }).getByRole('button')).toHaveText(/^Friday table\s*Alias: Mira\s*$/)
  await expect(page.getByRole('list', { name: 'Topics' }).getByRole('button')).toHaveText(['Battlefield', 'Display', 'About'])
  expect(await scrolls(page)).toEqual({ document: false, settings: false })

  await openGroupRow(page)
  await expect(page.getByRole('heading', { name: 'Friday table', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeVisible()
  expect(await scrolls(page)).toEqual({ document: false, settings: false })
  expect(await underWayBack(page)).toEqual([])

  // Shown, the key makes the page longer: it scrolls, and still nothing lies under the way back.
  await page.getByRole('button', { name: 'Show the key' }).click()
  expect((await scrolls(page)).settings).toBe(true)
  expect(await underWayBack(page)).toEqual([])
  await page.getByRole('button', { name: 'Hide the key' }).click()

  await resize(page, ZOOM_200)
  expect(await scrolls(page)).toEqual({ document: false, settings: true })
  expect(await underWayBack(page)).toEqual([])
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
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

test('the alias: a pencil opens the names, the current one marked; Cancel or Back changes nothing, “That’s me” takes the marked one', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Settings')
  await openGroupRow(page)
  await expectAlias(page, 'Mira')

  await page.getByRole('button', { name: 'Change your alias' }).click()
  await expect(nameInList(page, 'Mira')).toHaveAttribute('aria-pressed', 'true')
  await expect(nameInList(page, 'Mira')).toContainText('your alias')
  await nameInList(page, 'Tobin').click()
  await expect(nameInList(page, 'Tobin')).toHaveAttribute('aria-pressed', 'true')
  await expect(nameInList(page, 'Mira')).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expectAlias(page, 'Mira')

  // Back closes the list, not the page.
  await page.getByRole('button', { name: 'Change your alias' }).click()
  await page.keyboard.press('Escape')
  await expectAlias(page, 'Mira')
  await expect(page.getByRole('heading', { name: 'Friday table', exact: true })).toBeVisible()

  // "+ New alias" stands apart and says what it is for.
  await page.getByRole('button', { name: 'Change your alias' }).click()
  await expect(page.getByRole('button', { name: /^\+ New alias/ })).toContainText('only for someone not in the list')
  await pickAlias(page, 'Tobin')
  await expectAlias(page, 'Tobin')
})
