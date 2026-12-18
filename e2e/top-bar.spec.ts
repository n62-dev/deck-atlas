import { expect, type Page } from '@playwright/test'
import { records, groupWith } from './atlas-group.js'
import { ZOOM_200 } from './fit.js'
import { openTab, openTopic, phone, test } from './phones.js'

/*
 * The top bar with a long title (Norman, 2026-12-18): Back on the left, the icons at the right end of Back's line, always; the title beside
 * Back where it fits on one line, else on a line of its own under it, where it may wrap. Nothing lands between the icons.
 */

// Long enough not to fit beside Back at 393 px in either browser's font (WebKit's fit "Urabrask, Heretic Praetor" alone).
const LONG = records(['Wren'], [['Wren', 'Urabrask, Heretic Praetor', 'Urabrask, Heretic Praetor of the Long Night', [70, 0, 10, 20], 3]], [])
const SIZES = [{ width: 360, height: 640 }, { width: 393, height: 852 }, ZOOM_200]

/** Where the bar's parts are: the title beside Back or under it, its lines, and the icons' places against Back's line and the bar's end. */
function layout(page: Page, bar: string) {
  return page.locator(bar).locator('.top-bar').evaluate(async bar => {
    // Once the bar has measured its title again, which it does before the next frame is drawn.
    await new Promise(requestAnimationFrame)
    const box = (part: Element) => part.getBoundingClientRect()
    const back = box(bar.querySelector('.back')!)
    const title = box(bar.querySelector('h2')!)
    const icons = [...bar.querySelectorAll('.icons button')].map(box)
    const end = box(bar).right - parseFloat(getComputedStyle(bar).paddingRight) + 10
    return {
      under: title.top >= back.bottom - 1,
      lines: Math.round(title.height / 26),
      onBackLine: icons.every(icon => Math.abs(icon.top + icon.height / 2 - (back.top + back.height / 2)) < 1),
      atEnd: icons.length === 0 || Math.abs(icons[icons.length - 1].right - end) < 1,
      together: icons.every((icon, index) => index === 0 || Math.abs(icon.left - icons[index - 1].right) < 1),
      inside: title.right <= box(bar).right && (icons.length === 0 || title.right <= icons[0].left || title.top >= back.bottom - 1),
    }
  })
}

test('a long deck name goes under Back, the pen and the style’s "?" and Clear stay at the end of Back’s line', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, LONG, ['decks/0'])
  await page.locator('.deck', { hasText: 'Urabrask' }).click()
  for (const size of SIZES) {
    await page.setViewportSize(size)
    const deck = await layout(page, '.deck-page')
    expect(deck, `the deck’s page at ${size.width}`).toMatchObject({ under: true, onBackLine: true, atEnd: true, inside: true })
  }
  await page.setViewportSize(SIZES[0])
  await page.locator('.deck-page').getByRole('button', { name: 'Change the deck' }).click()
  await page.getByRole('button', { name: /^Change the style/ }).click()
  for (const size of SIZES) {
    await page.setViewportSize(size)
    const style = await layout(page, 'section[aria-label="Style"]')
    expect(style, `the style at ${size.width}`).toMatchObject({ under: true, onBackLine: true, atEnd: true, together: true, inside: true })
  }
})

test('a short title stays beside Back on one line', async ({ browser }) => {
  const page = await phone(browser)
  await openTab(page, 'Settings')
  await openTopic(page, 'Display')
  for (const size of SIZES.slice(0, 2)) {
    await page.setViewportSize(size)
    expect(await layout(page, 'body'), `Display at ${size.width}`).toMatchObject({ under: false, lines: 1 })
  }
  // At 200 % "Display" still fits beside Back.
  await page.setViewportSize(ZOOM_200)
  expect(await layout(page, 'body')).toMatchObject({ lines: 1 })
})
