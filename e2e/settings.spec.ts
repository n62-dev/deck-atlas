import { expect, test, type Page } from '@playwright/test'
import { discardGame, knockOut, openStart, pickByHand, seatEveryone, startGame, startWith } from './helpers.js'
import { openGroup, openSettings, openSettingsTopic, openTab } from './phones.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, index: number) => page.locator(`[data-seat="${index}"]`)
const toggle = (page: Page, name: string) => page.getByRole('switch', { name })

test('the starting life and the number of players are the defaults of a new table', async ({ page }) => {
  await openStart(page, 4)
  await expect(page.getByRole('button', { name: /^Starting life 40/ })).toBeVisible()
  await expect(tile(page, 3)).toBeVisible()

  await openSettingsTopic(page, 'Battlefield')
  await page.getByRole('spinbutton', { name: 'Starting life' }).fill('30')
  await page.getByRole('group', { name: 'Players' }).getByRole('button', { name: '3', exact: true }).click()
  await openTab(page, 'Battlefield')

  // The table nobody has started to fill in takes over the new defaults.
  await expect(page.getByRole('button', { name: /^Starting life 30/ })).toBeVisible()
  await expect(tile(page, 2)).toBeVisible()
  await expect(tile(page, 3)).toBeHidden()

  await page.reload()
  await openTab(page, 'Battlefield')
  await expect(page.getByRole('button', { name: /^Starting life 30/ })).toBeVisible()
  await expect(tile(page, 3)).toBeHidden()
})

/** Settings: Players 6 and life 30, then back to Battlefield. */
async function sixAndThirty(page: Page) {
  await openSettingsTopic(page, 'Battlefield')
  await page.getByRole('spinbutton', { name: 'Starting life' }).fill('30')
  await page.getByRole('group', { name: 'Players' }).getByRole('button', { name: '6', exact: true }).click()
  await openTab(page, 'Battlefield')
}

test('new defaults reach the next new table at once: a seated table keeps its players, Clear table only empties the seats', async ({ page }) => {
  await openStart(page, 4)
  await seatEveryone(page, 4)
  await sixAndThirty(page)
  await expect(tile(page, 3)).toContainText('Player 4')
  await expect(tile(page, 4)).toBeHidden()
  await expect(page.getByRole('button', { name: /^Starting life 40/ })).toBeVisible()

  // Clear table keeps the table's own players and life (Norman, 2026-12-17); the next new table follows Settings.
  await page.getByRole('button', { name: 'Clear table' }).click()
  await expect(page.locator('.start .seat').filter({ hasText: '+ Player' })).toHaveCount(4)
  await expect(tile(page, 4)).toBeHidden()
  await expect(page.getByRole('button', { name: /^Starting life 40/ })).toBeVisible()
})

test('after a finished game, with "Start on the last table" off, the new table follows Settings', async ({ page }) => {
  await openStart(page, 3)
  await seatEveryone(page, 3)
  await openSettingsTopic(page, 'Battlefield')
  await toggle(page, 'Start on the last table').click()
  await sixAndThirty(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await knockOut(page, 2, 'Other')
  await knockOut(page, 1, 'Other')
  await page.getByRole('region', { name: 'End of the game' }).getByRole('button', { name: 'Done', exact: true }).click()

  await expect(page.locator('.start .seat').filter({ hasText: '+ Player' })).toHaveCount(6)
  await expect(page.getByRole('button', { name: /^Starting life 30/ })).toBeVisible()
})

test('a starting life that makes no sense is not kept', async ({ page }) => {
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  const field = page.getByRole('spinbutton', { name: 'Starting life' })
  await field.fill('0')
  await field.blur()
  await expect(field).toHaveValue('40')
})

test('the table opens on the last game unless Settings says otherwise', async ({ page }) => {
  await startGame(page, 3)
  await discardGame(page)
  await expect(tile(page, 0)).toContainText('Player 1')

  await openSettingsTopic(page, 'Battlefield')
  await expect(toggle(page, 'Start on the last table')).toBeChecked()
  await toggle(page, 'Start on the last table').click()
  await page.reload()
  await openTab(page, 'Battlefield')
  await expect(tile(page, 0)).not.toContainText('Player 1')
  await page.getByRole('button', { name: 'Last table' }).click()
  await expect(tile(page, 0)).toContainText('Player 1')
})

test('warning colours can be switched off', async ({ page }) => {
  await startGame(page, 3)
  const glow = page.locator('[data-player-id="0"] .glow')
  const lower = async (times: number) => {
    for (let i = 0; i < times; i++) await page.getByRole('button', { name: "Decrease Player 1's life" }).click()
  }

  await lower(30)
  await expect(glow).toHaveClass(/\bon\b/)

  // The tab bar is hidden while a game runs, so the setting changes between games.
  await discardGame(page)
  await openSettingsTopic(page, 'Battlefield')
  await toggle(page, 'Warning colours').click()
  await openTab(page, 'Battlefield')
  await page.getByRole('button', { name: 'Start game' }).click()
  await lower(30)
  await expect(glow).not.toHaveClass(/\bon\b/)
})

test('the game timer is off until it is switched on', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 3)
  await openSettingsTopic(page, 'Battlefield')
  await toggle(page, 'Game timer').click()
  await openTab(page, 'Battlefield')
  await seatEveryone(page, 3)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  // Nobody has started yet: no time is shown until the first turn.
  await expect(page.locator('.middle .clock')).toBeHidden()
  await startWith(page, 0)
  await expect(page.locator('.middle .clock')).toHaveText(/^0:0\d$/)
})

