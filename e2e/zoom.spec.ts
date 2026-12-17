import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { expectFits, resize, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { openStart, passTurn, seatEveryone, startGame } from './helpers.js'
import { openTab, phone, test } from './phones.js'

/*
 * Chrome's own zoom, which a friend who needs bigger text uses (ZOOM_150 and ZOOM_200 in fit.ts; Norman, et-13): at 150 % everything is
 * usable, at 200 % the life totals show and every button can be reached, if need be by scrolling its window.
 */

test.use({ serviceWorkers: 'block' })

/** The buttons in `scope` that can't be pressed: off the screen or under something else, even once scrolled to. */
function unreachable(page: Page, scope: string): Promise<string[]> {
  return page.evaluate(scope => {
    const problems: string[] = []
    for (const button of document.querySelectorAll<HTMLElement>(`${scope} button`)) {
      if (!button.checkVisibility()) continue
      button.scrollIntoView({ block: 'center', inline: 'center' })
      const r = button.getBoundingClientRect()
      const name = button.getAttribute('aria-label') || button.textContent!.trim().replace(/\s+/g, ' ')
      if (r.width < 1 || r.height < 1) problems.push(`${name} has no size`)
      else if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) problems.push(`${name} is off the screen`)
      else if (!button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) problems.push(`${name} is under something else`)
    }
    return problems
  }, scope)
}

/** Names cut to fewer than about two letters: what shows of each is at least 1.8 em wide, or all of it. */
function cutNames(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll(names =>
    names.filter(name => name.clientWidth < Math.min(name.scrollWidth, 1.8 * parseFloat(getComputedStyle(name).fontSize))).map(name => name.textContent!)
  )
}

/** Where the life totals are too small to read. */
const lifeSizes = (page: Page) => page.locator('[data-life-total]').evaluateAll(totals => totals.map(total => parseFloat(getComputedStyle(total).fontSize)))

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players: the table fits at 150 %, and at 200 % shows life and every button`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, count)
    const look = async (state: string) => {
      await resize(page, ZOOM_150)
      await expectFits(page, `${count} players at 150 %, ${state}`)
      expect(await cutNames(page, '.table [data-player-name]'), `${count} players at 150 %, ${state}`).toEqual([])
      await resize(page, ZOOM_200)
      expect(Math.min(...(await lifeSizes(page))), `${count} players at 200 %, ${state}`).toBeGreaterThanOrEqual(18)
      // The halves of a tile are − and +: the whole half takes the tap, so its middle may lie under the life total or the small field.
      expect((await unreachable(page, '.table')).filter(problem => !/^(Increase|Decrease) /.test(problem)), `${count} players at 200 %, ${state}`).toEqual([])
      await resize(page, { width: 412, height: 783 })
    }
    await look('nobody chosen yet')
    await page.locator('[data-player-id="0"] .name').click()
    await look('who is second?')
    const second = page.locator('.table .name.may-start').first()
    if (await second.count()) await second.click()
    await look('game on')
    for (let turn = 1; turn < count; turn++) {
      await passTurn(page)
      await look(`seat ${turn}'s turn`)
    }
  })
}

for (const count of [4, 6]) {
  test(`${count} players: the player window, the menu, who won and the end screen can be used at 150 % and 200 %`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, count)
    await page.locator('[data-player-id="0"] .name').click()
    for (const size of [ZOOM_150, ZOOM_200]) {
      const label = `${count} players at ${size === ZOOM_150 ? 150 : 200} %`
      await resize(page, size)
      for (const seat of [0, count - 1]) {
        await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
        expect(await unreachable(page, '.pw'), `${label}, the window of seat ${seat}`).toEqual([])
        await page.locator('.pw').getByRole('button', { name: 'Close' }).click()
      }
      await page.getByRole('button', { name: 'Menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      expect(await unreachable(page, '.menu-box'), `${label}, the menu`).toEqual([])
      await menu.getByRole('button', { name: 'End game' }).click()
      expect(await unreachable(page, '.menu-box'), `${label}, who won`).toEqual([])
      // A low menu scrolls, also with a finger that slides on a button.
      if (size === ZOOM_200) expect(await menu.getByRole('button', { name: 'Keep playing' }).evaluate(button => getComputedStyle(button).touchAction)).toBe('manipulation')
      await menu.getByRole('button', { name: 'Player 1', exact: true }).click()
      // Until its first taps count (the shield in EndScreen.svelte).
      await expect(page.locator('.end:not(.shield)')).toBeVisible()
      expect(await unreachable(page, '.end'), `${label}, the end screen`).toEqual([])
      await page.getByRole('button', { name: 'Back to game' }).click()
      await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
    }
  })
}

for (const count of [4, 6]) {
  test(`${count} players: the start screen can be used at 150 % and 200 %`, async ({ page }) => {
    await wideFont(page)
    await openStart(page, count)
    await seatEveryone(page, count)
    await resize(page, ZOOM_150)
    expect(await unreachable(page, '.start'), 'at 150 %').toEqual([])
    // The type of game and the seats' names aren't cut short.
    expect(await page.locator('.start .what').evaluate(what => what.scrollWidth <= what.clientWidth)).toBe(true)
    expect(await cutNames(page, '.start .seat .name')).toEqual([])
    await resize(page, ZOOM_200)
    expect(await unreachable(page, '.start'), 'at 200 %').toEqual([])
  })
}

test('the Chronicle ranking shows the names at 150 % and 200 %', async ({ browser }) => {
  const page = await phone(browser)
  await wideFont(page)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
  await expect(page.locator('.rank b').first()).toBeVisible()
  for (const size of [ZOOM_150, ZOOM_200]) {
    await resize(page, size)
    expect(await cutNames(page, '.rank b'), `${size.width}x${size.height}`).toEqual([])
  }
})
