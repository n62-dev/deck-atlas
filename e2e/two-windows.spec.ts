import { expect, test, type Page } from '@playwright/test'
import { discardGame, knockOut, openStart, savedGames, seatEveryone, startGame } from './helpers.js'
import { openGroup } from './phones.js'

test.use({ serviceWorkers: 'block' })

const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
const minus = (page: Page, seat: number) => page.getByRole('button', { name: `Decrease Player ${seat + 1}'s life` })
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })

/** The app open twice on one phone, as the installed app and a browser tab: the same storage, two windows. */
async function secondWindow(page: Page): Promise<Page> {
  const other = await page.context().newPage()
  await other.routeWebSocket(/^wss:/, () => {})
  await other.goto('/')
  await expect(other.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  return other
}

test('a window takes over what the other window changed, and lets the game go once the other saved it', async ({ page }) => {
  await startGame(page, 3)
  const other = await secondWindow(page)

  await minus(page, 0).click()
  await expect(life(other, 0)).toHaveText('39')
  await minus(other, 1).click()
  await expect(life(page, 1)).toHaveText('39')
  // Neither window writes over what the other changed.
  await expect(life(page, 0)).toHaveText('39')

  await knockOut(page, 1, 'Gave up')
  await knockOut(page, 2, 'Gave up')
  await expect(end(page)).toBeVisible()
  await expect(end(other)).toBeVisible()

  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  // The other window drops the game: there is nothing left there to save a second time, and a tap brings nothing back.
  await expect(end(other)).toBeHidden()
  await expect(other.getByRole('toolbar', { name: 'Game controls' })).toBeHidden()
  await other.reload()
  await expect(other.getByRole('toolbar', { name: 'Game controls' })).toBeHidden()
  expect(await savedGames(other)).toHaveLength(1)
})

test('a window lets the game go once the other discarded it, and takes over the next one', async ({ page }) => {
  await startGame(page, 3)
  const other = await secondWindow(page)

  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Discard game/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(other.getByRole('toolbar', { name: 'Game controls' })).toBeHidden()

  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(other.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await minus(other, 2).click()
  await expect(life(page, 2)).toHaveText('39')
  expect(await savedGames(other)).toHaveLength(0)
})

test('Settings offers to leave the group only while no game runs, and suggests sending a file first', async ({ page }) => {
  await openStart(page, 3)
  const other = await page.context().newPage()
  await other.routeWebSocket(/^wss:/, () => {})
  await other.goto('/')
  await openGroup(other)
  const leave = other.getByRole('button', { name: 'Leave the group' })
  await expect(leave).toBeVisible()

  await seatEveryone(page, 3)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(other.getByText('Leave after the game.')).toBeVisible()
  await expect(leave).toBeHidden()

  await discardGame(page)
  await leave.click()
  await expect(other.getByRole('dialog')).toContainText('Those no other phone has are lost: send a file first')
  await other.getByRole('dialog').getByRole('textbox').fill('Friday table')
  await other.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(other.getByText('Tap + Group to join or start one')).toBeVisible()
  expect(await other.evaluate(() => [Object.keys(localStorage).find(name => name.endsWith('-running-game')) ?? null, Object.keys(localStorage).find(name => name.endsWith('-last-table')) ?? null])).toEqual([null, null])
})