test.describe('without less motion asked for by the phone', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  test('reduce motion is set on the page', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).not.toHaveAttribute('data-reduce-motion', /.*/)
    await openSettingsTopic(page, 'Display')
    await toggle(page, 'Reduce motion').click()
    await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', '')
    await page.reload()
    await openSettingsTopic(page, 'Display')
    await expect(toggle(page, 'Reduce motion')).toBeChecked()
  })
})

test('one blue: switches, chosen chips and the way back in the soft blue of the rest of the app, with dark text on it', async ({ page }) => {
  // et-34: Settings had the old bright cyan (#22d3ee); the rest of the app the soft blue (#86d0ee, --strong).
  const BLUE = 'rgb(134, 208, 238)'
  await openSettings(page, 'Battlefield')
  const style = (locator: ReturnType<Page['locator']>, part = '') =>
    locator.evaluate((element, part) => getComputedStyle(element, part || null).backgroundColor, part)
  expect(await style(toggle(page, 'Warning colours').locator('i'))).toBe(BLUE)
  const chosen = page.getByRole('group', { name: 'Players' }).locator('[aria-pressed="true"]')
  expect(await style(chosen)).toBe(BLUE)
  expect(await chosen.evaluate(button => getComputedStyle(button).color)).toBe('rgb(11, 27, 34)')
  expect(await page.getByRole('button', { name: 'Back', exact: true }).evaluate(back => getComputedStyle(back).color)).toBe(BLUE)
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--strong').trim())).toBe('#86d0ee')
})

