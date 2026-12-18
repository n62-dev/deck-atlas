import { expect, test, type Page } from '@playwright/test'
import { startGame } from './helpers.js'

/* The table's four orbs (et-43): their rings stand still, each at its own random angle, and a tap spins one for 1 s to a new angle, in its
   own direction, while the orb does what it always did. And the big button's depth: an inner shadow and a ring of its brightest blue. */

const orb = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const rings = (page: Page, name: string) => orb(page, name).locator('.turn')
/** The angle a ring stands at now, in degrees. */
const angleOf = (page: Page, name: string) => rings(page, name).evaluate(ring => parseFloat(getComputedStyle(ring).rotate) || 0)
const running = (page: Page, name: string) => rings(page, name).evaluate(ring => ring.getAnimations().map(spin => spin.effect!.getComputedTiming().duration))
const ORBS = ['Menu', 'Planechase', 'Dice', 'Mana']

async function table(page: Page) {
  await startGame(page, 4)
  await page.locator('[data-player-id="0"] .name').click()
}

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  test('the rings stand still at different angles; a tap spins one for 1 s, its own way, and the orb still does its job', async ({ page }) => {
    await table(page)
    const angles = await Promise.all(ORBS.map(name => angleOf(page, name)))
    expect(new Set(angles.map(angle => angle.toFixed(3))).size).toBe(4)
    for (const name of ORBS) expect(await running(page, name)).toEqual([])
    await page.waitForTimeout(500)
    expect(await Promise.all(ORBS.map(name => angleOf(page, name)))).toEqual(angles)

    // Dice turns anticlockwise (orbTurns), menu clockwise.
    for (const [name, way, said] of [['Dice', -1, 'Dice: later'], ['Menu', 1, null]] as const) {
      const before = await angleOf(page, name)
      await orb(page, name).click()
      expect(await running(page, name)).toEqual([1000])
      if (said) await expect(page.locator('.table').getByRole('status').filter({ hasText: said })).toBeVisible()
      else await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
      await rings(page, name).evaluate(ring => Promise.all(ring.getAnimations().map(spin => spin.finished)))
      expect(await running(page, name)).toEqual([])
      const turned = ((await angleOf(page, name)) - before) * way
      expect(turned).toBeGreaterThanOrEqual(90)
      expect(turned).toBeLessThanOrEqual(270)
    }
  })

  test('two fingers on an orb: it does its job once and stands still afterwards', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
    await table(page)
    const box = (await orb(page, 'Menu').boundingBox())!
    const at = (id: number, dx: number) => ({ x: box.x + box.width / 2 + dx, y: box.y + box.height / 2, id })
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchEnd', touchPoints: ReturnType<typeof at>[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const before = await angleOf(page, 'Menu')
    await touch('touchStart', [at(1, -6)])
    await touch('touchStart', [at(1, -6), at(2, 6)])
    await touch('touchEnd', [at(1, -6)])
    await touch('touchEnd', [at(2, 6)])
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(1)
    await rings(page, 'Menu').evaluate(ring => Promise.all(ring.getAnimations().map(spin => spin.finished)))
    expect(await running(page, 'Menu')).toEqual([])
    expect(await angleOf(page, 'Menu')).not.toBe(before)
  })
})

test('Reduce motion: no spin, the ring is at its new angle at once', async ({ page }) => {
  await table(page)
  const angles = await Promise.all(ORBS.map(name => angleOf(page, name)))
  expect(new Set(angles.map(angle => angle.toFixed(3))).size).toBe(4)
  await orb(page, 'Mana').click()
  await expect(page.locator('.table').getByRole('status').filter({ hasText: 'Mana: later' })).toBeVisible()
  expect(await running(page, 'Mana')).toEqual([])
  // Mana turns clockwise (orbTurns).
  expect((await angleOf(page, 'Mana')) - angles[3]).toBeGreaterThanOrEqual(90)
})

test('the big button has an inner shadow and a ring of its brightest blue; grey before anyone starts', async ({ page }) => {
  await startGame(page, 4)
  const middle = page.locator('.strip .middle')
  await expect(middle).toHaveCSS('box-shadow', /^rgb\(97, 102, 107\) 0px 0px 0px 3px, .* inset, .* inset$/)
  await page.locator('[data-player-id="0"] .name').click()
  await expect(middle).toHaveCSS('box-shadow', /^rgb\(157, 212, 235\) 0px 0px 0px 3px, rgba\(255, 255, 255, 0\.3\) 0px 4px 7px 0px inset, rgba\(8, 40, 60, 0\.35\) 0px -6px 14px 0px inset$/)
})
