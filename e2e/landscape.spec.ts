import { expect } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { expectApart, homeBoxes, inside, resize, wideFont, type HomeBox } from './fit.js'
import { openSettings, phone, startGroup, test } from './phones.js'

/* A phone lying sideways on the table: home and the window for a new game fit in the short height, and everything on them can be pressed.
   Chrome's bar leaves about 304 px of a 412 px wide phone's height; 915 by 412 is the Fairphone without it. */

const SIDEWAYS = [{ width: 863, height: 304 }, { width: 640, height: 300 }, { width: 844, height: 390 }, { width: 915, height: 412 }]
const TYPES = ['Free-for-all', 'Duel', 'Two-Headed Giant', 'Archenemy', 'Emperor', 'Star']

test.beforeEach(async ({ page }) => wideFont(page))

test('sideways, home shows the title, the group, the device, all three portals with their names and the last game, and each portal opens', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  const wayBack = page.getByRole('button', { name: /^Back to the atlas/ })
  await wayBack.click()
  for (const size of SIDEWAYS) {
    const label = `${size.width}×${size.height}`
    await resize(page, size)
    await expect(page.getByRole('button', { name: /^Last game, / })).toBeVisible()
    expectApart(await homeBoxes(page), size, label)
    await expectNoPageOverflow(page)
    for (const name of ['Atlas', 'Chronicle', 'Settings']) {
      // A finger on the middle of the orb.
      const orb = (await page.locator(`.portal[aria-label="${name}"] .orb`).boundingBox())!
      await page.mouse.click(orb.x + orb.width / 2, orb.y + orb.height / 2)
      await expect(page.getByRole('heading', { name, exact: true }), label).toBeVisible()
      await wayBack.click()
      await expect(page.getByRole('heading', { name: 'Deck Atlas' })).toBeVisible()
    }
  }
})

test('sideways, the window for a new game stands beside the device, and each type orb is big enough to pick', async ({ page }) => {
  await page.routeWebSocket(/^wss:/, () => {})
  await openSettings(page)
  await startGroup(page, 'Wren')
  const wayBack = page.getByRole('button', { name: /^Back to the atlas/ })
  await wayBack.click()
  const window = page.getByRole('dialog', { name: 'New game' })
  const type = (label: string) => page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: label, exact: true })
  for (const size of SIDEWAYS) {
    const label = `${size.width}×${size.height}`
    await resize(page, size)
    await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
    await expect(window).toBeVisible()
    for (const chosen of [...TYPES.slice(1), TYPES[0]]) {
      await type(chosen).click()
      await expect(type(chosen), label).toHaveAttribute('aria-pressed', 'true')
      // Each orb, with its name, on the screen, clear of the window and of the way back; at least 48 px.
      const boxes: HomeBox[] = [
        { what: 'the window', ...(await window.boundingBox())! },
        { what: 'the way back', ...(await wayBack.boundingBox())! },
      ]
      for (const name of TYPES) {
        const orb = (await type(name).boundingBox())!
        expect(Math.min(orb.width, orb.height), `${label}, ${name} with ${chosen} chosen`).toBeGreaterThanOrEqual(48)
        boxes.push({ what: `the orb of ${name}`, ...orb }, { what: `the name of ${name}`, ...(await type(name).locator('.tag').boundingBox())! })
      }
      // The way back lies half below the edge, as it should.
      expectApart(boxes, { ...size, height: size.height + 48 }, `${label}, ${chosen} chosen`)
      for (const { what, ...box } of boxes.filter(b => b.what !== 'the way back')) expect(inside(box, size), `${label}: ${what}`).toBe(true)
    }
    await expect(window.getByRole('button', { name: 'Enter', exact: true })).toBeInViewport({ ratio: 1 })
    await wayBack.click()
    await expect(window).toBeHidden()
  }

  // Back to standing: the window below the device again, the orbs above it.
  await resize(page, { width: 412, height: 783 })
  await page.getByRole('button', { name: 'Battlefield', exact: true }).click()
  const room = (await window.boundingBox())!
  for (const name of TYPES) {
    const orb = (await type(name).boundingBox())!
    expect(orb.y + orb.height, name).toBeLessThan(room.y)
  }
  await type('Duel').click()
  await window.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Type of game/ })).toContainText('Duel')
})