test('About: the build, the credits, and Wizards’ fan content notice, its policy a link', async ({ page }) => {
  await openSettings(page, 'About')
  await expect(page.getByText(/^Build \w+ · Source on GitHub$/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Source on GitHub' })).toHaveAttribute('href', 'https://github.com/n62-dev/deck-atlas')
  await expect(page.getByRole('heading', { name: 'Credits' })).toBeVisible()
  await expect(page.locator('.settings > p', { hasText: 'Fan Content' })).toHaveText(
    'Deck Atlas is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.'
  )
  await expect(page.getByRole('link', { name: 'Fan Content Policy' })).toHaveAttribute('href', 'https://company.wizards.com/en/legal/fancontentpolicy')
})

test('what needs explaining is behind a "?": burn-in protection, the local network and sharing by file, each closed by a tap beside its panel', async ({ page }) => {
  await openStart(page, 4)
  for (const [topic, name, words] of [['Display', 'About burn-in protection', 'leave a shadow'], ['Group', 'About the local network', 'Settings → Apps → Chrome → Force stop'], ['Group', 'About sharing by file', 'nothing is lost']]) {
    if (topic === 'Group') await openGroup(page)
    else await openSettingsTopic(page, topic)
    const help = page.getByRole('button', { name })
    expect((await help.boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await help.click()
    await expect(page.getByRole('dialog', { name })).toContainText(words)
    await page.mouse.click(5, 5)
    await expect(page.getByRole('dialog', { name })).toBeHidden()
  }
})

test('Type of game is a row that opens the list of modes, each with its line; a tap picks one and the new table follows it', async ({ page }) => {
  await openStart(page, 4)
  await openSettingsTopic(page, 'Battlefield')
  const row = page.getByRole('button', { name: /^Type of game/ })
  await expect(row).toHaveText(/Free-for-all/)
  await row.click()
  const modes = page.getByRole('list', { name: 'Types of game' }).getByRole('button')
  await expect(modes).toHaveText([/^Free-for-all\s*Everyone against everyone\./, /^Duel\s*One against one\./, /^Two-Headed Giant\s*Two teams of two/])
  await expect(modes.first()).toHaveAttribute('aria-pressed', 'true')
  await modes.filter({ hasText: 'Two-Headed Giant' }).click()
  await expect(page.getByRole('heading', { name: 'Battlefield', exact: true })).toBeVisible()
  await expect(row).toHaveText(/Two-Headed Giant/)
  await expect(page.getByRole('spinbutton', { name: 'Starting life' })).toHaveValue('60')

  // An empty table follows Settings (et-9).
  await openTab(page, 'Battlefield')
  await expect(page.getByRole('button', { name: /^Type of game/ })).toContainText('Two-Headed Giant')
})

test('Invite: the QR code in the middle of the page; a tap or a long press on the key puts the key on the clipboard', async ({ page, browserName }) => {
  await openStart(page, 2)
  await openGroup(page)
  await expect(page.locator('code')).toBeHidden()
  await page.getByRole('button', { name: 'Show the key' }).click()
  const code = page.getByRole('img', { name: 'The group key as a QR code' })
  const box = (await code.boundingBox())!
  const middle = await page.locator('.settings').evaluate(settings => {
    const r = settings.getBoundingClientRect()
    const style = getComputedStyle(settings)
    return r.x + parseFloat(style.paddingLeft) + (r.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / 2
  })
  expect(Math.abs(box.x + box.width / 2 - middle)).toBeLessThanOrEqual(2)
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(2)
  // Not edge to edge, not tiny.
  expect(box.width).toBeGreaterThan(200)
  expect(box.width).toBeLessThan(page.viewportSize()!.width - 64)
  await expect(page.getByText('Scan with the other phone, or with + in Settings.')).toBeVisible()

  const key = (await page.locator('code').textContent())!
  expect(key).toMatch(/^[0-9a-f]{4}( [0-9a-f]{4})+$/)
  // The key itself is the button (Norman: a long press must copy it, so no Copy beside it), and its words can't be selected.
  const keyBox = page.getByRole('button', { name: 'Copy the key' })
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toHaveCount(0)
  await expect(keyBox.locator('code')).toHaveText(key)
  expect(await keyBox.evaluate(box => getComputedStyle(box).userSelect)).toBe('none')
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit can’t be given clipboard permissions or touches')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  const copied = async (copy: () => Promise<unknown>) => {
    await page.evaluate(() => navigator.clipboard.writeText('-'))
    await copy()
    await expect.poll(clipboard).toBe(key)
    await expect(page.getByText('Copied.')).toBeVisible()
  }
  // A tap, and a long press (700 ms) with a finger, and Enter on the key.
  const client = await page.context().newCDPSession(page)
  await keyBox.scrollIntoViewIfNeeded()
  const keyMiddle = (await keyBox.boundingBox())!
  const finger = [{ x: keyMiddle.x + keyMiddle.width / 2, y: keyMiddle.y + keyMiddle.height / 2, id: 1 }]
  await copied(() => keyBox.tap())
  await copied(async () => {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger })
    await page.waitForTimeout(700)
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  })
  // "Copied." goes after two seconds.
  await expect(page.getByText('Copied.')).toBeHidden({ timeout: 4000 })
  await copied(async () => {
    await keyBox.focus()
    await page.keyboard.press('Enter')
  })
  // A scroll that starts on the key copies nothing.
  await page.evaluate(() => navigator.clipboard.writeText('-'))
  const scroller = page.locator('.overflow-y-auto').first()
  const scrolled = () => scroller.evaluate(element => element.scrollTop)
  await keyBox.scrollIntoViewIfNeeded()
  const before = await scrolled()
  const start = (await keyBox.boundingBox())!
  const point = { x: start.x + start.width / 2, y: start.y + start.height / 2, id: 1 }
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  for (let dy = 10; dy <= 120; dy += 10) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y - dy }] })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(300)
  expect(await scrolled()).not.toBe(before)
  expect(await clipboard()).toBe('-')

  await page.getByRole('button', { name: 'Hide the key' }).click()
  await expect(page.locator('code')).toBeHidden()
})
