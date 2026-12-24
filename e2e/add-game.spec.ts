import { expect } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { FakeRelay } from './fake-relay.js'
import { expectNoPageOverflow } from './helpers.js'
import { joinGroup, openTab, phone, startGroup, test } from './phones.js'

/* Chronicle's "+" for the admin's device: a game that was played without the app (Norman's pick A of mockups/add-game.html). */

test('the admin adds a game on one page: a player brings their last deck, a tap on Won, and its page opens', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openTab(page, 'Chronicle')
  await expect(page.getByRole('button', { name: 'Add a game' })).toHaveCount(0)
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await page.getByRole('button', { name: 'Add a game' }).click()
  const form = page.getByRole('region', { name: 'Add a game' })
  const save = form.getByRole('button', { name: 'Add the game' })
  const line = (n: number) => form.getByRole('group', { name: `Player ${n}` })
  const time = form.getByLabel('Time')
  await form.getByLabel('When').fill('2026-10-31')
  await expect(time).toHaveValue('20:00')
  await line(1).getByLabel('Player').selectOption('Wren')
  // The deck of their latest game is filled in.
  await expect(line(1).getByLabel('Deck').locator('option:checked')).toHaveText('Atraxa')
  await line(2).getByLabel('Player').selectOption('Isolde')
  await line(2).getByLabel('Deck').selectOption({ label: 'Edgar' })
  await line(4).getByLabel('Player').selectOption('Tobin')
  // The decks at the other seats can't be picked (Tobin has an Atraxa of their own, which can).
  await expect(line(4).getByLabel('Deck').locator('option:disabled')).toHaveText(['Edgar', 'Atraxa'])
  await expect(save).toBeDisabled()
  await line(2).getByRole('button', { name: 'Won' }).click()
  await form.getByLabel('Note').fill('At the lake')
  await expect(save).toBeEnabled()
  // Without a time it can't be saved. 00:30 is the night after that evening.
  await time.fill('')
  await expect(save).toBeDisabled()
  await time.fill('00:30')
  await expect(save).toBeEnabled()
  await expectNoPageOverflow(page)
  await save.click()
  const game = page.getByRole('region', { name: 'Game', exact: true })
  await expect(game.locator('.outcome .result')).toHaveText('Isolde won')
  await expect(game.getByRole('heading', { name: 'Sat 31 Oct 2026' })).toBeVisible()
  await expect(game).toContainText('Free-for-all · 3 players')
  await expect(game).toContainText('At the lake')
  await game.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('.night-head').last()).toContainText('31 Oct')
})

test('for tonight the time is one that has been: it is filled in with the time it is before 20:00, and a later one can’t be saved; the fields fit a narrow phone', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await page.clock.setFixedTime(new Date(2026, 11, 24, 14, 35))
  await openTab(page, 'Chronicle')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await page.getByRole('button', { name: 'Add a game' }).click()
  const form = page.getByRole('region', { name: 'Add a game' })
  const save = form.getByRole('button', { name: 'Add the game' })
  const time = form.getByLabel('Time')
  for (const [n, name] of [[1, 'Wren'], [2, 'Isolde']] as const) {
    const line = form.getByRole('group', { name: `Player ${n}` })
    await line.getByLabel('Player').selectOption(name)
    if (n === 1) await line.getByRole('button', { name: 'Won' }).click()
  }
  await expect(time).toHaveValue('14:35')
  await expect(save).toBeEnabled()
  await time.fill('20:00')
  await expect(save).toBeDisabled()
  await time.fill('13:10')
  await expect(save).toBeEnabled()
  for (const width of [360, 320, 206]) {
    await page.setViewportSize({ width, height: 640 })
    await expectNoPageOverflow(page)
    // Room for the whole date and time with their icons (a browser cuts them off without a sign).
    for (const field of [form.getByLabel('When'), time]) expect((await field.boundingBox())!.width, `${width} px`).toBeGreaterThanOrEqual(136)
  }
})

test('a member has no "+" for games', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright’s WebKit for Linux can’t connect to other phones')
  const relay = new FakeRelay()
  const [wren, tobin] = [await phone(browser, relay.serve.bind(relay)), await phone(browser, relay.serve.bind(relay))]
  await startGroup(wren, 'Wren')
  await joinGroup(wren, tobin, 'Tobin')
  for (const page of [wren, tobin]) await openTab(page, 'Chronicle')
  await expect(wren.getByRole('button', { name: 'Add a game' })).toBeVisible()
  await expect(tobin.getByText('No games yet')).toBeVisible()
  await expect(tobin.getByRole('button', { name: 'Add a game' })).toHaveCount(0)
})
