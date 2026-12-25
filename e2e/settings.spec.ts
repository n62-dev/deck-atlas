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

test('whose turn it is has a blue border round the tile, also in AMOLED mode, until Settings switches it off', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 3)
  await seatEveryone(page, 3)
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  const border = (seat: number) => page.locator(`.table [data-player-id="${seat}"]`).evaluate(tile => {
    const { content, borderTopWidth, borderTopColor } = getComputedStyle(tile, '::after')
    return content === 'none' ? null : `${borderTopWidth} ${borderTopColor}`
  })
  expect([await border(0), await border(1), await border(2)]).toEqual(['3px rgb(134, 208, 238)', null, null])
  await page.getByRole('button', { name: /^End turn/ }).click()
  await expect.poll(async () => [await border(0), await border(1)]).toEqual([null, '3px rgb(134, 208, 238)'])

  await discardGame(page)
  await openSettingsTopic(page, 'Battlefield')
  await toggle(page, 'Border on active player').click()
  await openTab(page, 'Battlefield')
  await page.getByRole('button', { name: 'Start game' }).click()
  await startWith(page, 0)
  expect(await border(0)).toBeNull()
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

test('what needs explaining is behind a "?": burn-in protection, sharing (beside People) and sharing by file, each closed by a tap beside its panel', async ({ page }) => {
  await openStart(page, 4)
  for (const [topic, name, words] of [['Display', 'About burn-in protection', 'leave a shadow'], ['Group', 'About sharing', 'Only the open group shares'], ['Group', 'About sharing by file', 'nothing is lost']]) {
    if (topic === 'Group') await openGroup(page)
    else await openSettingsTopic(page, topic)
    const help = page.getByRole('button', { name, exact: true })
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
  await expect(modes).toHaveText([/^Free-for-all\s*Everyone against everyone\./, /^Duel\s*One against one\./, /^Two-Headed Giant\s*Two teams of two/, /^Archenemy\s*One player against all the others\./, /^Emperor\s*Two teams of three/, /^Star\s*Five players/])
  await expect(modes.first()).toHaveAttribute('aria-pressed', 'true')
  await modes.filter({ hasText: 'Two-Headed Giant' }).click()
  await expect(page.getByRole('heading', { name: 'Battlefield', exact: true })).toBeVisible()
  await expect(row).toHaveText(/Two-Headed Giant/)
  await expect(page.getByRole('spinbutton', { name: 'Starting life' })).toHaveValue('60')

  // An empty table follows Settings (et-9).
  await openTab(page, 'Battlefield')
  await expect(page.getByRole('button', { name: /^Type of game/ })).toContainText('Two-Headed Giant')
})
